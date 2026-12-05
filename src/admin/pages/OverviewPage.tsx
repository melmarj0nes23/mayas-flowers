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
import { AdminRowAccordion } from '../components/AdminAccordion';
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
      label: 'Verified Sales',
      value: metrics ? formatPhp(metrics.totalSalesCentavos) : '₱0.00',
      subtext: 'Verified receipts in D1',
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
      label: 'Completed',
      value: metrics ? String(metrics.completedOrdersCount) : '0',
      subtext: 'Fulfilled across Batangas',
      icon: CheckCircle2,
      target: 'orders' as AdminSection,
    },
    {
      label: 'To Verify',
      value: metrics ? String(metrics.pendingPaymentsCount) : '0',
      subtext: 'GCash & bank slips awaiting review',
      icon: Receipt,
      target: 'payments' as AdminSection,
    },
  ];

  return (
    <div className="space-y-4">
      {error && (
        <div className="p-3 bg-[#FDF5F4] border border-[#E2B9B4] text-xs sm:text-sm text-[#8F4A43] flex flex-wrap items-center justify-between gap-3">
          <span>{error}</span>
          <button
            type="button"
            onClick={loadOverview}
            className="px-3 py-1 bg-white border border-[#E2B9B4] text-xs font-medium hover:bg-[#F7F4EF] shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Primary KPI Grid (2x2 on mobile/tablet, 4-col on xl) */}
      <section className="grid grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-3">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => onNavigateSection(card.target)}
              className="text-left bg-white border border-[#E9DED3] p-3.5 sm:p-4 hover:border-[#C9AFA3] transition-colors"
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-[10px] sm:text-[11px] uppercase tracking-[0.14em] text-[#6A5E56] truncate">
                  {card.label}
                </span>
                <Icon
                  className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#777C68] shrink-0"
                  strokeWidth={1.75}
                />
              </div>
              {loading ? (
                <div className="h-7 w-24 bg-[#E9DED3]/50 animate-pulse mb-1" />
              ) : (
                <p className="font-serif text-2xl sm:text-3xl text-[#493D36] tabular-nums leading-tight">
                  {card.value}
                </p>
              )}
              <p className="hidden sm:block text-[11px] text-[#6A5E56] mt-1 truncate">
                {card.subtext}
              </p>
            </button>
          );
        })}
      </section>

      {/* Secondary Studio Snapshot */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
        <div className="bg-white border border-[#E9DED3] p-3.5 sm:p-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] sm:text-[11px] uppercase tracking-[0.14em] text-[#6A5E56] mb-0.5">
              Recorded Expenses
            </p>
            {loading ? (
              <div className="h-7 w-28 bg-[#E9DED3]/50 animate-pulse" />
            ) : (
              <p className="font-serif text-xl sm:text-2xl text-[#493D36] tabular-nums">
                {formatPhp(metrics?.totalExpensesCentavos ?? 0)}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onNavigateSection('expenses')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#E9DED3] text-xs sm:text-sm text-[#493D36] hover:bg-[#F7F4EF] transition-colors whitespace-nowrap shrink-0"
          >
            <span>Expenses</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="bg-white border border-[#E9DED3] p-3.5 sm:p-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] sm:text-[11px] uppercase tracking-[0.14em] text-[#6A5E56] mb-0.5">
              Open Customer Inquiries
            </p>
            {loading ? (
              <div className="h-7 w-16 bg-[#E9DED3]/50 animate-pulse" />
            ) : (
              <p className="font-serif text-xl sm:text-2xl text-[#493D36] tabular-nums">
                {metrics?.openInquiriesCount ?? 0}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onNavigateSection('inquiries')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#E9DED3] text-xs sm:text-sm text-[#493D36] hover:bg-[#F7F4EF] transition-colors whitespace-nowrap shrink-0"
          >
            <MessageSquare className="w-3.5 h-3.5 text-[#777C68]" />
            <span>Inquiries</span>
          </button>
        </div>
      </section>

      {/* Recent Orders */}
      <section className="bg-white border border-[#E9DED3]">
        <div className="px-4 py-3 border-b border-[#E9DED3] flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <h2 className="font-serif text-xl text-[#493D36] leading-tight">
              Recent Orders
            </h2>
            <p className="text-xs text-[#6A5E56]">
              Latest queue across{' '}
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
              className="p-1.5 border border-[#E9DED3] text-[#6A5E56] hover:text-[#493D36] hover:bg-[#F7F4EF]"
              aria-label="Refresh overview"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigateSection('orders')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#493D36] text-white text-xs sm:text-sm font-medium hover:bg-[#3A302A] transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Orders</span>
            </button>
          </div>
        </div>

        {loading ? (
          <div className="p-4 space-y-2.5">
            {[1, 2, 3].map((row) => (
              <div key={row} className="h-10 bg-[#F7F4EF] animate-pulse" />
            ))}
          </div>
        ) : !data || data.recentOrders.length === 0 ? (
          <div className="px-5 py-10 text-center max-w-md mx-auto">
            <p className="font-serif text-xl text-[#493D36] mb-1.5">
              No orders recorded yet
            </p>
            <p className="text-xs sm:text-sm text-[#6A5E56] mb-4 leading-relaxed">
              Orders will appear here with receipt numbers, fulfillment dates,
              and verification balances.
            </p>
            <button
              type="button"
              onClick={() => onNavigateSection('orders')}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#493D36] text-white text-sm font-medium hover:bg-[#3A302A] transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Create First Order</span>
            </button>
          </div>
        ) : (
          <>
            {/* Mobile & Tablet Accordion List */}
            <div className="lg:hidden divide-y divide-[#E9DED3]">
              {data.recentOrders.map((order) => (
                <AdminRowAccordion
                  key={order.id}
                  header={
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold tabular-nums text-[#493D36]">
                          {order.receiptNumber}
                        </span>
                        <span className="text-xs font-medium tabular-nums text-[#493D36]">
                          {formatPhp(order.totalCentavos)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm text-[#493D36] truncate">
                          {order.customerName ||
                            (order.fulfillmentType === 'walk_in'
                              ? 'Walk-in Customer'
                              : 'Studio Customer')}
                        </span>
                        <span className="text-[11px] text-[#6A5E56] tabular-nums shrink-0">
                          {formatShortDate(order.scheduledDate)}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        <AdminStatusBadge value={order.orderStatus} />
                        <AdminStatusBadge value={order.paymentStatus} />
                      </div>
                    </div>
                  }
                >
                  <div className="flex items-center justify-between gap-2 text-[#493D36]">
                    <span>
                      {formatBranchLabel(order.branchId)} ·{' '}
                      {formatFulfillmentLabel(order.fulfillmentType)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onNavigateSection('orders')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#493D36] text-white text-xs font-medium hover:bg-[#3A302A]"
                    >
                      <span>Open Orders</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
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
                    <th className="py-2.5 px-3 font-medium">Customer</th>
                    <th className="py-2.5 px-3 font-medium">Branch</th>
                    <th className="py-2.5 px-3 font-medium">Scheduled</th>
                    <th className="py-2.5 px-3 font-medium">Order Status</th>
                    <th className="py-2.5 px-3 font-medium">Payment</th>
                    <th className="py-2.5 px-4 font-medium text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9DED3] text-xs sm:text-sm">
                  {data.recentOrders.map((order) => (
                    <tr
                      key={order.id}
                      onClick={() => onNavigateSection('orders')}
                      className="hover:bg-[#F7F4EF]/60 cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 px-4 font-medium tabular-nums text-[#493D36] whitespace-nowrap">
                        {order.receiptNumber}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="font-medium text-[#493D36] leading-tight">
                          {order.customerName ||
                            (order.fulfillmentType === 'walk_in'
                              ? 'Walk-in Customer'
                              : 'Studio Customer')}
                        </div>
                        <div className="text-[11px] text-[#6A5E56]">
                          {formatFulfillmentLabel(order.fulfillmentType)}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-[#6A5E56] whitespace-nowrap">
                        {formatBranchLabel(order.branchId)}
                      </td>
                      <td className="py-2.5 px-3 text-[#6A5E56] tabular-nums whitespace-nowrap">
                        {formatShortDate(order.scheduledDate)}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <AdminStatusBadge value={order.orderStatus} />
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <AdminStatusBadge value={order.paymentStatus} />
                      </td>
                      <td className="py-2.5 px-4 text-right font-medium tabular-nums text-[#493D36] whitespace-nowrap">
                        {formatPhp(order.totalCentavos)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
