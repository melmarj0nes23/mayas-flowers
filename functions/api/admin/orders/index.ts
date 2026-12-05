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

const VALID_TIME_SLOTS = new Set([
  '8:00 AM - 12:00 PM',
  '1:00 PM - 4:00 PM',
]);
const VALID_PAYMENT_METHODS = new Set(['cash', 'gcash', 'bank_transfer']);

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
    scheduledTimeSlot?: unknown;
    cardMessage?: unknown;
    deliveryFeeCentavos?: unknown;
    amountCentavos?: unknown;
    customTotalCentavos?: unknown;
    paymentStatus?: unknown;
    paymentMethod?: unknown;
    notes?: unknown;
    items?: unknown;
  }>(context.request);

  if (!body) {
    return jsonError('Valid JSON request body is required.', 400);
  }

  const branchId = isValidBranchId(body.branchId) ? body.branchId : 'calaca';

  const fulfillmentType: 'delivery' | 'pickup' | 'walk_in' =
    body.fulfillmentType === 'pickup'
      ? 'pickup'
      : body.fulfillmentType === 'walk_in'
        ? 'walk_in'
        : 'delivery';

  const customerName = cleanString(body.customerName, 160);
  const customerEmail = cleanString(body.customerEmail, 200).toLowerCase();
  const customerPhone = cleanString(body.customerPhone, 40);
  const recipientName = cleanString(body.recipientName, 160) || customerName;
  const recipientPhone = cleanString(body.recipientPhone, 40) || customerPhone;
  const deliveryAddress =
    fulfillmentType === 'delivery'
      ? cleanNullableString(body.deliveryAddress, 400)
      : null;
  const scheduledDate = cleanString(body.scheduledDate, 40);
  const rawTimeSlot = cleanString(body.scheduledTimeSlot, 40);
  const scheduledTimeSlot =
    fulfillmentType !== 'walk_in' && VALID_TIME_SLOTS.has(rawTimeSlot)
      ? rawTimeSlot
      : null;
  const cardMessage = cleanNullableString(body.cardMessage, 600);
  const notes = cleanNullableString(body.notes, 800);

  if (customerEmail && !isValidEmail(customerEmail)) {
    return jsonError('Customer email format is invalid.', 400);
  }

  const rawFee =
    fulfillmentType === 'delivery'
      ? sanitizeCentavos(body.deliveryFeeCentavos ?? 0)
      : 0;
  if (rawFee === null) {
    return jsonError('Invalid delivery fee centavos.', 400);
  }

  const enteredAmountCentavos =
    body.amountCentavos !== undefined && body.amountCentavos !== null
      ? sanitizeCentavos(body.amountCentavos)
      : 0;
  if (enteredAmountCentavos === null) {
    return jsonError('Invalid payment amount.', 400);
  }

  const enteredCustomTotalCentavos =
    body.customTotalCentavos !== undefined && body.customTotalCentavos !== null
      ? sanitizeCentavos(body.customTotalCentavos)
      : 0;
  if (enteredCustomTotalCentavos === null) {
    return jsonError('Invalid custom order total.', 400);
  }

  const requestedPaymentStatus: 'unpaid' | 'partially_paid' | 'paid' =
    body.paymentStatus === 'paid'
      ? 'paid'
      : body.paymentStatus === 'partially_paid' ||
          body.paymentStatus === 'partial'
        ? 'partially_paid'
        : 'unpaid';

  const paymentMethod: 'cash' | 'gcash' | 'bank_transfer' | null =
    typeof body.paymentMethod === 'string' &&
    VALID_PAYMENT_METHODS.has(body.paymentMethod)
      ? (body.paymentMethod as 'cash' | 'gcash' | 'bank_transfer')
      : null;

  const rawItems = Array.isArray(body.items)
    ? (body.items as OrderItemInput[])
    : [];

  const resolvedItems: Array<{
    productId: string | null;
    productNameSnapshot: string;
    unitPriceCentavos: number;
    quantity: number;
    lineTotalCentavos: number;
  }> = [];

  for (const rawItem of rawItems) {
    const productId = cleanNullableString(rawItem.productId, 120);
    const customName = cleanString(rawItem.productNameSnapshot, 180);

    if (!productId && !customName) {
      continue;
    }

    const qty =
      typeof rawItem.quantity === 'number' && Number.isInteger(rawItem.quantity)
        ? rawItem.quantity
        : 1;
    if (qty <= 0 || qty > 100) {
      return jsonError('Each item quantity must be between 1 and 100.', 400);
    }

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
      const customPrice = sanitizeCentavos(rawItem.unitPriceCentavos ?? 0);
      if (customPrice === null) {
        return jsonError('Custom item unit price must be a valid amount.', 400);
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

  const itemsSubtotalCentavos = resolvedItems.reduce(
    (sum, item) => sum + item.lineTotalCentavos,
    0
  );
  const catalogTotalCentavos = itemsSubtotalCentavos + rawFee;

  let totalCentavos = catalogTotalCentavos;
  let subtotalCentavos = itemsSubtotalCentavos;
  let amountPaidCentavos = 0;
  let balanceDueCentavos = 0;
  let finalPaymentStatus: 'unpaid' | 'partially_paid' | 'paid' =
    requestedPaymentStatus;

  if (requestedPaymentStatus === 'paid') {
    const paidTotal =
      enteredAmountCentavos > 0 ? enteredAmountCentavos : catalogTotalCentavos;
    totalCentavos = paidTotal;
    subtotalCentavos = Math.max(0, totalCentavos - rawFee);
    amountPaidCentavos = paidTotal;
    balanceDueCentavos = 0;
    finalPaymentStatus = 'paid';
  } else if (requestedPaymentStatus === 'partially_paid') {
    amountPaidCentavos = enteredAmountCentavos;
    const baseTotal =
      catalogTotalCentavos > 0
        ? catalogTotalCentavos
        : Math.max(enteredCustomTotalCentavos, amountPaidCentavos);
    totalCentavos = Math.max(baseTotal, amountPaidCentavos);
    subtotalCentavos = Math.max(0, totalCentavos - rawFee);
    balanceDueCentavos = Math.max(0, totalCentavos - amountPaidCentavos);
    finalPaymentStatus =
      totalCentavos > 0 &&
      amountPaidCentavos >= totalCentavos &&
      (catalogTotalCentavos > 0 || enteredCustomTotalCentavos > 0)
        ? 'paid'
        : 'partially_paid';
  } else {
    totalCentavos =
      enteredAmountCentavos > 0 ? enteredAmountCentavos : catalogTotalCentavos;
    subtotalCentavos = Math.max(0, totalCentavos - rawFee);
    amountPaidCentavos = 0;
    balanceDueCentavos = totalCentavos;
    finalPaymentStatus = 'unpaid';
  }

  // Upsert customer record only when an email address was provided
  let customerId: string | null = null;
  if (customerEmail) {
    const customerRow = await db
      .prepare('SELECT id FROM customers WHERE lower(email) = ?')
      .bind(customerEmail)
      .first<{ id: string }>();

    customerId = customerRow?.id ?? null;
    if (!customerId) {
      customerId = newId();
      await db
        .prepare(
          `INSERT INTO customers (id, name, email, phone, preferred_branch_id, address)
           VALUES (?, ?, ?, ?, ?, ?)`
        )
        .bind(
          customerId,
          customerName ||
            (fulfillmentType === 'walk_in' ? 'Walk-in Customer' : customerEmail),
          customerEmail,
          customerPhone || null,
          branchId,
          deliveryAddress
        )
        .run();
    }
  }

  const orderId = newId();
  const receiptNumber = await generateNextReceiptNumber(db);
  const nowIso = new Date().toISOString();

  const statements = [
    db
      .prepare(
        `INSERT INTO orders (
          id, receipt_number, branch_id, customer_id,
          customer_name, customer_email, customer_phone,
          recipient_name, recipient_phone, fulfillment_type,
          delivery_address, scheduled_date, scheduled_time_slot, card_message,
          order_status, payment_status, payment_method,
          subtotal_centavos, delivery_fee_centavos, total_centavos,
          amount_paid_centavos, balance_due_centavos, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?, ?, ?)`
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
        scheduledTimeSlot,
        cardMessage,
        finalPaymentStatus,
        paymentMethod,
        subtotalCentavos,
        rawFee,
        totalCentavos,
        amountPaidCentavos,
        balanceDueCentavos,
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
      .bind(
        newId(),
        orderId,
        fulfillmentType === 'walk_in'
          ? 'Walk-in studio order recorded.'
          : 'Studio order recorded.'
      ),
  ];

  if (
    amountPaidCentavos > 0 &&
    (finalPaymentStatus === 'paid' || finalPaymentStatus === 'partially_paid')
  ) {
    statements.push(
      db
        .prepare(
          `INSERT INTO payments (
            id, order_id, branch_id, payment_method, payment_kind,
            amount_centavos, reference_number, verification_status,
            verified_at, notes
          ) VALUES (?, ?, ?, ?, ?, ?, NULL, 'verified', ?, ?)`
        )
        .bind(
          newId(),
          orderId,
          branchId,
          paymentMethod ?? 'cash',
          finalPaymentStatus === 'paid' ? 'full' : 'partial',
          amountPaidCentavos,
          nowIso,
          'Recorded on order creation.'
        )
    );
  }

  await db.batch(statements);

  await writeAuditLog(db, {
    branchId,
    action: 'order_created',
    entityType: 'order',
    entityId: orderId,
    summary: customerName
      ? `Created order ${receiptNumber} for ${customerName}.`
      : `Created ${fulfillmentType === 'walk_in' ? 'walk-in ' : ''}order ${receiptNumber}.`,
  });

  const created = await db
    .prepare('SELECT * FROM orders WHERE id = ?')
    .bind(orderId)
    .first<DbOrderRow>();

  return jsonOk({ order: created ? mapOrderRow(created) : null }, 201);
};
