import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Check, CreditCard, Plus, Search, X, XCircle } from 'lucide-react';
import type {
  AdminOrder,
  AdminPayment,
  PaymentKind,
  PaymentMethod,
} from '../../types/admin';
import type { BranchId } from '../../types/storefront';
import {
  adminApi,
  formatBranchLabel,
  formatPhp,
  formatShortDate,
  parsePesoInputToCentavos,
} from '../api/adminClient';
import { AdminRowAccordion } from '../components/AdminAccordion';
import { AdminStatusBadge } from '../components/AdminStatusBadge';
import { useAdminToast } from '../components/AdminToastContext';

interface PaymentsPageProps {
  branchId: BranchId | 'all';
  onOpenOrder?: (orderId: string) => void;
  onDataChanged?: () => void;
}

export function PaymentsPage({
  branchId,
  onOpenOrder,
  onDataChanged,
}: PaymentsPageProps) {
  const toast = useAdminToast();
  const [payments, setPayments] = useState<AdminPayment[]>([]);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Record Payment Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [orderId, setOrderId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('gcash');
  const [paymentKind, setPaymentKind] = useState<PaymentKind>('full');
  const [amountPesos, setAmountPesos] = useState('');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [verifyCashImmediately, setVerifyCashImmediately] = useState(true);

  // Reject Modal
  const [rejectTarget, setRejectTarget] = useState<AdminPayment | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  const loadPayments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [payRes, ordRes] = await Promise.all([
        adminApi.getPayments({ branchId, status: statusFilter }),
        adminApi.getOrders({ branchId }),
      ]);
      setPayments(payRes.payments);
      setOrders(ordRes.orders);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load payments.'
      );
    } finally {
      setLoading(false);
    }
  }, [branchId, statusFilter]);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  const filteredPayments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return payments;
    return payments.filter(
      (p) =>
        (p.receiptNumber ?? '').toLowerCase().includes(q) ||
        (p.customerName ?? '').toLowerCase().includes(q) ||
        (p.referenceNumber ?? '').toLowerCase().includes(q)
    );
  }, [payments, searchQuery]);

  const openRecordModal = () => {
    setFormError(null);
    const unpaidOrder =
      orders.find((o) => o.balanceDueCentavos > 0) ?? orders[0];
    setOrderId(unpaidOrder?.id ?? '');
    setAmountPesos(
      unpaidOrder
        ? (Math.max(unpaidOrder.balanceDueCentavos, 0) / 100)
            .toFixed(2)
            .replace(/\.00$/, '')
        : ''
    );
    setPaymentMethod('gcash');
    setPaymentKind('full');
    setReferenceNumber('');
    setNotes('');
    setVerifyCashImmediately(true);
    setModalOpen(true);
  };

  const handleRecordPayment = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const amountCentavos = parsePesoInputToCentavos(amountPesos);
    if (!orderId || amountCentavos <= 0) {
      setFormError('Select an order and enter a positive payment amount.');
      return;
    }
    if (paymentMethod !== 'cash' && !referenceNumber.trim()) {
      setFormError(
        'Reference number is required for GCash and Bank Transfer payments.'
      );
      return;
    }

    setSaving(true);
    try {
      await adminApi.recordPayment({
        orderId,
        paymentMethod,
        paymentKind,
        amountCentavos,
        referenceNumber: referenceNumber.trim(),
        notes: notes.trim(),
        verifyCashImmediately:
          paymentMethod === 'cash' && verifyCashImmediately,
      });
      setModalOpen(false);
      toast.success('Payment recorded');
      await loadPayments();
      onDataChanged?.();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to record payment.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleVerify = async (paymentId: string) => {
    try {
      await adminApi.verifyPayment(paymentId, 'verified');
      toast.success('Payment verified');
      await loadPayments();
      onDataChanged?.();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to verify payment.'
      );
    }
  };

  const handleConfirmReject = async (e: FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    try {
      await adminApi.verifyPayment(
        rejectTarget.id,
        'rejected',
        rejectionReason.trim() || 'Reference could not be matched.'
      );
      setRejectTarget(null);
      setRejectionReason('');
      toast.info('Payment marked rejected');
      await loadPayments();
      onDataChanged?.();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to reject payment.'
      );
    }
  };

  return (
    <div className="space-y-4">
      {error && (
        <div className="p-3 bg-[#FDF5F4] border border-[#E2B9B4] text-xs sm:text-sm text-[#8F4A43]">
          {error}
        </div>
      )}

      <div className="bg-white border border-[#E9DED3] p-3 space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <div className="relative flex-1 min-w-0 sm:max-w-xs">
            <Search className="w-4 h-4 text-[#6A5E56] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search receipt #, customer, ref #..."
              className="w-full pl-9 pr-3 py-1.5 bg-[#F7F4EF] border border-[#E9DED3] text-sm text-[#493D36] focus:outline-none focus:border-[#777C68]"
            />
          </div>

          <button
            type="button"
            onClick={openRecordModal}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-[#493D36] text-white text-xs sm:text-sm font-medium hover:bg-[#3A302A] shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Record Payment</span>
          </button>
        </div>

        {/* Mobile: Verification Status Dropdown */}
        <div className="sm:hidden pt-2 border-t border-[#E9DED3]/70">
          <select
            aria-label="Filter payments by verification status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-3 py-1.5 bg-[#F7F4EF] border border-[#E9DED3] text-sm text-[#493D36] focus:outline-none focus:border-[#777C68]"
          >
            <option value="all">All Slips</option>
            <option value="pending_verification">Pending Review</option>
            <option value="verified">Verified</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>

        {/* Tablet & Desktop: Quick Filter Pills */}
        <div className="hidden sm:flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#E9DED3]/70">
          {(
            [
              { id: 'all', label: 'All Slips' },
              { id: 'pending_verification', label: 'Pending Review' },
              { id: 'verified', label: 'Verified' },
              { id: 'rejected', label: 'Rejected' },
            ] as const
          ).map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => setStatusFilter(pill.id)}
              className={`px-2.5 py-1 text-[11px] uppercase tracking-[0.1em] border transition-colors ${
                statusFilter === pill.id
                  ? 'bg-[#493D36] text-[#F7F4EF] border-[#493D36]'
                  : 'bg-[#F7F4EF]/60 text-[#6A5E56] border-[#E9DED3] hover:border-[#493D36] hover:text-[#493D36]'
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white border border-[#E9DED3]">
        {loading ? (
          <div className="p-4 space-y-2.5">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-10 bg-[#F7F4EF] animate-pulse" />
            ))}
          </div>
        ) : filteredPayments.length === 0 ? (
          <div className="px-5 py-12 text-center max-w-md mx-auto">
            <CreditCard className="w-7 h-7 text-[#C9AFA3] mx-auto mb-2.5" />
            <p className="font-serif text-xl text-[#493D36] mb-1.5">
              No payments logged yet
            </p>
            <p className="text-xs sm:text-sm text-[#6A5E56] mb-5">
              Record GCash, bank transfer, or branch cash payments here and
              verify them against studio receipts.
            </p>
            <button
              type="button"
              onClick={openRecordModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#493D36] text-white text-sm font-medium hover:bg-[#3A302A]"
            >
              <Plus className="w-4 h-4" />
              <span>Record Payment</span>
            </button>
          </div>
        ) : (
          <>
            {/* Mobile & Tablet Accordion Rows */}
            <div className="lg:hidden divide-y divide-[#E9DED3]">
              {filteredPayments.map((payment) => (
                <AdminRowAccordion
                  key={payment.id}
                  header={
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold tabular-nums text-[#493D36]">
                          {payment.receiptNumber ?? payment.orderId.slice(0, 8)}
                        </span>
                        <span className="text-xs font-medium tabular-nums text-[#493D36]">
                          {formatPhp(payment.amountCentavos)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs text-[#6A5E56] truncate capitalize">
                          {payment.paymentMethod.replace('_', ' ')} ·{' '}
                          {payment.paymentKind}
                        </span>
                        <AdminStatusBadge value={payment.verificationStatus} />
                      </div>
                    </div>
                  }
                >
                  <div className="grid grid-cols-2 gap-2 text-[#493D36]">
                    <div>
                      <span className="text-[10px] uppercase tracking-[0.12em] text-[#6A5E56] block">
                        Customer / Date
                      </span>
                      <span>
                        {payment.customerName ||
                          formatShortDate(payment.createdAt)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase tracking-[0.12em] text-[#6A5E56] block">
                        Branch
                      </span>
                      <span>{formatBranchLabel(payment.branchId)}</span>
                    </div>
                    <div className="col-span-2">
                      <span className="text-[10px] uppercase tracking-[0.12em] text-[#6A5E56] block">
                        Reference No.
                      </span>
                      <span className="tabular-nums">
                        {payment.referenceNumber || '—'}
                      </span>
                    </div>
                  </div>
                  {payment.rejectionReason && (
                    <p className="text-[#8F4A43]">{payment.rejectionReason}</p>
                  )}
                  <div className="flex items-center gap-2 pt-1">
                    {payment.verificationStatus !== 'verified' && (
                      <button
                        type="button"
                        onClick={() => handleVerify(payment.id)}
                        className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 bg-[#777C68] text-white text-xs font-medium"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Verify</span>
                      </button>
                    )}
                    {payment.verificationStatus !== 'rejected' && (
                      <button
                        type="button"
                        onClick={() => {
                          setRejectTarget(payment);
                          setRejectionReason('');
                        }}
                        className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 bg-white border border-[#E9DED3] text-[#8F4A43] text-xs font-medium"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    )}
                  </div>
                </AdminRowAccordion>
              ))}
            </div>

            {/* Desktop Compact Table */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E9DED3] bg-[#F7F4EF]/60 text-[10px] uppercase tracking-[0.14em] text-[#6A5E56]">
                    <th className="py-2.5 px-4 font-medium">Receipt</th>
                    <th className="py-2.5 px-3 font-medium">Method &amp; Kind</th>
                    <th className="py-2.5 px-3 font-medium">Reference No.</th>
                    <th className="py-2.5 px-3 font-medium">Branch</th>
                    <th className="py-2.5 px-3 font-medium">Status</th>
                    <th className="py-2.5 px-3 font-medium text-right">Amount</th>
                    <th className="py-2.5 px-4 font-medium text-right">Verification</th>
                  </tr>
                </thead>
                  <tbody className="divide-y divide-[#E9DED3] text-xs sm:text-sm">
                  {filteredPayments.map((payment) => (
                    <tr key={payment.id} className="hover:bg-[#F7F4EF]/40">
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <div className="font-medium tabular-nums text-[#493D36]">
                          {payment.receiptNumber ?? payment.orderId.slice(0, 8)}
                        </div>
                        <div className="text-[11px] text-[#6A5E56]">
                          {payment.customerName ||
                            formatShortDate(payment.createdAt)}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 capitalize text-[#493D36] whitespace-nowrap">
                        <div>{payment.paymentMethod.replace('_', ' ')}</div>
                        <div className="text-[11px] text-[#6A5E56]">
                          {payment.paymentKind}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 tabular-nums text-[#6A5E56] whitespace-nowrap">
                        {payment.referenceNumber || '—'}
                      </td>
                      <td className="py-2.5 px-3 text-[#6A5E56] whitespace-nowrap">
                        {formatBranchLabel(payment.branchId)}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <AdminStatusBadge value={payment.verificationStatus} />
                        {payment.rejectionReason && (
                          <p className="text-[11px] text-[#8F4A43] mt-0.5 whitespace-normal max-w-[180px]">
                            {payment.rejectionReason}
                          </p>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-medium tabular-nums whitespace-nowrap">
                        {formatPhp(payment.amountCentavos)}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {payment.verificationStatus !== 'verified' && (
                            <button
                              type="button"
                              onClick={() => handleVerify(payment.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#777C68] text-white text-xs font-medium hover:bg-[#656A57]"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Verify</span>
                            </button>
                          )}
                          {payment.verificationStatus !== 'rejected' && (
                            <button
                              type="button"
                              onClick={() => {
                                setRejectTarget(payment);
                                setRejectionReason('');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#E9DED3] text-[#8F4A43] text-xs font-medium hover:bg-[#FDF5F4]"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Reject</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Record Payment Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
          <div
            className="fixed inset-0 bg-[#493D36]/40"
            onClick={() => setModalOpen(false)}
          />
          <div className="relative bg-white border border-[#E9DED3] w-full max-w-lg max-h-[92dvh] overflow-y-auto p-4 sm:p-6 z-10">
            <div className="flex items-center justify-between border-b border-[#E9DED3] pb-3 mb-4">
              <h2 className="font-serif text-xl sm:text-2xl text-[#493D36]">
                Record Order Payment
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-[#6A5E56] hover:text-[#493D36]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="mb-4 p-3 bg-[#FDF5F4] border border-[#E2B9B4] text-sm text-[#8F4A43]">
                {formError}
              </div>
            )}

            <form onSubmit={handleRecordPayment} className="space-y-4 text-sm">
              <div>
                <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                  Order *
                </label>
                {orders.length === 0 ? (
                  <p className="text-xs text-[#8F4A43]">
                    Create an order before recording a payment.
                  </p>
                ) : (
                  <select
                    value={orderId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setOrderId(nextId);
                      const chosen = orders.find((o) => o.id === nextId);
                      if (chosen) {
                        setAmountPesos(
                          (chosen.balanceDueCentavos / 100)
                            .toFixed(2)
                            .replace(/\.00$/, '')
                        );
                      }
                    }}
                    className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                  >
                    {orders.map((ord) => (
                      <option key={ord.id} value={ord.id}>
                        {ord.receiptNumber} ·{' '}
                        {ord.customerName ||
                          (ord.fulfillmentType === 'walk_in'
                            ? 'Walk-in Customer'
                            : 'Studio Customer')}{' '}
                        (Due: {formatPhp(ord.balanceDueCentavos)})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                    Method
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) =>
                      setPaymentMethod(e.target.value as PaymentMethod)
                    }
                    className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                  >
                    <option value="gcash">GCash</option>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="cash">Branch Cash</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                    Payment Type
                  </label>
                  <select
                    value={paymentKind}
                    onChange={(e) =>
                      setPaymentKind(e.target.value as PaymentKind)
                    }
                    className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                  >
                    <option value="full">Full Payment</option>
                    <option value="deposit">Deposit</option>
                    <option value="partial">Partial</option>
                    <option value="balance">Remaining Balance</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56]">
                      Amount (₱) *
                    </label>
                    {(() => {
                      const chosen = orders.find((o) => o.id === orderId);
                      if (!chosen || chosen.balanceDueCentavos <= 0) return null;
                      const full = (chosen.balanceDueCentavos / 100)
                        .toFixed(2)
                        .replace(/\.00$/, '');
                      const half = (Math.round(chosen.balanceDueCentavos / 2) / 100)
                        .toFixed(2)
                        .replace(/\.00$/, '');
                      return (
                        <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.08em]">
                          <button
                            type="button"
                            onClick={() => {
                              setAmountPesos(half);
                              setPaymentKind('partial');
                            }}
                            className="text-[#777C68] hover:text-[#493D36] underline"
                          >
                            50%
                          </button>
                          <span className="text-[#E9DED3]">·</span>
                          <button
                            type="button"
                            onClick={() => {
                              setAmountPesos(full);
                              setPaymentKind('full');
                            }}
                            className="text-[#777C68] hover:text-[#493D36] underline"
                          >
                            Full
                          </button>
                        </div>
                      );
                    })()}
                  </div>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    required
                    value={amountPesos}
                    onChange={(e) => setAmountPesos(e.target.value)}
                    className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                    Reference No. {paymentMethod !== 'cash' ? '*' : ''}
                  </label>
                  <input
                    type="text"
                    required={paymentMethod !== 'cash'}
                    value={referenceNumber}
                    onChange={(e) => setReferenceNumber(e.target.value)}
                    placeholder="GCash / Bank ref"
                    className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                  />
                </div>
              </div>

              {paymentMethod === 'cash' && (
                <label className="inline-flex items-center gap-2 text-xs text-[#493D36]">
                  <input
                    type="checkbox"
                    checked={verifyCashImmediately}
                    onChange={(e) => setVerifyCashImmediately(e.target.checked)}
                  />
                  <span>Mark counter cash payment as verified immediately</span>
                </label>
              )}

              <div>
                <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                  Notes
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="w-full sm:w-auto px-4 py-2.5 border border-[#E9DED3] text-[#493D36]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || orders.length === 0}
                  className="w-full sm:w-auto px-5 py-2.5 bg-[#493D36] text-white font-medium hover:bg-[#3A302A] disabled:opacity-60"
                >
                  {saving ? 'Recording...' : 'Record Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#493D36]/40"
            onClick={() => setRejectTarget(null)}
          />
          <div className="relative bg-white border border-[#E9DED3] w-full max-w-md max-h-[90dvh] overflow-y-auto p-6 z-10">
            <h3 className="font-serif text-2xl text-[#493D36] mb-2">
              Reject Payment
            </h3>
            <p className="text-sm text-[#6A5E56] mb-4">
              Provide a reason for rejecting this{' '}
              {formatPhp(rejectTarget.amountCentavos)} payment entry.
            </p>
            <form onSubmit={handleConfirmReject} className="space-y-4 text-sm">
              <input
                type="text"
                required
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="e.g., Reference number not found in GCash statement"
                className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
              />
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setRejectTarget(null)}
                  className="px-4 py-2 border border-[#E9DED3]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#8F4A43] text-white font-medium"
                >
                  Confirm Rejection
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
