import type { PaymentStatus } from '../../src/types/admin';
import type { D1Database } from './cloudflare';
import { computeOrderPaymentTotals } from './money';

export async function reconcileOrderPayments(
  db: D1Database,
  orderId: string
): Promise<void> {
  const order = await db
    .prepare(
      'SELECT id, total_centavos, payment_status FROM orders WHERE id = ?'
    )
    .bind(orderId)
    .first<{ id: string; total_centavos: number; payment_status: string }>();

  if (!order) return;

  const paymentsRes = await db
    .prepare(
      `SELECT amount_centavos, payment_kind, verification_status
       FROM payments
       WHERE order_id = ?`
    )
    .bind(orderId)
    .all<{
      amount_centavos: number;
      payment_kind: string;
      verification_status: string;
    }>();

  const rows = paymentsRes.results ?? [];
  let verifiedSum = 0;
  let hasPending = false;
  let verifiedCount = 0;
  let hasDepositVerified = false;

  for (const row of rows) {
    if (row.verification_status === 'verified') {
      verifiedSum += Number(row.amount_centavos);
      verifiedCount += 1;
      if (row.payment_kind === 'deposit') {
        hasDepositVerified = true;
      }
    } else if (row.verification_status === 'pending_verification') {
      hasPending = true;
    }
  }

  const computed = computeOrderPaymentTotals({
    totalCentavos: order.total_centavos,
    verifiedSumCentavos: verifiedSum,
    hasPendingVerification: hasPending,
    verifiedDepositOnly: hasDepositVerified && verifiedCount === 1,
    currentStatus: order.payment_status as PaymentStatus,
  });

  await db
    .prepare(
      `UPDATE orders SET
        amount_paid_centavos = ?,
        balance_due_centavos = ?,
        payment_status = ?,
        updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = ?`
    )
    .bind(
      computed.amountPaidCentavos,
      computed.balanceDueCentavos,
      computed.paymentStatus,
      orderId
    )
    .run();
}
