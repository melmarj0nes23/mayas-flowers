import type { PaymentStatus } from '../../src/types/admin';

export function sanitizeCentavos(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return null;
  }
  const rounded = Math.round(value);
  if (rounded < 0 || rounded > 500_000_000) {
    return null;
  }
  return rounded;
}

export function sanitizePositiveCentavos(value: unknown): number | null {
  const amount = sanitizeCentavos(value);
  if (amount === null || amount <= 0) {
    return null;
  }
  return amount;
}

export function computeOrderPaymentTotals(params: {
  totalCentavos: number;
  verifiedSumCentavos: number;
  hasPendingVerification: boolean;
  verifiedDepositOnly: boolean;
  currentStatus: PaymentStatus;
}): {
  amountPaidCentavos: number;
  balanceDueCentavos: number;
  paymentStatus: PaymentStatus;
} {
  if (
    params.currentStatus === 'refunded' ||
    params.currentStatus === 'voided'
  ) {
    return {
      amountPaidCentavos: Math.min(params.totalCentavos, params.verifiedSumCentavos),
      balanceDueCentavos: Math.max(0, params.totalCentavos - params.verifiedSumCentavos),
      paymentStatus: params.currentStatus,
    };
  }

  const amountPaidCentavos = Math.max(0, params.verifiedSumCentavos);
  const balanceDueCentavos = Math.max(0, params.totalCentavos - amountPaidCentavos);

  let paymentStatus: PaymentStatus = 'unpaid';
  if (params.totalCentavos > 0 && amountPaidCentavos >= params.totalCentavos) {
    paymentStatus = 'paid';
  } else if (amountPaidCentavos > 0) {
    paymentStatus = params.verifiedDepositOnly ? 'deposit_paid' : 'partially_paid';
  } else if (params.hasPendingVerification) {
    paymentStatus = 'pending_verification';
  }

  return {
    amountPaidCentavos,
    balanceDueCentavos,
    paymentStatus,
  };
}
