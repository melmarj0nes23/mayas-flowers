import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  CreditCard,
  MessageSquare,
  Plus,
  Receipt,
  RefreshCw,
} from 'lucide-react';
import type { AdminOverviewData, AdminSection } from '../../types/admin';
import type { BranchId } from '../../types/storefront';
import {
  adminApi,
  formatBranchLabel,
  formatFulfillmentLabel,
  formatPhp,
  formatShortDate,
} from '../api/adminClient';
import { AdminStatusBadge } from '../components/AdminStatusBadge';

interface OverviewPageProps {
  branchId: BranchId | 'all';
  onNavigateSection: (section: AdminSection) => void;
}

export function OverviewPage({
  branchId,
  onNavigateSection,
}: OverviewPageProps) {
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await adminApi.getOverview(branchId);
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load overview.');
    } finally {
      setLoading(false);
    }
  }, [branchId]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const metrics = data?.metrics;

  const kpiCards = [
    {
      label: 'Total Verified Sales',
      value: metrics ? formatPhp(metrics.totalSalesCentavos) : '₱0.00',
      subtext: 'Verified receipts recorded in D1',
      icon: CreditCard,
      target: 'payments' as AdminSection,
    },
    {
      label: 'Pending Orders',
      value: metrics ? String(metrics.pendingOrdersCount) : '0',
      subtext: 'Active studio & delivery queue',
      icon: Clock,
      target: 'orders' as AdminSection,
    },
    {
      label: 'Completed Orders',
      value: metrics ? String(metrics.completedOrdersCount) : '0',
      subtext: 'Fulfilled across Batangas',
      icon: CheckCircle2,
      target: 'orders' as AdminSection,
    },
    {
      label: 'Pending Verifications',
      value: metrics ? String(metrics.pendingPaymentsCount) : '0',
      subtext: 'GCash & bank slips awaiting review',
      icon: Receipt,
      target: 'payments' as AdminSection,
    },
  ];

  return (
    <div className="space-y-8">
      {error && (
        <div className="p-4 bg-[#FDF5F4] border border-[#E2B9B4] text-sm text-[#8F4A43] flex flex-wrap items-center justify-between gap-4">
          <span>{error}</span>
          <button
            type="button"
            onClick={loadOverview}
            className="px-3 py-1.5 bg-white border border-[#E2B9B4] text-xs font-medium hover:bg-[#F7F4EF] shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Primary KPI Grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => onNavigateSection(card.target)}
              className="text-left bg-white border border-[#E9DED3] p-6 hover:border-[#C9AFA3] transition-colors"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs uppercase tracking-[0.16em] text-[#6A5E56]">
                  {card.label}
                </span>
                <Icon className="w-4 h-4 text-[#777C68]" strokeWidth={1.75} />
              </div>
              {loading ? (
                <div className="h-9 w-28 bg-[#E9DED3]/50 animate-pulse mb-2" />
              ) : (
                <p className="font-serif text-3xl text-[#493D36] tabular-nums mb-1.5">
                  {card.value}
                </p>
              )}
              <p className="text-xs text-[#6A5E56]">{card.subtext}</p>
            </button>
          );
        })}
      </section>

      {/* Secondary Studio Snapshot */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white border border-[#E9DED3] p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.16em] text-[#6A5E56] mb-1">
              Recorded Expenses
            </p>
            {loading ? (
              <div className="h-8 w-32 bg-[#E9DED3]/50 animate-pulse" />
            ) : (
              <p className="font-serif text-2xl text-[#493D36] tabular-nums">
                {formatPhp(metrics?.totalExpensesCentavos ?? 0)}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onNavigateSection('expenses')}
            className="inline-flex items-center gap-2 px-4 py-2 border border-[#E9DED3] text-sm text-[#493D36] hover:bg-[#F7F4EF] transition-colors whitespace-nowrap shrink-0"
          >
            <span>Manage Expenses</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="bg-white border border-[#E9DED3] p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.16em] text-[#6A5E56] mb-1">
              Open Customer Inquiries
            </p>
            {loading ? (
              <div className="h-8 w-20 bg-[#E9DED3]/50 animate-pulse" />
            ) : (
              <p className="font-serif text-2xl text-[#493D36] tabular-nums">
                {metrics?.openInquiriesCount ?? 0}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onNavigateSection('inquiries')}
            className="inline-flex items-center gap-2 px-4 py-2 border border-[#E9DED3] text-sm text-[#493D36] hover:bg-[#F7F4EF] transition-colors whitespace-nowrap shrink-0"
          >
            <MessageSquare className="w-4 h-4 text-[#777C68]" />
            <span>Open Inquiries</span>
          </button>
        </div>
      </section>

      {/* Recent Orders */}
      <section className="bg-white border border-[#E9DED3]">
        <div className="px-6 py-4 border-b border-[#E9DED3] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-2xl text-[#493D36]">
              Recent Orders
            </h2>
            <p className="text-sm text-[#6A5E56]">
              Latest arrangements queued across{' '}
              {branchId === 'all'
                ? 'Calaca and Lemery'
                : `${formatBranchLabel(branchId)} branch`}
              .
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadOverview}
              className="p-2 border border-[#E9DED3] text-[#6A5E56] hover:text-[#493D36] hover:bg-[#F7F4EF]"
              aria-label="Refresh overview"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigateSection('orders')}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#493D36] text-white text-sm font-medium hover:bg-[#3A302A] transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>View &amp; Create Orders</span>
            </button>
          </div>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((row) => (
              <div
                key={row}
                className="h-12 bg-[#F7F4EF] animate-pulse"
              />
            ))}
          </div>
        ) : !data || data.recentOrders.length === 0 ? (
          <div className="px-6 py-14 text-center max-w-md mx-auto">
            <p className="font-serif text-2xl text-[#493D36] mb-2">
              No orders recorded yet
            </p>
            <p className="text-sm text-[#6A5E56] mb-6 leading-relaxed">
              When studio or customer orders arrive, they will appear here with
              receipt numbers, fulfillment dates, and verification balances.
            </p>
            <button
              type="button"
              onClick={() => onNavigateSection('orders')}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#493D36] text-white text-sm font-medium hover:bg-[#3A302A] transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Create First Order</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E9DED3] bg-[#F7F4EF]/60 text-[11px] uppercase tracking-[0.14em] text-[#6A5E56]">
                  <th className="py-3 px-6 font-medium">Receipt</th>
                  <th className="py-3 px-4 font-medium">Customer</th>
                  <th className="py-3 px-4 font-medium">Branch</th>
                  <th className="py-3 px-4 font-medium">Scheduled</th>
                  <th className="py-3 px-4 font-medium">Order Status</th>
                  <th className="py-3 px-4 font-medium">Payment</th>
                  <th className="py-3 px-6 font-medium text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9DED3] text-sm">
                {data.recentOrders.map((order) => (
                  <tr
                    key={order.id}
                    onClick={() => onNavigateSection('orders')}
                    className="hover:bg-[#F7F4EF]/60 cursor-pointer transition-colors"
                  >
                    <td className="py-3.5 px-6 font-medium tabular-nums text-[#493D36] whitespace-nowrap">
                      {order.receiptNumber}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-medium text-[#493D36]">
                        {order.customerName ||
                          (order.fulfillmentType === 'walk_in'
                            ? 'Walk-in Customer'
                            : 'Studio Customer')}
                      </div>
                      <div className="text-xs text-[#6A5E56]">
                        {formatFulfillmentLabel(order.fulfillmentType)}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-[#6A5E56] whitespace-nowrap">
                      {formatBranchLabel(order.branchId)}
                    </td>
                    <td className="py-3.5 px-4 text-[#6A5E56] tabular-nums whitespace-nowrap">
                      {formatShortDate(order.scheduledDate)}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <AdminStatusBadge value={order.orderStatus} />
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <AdminStatusBadge value={order.paymentStatus} />
                    </td>
                    <td className="py-3.5 px-6 text-right font-medium tabular-nums text-[#493D36] whitespace-nowrap">
                      {formatPhp(order.totalCentavos)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
