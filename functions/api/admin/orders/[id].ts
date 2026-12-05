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
  type D1Database,
  type PagesFunction,
} from '../../../lib/cloudflare';
import {
  mapOrderHistoryRow,
  mapOrderItemRow,
  mapOrderRow,
  mapPaymentRow,
  type DbOrderHistoryRow,
  type DbOrderItemRow,
  type DbOrderRow,
  type DbPaymentRow,
} from '../../../lib/mappers';
import { sanitizeCentavos } from '../../../lib/money';

const VALID_ORDER_STATUSES = new Set([
  'pending',
  'confirmed',
  'preparing',
  'ready',
  'out_for_delivery',
  'completed',
  'cancelled',
]);

const VALID_TIME_SLOTS = new Set([
  '8:00 AM - 12:00 PM',
  '1:00 PM - 4:00 PM',
]);

const VALID_PAYMENT_METHODS = new Set(['cash', 'gcash', 'bank_transfer']);

interface OrderItemInput {
  productId?: unknown;
  productNameSnapshot?: unknown;
  unitPriceCentavos?: unknown;
  quantity?: unknown;
}

interface PaymentUpdateInput {
  status?: unknown;
  amountCentavos?: unknown;
  method?: unknown;
  referenceNumber?: unknown;
  notes?: unknown;
}

async function loadHydratedOrder(db: D1Database, orderId: string) {
  const orderRow = await db
    .prepare('SELECT * FROM orders WHERE id = ?')
    .bind(orderId)
    .first<DbOrderRow>();
  if (!orderRow) return null;

  const [itemsRes, historyRes, paymentsRes] = await Promise.all([
    db
      .prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY created_at ASC')
      .bind(orderId)
      .all<DbOrderItemRow>(),
    db
      .prepare(
        'SELECT * FROM order_status_history WHERE order_id = ? ORDER BY created_at DESC'
      )
      .bind(orderId)
      .all<DbOrderHistoryRow>(),
    db
      .prepare('SELECT * FROM payments WHERE order_id = ? ORDER BY created_at DESC')
      .bind(orderId)
      .all<DbPaymentRow>(),
  ]);

  const order = mapOrderRow(orderRow);
  order.items = (itemsRes.results ?? []).map(mapOrderItemRow);
  order.history = (historyRes.results ?? []).map(mapOrderHistoryRow);
  order.payments = (paymentsRes.results ?? []).map(mapPaymentRow);
  return order;
}

export const onRequestGet: PagesFunction = async (context) => {
  const db = requireDb(context.env);
  if (!db) {
    return jsonError('D1 database binding DB is not configured.', 503, 'D1_MISSING');
  }
  const authError = await requireAdminAuth(context, db);
  if (authError) return authError;

  const orderId = context.params.id;
  if (!orderId) {
    return jsonError('Order ID is required.', 400);
  }

  const order = await loadHydratedOrder(db, orderId);
  if (!order) {
    return jsonError('Order not found.', 404, 'NOT_FOUND');
  }

  return jsonOk({ order });
};

