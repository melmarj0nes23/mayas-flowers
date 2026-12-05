import { writeAuditLog } from '../../../lib/audit';
import { requireAdminAuth } from '../../../lib/auth';
import {
  cleanNullableString,
  cleanString,
  isValidBranchId,
  isValidEmail,
  jsonError,
  jsonOk,
  newId,
  parseJsonBody,
  requireDb,
  type PagesFunction,
} from '../../../lib/cloudflare';
import { mapOrderRow, type DbOrderRow } from '../../../lib/mappers';
import { sanitizeCentavos } from '../../../lib/money';
import { generateNextReceiptNumber } from '../../../lib/receipt';

const VALID_ORDER_STATUSES = new Set([
  'pending',
  'confirmed',
  'preparing',
  'ready',
  'out_for_delivery',
  'completed',
  'cancelled',
]);

interface OrderItemInput {
  productId?: unknown;
  productNameSnapshot?: unknown;
  unitPriceCentavos?: unknown;
  quantity?: unknown;
}

export const onRequestGet: PagesFunction = async (context) => {
  const db = requireDb(context.env);
  if (!db) {
    return jsonError('D1 database binding DB is not configured.', 503, 'D1_MISSING');
  }
  const authError = await requireAdminAuth(context, db);
  if (authError) return authError;

  const url = new URL(context.request.url);
  const branchParam = url.searchParams.get('branchId');
  const statusParam = url.searchParams.get('status');
  const queryParam = cleanString(url.searchParams.get('q') ?? '', 120);

  const conditions: string[] = ['1 = 1'];
  const params: unknown[] = [];

  if (isValidBranchId(branchParam)) {
    conditions.push('branch_id = ?');
    params.push(branchParam);
  }
  if (statusParam && VALID_ORDER_STATUSES.has(statusParam)) {
    conditions.push('order_status = ?');
    params.push(statusParam);
  }
  if (queryParam) {
    const pattern = `%${queryParam}%`;
    conditions.push(
      '(receipt_number LIKE ? OR customer_name LIKE ? OR recipient_name LIKE ? OR customer_email LIKE ?)'
    );
    params.push(pattern, pattern, pattern, pattern);
  }

  const result = await db
    .prepare(
      `SELECT * FROM orders
       WHERE ${conditions.join(' AND ')}
       ORDER BY created_at DESC
       LIMIT 150`
    )
    .bind(...params)
    .all<DbOrderRow>();

  return jsonOk({
    orders: (result.results ?? []).map(mapOrderRow),
  });
};

