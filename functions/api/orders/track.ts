import {
  cleanString,
  jsonError,
  jsonOk,
  requireDb,
  type PagesFunction,
} from '../../lib/cloudflare';
import {
  type DbBranchRow,
  type DbOrderHistoryRow,
  type DbOrderItemRow,
  type DbOrderRow,
} from '../../lib/mappers';
import { DEFAULT_EMAIL_BRANCHES } from '../../lib/resend';

const FULL_RECEIPT_PATTERN = /^[A-Z0-9-]{3,40}$/;
const SHORT_NUMBER_PATTERN = /^\d{1,6}$/;
const YEAR_SEQ_PATTERN = /^(?:MFS[-\s]?)?(\d{4})[-\s]?(\d{1,6})$/;

type TrackedOrderRow = Pick<
  DbOrderRow,
  | 'id'
  | 'receipt_number'
  | 'branch_id'
  | 'customer_name'
  | 'recipient_name'
  | 'fulfillment_type'
  | 'scheduled_date'
  | 'scheduled_time_slot'
  | 'order_status'
  | 'payment_status'
  | 'subtotal_centavos'
  | 'delivery_fee_centavos'
  | 'total_centavos'
  | 'amount_paid_centavos'
  | 'balance_due_centavos'
  | 'created_at'
  | 'updated_at'
>;

function extractFirstName(fullName: string | null | undefined): string {
  const cleaned = (fullName ?? '').trim();
  if (!cleaned) return 'Guest';
  return cleaned.split(/\s+/)[0].slice(0, 40);
}

const ORDER_SELECT_COLUMNS = `
  id, receipt_number, branch_id, customer_name, recipient_name,
  fulfillment_type, scheduled_date, scheduled_time_slot, order_status, payment_status,
  subtotal_centavos, delivery_fee_centavos, total_centavos,
  amount_paid_centavos, balance_due_centavos, created_at, updated_at
`;

export const onRequestGet: PagesFunction = async (context) => {
  const db = requireDb(context.env);
  if (!db) {
    return jsonError(
      'Order tracking service is temporarily unavailable.',
      503,
      'D1_MISSING'
    );
  }

  const url = new URL(context.request.url);
  const rawReceipt = cleanString(url.searchParams.get('receipt') ?? '', 40)
    .toUpperCase()
    .replace(/^#+/, '')
    .trim();

  if (!rawReceipt) {
    return jsonError(
      'Please enter your order or receipt number (for example, 1, 000001, or MFS-2026-000001).',
      400,
      'INVALID_RECEIPT'
    );
  }

  let orderRow: TrackedOrderRow | null = null;

  if (SHORT_NUMBER_PATTERN.test(rawReceipt)) {
    const seqNum = Number.parseInt(rawReceipt, 10);
    if (!Number.isFinite(seqNum) || seqNum <= 0) {
      return jsonError(
        'Please enter a valid order number (for example, 1 or 000001).',
        400,
        'INVALID_RECEIPT'
      );
    }
    const paddedSeq = String(seqNum).padStart(6, '0');
    orderRow = await db
      .prepare(
        `SELECT ${ORDER_SELECT_COLUMNS}
         FROM orders
         WHERE UPPER(receipt_number) LIKE ?
         ORDER BY created_at DESC
         LIMIT 1`
      )
      .bind(`MFS-____-${paddedSeq}`)
      .first<TrackedOrderRow>();
  } else {
    const yearSeqMatch = rawReceipt.match(YEAR_SEQ_PATTERN);
    const normalizedExact = yearSeqMatch
      ? `MFS-${yearSeqMatch[1]}-${String(
          Number.parseInt(yearSeqMatch[2], 10)
        ).padStart(6, '0')}`
      : rawReceipt;

    if (!FULL_RECEIPT_PATTERN.test(normalizedExact)) {
      return jsonError(
        'Please enter a valid order or receipt number (for example, 1, 000001, or MFS-2026-000001).',
        400,
        'INVALID_RECEIPT'
      );
    }

    orderRow = await db
      .prepare(
        `SELECT ${ORDER_SELECT_COLUMNS}
         FROM orders
         WHERE UPPER(receipt_number) = ?
         LIMIT 1`
      )
      .bind(normalizedExact)
      .first<TrackedOrderRow>();
  }

  if (!orderRow) {
    return jsonError(
      'No order matched that number. Please double-check your receipt or contact our Batangas studio.',
      404,
      'NOT_FOUND'
    );
  }

  const [itemsRes, historyRes, branchRow] = await Promise.all([
    db
      .prepare(
        `SELECT id, product_name_snapshot, unit_price_centavos, quantity, line_total_centavos
         FROM order_items
         WHERE order_id = ?
         ORDER BY created_at ASC`
      )
      .bind(orderRow.id)
      .all<
        Pick<
          DbOrderItemRow,
          | 'id'
          | 'product_name_snapshot'
          | 'unit_price_centavos'
          | 'quantity'
          | 'line_total_centavos'
        >
      >(),
    db
      .prepare(
        `SELECT id, to_status, note, created_at
         FROM order_status_history
         WHERE order_id = ?
         ORDER BY created_at ASC`
      )
      .bind(orderRow.id)
      .all<Pick<DbOrderHistoryRow, 'id' | 'to_status' | 'note' | 'created_at'>>(),
    db
      .prepare('SELECT id, name, address, hours, phone FROM branches WHERE id = ?')
      .bind(orderRow.branch_id)
      .first<Pick<DbBranchRow, 'id' | 'name' | 'address' | 'hours' | 'phone'>>(),
  ]);

  const branchKey = orderRow.branch_id === 'lemery' ? 'lemery' : 'calaca';
  const fallbackBranch = DEFAULT_EMAIL_BRANCHES[branchKey];

  return jsonOk({
    order: {
      receiptNumber: orderRow.receipt_number,
      branch: {
        id: branchKey,
        name: branchRow?.name || fallbackBranch.name,
        address: branchRow?.address || fallbackBranch.address,
        hours: branchRow?.hours || fallbackBranch.hours,
        phone: branchRow?.phone || fallbackBranch.phone,
      },
      customerFirstName: extractFirstName(orderRow.customer_name),
      recipientFirstName: extractFirstName(orderRow.recipient_name),
      fulfillmentType:
        orderRow.fulfillment_type === 'pickup'
          ? 'pickup'
          : orderRow.fulfillment_type === 'walk_in'
            ? 'walk_in'
            : 'delivery',
      scheduledDate: orderRow.scheduled_date,
      scheduledTimeSlot: orderRow.scheduled_time_slot ?? null,
      orderStatus: orderRow.order_status,
      paymentStatus: orderRow.payment_status,
      subtotalCentavos: orderRow.subtotal_centavos,
      deliveryFeeCentavos: orderRow.delivery_fee_centavos,
      totalCentavos: orderRow.total_centavos,
      amountPaidCentavos: orderRow.amount_paid_centavos,
      balanceDueCentavos: orderRow.balance_due_centavos,
      createdAt: orderRow.created_at,
      updatedAt: orderRow.updated_at,
      items: (itemsRes.results ?? []).map((item) => ({
        id: item.id,
        name: item.product_name_snapshot,
        unitPriceCentavos: item.unit_price_centavos,
        quantity: item.quantity,
        lineTotalCentavos: item.line_total_centavos,
      })),
      history: (historyRes.results ?? []).map((entry) => ({
        id: entry.id,
        status: entry.to_status,
        note: entry.note,
        createdAt: entry.created_at,
      })),
    },
  });
};
