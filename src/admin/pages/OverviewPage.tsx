import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  CreditCard,
  MessageSquare,
  Plus,
  Receipt,
  RefreshCw,
} from 'lucide-react';
import type { AdminOrder, AdminOverviewData, AdminSection } from '../../types/admin';
import type { BranchId } from '../../types/storefront';
import { getManilaScheduleInfo } from '../../utils/studioSchedule';
import {
  adminApi,
  formatBranchLabel,
  formatFulfillmentLabel,
  formatPhp,
  formatShortDate,
} from '../api/adminClient';
import { AdminRowAccordion } from '../components/AdminAccordion';
import { AdminStatusBadge } from '../components/AdminStatusBadge';
import { useAdminToast } from '../components/AdminToastContext';
import { getNextOrderAction } from '../utils/orderStatusFlow';

interface OverviewPageProps {
  branchId: BranchId | 'all';
  onNavigateSection: (section: AdminSection) => void;
  onOpenOrder: (orderId: string) => void;
  onDataChanged?: () => void;
}

function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + days));
  return dt.toISOString().slice(0, 10);
}

export function OverviewPage({
  branchId,
  onNavigateSection,
  onOpenOrder,
  onDataChanged,
}: OverviewPageProps) {
  const toast = useAdminToast();
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [dispatchOrders, setDispatchOrders] = useState<AdminOrder[]>([]);
  const [advancingId, setAdvancingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [result, ordersRes] = await Promise.all([
        adminApi.getOverview(branchId),
        adminApi.getOrders({ branchId }),
      ]);
      setData(result);
      setDispatchOrders(ordersRes.orders);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load overview.');
    } finally {
      setLoading(false);
    }
  }, [branchId]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const todayManila = getManilaScheduleInfo().todayDateStr;
  const tomorrowManila = addDays(todayManila, 1);

  const dueSummary = useMemo(() => {
    let dueToday = 0;
    let tomorrow = 0;
    let overdue = 0;
    let outstandingCentavos = 0;

    for (const o of dispatchOrders) {
      if (o.orderStatus === 'completed' || o.orderStatus === 'cancelled') {
        continue;
      }
      outstandingCentavos += Math.max(0, o.balanceDueCentavos || 0);
      if (o.scheduledDate < todayManila) overdue += 1;
      else if (o.scheduledDate === todayManila) dueToday += 1;
      else if (o.scheduledDate === tomorrowManila) tomorrow += 1;
    }

    return { dueToday, tomorrow, overdue, outstandingCentavos };
  }, [dispatchOrders, todayManila, tomorrowManila]);

  const dueQueue = useMemo(() => {
    return dispatchOrders
      .filter(
        (o) =>
          o.orderStatus !== 'completed' &&
          o.orderStatus !== 'cancelled' &&
          o.scheduledDate <= tomorrowManila
      )
      .sort((a, b) => {
        if (a.scheduledDate !== b.scheduledDate) {
          return a.scheduledDate.localeCompare(b.scheduledDate);
        }
        return (a.scheduledTimeSlot ?? '9').localeCompare(b.scheduledTimeSlot ?? '9');
      })
      .slice(0, 8);
  }, [dispatchOrders, tomorrowManila]);

  const handleQuickAdvance = async (order: AdminOrder) => {
    const next = getNextOrderAction(order.orderStatus, order.fulfillmentType);
    if (!next) return;
    setAdvancingId(order.id);
    try {
      await adminApi.updateOrder(order.id, {
        orderStatus: next.nextStatus,
        statusNote: `Quick action: ${next.label}`,
      });
      toast.success(`${order.receiptNumber} → ${next.label}`);
      await loadOverview();
      onDataChanged?.();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Unable to update order status.'
      );
    } finally {
      setAdvancingId(null);
    }
  };

  const metrics = data?.metrics;

  const pendingSubtext =
    dueSummary.overdue > 0
      ? `${dueSummary.overdue} overdue · ${dueSummary.dueToday} today`
      : `${dueSummary.dueToday} today · ${dueSummary.tomorrow} tomorrow`;

  const kpiCards = [
    {
      label: 'Verified Sales',
      value: metrics ? formatPhp(metrics.totalSalesCentavos) : '₱0.00',
      subtext:
        dueSummary.outstandingCentavos > 0
          ? `Due: ${formatPhp(dueSummary.outstandingCentavos)}`
          : 'All orders settled',
      icon: CreditCard,
      target: 'payments' as AdminSection,
    },
    {
      label: 'Pending Orders',
      value: metrics ? String(metrics.pendingOrdersCount) : '0',
      subtext: pendingSubtext,
      icon: Clock,
      target: 'orders' as AdminSection,
    },
    {
      label: 'Completed',
      value: metrics ? String(metrics.completedOrdersCount) : '0',
      subtext: 'Fulfilled orders',
      icon: CheckCircle2,
      target: 'orders' as AdminSection,
    },
    {
      label: 'To Verify',
      value: metrics ? String(metrics.pendingPaymentsCount) : '0',
      subtext: 'Pending slips',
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
              <p className="text-[11px] text-[#6A5E56] mt-1 truncate">
                {card.subtext}
              </p>
            </button>
          );
        })}
      </section>

      {/* Secondary Studio Snapshot */}
      <section className="grid grid-cols-2 gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={() => onNavigateSection('expenses')}
          className="text-left bg-white border border-[#E9DED3] p-3.5 sm:p-4 hover:border-[#C9AFA3] transition-colors"
        >
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="text-[10px] sm:text-[11px] uppercase tracking-[0.14em] text-[#6A5E56] truncate">
              Expenses
            </span>
            <Receipt
              className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#777C68] shrink-0"
              strokeWidth={1.75}
            />
          </div>
          {loading ? (
            <div className="h-7 w-24 bg-[#E9DED3]/50 animate-pulse mb-1" />
          ) : (
            <p className="font-serif text-2xl sm:text-3xl text-[#493D36] tabular-nums leading-tight">
              {formatPhp(metrics?.totalExpensesCentavos ?? 0)}
            </p>
          )}
          <p className="text-[11px] text-[#6A5E56] mt-1 truncate">
            Recorded costs
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateSection('inquiries')}
          className="text-left bg-white border border-[#E9DED3] p-3.5 sm:p-4 hover:border-[#C9AFA3] transition-colors"
        >
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="text-[10px] sm:text-[11px] uppercase tracking-[0.14em] text-[#6A5E56] truncate">
              Open Inquiries
            </span>
            <MessageSquare
              className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#777C68] shrink-0"
              strokeWidth={1.75}
            />
          </div>
          {loading ? (
            <div className="h-7 w-16 bg-[#E9DED3]/50 animate-pulse mb-1" />
          ) : (
            <p className="font-serif text-2xl sm:text-3xl text-[#493D36] tabular-nums leading-tight">
              {metrics?.openInquiriesCount ?? 0}
            </p>
          )}
          <p className="text-[11px] text-[#6A5E56] mt-1 truncate">
            Awaiting quote
          </p>
        </button>
      </section>

      {/* Today & Tomorrow Dispatch Queue */}
      <section className="bg-white border border-[#E9DED3]">
        <div className="px-4 py-3 border-b border-[#E9DED3] flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <CalendarClock className="w-4 h-4 text-[#777C68] shrink-0" />
            <div className="min-w-0">
              <h2 className="font-serif text-xl text-[#493D36] leading-tight">
                Dispatch &amp; Due Queue
              </h2>
              <p className="text-xs text-[#6A5E56] truncate">
                Today ({formatShortDate(todayManila)}), tomorrow &amp; overdue.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigateSection('orders')}
            className="inline-flex items-center gap-1 text-xs text-[#6A5E56] hover:text-[#493D36] transition-colors whitespace-nowrap shrink-0"
          >
            <span>All Orders</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {loading ? (
          <div className="p-4 space-y-2">
            {[1, 2].map((n) => (
              <div key={n} className="h-11 bg-[#F7F4EF] animate-pulse" />
            ))}
          </div>
        ) : dueQueue.length === 0 ? (
          <div className="px-4 py-6 text-center text-xs sm:text-sm text-[#6A5E56]">
            All caught up—no pending orders due today or tomorrow.
          </div>
        ) : (
          <>
            {/* Mobile & Tablet Compact Queue */}
            <div className="lg:hidden divide-y divide-[#E9DED3]">
              {dueQueue.map((order) => {
                const nextAction = getNextOrderAction(
                  order.orderStatus,
                  order.fulfillmentType
                );
                const isOverdue = order.scheduledDate < todayManila;
                const isToday = order.scheduledDate === todayManila;
                return (
                  <div
                    key={order.id}
                    className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-[#F7F4EF]/50 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenOrder(order.id)}
                      className="flex-1 min-w-0 text-left space-y-1"
                    >
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                        <span className="text-xs font-semibold tabular-nums text-[#493D36] shrink-0">
                          {order.receiptNumber}
                        </span>
                        <span className="text-xs sm:text-sm font-medium text-[#493D36] truncate">
                          {order.customerName || 'Walk-in Customer'}
                        </span>
                        <span className="hidden sm:inline-flex items-center gap-2">
                          <AdminStatusBadge value={order.orderStatus} />
                          <AdminStatusBadge value={order.paymentStatus} />
                        </span>
                      </div>
                      <div className="flex sm:hidden flex-wrap items-center gap-x-2.5 gap-y-0.5">
                        <AdminStatusBadge value={order.orderStatus} />
                        <AdminStatusBadge value={order.paymentStatus} />
                      </div>
                      <p className="text-[11px] text-[#6A5E56] truncate">
                        <span
                          className={
                            isOverdue
                              ? 'text-[#8F4A43] font-medium'
                              : isToday
                                ? 'text-[#493D36] font-medium'
                                : 'text-[#6A5E56]'
                          }
                        >
                          {isOverdue ? 'Overdue' : isToday ? 'Today' : 'Tomorrow'}
                        </span>
                        {' · '}
                        {formatBranchLabel(order.branchId)} ·{' '}
                        {formatFulfillmentLabel(order.fulfillmentType)}
                        {order.scheduledTimeSlot ? ` · ${order.scheduledTimeSlot}` : ''}
                        {order.deliveryAddress && (
                          <span className="hidden sm:inline">
                            {' · '}
                            {order.deliveryAddress}
                          </span>
                        )}
                      </p>
                    </button>

                    {nextAction && (
                      <button
                        type="button"
                        disabled={advancingId === order.id}
                        onClick={() => handleQuickAdvance(order)}
                        className="w-[104px] sm:w-[120px] inline-flex items-center justify-center px-2.5 sm:px-3 py-1.5 bg-[#493D36] text-white text-[11px] sm:text-xs font-medium hover:bg-[#3A302A] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                      >
                        {advancingId === order.id ? 'Updating...' : nextAction.label}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Desktop Column Table */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E9DED3] bg-[#F7F4EF]/60 text-[10px] uppercase tracking-[0.14em] text-[#6A5E56]">
                    <th className="py-2.5 px-4 font-medium">Due</th>
                    <th className="py-2.5 px-3 font-medium">Receipt</th>
                    <th className="py-2.5 px-3 font-medium">Customer &amp; Destination</th>
                    <th className="py-2.5 px-3 font-medium">Branch</th>
                    <th className="py-2.5 px-3 font-medium">Order Status</th>
                    <th className="py-2.5 px-3 font-medium">Payment</th>
                    <th className="py-2.5 px-4 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9DED3] text-xs sm:text-sm">
                  {dueQueue.map((order) => {
                    const nextAction = getNextOrderAction(
                      order.orderStatus,
                      order.fulfillmentType
                    );
                    const isOverdue = order.scheduledDate < todayManila;
                    const isToday = order.scheduledDate === todayManila;
                    return (
                      <tr
                        key={order.id}
                        onClick={() => onOpenOrder(order.id)}
                        className="hover:bg-[#F7F4EF]/60 cursor-pointer transition-colors"
                      >
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          <div
                            className={`text-xs font-medium ${
                              isOverdue
                                ? 'text-[#8F4A43]'
                                : isToday
                                  ? 'text-[#493D36]'
                                  : 'text-[#6A5E56]'
                            }`}
                          >
                            {isOverdue ? 'Overdue' : isToday ? 'Today' : 'Tomorrow'}
                          </div>
                          <div className="text-[11px] text-[#6A5E56] tabular-nums">
                            {order.scheduledTimeSlot || formatShortDate(order.scheduledDate)}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-medium tabular-nums text-[#493D36] whitespace-nowrap">
                          {order.receiptNumber}
                        </td>
                        <td className="py-2.5 px-3 max-w-xs">
                          <div className="font-medium text-[#493D36] leading-tight truncate">
                            {order.customerName || 'Walk-in Customer'}
                          </div>
                          <div className="text-[11px] text-[#6A5E56] truncate">
                            {formatFulfillmentLabel(order.fulfillmentType)}
                            {order.deliveryAddress ? ` · ${order.deliveryAddress}` : ''}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-[#6A5E56] whitespace-nowrap">
                          {formatBranchLabel(order.branchId)}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <AdminStatusBadge value={order.orderStatus} />
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <AdminStatusBadge value={order.paymentStatus} />
                          {order.balanceDueCentavos > 0 && (
                            <div className="text-[11px] text-[#6A5E56] tabular-nums mt-0.5">
                              Due: {formatPhp(order.balanceDueCentavos)}
                            </div>
                          )}
                        </td>
                        <td
                          className="py-2.5 px-4 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {nextAction && (
                            <button
                              type="button"
                              disabled={advancingId === order.id}
                              onClick={() => handleQuickAdvance(order)}
                              className="w-[120px] inline-flex items-center justify-center px-3 py-1.5 bg-[#493D36] text-white text-xs font-medium hover:bg-[#3A302A] disabled:opacity-50 transition-colors"
                            >
                              {advancingId === order.id ? 'Updating...' : nextAction.label}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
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
                      onClick={() => onOpenOrder(order.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#493D36] text-white text-xs font-medium hover:bg-[#3A302A]"
                    >
                      <span>Open Order</span>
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
                      onClick={() => onOpenOrder(order.id)}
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