export const onRequestPatch: PagesFunction = async (context) => {
  const db = requireDb(context.env);
  if (!db) {
    return jsonError('D1 database binding DB is not configured.', 503, 'D1_MISSING');
  }
  const authError = await requireAdminAuth(context, db);
  if (authError) return authError;

  const orderId = context.params.id;
  if (!orderId) {
    return jsonError('Order ID is required.', 400);
  }

  const existing = await db
    .prepare('SELECT * FROM orders WHERE id = ?')
    .bind(orderId)
    .first<DbOrderRow>();
  if (!existing) {
    return jsonError('Order not found.', 404, 'NOT_FOUND');
  }

  const body = await parseJsonBody<{
    orderStatus?: unknown;
    statusNote?: unknown;
    notes?: unknown;
    branchId?: unknown;
    fulfillmentType?: unknown;
    scheduledDate?: unknown;
    scheduledTimeSlot?: unknown;
    customerName?: unknown;
    customerEmail?: unknown;
    customerPhone?: unknown;
    recipientName?: unknown;
    recipientPhone?: unknown;
    deliveryAddress?: unknown;
    deliveryFeeCentavos?: unknown;
    totalCentavos?: unknown;
    cardMessage?: unknown;
    items?: unknown;
    paymentUpdate?: unknown;
  }>(context.request);

  if (!body) {
    return jsonError('Valid JSON request body is required.', 400);
  }

  const nextBranchId =
    body.branchId !== undefined && isValidBranchId(body.branchId)
      ? body.branchId
      : existing.branch_id;

  const nextFulfillmentType: 'delivery' | 'pickup' | 'walk_in' =
    body.fulfillmentType === 'pickup'
      ? 'pickup'
      : body.fulfillmentType === 'walk_in'
        ? 'walk_in'
        : body.fulfillmentType === 'delivery'
          ? 'delivery'
          : existing.fulfillment_type === 'pickup'
            ? 'pickup'
            : existing.fulfillment_type === 'walk_in'
              ? 'walk_in'
              : 'delivery';

  const nextCustomerName =
    body.customerName !== undefined
      ? cleanString(body.customerName, 160)
      : existing.customer_name;

  const nextCustomerEmail =
    body.customerEmail !== undefined
      ? cleanString(body.customerEmail, 200).toLowerCase()
      : existing.customer_email;

  if (body.customerEmail !== undefined && nextCustomerEmail && !isValidEmail(nextCustomerEmail)) {
    return jsonError('Customer email format is invalid.', 400);
  }

  const nextCustomerPhone =
    body.customerPhone !== undefined
      ? cleanString(body.customerPhone, 40)
      : existing.customer_phone;

  const nextRecipientName =
    body.recipientName !== undefined
      ? cleanString(body.recipientName, 160)
      : existing.recipient_name;

  const nextRecipientPhone =
    body.recipientPhone !== undefined
      ? cleanString(body.recipientPhone, 40)
      : existing.recipient_phone;

  const nextDeliveryAddress =
    nextFulfillmentType !== 'delivery'
      ? null
      : body.deliveryAddress !== undefined
        ? cleanNullableString(body.deliveryAddress, 400)
        : existing.delivery_address;

  const nextScheduledDate =
    body.scheduledDate !== undefined
      ? cleanString(body.scheduledDate, 40)
      : existing.scheduled_date;

  let nextScheduledTimeSlot: string | null = existing.scheduled_time_slot ?? null;
  if (nextFulfillmentType === 'walk_in') {
    nextScheduledTimeSlot = null;
  } else if (body.scheduledTimeSlot !== undefined) {
    const cleanedSlot = cleanString(body.scheduledTimeSlot, 40);
    nextScheduledTimeSlot = VALID_TIME_SLOTS.has(cleanedSlot) ? cleanedSlot : null;
  }

  const nextCardMessage =
    body.cardMessage !== undefined
      ? cleanNullableString(body.cardMessage, 600)
      : existing.card_message;

  const nextNotes =
    body.notes !== undefined
      ? cleanNullableString(body.notes, 800)
      : existing.notes;

  const nextStatus =
    typeof body.orderStatus === 'string' &&
    VALID_ORDER_STATUSES.has(body.orderStatus)
      ? body.orderStatus
      : existing.order_status;

  const statusNote = cleanNullableString(body.statusNote, 400);

  let nextDeliveryFee = existing.delivery_fee_centavos;
  if (nextFulfillmentType !== 'delivery') {
    nextDeliveryFee = 0;
  } else if (body.deliveryFeeCentavos !== undefined) {
    const parsedFee = sanitizeCentavos(body.deliveryFeeCentavos);
    if (parsedFee === null) {
      return jsonError('Invalid delivery fee centavos.', 400);
    }
    nextDeliveryFee = parsedFee;
  }

  let nextSubtotal = existing.subtotal_centavos;
  let nextTotal = existing.total_centavos;
  let replaceItems: Array<{
    productId: string | null;
    productNameSnapshot: string;
    unitPriceCentavos: number;
    quantity: number;
    lineTotalCentavos: number;
  }> | null = null;

  if (Array.isArray(body.items)) {
    replaceItems = [];
    for (const rawItem of body.items as OrderItemInput[]) {
      const productId = cleanNullableString(rawItem.productId, 120);
      const customName = cleanString(rawItem.productNameSnapshot, 180);
      if (!productId && !customName) continue;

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
        replaceItems.push({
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
        replaceItems.push({
          productId: null,
          productNameSnapshot: customName,
          unitPriceCentavos: customPrice,
          quantity: qty,
          lineTotalCentavos: customPrice * qty,
        });
      }
    }

    const itemsSum = replaceItems.reduce((s, item) => s + item.lineTotalCentavos, 0);
    if (body.totalCentavos !== undefined && body.totalCentavos !== null) {
      const parsedTotal = sanitizeCentavos(body.totalCentavos);
      if (parsedTotal === null) {
        return jsonError('Invalid order total.', 400);
      }
      nextTotal = parsedTotal;
      nextSubtotal = Math.max(0, nextTotal - nextDeliveryFee);
    } else if (itemsSum > 0) {
      nextSubtotal = itemsSum;
      nextTotal = itemsSum + nextDeliveryFee;
    } else {
      nextSubtotal = 0;
      nextTotal = nextDeliveryFee;
    }
  } else if (body.totalCentavos !== undefined && body.totalCentavos !== null) {
    const parsedTotal = sanitizeCentavos(body.totalCentavos);
    if (parsedTotal === null) {
      return jsonError('Invalid order total.', 400);
    }
    nextTotal = parsedTotal;
    nextSubtotal = Math.max(0, nextTotal - nextDeliveryFee);
  } else if (nextDeliveryFee !== existing.delivery_fee_centavos) {
    nextTotal = nextSubtotal + nextDeliveryFee;
  }

  // Handle payment state and optional direct payment update
  let nextAmountPaid = existing.amount_paid_centavos;
  let nextBalanceDue = Math.max(0, nextTotal - nextAmountPaid);
  let nextPaymentStatus = existing.payment_status;
  let nextPaymentMethod: string | null = existing.payment_method ?? null;

  const statements: ReturnType<D1Database['prepare']>[] = [];
  let auditDetails = `Updated order ${existing.receipt_number}.`;

  if (body.paymentUpdate && typeof body.paymentUpdate === 'object') {
    const pu = body.paymentUpdate as PaymentUpdateInput;
    const requestedStatus: 'paid' | 'partially_paid' | 'unpaid' =
      pu.status === 'paid'
        ? 'paid'
        : pu.status === 'partially_paid' || pu.status === 'partial'
          ? 'partially_paid'
          : 'unpaid';

    const requestedMethod: 'cash' | 'gcash' | 'bank_transfer' =
      typeof pu.method === 'string' && VALID_PAYMENT_METHODS.has(pu.method)
        ? (pu.method as 'cash' | 'gcash' | 'bank_transfer')
        : nextPaymentMethod === 'gcash' || nextPaymentMethod === 'bank_transfer'
          ? nextPaymentMethod
          : 'cash';

    const enteredAmount =
      pu.amountCentavos !== undefined && pu.amountCentavos !== null
        ? sanitizeCentavos(pu.amountCentavos)
        : 0;
    if (enteredAmount === null) {
      return jsonError('Invalid payment amount.', 400);
    }

    const refNumber = cleanNullableString(pu.referenceNumber, 120);
    const paymentNotes = cleanNullableString(pu.notes, 500);
    const nowIso = new Date().toISOString();

    nextPaymentMethod = requestedMethod;

    if (requestedStatus === 'unpaid') {
      statements.push(
        db
          .prepare(
            `UPDATE payments
             SET verification_status = 'rejected',
                 rejection_reason = 'Order marked unpaid from Order Details.',
                 updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
             WHERE order_id = ? AND verification_status IN ('verified', 'pending_verification')`
          )
          .bind(orderId)
      );
      nextAmountPaid = 0;
      nextBalanceDue = nextTotal;
      nextPaymentStatus = 'unpaid';
      auditDetails = `Marked order ${existing.receipt_number} payment as unpaid.`;
    } else if (requestedStatus === 'paid') {
      if (nextTotal === 0 && enteredAmount > 0) {
        nextTotal = enteredAmount;
        nextSubtotal = Math.max(0, nextTotal - nextDeliveryFee);
      }

      const remaining = Math.max(0, nextTotal - existing.amount_paid_centavos);
      const amountToRecord = enteredAmount > 0 ? enteredAmount : remaining;

      if (amountToRecord > 0) {
        statements.push(
          db
            .prepare(
              `INSERT INTO payments (
                id, order_id, branch_id, payment_method, payment_kind,
                amount_centavos, reference_number, verification_status,
                verified_at, notes
              ) VALUES (?, ?, ?, ?, ?, ?, ?, 'verified', ?, ?)`
            )
            .bind(
              newId(),
              orderId,
              nextBranchId,
              requestedMethod,
              existing.amount_paid_centavos > 0 ? 'balance' : 'full',
              amountToRecord,
              refNumber,
              nowIso,
              paymentNotes ?? 'Marked paid from Order Details.'
            )
        );
        nextAmountPaid = existing.amount_paid_centavos + amountToRecord;
        if (nextAmountPaid > nextTotal) {
          nextTotal = nextAmountPaid;
          nextSubtotal = Math.max(0, nextTotal - nextDeliveryFee);
        }
      } else {
        nextAmountPaid = Math.max(existing.amount_paid_centavos, nextTotal);
      }

      nextBalanceDue = 0;
      nextPaymentStatus = 'paid';
      auditDetails = `Updated payment for ${existing.receipt_number} to paid (${requestedMethod}).`;
    } else {
      // partially_paid
      if (enteredAmount > 0) {
        statements.push(
          db
            .prepare(
              `INSERT INTO payments (
                id, order_id, branch_id, payment_method, payment_kind,
                amount_centavos, reference_number, verification_status,
                verified_at, notes
              ) VALUES (?, ?, ?, ?, 'partial', ?, ?, 'verified', ?, ?)`
            )
            .bind(
              newId(),
              orderId,
              nextBranchId,
              requestedMethod,
              enteredAmount,
              refNumber,
              nowIso,
              paymentNotes ?? 'Partial payment recorded from Order Details.'
            )
        );
        nextAmountPaid = existing.amount_paid_centavos + enteredAmount;
        if (nextTotal < nextAmountPaid) {
          nextTotal = nextAmountPaid;
          nextSubtotal = Math.max(0, nextTotal - nextDeliveryFee);
        }
      }
      nextBalanceDue = Math.max(0, nextTotal - nextAmountPaid);
      nextPaymentStatus =
        nextTotal > 0 && nextAmountPaid >= nextTotal && enteredAmount > 0 && existing.total_centavos > 0
          ? 'paid'
          : 'partially_paid';
      auditDetails = `Updated payment for ${existing.receipt_number} (${nextPaymentStatus}, ${requestedMethod}).`;
    }
  } else if (nextTotal !== existing.total_centavos) {
    // Recalculate payment status when order total changed during edit
    nextBalanceDue = Math.max(0, nextTotal - nextAmountPaid);
    if (nextPaymentStatus !== 'refunded' && nextPaymentStatus !== 'voided') {
      if (nextTotal > 0 && nextAmountPaid >= nextTotal) {
        nextPaymentStatus = 'paid';
      } else if (nextAmountPaid > 0) {
        nextPaymentStatus = 'partially_paid';
      } else {
        nextPaymentStatus = 'unpaid';
      }
    }
  }

  statements.unshift(
    db
      .prepare(
        `UPDATE orders SET
          branch_id = ?,
          customer_name = ?,
          customer_email = ?,
          customer_phone = ?,
          recipient_name = ?,
          recipient_phone = ?,
          fulfillment_type = ?,
          delivery_address = ?,
          scheduled_date = ?,
          scheduled_time_slot = ?,
          card_message = ?,
          order_status = ?,
          payment_status = ?,
          payment_method = ?,
          subtotal_centavos = ?,
          delivery_fee_centavos = ?,
          total_centavos = ?,
          amount_paid_centavos = ?,
          balance_due_centavos = ?,
          notes = ?,
          updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
         WHERE id = ?`
      )
      .bind(
        nextBranchId,
        nextCustomerName,
        nextCustomerEmail,
        nextCustomerPhone,
        nextRecipientName,
        nextRecipientPhone,
        nextFulfillmentType,
        nextDeliveryAddress,
        nextScheduledDate,
        nextScheduledTimeSlot,
        nextCardMessage,
        nextStatus,
        nextPaymentStatus,
        nextPaymentMethod,
        nextSubtotal,
        nextDeliveryFee,
        nextTotal,
        nextAmountPaid,
        nextBalanceDue,
        nextNotes,
        orderId
      )
  );

  if (replaceItems !== null) {
    statements.push(
      db.prepare('DELETE FROM order_items WHERE order_id = ?').bind(orderId),
      ...replaceItems.map((item) =>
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
      )
    );
  }

  if (nextStatus !== existing.order_status) {
    statements.push(
      db
        .prepare(
          `INSERT INTO order_status_history (id, order_id, from_status, to_status, note)
           VALUES (?, ?, ?, ?, ?)`
        )
        .bind(
          newId(),
          orderId,
          existing.order_status,
          nextStatus,
          statusNote ?? `Status updated to ${nextStatus.replace(/_/g, ' ')}.`
        )
    );
    auditDetails = `Order ${existing.receipt_number} status ${existing.order_status} -> ${nextStatus}.`;
  }

  await db.batch(statements);

  await writeAuditLog(db, {
    branchId: nextBranchId,
    action: 'order_updated',
    entityType: 'order',
    entityId: orderId,
    summary: auditDetails,
  });

  const updated = await loadHydratedOrder(db, orderId);
  return jsonOk({ order: updated });
};

export const onRequestDelete: PagesFunction = async (context) => {
  const db = requireDb(context.env);
  if (!db) {
    return jsonError('D1 database binding DB is not configured.', 503, 'D1_MISSING');
  }
  const authError = await requireAdminAuth(context, db);
  if (authError) return authError;

  const orderId = context.params.id;
  if (!orderId) {
    return jsonError('Order ID is required.', 400);
  }

  const existing = await db
    .prepare('SELECT id, branch_id, receipt_number FROM orders WHERE id = ?')
    .bind(orderId)
    .first<{ id: string; branch_id: string; receipt_number: string }>();

  if (!existing) {
    return jsonError('Order not found.', 404, 'NOT_FOUND');
  }

  await db.prepare('DELETE FROM orders WHERE id = ?').bind(orderId).run();

  await writeAuditLog(db, {
    branchId: existing.branch_id,
    action: 'order_deleted',
    entityType: 'order',
    entityId: orderId,
    summary: `Deleted order ${existing.receipt_number}.`,
  });

  return jsonOk({ deletedId: orderId });
};