export const onRequestPost: PagesFunction = async (context) => {
  const db = requireDb(context.env);
  if (!db) {
    return jsonError('D1 database binding DB is not configured.', 503, 'D1_MISSING');
  }
  const authError = await requireAdminAuth(context, db);
  if (authError) return authError;

  const body = await parseJsonBody<{
    branchId?: unknown;
    customerName?: unknown;
    customerEmail?: unknown;
    customerPhone?: unknown;
    recipientName?: unknown;
    recipientPhone?: unknown;
    fulfillmentType?: unknown;
    deliveryAddress?: unknown;
    scheduledDate?: unknown;
    cardMessage?: unknown;
    deliveryFeeCentavos?: unknown;
    notes?: unknown;
    items?: unknown;
  }>(context.request);

  if (!body) {
    return jsonError('Valid JSON request body is required.', 400);
  }

  const branchId = body.branchId;
  if (!isValidBranchId(branchId)) {
    return jsonError('Valid branchId (calaca or lemery) is required.', 400);
  }

  const customerName = cleanString(body.customerName, 160);
  const customerEmail = cleanString(body.customerEmail, 200).toLowerCase();
  const customerPhone = cleanString(body.customerPhone, 40);
  const recipientName = cleanString(body.recipientName, 160) || customerName;
  const recipientPhone = cleanString(body.recipientPhone, 40) || customerPhone;
  const fulfillmentType =
    body.fulfillmentType === 'pickup' ? 'pickup' : 'delivery';
  const deliveryAddress = cleanNullableString(body.deliveryAddress, 400);
  const scheduledDate = cleanString(body.scheduledDate, 40);
  const cardMessage = cleanNullableString(body.cardMessage, 600);
  const notes = cleanNullableString(body.notes, 800);

  if (!customerName || !customerEmail || !isValidEmail(customerEmail)) {
    return jsonError('Customer name and valid email are required.', 400);
  }
  if (!customerPhone) {
    return jsonError('Customer phone number is required.', 400);
  }
  if (!scheduledDate) {
    return jsonError('Scheduled fulfillment date is required.', 400);
  }
  if (fulfillmentType === 'delivery' && !deliveryAddress) {
    return jsonError('Delivery address is required for delivery orders.', 400);
  }

  const rawFee =
    fulfillmentType === 'pickup'
      ? 0
      : sanitizeCentavos(body.deliveryFeeCentavos ?? 0);
  if (rawFee === null) {
    return jsonError('Invalid delivery fee centavos.', 400);
  }

  if (!Array.isArray(body.items) || body.items.length === 0) {
    return jsonError('At least one bouquet item is required.', 400);
  }

  const resolvedItems: Array<{
    productId: string | null;
    productNameSnapshot: string;
    unitPriceCentavos: number;
    quantity: number;
    lineTotalCentavos: number;
  }> = [];

  for (const rawItem of body.items as OrderItemInput[]) {
    const qty =
      typeof rawItem.quantity === 'number' && Number.isInteger(rawItem.quantity)
        ? rawItem.quantity
        : 0;
    if (qty <= 0 || qty > 100) {
      return jsonError('Each item quantity must be between 1 and 100.', 400);
    }

    const productId = cleanNullableString(rawItem.productId, 120);
    if (productId) {
      const dbProduct = await db
        .prepare('SELECT id, name, price_centavos FROM products WHERE id = ?')
        .bind(productId)
        .first<{ id: string; name: string; price_centavos: number }>();

      if (!dbProduct) {
        return jsonError(`Referenced product ${productId} was not found.`, 400);
      }
      resolvedItems.push({
        productId: dbProduct.id,
        productNameSnapshot: dbProduct.name,
        unitPriceCentavos: dbProduct.price_centavos,
        quantity: qty,
        lineTotalCentavos: dbProduct.price_centavos * qty,
      });
    } else {
      const customName = cleanString(rawItem.productNameSnapshot, 180);
      const customPrice = sanitizeCentavos(rawItem.unitPriceCentavos);
      if (!customName || customPrice === null || customPrice <= 0) {
        return jsonError(
          'Custom items require a name and positive unit price.',
          400
        );
      }
      resolvedItems.push({
        productId: null,
        productNameSnapshot: customName,
        unitPriceCentavos: customPrice,
        quantity: qty,
        lineTotalCentavos: customPrice * qty,
      });
    }
  }

  const subtotalCentavos = resolvedItems.reduce(
    (sum, item) => sum + item.lineTotalCentavos,
    0
  );
  const totalCentavos = subtotalCentavos + rawFee;

  // Upsert customer record by email
  let customerRow = await db
    .prepare('SELECT id FROM customers WHERE lower(email) = ?')
    .bind(customerEmail)
    .first<{ id: string }>();

  let customerId = customerRow?.id;
  if (!customerId) {
    customerId = newId();
    await db
      .prepare(
        `INSERT INTO customers (id, name, email, phone, preferred_branch_id, address)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .bind(
        customerId,
        customerName,
        customerEmail,
        customerPhone,
        branchId,
        deliveryAddress
      )
      .run();
  }

  const orderId = newId();
  const receiptNumber = await generateNextReceiptNumber(db);

  const statements = [
    db
      .prepare(
        `INSERT INTO orders (
          id, receipt_number, branch_id, customer_id,
          customer_name, customer_email, customer_phone,
          recipient_name, recipient_phone, fulfillment_type,
          delivery_address, scheduled_date, card_message,
          order_status, payment_status,
          subtotal_centavos, delivery_fee_centavos, total_centavos,
          amount_paid_centavos, balance_due_centavos, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'unpaid', ?, ?, ?, 0, ?, ?)`
      )
      .bind(
        orderId,
        receiptNumber,
        branchId,
        customerId,
        customerName,
        customerEmail,
        customerPhone,
        recipientName,
        recipientPhone,
        fulfillmentType,
        deliveryAddress,
        scheduledDate,
        cardMessage,
        subtotalCentavos,
        rawFee,
        totalCentavos,
        totalCentavos,
        notes
      ),
    ...resolvedItems.map((item) =>
      db
        .prepare(
          `INSERT INTO order_items (
            id, order_id, product_id, product_name_snapshot,
            unit_price_centavos, quantity, line_total_centavos
          ) VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          newId(),
          orderId,
          item.productId,
          item.productNameSnapshot,
          item.unitPriceCentavos,
          item.quantity,
          item.lineTotalCentavos
        )
    ),
    db
      .prepare(
        `INSERT INTO order_status_history (id, order_id, from_status, to_status, note)
         VALUES (?, ?, NULL, 'pending', ?)`
      )
      .bind(newId(), orderId, 'Studio order recorded.'),
  ];

  await db.batch(statements);

  await writeAuditLog(db, {
    branchId,
    action: 'order_created',
    entityType: 'order',
    entityId: orderId,
    summary: `Created order ${receiptNumber} for ${customerName}.`,
  });

  const created = await db
    .prepare('SELECT * FROM orders WHERE id = ?')
    .bind(orderId)
    .first<DbOrderRow>();

  return jsonOk({ order: created ? mapOrderRow(created) : null }, 201);
};
