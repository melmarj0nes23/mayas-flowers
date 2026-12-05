import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Eye,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AdminOrder,
  AdminProduct,
  FulfillmentType,
  OrderStatus,
} from '../../types/admin';
import type { BranchId } from '../../types/storefront';
import {
  adminApi,
  formatBranchLabel,
  formatFulfillmentLabel,
  formatPhp,
  formatShortDate,
  parsePesoInputToCentavos,
} from '../api/adminClient';
import { AdminStatusBadge } from '../components/AdminStatusBadge';

interface OrdersPageProps {
  branchId: BranchId | 'all';
}

const ORDER_STATUS_OPTIONS: Array<{ value: OrderStatus; label: string }> = [
  { value: 'pending', label: 'Pending' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'preparing', label: 'Preparing' },
  { value: 'ready', label: 'Ready' },
  { value: 'out_for_delivery', label: 'Out for Delivery' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
];

export function OrdersPage({ branchId }: OrdersPageProps) {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Detail Drawer State
  const [selectedOrder, setSelectedOrder] = useState<AdminOrder | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [nextOrderStatus, setNextOrderStatus] = useState<OrderStatus>('pending');
  const [statusNote, setStatusNote] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Create Modal State
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [newBranchId, setNewBranchId] = useState<BranchId>(
    branchId === 'all' ? 'calaca' : branchId
  );
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [fulfillmentType, setFulfillmentType] =
    useState<FulfillmentType>('delivery');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [scheduledDate, setScheduledDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [deliveryFeePesos, setDeliveryFeePesos] = useState('150');
  const [cardMessage, setCardMessage] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [draftItems, setDraftItems] = useState<
    Array<{ productId: string; quantity: number }>
  >([]);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ordersRes, productsRes] = await Promise.all([
        adminApi.getOrders({
          branchId,
          status: statusFilter,
          q: searchQuery,
        }),
        adminApi.getProducts(),
      ]);
      setOrders(ordersRes.orders);
      setProducts(productsRes.products.filter((p) => p.isActive));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load orders.');
    } finally {
      setLoading(false);
    }
  }, [branchId, statusFilter, searchQuery]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const openOrderDetail = async (orderId: string) => {
    setDetailLoading(true);
    try {
      const res = await adminApi.getOrderDetail(orderId);
      setSelectedOrder(res.order);
      setNextOrderStatus(res.order.orderStatus);
      setStatusNote('');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load order details.'
      );
    } finally {
      setDetailLoading(false);
    }
  };

  const handleUpdateOrderStatus = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    setUpdatingStatus(true);
    try {
      await adminApi.updateOrder(selectedOrder.id, {
        orderStatus: nextOrderStatus,
        statusNote: statusNote.trim() || undefined,
      });
      await openOrderDetail(selectedOrder.id);
      await loadOrders();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to update order status.'
      );
    } finally {
      setUpdatingStatus(false);
    }
  };

  const openCreateModal = () => {
    setNewBranchId(branchId === 'all' ? 'calaca' : branchId);
    setCreateError(null);
    setDraftItems(products.length > 0 ? [{ productId: '', quantity: 1 }] : []);
    setCreateOpen(true);
  };

  const handleCreateOrder = async (e: FormEvent) => {
    e.preventDefault();
    setCreateError(null);

    const selectedItems = draftItems
      .filter((item) => item.productId.trim().length > 0)
      .map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
      }));

    setCreating(true);
    try {
      await adminApi.createOrder({
        branchId: newBranchId,
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        customerPhone: customerPhone.trim(),
        recipientName: recipientName.trim() || customerName.trim(),
        recipientPhone: recipientPhone.trim() || customerPhone.trim(),
        fulfillmentType,
        deliveryAddress:
          fulfillmentType === 'delivery' ? deliveryAddress.trim() : '',
        scheduledDate: scheduledDate.trim(),
        cardMessage: cardMessage.trim(),
        deliveryFeeCentavos:
          fulfillmentType === 'delivery'
            ? parsePesoInputToCentavos(deliveryFeePesos)
            : 0,
        notes: orderNotes.trim(),
        items: selectedItems,
      });

      setCreateOpen(false);
      setCustomerName('');
      setCustomerEmail('');
      setCustomerPhone('');
      setRecipientName('');
      setRecipientPhone('');
      setDeliveryAddress('');
      setCardMessage('');
      setOrderNotes('');
      await loadOrders();
    } catch (err) {
      setCreateError(
        err instanceof Error ? err.message : 'Unable to create order.'
      );
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6">
      {error && (
        <div className="p-4 bg-[#FDF5F4] border border-[#E2B9B4] text-sm text-[#8F4A43]">
          {error}
        </div>
      )}

      {/* Toolbar */}
      <div className="bg-white border border-[#E9DED3] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1 min-w-0">
          <div className="relative flex-1 min-w-0 sm:max-w-sm">
            <Search className="w-4 h-4 text-[#6A5E56] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search receipt, customer, recipient..."
              className="w-full pl-9 pr-3 py-2 bg-[#F7F4EF] border border-[#E9DED3] text-sm text-[#493D36] focus:outline-none focus:border-[#777C68]"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full sm:w-auto px-3.5 py-2 bg-[#F7F4EF] border border-[#E9DED3] text-sm text-[#493D36] focus:outline-none focus:border-[#777C68]"
          >
            <option value="all">All Statuses</option>
            {ORDER_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#493D36] text-white text-sm font-medium hover:bg-[#3A302A] transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>New Studio Order</span>
        </button>
      </div>

      {/* Orders Table */}
      <div className="bg-white border border-[#E9DED3]">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-12 bg-[#F7F4EF] animate-pulse" />
            ))}
          </div>
        ) : orders.length === 0 ? (
          <div className="px-6 py-16 text-center max-w-md mx-auto">
            <ShoppingBag className="w-8 h-8 text-[#C9AFA3] mx-auto mb-3" />
            <p className="font-serif text-2xl text-[#493D36] mb-2">
              No orders match your view
            </p>
            <p className="text-sm text-[#6A5E56] mb-6">
              Record a walk-in, phone, or Messenger bouquet order directly into
              Maya&apos;s Flower Shop D1 ledger.
            </p>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#493D36] text-white text-sm font-medium hover:bg-[#3A302A]"
            >
              <Plus className="w-4 h-4" />
              <span>Create Studio Order</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E9DED3] bg-[#F7F4EF]/60 text-[11px] uppercase tracking-[0.14em] text-[#6A5E56]">
                  <th className="py-3 px-6 font-medium">Receipt</th>
                  <th className="py-3 px-4 font-medium">Customer &amp; Recipient</th>
                  <th className="py-3 px-4 font-medium">Branch</th>
                  <th className="py-3 px-4 font-medium">Schedule</th>
                  <th className="py-3 px-4 font-medium">Order Status</th>
                  <th className="py-3 px-4 font-medium">Payment</th>
                  <th className="py-3 px-4 font-medium text-right">Balance Due</th>
                  <th className="py-3 px-6 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9DED3] text-sm">
                {orders.map((order) => (
                  <tr key={order.id} className="hover:bg-[#F7F4EF]/50">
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
                        {order.recipientName
                          ? `To: ${order.recipientName} (${formatFulfillmentLabel(order.fulfillmentType)})`
                          : formatFulfillmentLabel(order.fulfillmentType)}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-[#6A5E56] whitespace-nowrap">
                      {formatBranchLabel(order.branchId)}
                    </td>
                    <td className="py-3.5 px-4 tabular-nums text-[#6A5E56] whitespace-nowrap">
                      {formatShortDate(order.scheduledDate)}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <AdminStatusBadge value={order.orderStatus} />
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <AdminStatusBadge value={order.paymentStatus} />
                    </td>
                    <td className="py-3.5 px-4 text-right tabular-nums whitespace-nowrap">
                      <div className="font-medium text-[#493D36]">
                        {formatPhp(order.balanceDueCentavos)}
                      </div>
                      <div className="text-xs text-[#6A5E56]">
                        of {formatPhp(order.totalCentavos)}
                      </div>
                    </td>
                    <td className="py-3.5 px-6 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openOrderDetail(order.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#E9DED3] text-xs font-medium text-[#493D36] hover:bg-[#F7F4EF]"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Details</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Order Detail Drawer */}
      {(selectedOrder || detailLoading) && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-[#493D36]/35"
            onClick={() => setSelectedOrder(null)}
          />
          <div className="relative w-full max-w-xl bg-white h-dvh overflow-y-auto border-l border-[#E9DED3] p-5 sm:p-8 z-10 space-y-6">
            <div className="flex items-start justify-between border-b border-[#E9DED3] pb-4">
              <div>
                <p className="text-xs uppercase tracking-[0.16em] text-[#777C68]">
                  Order Details
                </p>
                <h2 className="font-serif text-3xl text-[#493D36] tabular-nums">
                  {selectedOrder?.receiptNumber ?? 'Loading...'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="p-2 text-[#6A5E56] hover:text-[#493D36]"
                aria-label="Close order details"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {detailLoading || !selectedOrder ? (
              <div className="space-y-3">
                <div className="h-24 bg-[#F7F4EF] animate-pulse" />
                <div className="h-32 bg-[#F7F4EF] animate-pulse" />
              </div>
            ) : (
              <>
                {/* Customer & Fulfillment */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#F7F4EF] p-4 border border-[#E9DED3] text-sm">
                  <div className="min-w-0">
                    <p className="text-[11px] uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                      Customer
                    </p>
                    <p className="font-medium text-[#493D36]">
                      {selectedOrder.customerName ||
                        (selectedOrder.fulfillmentType === 'walk_in'
                          ? 'Walk-in Customer'
                          : '—')}
                    </p>
                    {selectedOrder.customerEmail && (
                      <p className="text-[#6A5E56] break-all">
                        {selectedOrder.customerEmail}
                      </p>
                    )}
                    {selectedOrder.customerPhone && (
                      <p className="text-[#6A5E56]">
                        {selectedOrder.customerPhone}
                      </p>
                    )}
                  </div>
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                      Recipient &amp; Schedule
                    </p>
                    <p className="font-medium text-[#493D36]">
                      {selectedOrder.recipientName || '—'}
                    </p>
                    {selectedOrder.recipientPhone && (
                      <p className="text-[#6A5E56]">
                        {selectedOrder.recipientPhone}
                      </p>
                    )}
                    <p className="text-[#6A5E56]">
                      {formatBranchLabel(selectedOrder.branchId)} ·{' '}
                      {formatFulfillmentLabel(selectedOrder.fulfillmentType)}
                      {selectedOrder.scheduledDate
                        ? ` (${formatShortDate(selectedOrder.scheduledDate)})`
                        : ''}
                    </p>
                  </div>
                  {selectedOrder.deliveryAddress && (
                    <div className="sm:col-span-2">
                      <p className="text-[11px] uppercase tracking-[0.14em] text-[#6A5E56] mb-0.5">
                        Delivery Address
                      </p>
                      <p className="text-[#493D36]">
                        {selectedOrder.deliveryAddress}
                      </p>
                    </div>
                  )}
                  {selectedOrder.cardMessage && (
                    <div className="sm:col-span-2">
                      <p className="text-[11px] uppercase tracking-[0.14em] text-[#6A5E56] mb-0.5">
                        Card Message
                      </p>
                      <p className="italic text-[#493D36]">
                        &ldquo;{selectedOrder.cardMessage}&rdquo;
                      </p>
                    </div>
                  )}
                </div>

                {/* Items & Totals */}
                <div className="border border-[#E9DED3]">
                  <div className="px-4 py-2.5 bg-[#F7F4EF] border-b border-[#E9DED3] text-xs uppercase tracking-[0.14em] text-[#6A5E56]">
                    Arrangements
                  </div>
                  <div className="divide-y divide-[#E9DED3] text-sm">
                    {(selectedOrder.items ?? []).length === 0 ? (
                      <div className="px-4 py-3 text-xs text-[#6A5E56]">
                        No arrangements logged on this order.
                      </div>
                    ) : (
                      (selectedOrder.items ?? []).map((item) => (
                        <div
                          key={item.id}
                          className="px-4 py-3 flex items-center justify-between"
                        >
                          <div>
                            <p className="font-medium text-[#493D36]">
                              {item.productNameSnapshot}
                            </p>
                            <p className="text-xs text-[#6A5E56] tabular-nums">
                              {item.quantity} &times;{' '}
                              {formatPhp(item.unitPriceCentavos)}
                            </p>
                          </div>
                          <p className="font-medium tabular-nums">
                            {formatPhp(item.lineTotalCentavos)}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                  <div className="px-4 py-3 bg-[#F7F4EF]/60 border-t border-[#E9DED3] space-y-1 text-sm">
                    <div className="flex justify-between text-[#6A5E56]">
                      <span>Delivery Fee</span>
                      <span className="tabular-nums">
                        {formatPhp(selectedOrder.deliveryFeeCentavos)}
                      </span>
                    </div>
                    <div className="flex justify-between font-medium text-[#493D36]">
                      <span>Order Total</span>
                      <span className="tabular-nums">
                        {formatPhp(selectedOrder.totalCentavos)}
                      </span>
                    </div>
                    <div className="flex justify-between text-[#777C68]">
                      <span>Verified Paid</span>
                      <span className="tabular-nums">
                        {formatPhp(selectedOrder.amountPaidCentavos)}
                      </span>
                    </div>
                    <div className="flex justify-between font-medium text-[#493D36] pt-1 border-t border-[#E9DED3]">
                      <span>Balance Due</span>
                      <span className="tabular-nums">
                        {formatPhp(selectedOrder.balanceDueCentavos)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Status Update Form */}
                <form
                  onSubmit={handleUpdateOrderStatus}
                  className="border border-[#E9DED3] p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-xs uppercase tracking-[0.14em] text-[#6A5E56]">
                      Update Order Status
                    </p>
                    <AdminStatusBadge value={selectedOrder.orderStatus} />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <select
                      value={nextOrderStatus}
                      onChange={(e) =>
                        setNextOrderStatus(e.target.value as OrderStatus)
                      }
                      className="px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3] text-sm"
                    >
                      {ORDER_STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={statusNote}
                      onChange={(e) => setStatusNote(e.target.value)}
                      placeholder="Optional studio note..."
                      className="px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3] text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={updatingStatus}
                    className="w-full py-2.5 bg-[#493D36] text-white text-sm font-medium hover:bg-[#3A302A] disabled:opacity-60"
                  >
                    {updatingStatus ? 'Updating...' : 'Save Order Status'}
                  </button>
                </form>

                {/* Status Timeline */}
                {selectedOrder.history && selectedOrder.history.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs uppercase tracking-[0.14em] text-[#6A5E56]">
                      Status Timeline
                    </p>
                    <div className="border border-[#E9DED3] divide-y divide-[#E9DED3] text-sm">
                      {selectedOrder.history.map((entry) => (
                        <div key={entry.id} className="px-4 py-2.5">
                          <div className="flex items-center justify-between">
                            <AdminStatusBadge value={entry.toStatus} />
                            <span className="text-xs text-[#6A5E56]">
                              {formatShortDate(entry.createdAt)}
                            </span>
                          </div>
                          {entry.note && (
                            <p className="text-xs text-[#6A5E56] mt-1">
                              {entry.note}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Create Studio Order Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#493D36]/40"
            onClick={() => setCreateOpen(false)}
          />
          <div className="relative bg-white border border-[#E9DED3] w-full max-w-2xl max-h-[90dvh] overflow-y-auto p-5 sm:p-8 z-10">
            <div className="flex items-center justify-between border-b border-[#E9DED3] pb-4 mb-5">
              <div>
                <h2 className="font-serif text-2xl text-[#493D36]">
                  Create Studio Order
                </h2>
                <p className="text-xs text-[#6A5E56] mt-0.5">
                  All fields are optional — fill in what you have or skip any detail.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="p-1.5 text-[#6A5E56] hover:text-[#493D36]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {createError && (
              <div className="mb-4 p-3 bg-[#FDF5F4] border border-[#E2B9B4] text-sm text-[#8F4A43]">
                {createError}
              </div>
            )}

            <form onSubmit={handleCreateOrder} className="space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="min-w-0">
                  <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                    Branch
                  </label>
                  <select
                    value={newBranchId}
                    onChange={(e) => setNewBranchId(e.target.value as BranchId)}
                    className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                  >
                    <option value="calaca">Calaca Branch</option>
                    <option value="lemery">Lemery Branch</option>
                  </select>
                </div>
                <div className="min-w-0">
                  <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                    Fulfillment
                  </label>
                  <select
                    value={fulfillmentType}
                    onChange={(e) =>
                      setFulfillmentType(e.target.value as FulfillmentType)
                    }
                    className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                  >
                    <option value="delivery">Delivery</option>
                    <option value="pickup">Branch Pickup</option>
                    <option value="walk_in">Walk-in</option>
                  </select>
                </div>
                <div className="min-w-0">
                  <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                    Scheduled Date
                  </label>
                  <input
                    type="date"
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    className="w-full min-w-0 max-w-full appearance-none px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                    Customer Name
                  </label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Optional"
                    className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                    Customer Email
                  </label>
                  <input
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="Optional"
                    className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                    Customer Phone
                  </label>
                  <input
                    type="text"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="09XX XXX XXXX"
                    className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                    Recipient Name
                  </label>
                  <input
                    type="text"
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    placeholder="Same as customer if blank"
                    className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                    Recipient Phone
                  </label>
                  <input
                    type="text"
                    value={recipientPhone}
                    onChange={(e) => setRecipientPhone(e.target.value)}
                    placeholder="Same as customer if blank"
                    className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                  />
                </div>
              </div>

              {fulfillmentType === 'delivery' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                      Delivery Address
                    </label>
                    <input
                      type="text"
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      placeholder="Barangay, Municipality, Batangas"
                      className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                      Delivery Fee (₱)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={deliveryFeePesos}
                      onChange={(e) => setDeliveryFeePesos(e.target.value)}
                      className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3] tabular-nums"
                    />
                  </div>
                </div>
              )}

              {/* Items */}
              <div className="border border-[#E9DED3] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs uppercase tracking-[0.14em] text-[#6A5E56]">
                    Bouquet Items (Optional)
                  </span>
                  {products.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setDraftItems((prev) => [
                          ...prev,
                          { productId: '', quantity: 1 },
                        ])
                      }
                      className="text-xs font-medium text-[#777C68] hover:text-[#493D36]"
                    >
                      + Add Arrangement
                    </button>
                  )}
                </div>
                {products.length === 0 ? (
                  <p className="text-xs text-[#6A5E56]">
                    No active catalog products yet — you can still save this order
                    without items and add details later.
                  </p>
                ) : draftItems.length === 0 ? (
                  <p className="text-xs text-[#6A5E56]">
                    No bouquet selected. Click &ldquo;+ Add Arrangement&rdquo; to
                    attach catalog items, or save directly without items.
                  </p>
                ) : (
                  draftItems.map((item, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <select
                        value={item.productId}
                        onChange={(e) =>
                          setDraftItems((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, productId: e.target.value } : row
                            )
                          )
                        }
                        className="flex-1 min-w-0 px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                      >
                        <option value="">— Skip / Select an arrangement —</option>
                        {products.map((prod) => (
                          <option key={prod.id} value={prod.id}>
                            {prod.name} — {formatPhp(prod.priceCentavos)}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={1}
                        max={50}
                        value={item.quantity}
                        onChange={(e) =>
                          setDraftItems((prev) =>
                            prev.map((row, i) =>
                              i === idx
                                ? {
                                    ...row,
                                    quantity: Math.max(
                                      1,
                                      Number.parseInt(e.target.value, 10) || 1
                                    ),
                                  }
                                : row
                            )
                          )
                        }
                        className="w-20 px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3] tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setDraftItems((prev) =>
                            prev.filter((_, i) => i !== idx)
                          )
                        }
                        className="p-2 text-[#6A5E56] hover:text-[#8F4A43]"
                        aria-label="Remove arrangement row"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>

              <div>
                <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                  Card Message
                </label>
                <textarea
                  rows={2}
                  value={cardMessage}
                  onChange={(e) => setCardMessage(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                />
              </div>

              <div>
                <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                  Internal Notes
                </label>
                <input
                  type="text"
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="w-full sm:w-auto px-4 py-2.5 border border-[#E9DED3] text-[#493D36] hover:bg-[#F7F4EF]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="w-full sm:w-auto px-5 py-2.5 bg-[#493D36] text-white font-medium hover:bg-[#3A302A] disabled:opacity-60"
                >
                  {creating ? 'Creating Order...' : 'Save Studio Order'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
