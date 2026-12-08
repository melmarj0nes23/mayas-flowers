import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ClipboardList,
  CreditCard,
  Eye,
  Pencil,
  Plus,
  Receipt,
  Search,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AdminOrder,
  AdminProduct,
  FulfillmentType,
  OrderDraftPrefill,
  OrderStatus,
  OrderTimeSlot,
  PaymentMethod,
} from '../../types/admin';
import type { BranchId } from '../../types/storefront';
import { getManilaScheduleInfo } from '../../utils/studioSchedule';
import {
  adminApi,
  formatBranchLabel,
  formatFulfillmentLabel,
  formatPaymentMethodLabel,
  formatPhp,
  formatShortDate,
  parsePesoInputToCentavos,
} from '../api/adminClient';
import { AdminAccordion, AdminRowAccordion } from '../components/AdminAccordion';
import { AdminStatusBadge } from '../components/AdminStatusBadge';
import { useAdminToast } from '../components/AdminToastContext';
import { OrderReceiptModal } from '../components/OrderReceiptModal';
import { ProductionSheetModal } from '../components/ProductionSheetModal';
import { getNextOrderAction } from '../utils/orderStatusFlow';

interface OrdersPageProps {
  branchId: BranchId | 'all';
  focusedOrderId?: string | null;
  onClearFocusedOrder?: () => void;
  draftPrefill?: OrderDraftPrefill | null;
  onClearDraftPrefill?: () => void;
  onDataChanged?: () => void;
}

type DateQuickFilter = 'all' | 'today' | 'tomorrow' | 'overdue';
type FulfillmentQuickFilter = 'all' | FulfillmentType;

function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + days));
  return dt.toISOString().slice(0, 10);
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

const TIME_SLOT_OPTIONS: Array<{ value: OrderTimeSlot; label: string }> = [
  { value: '8:00 AM - 12:00 PM', label: '8:00 AM – 12:00 PM' },
  { value: '1:00 PM - 4:00 PM', label: '1:00 PM – 4:00 PM' },
];

type SimplePaymentStatus = 'unpaid' | 'partially_paid' | 'paid';

const PAYMENT_STATUS_OPTIONS: Array<{
  value: SimplePaymentStatus;
  label: string;
}> = [
  { value: 'unpaid', label: 'Unpaid' },
  { value: 'partially_paid', label: 'Partial' },
  { value: 'paid', label: 'Paid' },
];

const PAYMENT_METHOD_OPTIONS: Array<{ value: PaymentMethod; label: string }> = [
  { value: 'cash', label: 'Cash' },
  { value: 'gcash', label: 'GCash' },
  { value: 'bank_transfer', label: 'Bank Transfer' },
];

function centavosToPesoString(centavos: number): string {
  if (!centavos) return '';
  return (centavos / 100).toFixed(2).replace(/\.00$/, '');
}

export function OrdersPage({
  branchId,
  focusedOrderId,
  onClearFocusedOrder,
  draftPrefill,
  onClearDraftPrefill,
  onDataChanged,
}: OrdersPageProps) {
  const toast = useAdminToast();
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<DateQuickFilter>('all');
  const [fulfillmentFilter, setFulfillmentFilter] =
    useState<FulfillmentQuickFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [advancingId, setAdvancingId] = useState<string | null>(null);
  const [productionSheetOpen, setProductionSheetOpen] = useState(false);
  const [productionSheetLoading, setProductionSheetLoading] = useState(false);
  const [productionSheetOrders, setProductionSheetOrders] = useState<AdminOrder[]>([]);

  // Detail Drawer State
  const [selectedOrder, setSelectedOrder] = useState<AdminOrder | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [nextOrderStatus, setNextOrderStatus] = useState<OrderStatus>('pending');
  const [statusNote, setStatusNote] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Detail Drawer: Receipt, Edit, Delete, Update Payment State
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deletingOrder, setDeletingOrder] = useState(false);

  const [editMode, setEditMode] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editBranchId, setEditBranchId] = useState<BranchId>('calaca');
  const [editFulfillmentType, setEditFulfillmentType] =
    useState<FulfillmentType>('delivery');
  const [editScheduledDate, setEditScheduledDate] = useState('');
  const [editScheduledTimeSlot, setEditScheduledTimeSlot] = useState('');
  const [editCustomerName, setEditCustomerName] = useState('');
  const [editCustomerEmail, setEditCustomerEmail] = useState('');
  const [editCustomerPhone, setEditCustomerPhone] = useState('');
  const [editRecipientName, setEditRecipientName] = useState('');
  const [editRecipientPhone, setEditRecipientPhone] = useState('');
  const [editDeliveryAddress, setEditDeliveryAddress] = useState('');
  const [editDeliveryFeePesos, setEditDeliveryFeePesos] = useState('');
  const [editTotalPesos, setEditTotalPesos] = useState('');
  const [editCardMessage, setEditCardMessage] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editItems, setEditItems] = useState<
    Array<{ productId: string; quantity: number }>
  >([]);

  // Update Payment in Detail Drawer
  const [payStatus, setPayStatus] = useState<SimplePaymentStatus>('unpaid');
  const [payAmountPesos, setPayAmountPesos] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('cash');
  const [payReference, setPayReference] = useState('');
  const [payNote, setPayNote] = useState('');
  const [updatingPayment, setUpdatingPayment] = useState(false);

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
    () => getManilaScheduleInfo().todayDateStr
  );
  const [scheduledTimeSlot, setScheduledTimeSlot] = useState('');
  const [deliveryFeePesos, setDeliveryFeePesos] = useState('150');
  const [paymentAmountPesos, setPaymentAmountPesos] = useState('');
  const [customTotalPesos, setCustomTotalPesos] = useState('');
  const [paymentStatus, setPaymentStatus] =
    useState<SimplePaymentStatus>('unpaid');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [cardMessage, setCardMessage] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [draftItems, setDraftItems] = useState<
    Array<{ productId: string; quantity: number }>
  >([]);

  useEffect(() => {
    adminApi
      .getProducts()
      .then((res) => setProducts(res.products.filter((p) => p.isActive)))
      .catch(() => {
        // ignore background product load errors
      });
  }, []);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const ordersRes = await adminApi.getOrders({
        branchId,
        status: statusFilter,
        q: searchQuery,
      });
      setOrders(ordersRes.orders);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load orders.');
    } finally {
      setLoading(false);
    }
  }, [branchId, statusFilter, searchQuery]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const todayManila = getManilaScheduleInfo().todayDateStr;
  const tomorrowManila = addDays(todayManila, 1);

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      if (
        fulfillmentFilter !== 'all' &&
        order.fulfillmentType !== fulfillmentFilter
      ) {
        return false;
      }
      if (dateFilter === 'today' && order.scheduledDate !== todayManila) {
        return false;
      }
      if (dateFilter === 'tomorrow' && order.scheduledDate !== tomorrowManila) {
        return false;
      }
      if (
        dateFilter === 'overdue' &&
        !(
          order.scheduledDate < todayManila &&
          order.orderStatus !== 'completed' &&
          order.orderStatus !== 'cancelled'
        )
      ) {
        return false;
      }
      return true;
    });
  }, [orders, fulfillmentFilter, dateFilter, todayManila, tomorrowManila]);

  const hydrateDetailControls = (ord: AdminOrder) => {
    setNextOrderStatus(ord.orderStatus);
    setStatusNote('');

    const mappedPayStatus: SimplePaymentStatus =
      ord.paymentStatus === 'paid'
        ? 'paid'
        : ord.paymentStatus === 'partially_paid' ||
            ord.paymentStatus === 'deposit_paid'
          ? 'partially_paid'
          : 'unpaid';
    setPayStatus(mappedPayStatus);
    setPayAmountPesos(
      ord.balanceDueCentavos > 0
        ? centavosToPesoString(ord.balanceDueCentavos)
        : ''
    );
    const detectedMethod: PaymentMethod =
      ord.paymentMethod ??
      ord.payments?.[0]?.paymentMethod ??
      'cash';
    setPayMethod(detectedMethod);
    setPayReference('');
    setPayNote('');
  };

  const openOrderDetail = async (orderId: string) => {
    setDetailLoading(true);
    setDetailError(null);
    setEditMode(false);
    setConfirmDeleteOpen(false);
    setReceiptOpen(false);
    try {
      const res = await adminApi.getOrderDetail(orderId);
      setSelectedOrder(res.order);
      hydrateDetailControls(res.order);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load order details.'
      );
    } finally {
      setDetailLoading(false);
    }
  };

  const startEditMode = () => {
    if (!selectedOrder) return;
    setDetailError(null);
    setConfirmDeleteOpen(false);
    setEditBranchId(selectedOrder.branchId);
    setEditFulfillmentType(selectedOrder.fulfillmentType);
    setEditScheduledDate(selectedOrder.scheduledDate || '');
    setEditScheduledTimeSlot(selectedOrder.scheduledTimeSlot || '');
    setEditCustomerName(selectedOrder.customerName || '');
    setEditCustomerEmail(selectedOrder.customerEmail || '');
    setEditCustomerPhone(selectedOrder.customerPhone || '');
    setEditRecipientName(selectedOrder.recipientName || '');
    setEditRecipientPhone(selectedOrder.recipientPhone || '');
    setEditDeliveryAddress(selectedOrder.deliveryAddress || '');
    setEditDeliveryFeePesos(
      centavosToPesoString(selectedOrder.deliveryFeeCentavos)
    );
    setEditTotalPesos(centavosToPesoString(selectedOrder.totalCentavos));
    setEditCardMessage(selectedOrder.cardMessage || '');
    setEditNotes(selectedOrder.notes || '');
    const existingItems = (selectedOrder.items ?? [])
      .filter((item) => item.productId)
      .map((item) => ({
        productId: item.productId as string,
        quantity: item.quantity,
      }));
    setEditItems(existingItems);
    setEditMode(true);
  };

  const handleSaveEditOrder = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    setSavingEdit(true);
    setDetailError(null);

    const selectedItems = editItems
      .filter((item) => item.productId.trim().length > 0)
      .map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
      }));

    const itemsCatalogTotal = selectedItems.reduce((sum, row) => {
      const prod = products.find((p) => p.id === row.productId);
      return sum + (prod ? prod.priceCentavos * row.quantity : 0);
    }, 0);

    const deliveryFeeCentavos =
      editFulfillmentType === 'delivery'
        ? parsePesoInputToCentavos(editDeliveryFeePesos)
        : 0;

    const totalCentavosOverride =
      editTotalPesos.trim() !== ''
        ? parsePesoInputToCentavos(editTotalPesos)
        : itemsCatalogTotal + deliveryFeeCentavos;

    try {
      const res = await adminApi.updateOrder(selectedOrder.id, {
        branchId: editBranchId,
        fulfillmentType: editFulfillmentType,
        scheduledDate: editScheduledDate.trim(),
        scheduledTimeSlot:
          editFulfillmentType === 'walk_in' ? '' : editScheduledTimeSlot,
        customerName: editCustomerName.trim(),
        customerEmail: editCustomerEmail.trim(),
        customerPhone: editCustomerPhone.trim(),
        recipientName: editRecipientName.trim(),
        recipientPhone: editRecipientPhone.trim(),
        deliveryAddress:
          editFulfillmentType === 'delivery' ? editDeliveryAddress.trim() : '',
        deliveryFeeCentavos,
        totalCentavos: totalCentavosOverride,
        cardMessage: editCardMessage.trim(),
        notes: editNotes.trim(),
        items: selectedItems,
      });
      setSelectedOrder(res.order);
      hydrateDetailControls(res.order);
      setEditMode(false);
      await loadOrders();
    } catch (err) {
      setDetailError(
        err instanceof Error ? err.message : 'Unable to save order changes.'
      );
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteOrder = async () => {
    if (!selectedOrder) return;
    setDeletingOrder(true);
    setDetailError(null);
    try {
      await adminApi.deleteOrder(selectedOrder.id);
      setSelectedOrder(null);
      setConfirmDeleteOpen(false);
      setEditMode(false);
      await loadOrders();
    } catch (err) {
      setDetailError(
        err instanceof Error ? err.message : 'Unable to delete order.'
      );
    } finally {
      setDeletingOrder(false);
    }
  };

  const handleUpdateOrderStatus = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    setUpdatingStatus(true);
    setDetailError(null);
    try {
      const res = await adminApi.updateOrder(selectedOrder.id, {
        orderStatus: nextOrderStatus,
        statusNote: statusNote.trim() || undefined,
      });
      setSelectedOrder(res.order);
      hydrateDetailControls(res.order);
      await loadOrders();
    } catch (err) {
      setDetailError(
        err instanceof Error ? err.message : 'Unable to update order status.'
      );
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleUpdatePayment = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    setUpdatingPayment(true);
    setDetailError(null);
    try {
      const res = await adminApi.updateOrder(selectedOrder.id, {
        paymentUpdate: {
          status: payStatus,
          amountCentavos:
            payAmountPesos.trim() !== ''
              ? parsePesoInputToCentavos(payAmountPesos)
              : 0,
          method: payMethod,
          referenceNumber: payReference.trim() || undefined,
          notes: payNote.trim() || undefined,
        },
      });
      setSelectedOrder(res.order);
      hydrateDetailControls(res.order);
      await loadOrders();
    } catch (err) {
      setDetailError(
        err instanceof Error ? err.message : 'Unable to update payment.'
      );
    } finally {
      setUpdatingPayment(false);
    }
  };

  useEffect(() => {
    if (!focusedOrderId) return;
    openOrderDetail(focusedOrderId);
    onClearFocusedOrder?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusedOrderId]);

  useEffect(() => {
    if (!draftPrefill) return;
    setNewBranchId(
      draftPrefill.branchId ?? (branchId === 'all' ? 'calaca' : branchId)
    );
    setCustomerName(draftPrefill.customerName ?? '');
    setCustomerEmail(draftPrefill.customerEmail ?? '');
    setCustomerPhone(draftPrefill.customerPhone ?? '');
    setRecipientName(
      draftPrefill.recipientName ?? draftPrefill.customerName ?? ''
    );
    setRecipientPhone(
      draftPrefill.recipientPhone ?? draftPrefill.customerPhone ?? ''
    );
    setFulfillmentType(draftPrefill.fulfillmentType ?? 'delivery');
    setDeliveryAddress(draftPrefill.deliveryAddress ?? '');
    setScheduledDate(
      draftPrefill.scheduledDate || getManilaScheduleInfo().todayDateStr
    );
    setOrderNotes(draftPrefill.notes ?? '');
    setCreateError(null);
    setScheduledTimeSlot('');
    setPaymentAmountPesos('');
    setCustomTotalPesos('');
    setPaymentStatus('unpaid');
    setPaymentMethod('cash');
    setDraftItems(products.length > 0 ? [{ productId: '', quantity: 1 }] : []);
    setCreateOpen(true);
    onClearDraftPrefill?.();
  }, [draftPrefill, branchId, products.length, onClearDraftPrefill]);

  const handleQuickAdvance = async (order: AdminOrder) => {
    const next = getNextOrderAction(order.orderStatus, order.fulfillmentType);
    if (!next) return;
    setAdvancingId(order.id);
    try {
      const res = await adminApi.updateOrder(order.id, {
        orderStatus: next.nextStatus,
        statusNote: `Quick action: ${next.label}`,
      });
      if (selectedOrder?.id === order.id) {
        setSelectedOrder(res.order);
        hydrateDetailControls(res.order);
      }
      toast.success(`${order.receiptNumber} → ${next.label}`);
      await loadOrders();
      onDataChanged?.();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Unable to update order status.'
      );
    } finally {
      setAdvancingId(null);
    }
  };

  const handleOpenProductionSheet = async () => {
    setProductionSheetOpen(true);
    setProductionSheetLoading(true);
    try {
      const hydrated = await Promise.all(
        filteredOrders.map(async (ord) => {
          if (ord.items && ord.items.length > 0) return ord;
          try {
            const res = await adminApi.getOrderDetail(ord.id);
            return res.order;
          } catch {
            return ord;
          }
        })
      );
      setProductionSheetOrders(hydrated);
    } finally {
      setProductionSheetLoading(false);
    }
  };

  const productionFilterSummary = [
    formatBranchLabel(branchId),
    dateFilter === 'all'
      ? 'All Dates'
      : dateFilter === 'today'
        ? 'Today'
        : dateFilter === 'tomorrow'
          ? 'Tomorrow'
          : 'Overdue',
    fulfillmentFilter === 'all'
      ? 'All Types'
      : formatFulfillmentLabel(fulfillmentFilter),
    statusFilter === 'all'
      ? 'All Statuses'
      : ORDER_STATUS_OPTIONS.find((o) => o.value === statusFilter)?.label ??
        statusFilter,
  ].join(' · ');

  const openCreateModal = () => {
    setNewBranchId(branchId === 'all' ? 'calaca' : branchId);
    setCreateError(null);
    setScheduledDate(getManilaScheduleInfo().todayDateStr);
    setScheduledTimeSlot('');
    setPaymentAmountPesos('');
    setCustomTotalPesos('');
    setPaymentStatus('unpaid');
    setPaymentMethod('cash');
    setDraftItems(products.length > 0 ? [{ productId: '', quantity: 1 }] : []);
    setCreateOpen(true);
  };

  const draftItemsTotalCentavos = draftItems.reduce((sum, item) => {
    const prod = products.find((p) => p.id === item.productId);
    return sum + (prod ? prod.priceCentavos * item.quantity : 0);
  }, 0);

  const estimatedCreateTotalCentavos =
    draftItemsTotalCentavos +
    (fulfillmentType === 'delivery'
      ? parsePesoInputToCentavos(deliveryFeePesos)
      : 0);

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
        scheduledTimeSlot:
          fulfillmentType === 'walk_in' ? '' : scheduledTimeSlot,
        cardMessage: cardMessage.trim(),
        deliveryFeeCentavos:
          fulfillmentType === 'delivery'
            ? parsePesoInputToCentavos(deliveryFeePesos)
            : 0,
        amountCentavos:
          paymentAmountPesos.trim() !== ''
            ? parsePesoInputToCentavos(paymentAmountPesos)
            : 0,
        customTotalCentavos:
          customTotalPesos.trim() !== ''
            ? parsePesoInputToCentavos(customTotalPesos)
            : 0,
        paymentStatus,
        paymentMethod,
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
      setScheduledTimeSlot('');
      setPaymentAmountPesos('');
      setCustomTotalPesos('');
      setPaymentStatus('unpaid');
      setPaymentMethod('cash');
      setCardMessage('');
      setOrderNotes('');
      toast.success('Studio order created');
      await loadOrders();
      onDataChanged?.();
    } catch (err) {
      setCreateError(
        err instanceof Error ? err.message : 'Unable to create order.'
      );
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-4">
      {error && (
        <div className="p-3 bg-[#FDF5F4] border border-[#E2B9B4] text-xs sm:text-sm text-[#8F4A43]">
          {error}
        </div>
      )}

      {/* Compact Toolbar + Quick Schedule/Fulfillment Pills */}
      <div className="bg-white border border-[#E9DED3] p-3 space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1 min-w-0">
            <div className="relative flex-1 min-w-0 sm:max-w-xs">
              <Search className="w-4 h-4 text-[#6A5E56] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search receipt, customer..."
                className="w-full pl-9 pr-3 py-1.5 bg-[#F7F4EF] border border-[#E9DED3] text-sm text-[#493D36] focus:outline-none focus:border-[#777C68]"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full sm:w-auto px-3 py-1.5 bg-[#F7F4EF] border border-[#E9DED3] text-sm text-[#493D36] focus:outline-none focus:border-[#777C68]"
            >
              <option value="all">All Statuses</option>
              {ORDER_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
            <button
              type="button"
              disabled={filteredOrders.length === 0}
              onClick={handleOpenProductionSheet}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3] text-[#493D36] text-xs sm:text-sm font-medium hover:border-[#493D36] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <ClipboardList className="w-4 h-4" />
              <span>Team Sheet</span>
            </button>
            <button
              type="button"
              onClick={openCreateModal}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-[#493D36] text-white text-xs sm:text-sm font-medium hover:bg-[#3A302A] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>New Studio Order</span>
            </button>
          </div>
        </div>

        {/* Mobile: Side-by-side dropdowns (1 line) */}
        <div className="sm:hidden grid grid-cols-2 gap-2 pt-2 border-t border-[#E9DED3]/70">
          <select
            aria-label="Filter orders by schedule"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value as DateQuickFilter)}
            className="w-full px-2.5 py-1.5 bg-[#F7F4EF] border border-[#E9DED3] text-sm text-[#493D36] focus:outline-none focus:border-[#777C68]"
          >
            <option value="all">All Dates</option>
            <option value="today">Today</option>
            <option value="tomorrow">Tomorrow</option>
            <option value="overdue">Overdue</option>
          </select>

          <select
            aria-label="Filter orders by fulfillment type"
            value={fulfillmentFilter}
            onChange={(e) =>
              setFulfillmentFilter(e.target.value as FulfillmentQuickFilter)
            }
            className="w-full px-2.5 py-1.5 bg-[#F7F4EF] border border-[#E9DED3] text-sm text-[#493D36] focus:outline-none focus:border-[#777C68]"
          >
            <option value="all">All Types</option>
            <option value="delivery">Delivery</option>
            <option value="pickup">Pickup</option>
            <option value="walk_in">Walk-in</option>
          </select>
        </div>

        {/* Tablet & Desktop: Quick Filter Pills */}
        <div className="hidden sm:flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E9DED3]/70">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: 'All Dates' },
                { id: 'today', label: 'Today' },
                { id: 'tomorrow', label: 'Tomorrow' },
                { id: 'overdue', label: 'Overdue' },
              ] as const
            ).map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setDateFilter(pill.id)}
                className={`px-2.5 py-1 text-[11px] uppercase tracking-[0.1em] border transition-colors ${
                  dateFilter === pill.id
                    ? 'bg-[#493D36] text-[#F7F4EF] border-[#493D36]'
                    : 'bg-[#F7F4EF]/60 text-[#6A5E56] border-[#E9DED3] hover:border-[#493D36] hover:text-[#493D36]'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: 'All Types' },
                { id: 'delivery', label: 'Delivery' },
                { id: 'pickup', label: 'Pickup' },
                { id: 'walk_in', label: 'Walk-in' },
              ] as const
            ).map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setFulfillmentFilter(pill.id)}
                className={`px-2.5 py-1 text-[11px] uppercase tracking-[0.1em] border transition-colors ${
                  fulfillmentFilter === pill.id
                    ? 'bg-[#777C68] text-white border-[#777C68]'
                    : 'bg-white text-[#6A5E56] border-[#E9DED3] hover:border-[#777C68] hover:text-[#493D36]'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Orders List (Mobile/Tablet Accordion + Desktop Compact Table) */}
      <div className="bg-white border border-[#E9DED3]">
        {loading ? (
          <div className="p-4 space-y-2.5">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-10 bg-[#F7F4EF] animate-pulse" />
            ))}
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="px-5 py-12 text-center max-w-md mx-auto">
            <ShoppingBag className="w-7 h-7 text-[#C9AFA3] mx-auto mb-2.5" />
            <p className="font-serif text-xl text-[#493D36] mb-1.5">
              No orders match your view
            </p>
            <p className="text-xs sm:text-sm text-[#6A5E56] mb-5">
              Record a walk-in, phone, or Messenger bouquet order directly into
              Maya&apos;s Flower Shop D1 ledger.
            </p>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#493D36] text-white text-sm font-medium hover:bg-[#3A302A]"
            >
              <Plus className="w-4 h-4" />
              <span>Create Studio Order</span>
            </button>
          </div>
        ) : (
          <>
            {/* Mobile & Tablet Accordion Rows */}
            <div className="lg:hidden divide-y divide-[#E9DED3]">
              {filteredOrders.map((order) => {
                const customerLabel =
                  order.customerName ||
                  (order.fulfillmentType === 'walk_in'
                    ? 'Walk-in Customer'
                    : 'Studio Customer');
                return (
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
                            {customerLabel}
                          </span>
                          <span className="text-[11px] text-[#6A5E56] tabular-nums shrink-0">
                            Bal: {formatPhp(order.balanceDueCentavos)}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          <AdminStatusBadge value={order.orderStatus} />
                          <AdminStatusBadge value={order.paymentStatus} />
                        </div>
                      </div>
                    }
                  >
                    <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[#493D36]">
                      <div>
                        <span className="text-[10px] uppercase tracking-[0.12em] text-[#6A5E56] block">
                          Branch &amp; Type
                        </span>
                        <span>
                          {formatBranchLabel(order.branchId)} ·{' '}
                          {formatFulfillmentLabel(order.fulfillmentType)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] uppercase tracking-[0.12em] text-[#6A5E56] block">
                          Schedule
                        </span>
                        <span className="tabular-nums">
                          {formatShortDate(order.scheduledDate)}
                          {order.scheduledTimeSlot
                            ? ` · ${order.scheduledTimeSlot}`
                            : ''}
                        </span>
                      </div>
                      {order.recipientName && (
                        <div>
                          <span className="text-[10px] uppercase tracking-[0.12em] text-[#6A5E56] block">
                            Recipient
                          </span>
                          <span>{order.recipientName}</span>
                        </div>
                      )}
                      {order.paymentMethod && (
                        <div>
                          <span className="text-[10px] uppercase tracking-[0.12em] text-[#6A5E56] block">
                            Method
                          </span>
                          <span>
                            {formatPaymentMethodLabel(order.paymentMethod)}
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="pt-1 flex items-center gap-2">
                      {(() => {
                        const nextAction = getNextOrderAction(
                          order.orderStatus,
                          order.fulfillmentType
                        );
                        if (!nextAction) return null;
                        return (
                          <button
                            type="button"
                            disabled={advancingId === order.id}
                            onClick={() => handleQuickAdvance(order)}
                            className="flex-1 inline-flex items-center justify-center px-3 py-1.5 bg-[#777C68] text-white text-xs font-medium hover:bg-[#646957] disabled:opacity-50"
                          >
                            {advancingId === order.id
                              ? 'Updating...'
                              : nextAction.label}
                          </button>
                        );
                      })()}
                      <button
                        type="button"
                        onClick={() => openOrderDetail(order.id)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-[#493D36] text-white text-xs font-medium hover:bg-[#3A302A]"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Manage / Details</span>
                      </button>
                    </div>
                  </AdminRowAccordion>
                );
              })}
            </div>

            {/* Desktop Compact Table */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E9DED3] bg-[#F7F4EF]/60 text-[10px] uppercase tracking-[0.14em] text-[#6A5E56]">
                    <th className="py-2.5 px-4 font-medium">Receipt</th>
                    <th className="py-2.5 px-3 font-medium">Customer &amp; Recipient</th>
                    <th className="py-2.5 px-3 font-medium">Branch</th>
                    <th className="py-2.5 px-3 font-medium">Schedule</th>
                    <th className="py-2.5 px-3 font-medium">Order Status</th>
                    <th className="py-2.5 px-3 font-medium">Payment</th>
                    <th className="py-2.5 px-3 font-medium text-right">Balance Due</th>
                    <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9DED3] text-xs sm:text-sm">
                  {filteredOrders.map((order) => {
                    const nextAction = getNextOrderAction(
                      order.orderStatus,
                      order.fulfillmentType
                    );
                    return (
                    <tr
                      key={order.id}
                      onClick={() => openOrderDetail(order.id)}
                      className="hover:bg-[#F7F4EF]/50 cursor-pointer transition-colors"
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
                          {order.recipientName
                            ? `To: ${order.recipientName} (${formatFulfillmentLabel(order.fulfillmentType)})`
                            : formatFulfillmentLabel(order.fulfillmentType)}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-[#6A5E56] whitespace-nowrap">
                        {formatBranchLabel(order.branchId)}
                      </td>
                      <td className="py-2.5 px-3 tabular-nums text-[#6A5E56] whitespace-nowrap">
                        <div>{formatShortDate(order.scheduledDate)}</div>
                        {order.scheduledTimeSlot && (
                          <div className="text-[11px] text-[#777C68]">
                            {order.scheduledTimeSlot}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <AdminStatusBadge value={order.orderStatus} />
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="flex flex-col items-start gap-0.5">
                          <AdminStatusBadge value={order.paymentStatus} />
                          {order.paymentMethod && (
                            <span className="text-[10px] text-[#6A5E56]">
                              {formatPaymentMethodLabel(order.paymentMethod)}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                        <div className="font-medium text-[#493D36]">
                          {formatPhp(order.balanceDueCentavos)}
                        </div>
                        <div className="text-[11px] text-[#6A5E56]">
                          of {formatPhp(order.totalCentavos)}
                        </div>
                      </td>
                      <td
                        className="py-2.5 px-4 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {nextAction ? (
                          <button
                            type="button"
                            disabled={advancingId === order.id}
                            onClick={() => handleQuickAdvance(order)}
                            className="w-[120px] inline-flex items-center justify-center px-2.5 py-1 bg-[#493D36] text-white text-xs font-medium hover:bg-[#3A302A] disabled:opacity-50 transition-colors"
                          >
                            {advancingId === order.id ? '...' : nextAction.label}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openOrderDetail(order.id)}
                            className="w-[120px] inline-flex items-center justify-center px-2.5 py-1 border border-[#E9DED3] text-xs text-[#6A5E56] hover:text-[#493D36] hover:bg-[#F7F4EF] transition-colors"
                          >
                            View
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
      </div>

      {/* Order Detail Drawer */}
      {(selectedOrder || detailLoading) && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-[#493D36]/35"
            onClick={() => {
              setSelectedOrder(null);
              setEditMode(false);
              setConfirmDeleteOpen(false);
            }}
          />
          <div className="relative w-full max-w-xl bg-white h-dvh overflow-y-auto border-l border-[#E9DED3] p-4 sm:p-6 z-10 space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-[#E9DED3] pb-3">
              <div>
                <p className="text-[11px] uppercase tracking-[0.16em] text-[#777C68]">
                  Order Details
                </p>
                <h2 className="font-serif text-2xl sm:text-3xl text-[#493D36] tabular-nums leading-tight">
                  {selectedOrder?.receiptNumber ?? 'Loading...'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedOrder(null);
                  setEditMode(false);
                  setConfirmDeleteOpen(false);
                }}
                className="p-1.5 text-[#6A5E56] hover:text-[#493D36]"
                aria-label="Close order details"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {detailError && (
              <div className="p-3 bg-[#FDF5F4] border border-[#E2B9B4] text-sm text-[#8F4A43]">
                {detailError}
              </div>
            )}

            {detailLoading || !selectedOrder ? (
              <div className="space-y-3">
                <div className="h-24 bg-[#F7F4EF] animate-pulse" />
                <div className="h-32 bg-[#F7F4EF] animate-pulse" />
              </div>
            ) : (
              <>
                {/* Primary Drawer Action Bar: Next Step, Mark Paid, Generate Receipt, Edit, Delete */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {(() => {
                    const nextAction = getNextOrderAction(
                      selectedOrder.orderStatus,
                      selectedOrder.fulfillmentType
                    );
                    if (!nextAction) return null;
                    return (
                      <button
                        type="button"
                        disabled={advancingId === selectedOrder.id}
                        onClick={() => handleQuickAdvance(selectedOrder)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#777C68] text-white text-[11px] font-medium tracking-[0.05em] uppercase hover:bg-[#646957] disabled:opacity-50 transition-colors whitespace-nowrap"
                      >
                        <span>
                          {advancingId === selectedOrder.id
                            ? 'Updating...'
                            : nextAction.label}
                        </span>
                      </button>
                    );
                  })()}
                  {selectedOrder.balanceDueCentavos > 0 && (
                    <button
                      type="button"
                      disabled={updatingPayment}
                      onClick={async () => {
                        setUpdatingPayment(true);
                        try {
                          const res = await adminApi.updateOrder(
                            selectedOrder.id,
                            {
                              paymentUpdate: {
                                status: 'paid',
                                amountCentavos: selectedOrder.balanceDueCentavos,
                                method: selectedOrder.paymentMethod ?? 'cash',
                                notes: 'Marked paid in full from Order Details.',
                              },
                            }
                          );
                          setSelectedOrder(res.order);
                          hydrateDetailControls(res.order);
                          toast.success(`${selectedOrder.receiptNumber} marked Paid`);
                          await loadOrders();
                          onDataChanged?.();
                        } catch (err) {
                          setDetailError(
                            err instanceof Error
                              ? err.message
                              : 'Unable to mark order paid.'
                          );
                        } finally {
                          setUpdatingPayment(false);
                        }
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#493D36] text-[#F7F4EF] text-[11px] font-medium tracking-[0.05em] uppercase hover:bg-[#3A302A] disabled:opacity-50 transition-colors whitespace-nowrap"
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      <span>Mark Paid</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setReceiptOpen(true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#E9DED3] bg-[#F7F4EF] text-[#493D36] text-[11px] font-medium tracking-[0.05em] uppercase hover:border-[#493D36] transition-colors whitespace-nowrap"
                  >
                    <Receipt className="w-3.5 h-3.5" />
                    <span>Receipt</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => (editMode ? setEditMode(false) : startEditMode())}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#E9DED3] bg-[#F7F4EF] text-[#493D36] text-[11px] font-medium tracking-[0.05em] uppercase hover:border-[#493D36] transition-colors whitespace-nowrap"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>{editMode ? 'Cancel' : 'Edit'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteOpen((prev) => !prev)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#E2B9B4] bg-[#FDF5F4] text-[#8F4A43] text-[11px] font-medium tracking-[0.05em] uppercase hover:bg-[#F9E7E5] transition-colors sm:ml-auto whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>

                {/* Inline Delete Confirmation */}
                {confirmDeleteOpen && (
                  <div className="p-4 bg-[#FDF5F4] border border-[#E2B9B4] space-y-3">
                    <p className="text-sm font-medium text-[#8F4A43]">
                      Delete order {selectedOrder.receiptNumber} permanently?
                    </p>
                    <p className="text-xs text-[#8F4A43]/85">
                      This removes the order along with its line items, status
                      timeline, and recorded payments.
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleDeleteOrder}
                        disabled={deletingOrder}
                        className="px-4 py-2 bg-[#8F4A43] text-white text-xs font-medium hover:bg-[#733B35] disabled:opacity-60"
                      >
                        {deletingOrder ? 'Deleting...' : 'Confirm Delete'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteOpen(false)}
                        className="px-4 py-2 bg-white border border-[#E2B9B4] text-xs text-[#493D36] hover:bg-[#F7F4EF]"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {/* Inline Edit Form OR Read-Only Summary */}
                {editMode ? (
                  <form
                    onSubmit={handleSaveEditOrder}
                    className="border border-[#C9AFA3] bg-[#F7F4EF]/60 p-4 space-y-4 text-sm"
                  >
                    <div className="flex items-center justify-between border-b border-[#E9DED3] pb-2">
                      <p className="text-xs uppercase tracking-[0.14em] text-[#493D36] font-medium">
                        Edit Order Details
                      </p>
                      <span className="text-[11px] text-[#6A5E56]">
                        All fields optional
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="min-w-0">
                        <label className="block text-[11px] uppercase tracking-[0.12em] text-[#6A5E56] mb-1">
                          Branch
                        </label>
                        <select
                          value={editBranchId}
                          onChange={(e) =>
                            setEditBranchId(e.target.value as BranchId)
                          }
                          className="w-full px-3 py-2 bg-white border border-[#E9DED3]"
                        >
                          <option value="calaca">Calaca Branch</option>
                          <option value="lemery">Lemery Branch</option>
                        </select>
                      </div>
                      <div className="min-w-0">
                        <label className="block text-[11px] uppercase tracking-[0.12em] text-[#6A5E56] mb-1">
                          Fulfillment
                        </label>
                        <select
                          value={editFulfillmentType}
                          onChange={(e) => {
                            const next = e.target.value as FulfillmentType;
                            setEditFulfillmentType(next);
                            if (next === 'walk_in') {
                              setEditScheduledTimeSlot('');
                            }
                          }}
                          className="w-full px-3 py-2 bg-white border border-[#E9DED3]"
                        >
                          <option value="delivery">Delivery</option>
                          <option value="pickup">Branch Pickup</option>
                          <option value="walk_in">Walk-in</option>
                        </select>
                      </div>
                      <div className="min-w-0">
                        <label className="block text-[11px] uppercase tracking-[0.12em] text-[#6A5E56] mb-1">
                          Scheduled Date
                        </label>
                        <input
                          type="date"
                          value={editScheduledDate}
                          onChange={(e) => setEditScheduledDate(e.target.value)}
                          className="w-full min-w-0 max-w-full appearance-none px-3 py-2 bg-white border border-[#E9DED3]"
                        />
                      </div>
                      {editFulfillmentType !== 'walk_in' && (
                        <div className="min-w-0">
                          <label className="block text-[11px] uppercase tracking-[0.12em] text-[#6A5E56] mb-1">
                            Time
                          </label>
                          <select
                            value={editScheduledTimeSlot}
                            onChange={(e) =>
                              setEditScheduledTimeSlot(e.target.value)
                            }
                            className="w-full px-3 py-2 bg-white border border-[#E9DED3]"
                          >
                            <option value="">— Skip / Flexible —</option>
                            {TIME_SLOT_OPTIONS.map((slot) => (
                              <option key={slot.value} value={slot.value}>
                                {slot.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.12em] text-[#6A5E56] mb-1">
                          Customer Name
                        </label>
                        <input
                          type="text"
                          value={editCustomerName}
                          onChange={(e) => setEditCustomerName(e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-[#E9DED3]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.12em] text-[#6A5E56] mb-1">
                          Customer Phone
                        </label>
                        <input
                          type="text"
                          value={editCustomerPhone}
                          onChange={(e) => setEditCustomerPhone(e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-[#E9DED3]"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] uppercase tracking-[0.12em] text-[#6A5E56] mb-1">
                          Customer Email
                        </label>
                        <input
                          type="email"
                          value={editCustomerEmail}
                          onChange={(e) => setEditCustomerEmail(e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-[#E9DED3]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.12em] text-[#6A5E56] mb-1">
                          Recipient Name
                        </label>
                        <input
                          type="text"
                          value={editRecipientName}
                          onChange={(e) => setEditRecipientName(e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-[#E9DED3]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.12em] text-[#6A5E56] mb-1">
                          Recipient Phone
                        </label>
                        <input
                          type="text"
                          value={editRecipientPhone}
                          onChange={(e) => setEditRecipientPhone(e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-[#E9DED3]"
                        />
                      </div>
                    </div>

                    {editFulfillmentType === 'delivery' && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] uppercase tracking-[0.12em] text-[#6A5E56] mb-1">
                            Delivery Address
                          </label>
                          <input
                            type="text"
                            value={editDeliveryAddress}
                            onChange={(e) =>
                              setEditDeliveryAddress(e.target.value)
                            }
                            className="w-full px-3 py-2 bg-white border border-[#E9DED3]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] uppercase tracking-[0.12em] text-[#6A5E56] mb-1">
                            Delivery Fee (₱)
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="1"
                            value={editDeliveryFeePesos}
                            onChange={(e) =>
                              setEditDeliveryFeePesos(e.target.value)
                            }
                            className="w-full px-3 py-2 bg-white border border-[#E9DED3] tabular-nums"
                          />
                        </div>
                      </div>
                    )}

                    {/* Edit Bouquet Items */}
                    <div className="bg-white border border-[#E9DED3] p-3 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] uppercase tracking-[0.12em] text-[#6A5E56]">
                          Arrangements
                        </span>
                        {products.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setEditItems((prev) => [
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
                      {editItems.length === 0 ? (
                        <p className="text-xs text-[#6A5E56]">
                          No catalog items attached.
                        </p>
                      ) : (
                        editItems.map((row, idx) => (
                          <div key={idx} className="flex items-center gap-2">
                            <select
                              value={row.productId}
                              onChange={(e) =>
                                setEditItems((prev) =>
                                  prev.map((item, i) =>
                                    i === idx
                                      ? { ...item, productId: e.target.value }
                                      : item
                                  )
                                )
                              }
                              className="flex-1 min-w-0 px-2.5 py-1.5 bg-[#F7F4EF] border border-[#E9DED3] text-xs"
                            >
                              <option value="">— Select arrangement —</option>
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
                              value={row.quantity}
                              onChange={(e) =>
                                setEditItems((prev) =>
                                  prev.map((item, i) =>
                                    i === idx
                                      ? {
                                          ...item,
                                          quantity: Math.max(
                                            1,
                                            Number.parseInt(e.target.value, 10) ||
                                              1
                                          ),
                                        }
                                      : item
                                  )
                                )
                              }
                              className="w-16 px-2 py-1.5 bg-[#F7F4EF] border border-[#E9DED3] text-xs tabular-nums"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setEditItems((prev) =>
                                  prev.filter((_, i) => i !== idx)
                                )
                              }
                              className="p-1.5 text-[#6A5E56] hover:text-[#8F4A43]"
                              aria-label="Remove arrangement"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>

                    <div>
                      <label className="block text-[11px] uppercase tracking-[0.12em] text-[#6A5E56] mb-1">
                        Order Total Amount (₱)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={editTotalPesos}
                        onChange={(e) => setEditTotalPesos(e.target.value)}
                        placeholder="Leave blank to calculate from items"
                        className="w-full px-3 py-2 bg-white border border-[#E9DED3] tabular-nums"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] uppercase tracking-[0.12em] text-[#6A5E56] mb-1">
                        Card Message
                      </label>
                      <textarea
                        rows={2}
                        value={editCardMessage}
                        onChange={(e) => setEditCardMessage(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-[#E9DED3]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] uppercase tracking-[0.12em] text-[#6A5E56] mb-1">
                        Internal Notes
                      </label>
                      <input
                        type="text"
                        value={editNotes}
                        onChange={(e) => setEditNotes(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-[#E9DED3]"
                      />
                    </div>

                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setEditMode(false)}
                        className="px-4 py-2 bg-white border border-[#E9DED3] text-xs text-[#493D36] hover:bg-[#F7F4EF]"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={savingEdit}
                        className="px-5 py-2 bg-[#493D36] text-white text-xs font-medium hover:bg-[#3A302A] disabled:opacity-60"
                      >
                        {savingEdit ? 'Saving...' : 'Save Changes'}
                      </button>
                    </div>
                  </form>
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
                        {selectedOrder.scheduledTimeSlot && (
                          <p className="text-xs text-[#777C68] mt-0.5">
                            Time: {selectedOrder.scheduledTimeSlot}
                          </p>
                        )}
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
                      {selectedOrder.notes && (
                        <div className="sm:col-span-2">
                          <p className="text-[11px] uppercase tracking-[0.14em] text-[#6A5E56] mb-0.5">
                            Internal Notes
                          </p>
                          <p className="text-[#493D36]">{selectedOrder.notes}</p>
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
                            No catalog arrangements logged on this order.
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
                        {selectedOrder.deliveryFeeCentavos > 0 && (
                          <div className="flex justify-between text-[#6A5E56]">
                            <span>Delivery Fee</span>
                            <span className="tabular-nums">
                              {formatPhp(selectedOrder.deliveryFeeCentavos)}
                            </span>
                          </div>
                        )}
                        <div className="flex justify-between font-medium text-[#493D36]">
                          <span>Order Total</span>
                          <span className="tabular-nums">
                            {formatPhp(selectedOrder.totalCentavos)}
                          </span>
                        </div>
                        <div className="flex justify-between text-[#777C68]">
                          <span>Amount Paid</span>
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
                  </>
                )}

                {/* Update Payment Accordion */}
                <AdminAccordion
                  compact
                  title="Update Payment"
                  rightMeta={
                    <div className="flex items-center gap-1.5">
                      <CreditCard className="w-3.5 h-3.5 text-[#777C68] hidden sm:block" />
                      <AdminStatusBadge value={selectedOrder.paymentStatus} />
                    </div>
                  }
                >
                  <form onSubmit={handleUpdatePayment} className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-sm">
                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.12em] text-[#6A5E56] mb-1">
                          Status
                        </label>
                        <select
                          value={payStatus}
                          onChange={(e) => {
                            const next = e.target.value as SimplePaymentStatus;
                            setPayStatus(next);
                            if (
                              next === 'paid' &&
                              selectedOrder.balanceDueCentavos > 0
                            ) {
                              setPayAmountPesos(
                                centavosToPesoString(
                                  selectedOrder.balanceDueCentavos
                                )
                              );
                            } else if (next === 'unpaid') {
                              setPayAmountPesos('');
                            }
                          }}
                          className="w-full px-2.5 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                        >
                          {PAYMENT_STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.12em] text-[#6A5E56] mb-1">
                          Method
                        </label>
                        <select
                          value={payMethod}
                          onChange={(e) =>
                            setPayMethod(e.target.value as PaymentMethod)
                          }
                          className="w-full px-2.5 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                        >
                          {PAYMENT_METHOD_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.12em] text-[#6A5E56] mb-1">
                          Amount (₱)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          disabled={payStatus === 'unpaid'}
                          value={payAmountPesos}
                          onChange={(e) => setPayAmountPesos(e.target.value)}
                          placeholder={
                            payStatus === 'unpaid'
                              ? '0'
                              : centavosToPesoString(
                                  selectedOrder.balanceDueCentavos
                                ) || '0.00'
                          }
                          className="w-full px-2.5 py-2 bg-[#F7F4EF] border border-[#E9DED3] tabular-nums disabled:opacity-50"
                        />
                      </div>
                    </div>

                    {payStatus !== 'unpaid' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-sm">
                        <input
                          type="text"
                          value={payReference}
                          onChange={(e) => setPayReference(e.target.value)}
                          placeholder="Ref # (optional)"
                          className="px-2.5 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                        />
                        <input
                          type="text"
                          value={payNote}
                          onChange={(e) => setPayNote(e.target.value)}
                          placeholder="Payment note (optional)"
                          className="px-2.5 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                        />
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={updatingPayment}
                      className="w-full py-2 bg-[#777C68] text-white text-xs sm:text-sm font-medium hover:bg-[#646956] disabled:opacity-60 transition-colors"
                    >
                      {updatingPayment
                        ? 'Updating Payment...'
                        : 'Save Payment Update'}
                    </button>

                    {selectedOrder.payments &&
                      selectedOrder.payments.length > 0 && (
                        <div className="pt-2 border-t border-[#E9DED3] space-y-1">
                          <p className="text-[10px] uppercase tracking-[0.12em] text-[#6A5E56]">
                            Recorded Payments
                          </p>
                          {selectedOrder.payments.map((pmt) => (
                            <div
                              key={pmt.id}
                              className="flex items-center justify-between gap-2 text-xs py-0.5"
                            >
                              <span className="text-[#493D36] truncate">
                                {formatPaymentMethodLabel(pmt.paymentMethod)} ·{' '}
                                <span className="capitalize">
                                  {pmt.paymentKind}
                                </span>
                                {pmt.referenceNumber
                                  ? ` (${pmt.referenceNumber})`
                                  : ''}
                              </span>
                              <span className="tabular-nums font-medium text-[#493D36] shrink-0">
                                {formatPhp(pmt.amountCentavos)}{' '}
                                <span className="text-[10px] uppercase text-[#6A5E56]">
                                  [{pmt.verificationStatus.replace(/_/g, ' ')}]
                                </span>
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                  </form>
                </AdminAccordion>

                {/* Status Update Accordion */}
                <AdminAccordion
                  compact
                  title="Update Order Status"
                  rightMeta={
                    <AdminStatusBadge value={selectedOrder.orderStatus} />
                  }
                >
                  <form
                    onSubmit={handleUpdateOrderStatus}
                    className="space-y-2.5"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <select
                        value={nextOrderStatus}
                        onChange={(e) =>
                          setNextOrderStatus(e.target.value as OrderStatus)
                        }
                        className="px-2.5 py-2 bg-[#F7F4EF] border border-[#E9DED3] text-sm"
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
                        className="px-2.5 py-2 bg-[#F7F4EF] border border-[#E9DED3] text-sm"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={updatingStatus}
                      className="w-full py-2 bg-[#493D36] text-white text-xs sm:text-sm font-medium hover:bg-[#3A302A] disabled:opacity-60"
                    >
                      {updatingStatus ? 'Updating...' : 'Save Order Status'}
                    </button>
                  </form>
                </AdminAccordion>

                {/* Status Timeline Accordion */}
                {selectedOrder.history && selectedOrder.history.length > 0 && (
                  <AdminAccordion
                    compact
                    title="Status Timeline"
                    rightMeta={
                      <span className="text-[11px] text-[#6A5E56] tabular-nums">
                        {selectedOrder.history.length} events
                      </span>
                    }
                    contentClassName="p-0"
                  >
                    <div className="divide-y divide-[#E9DED3] text-xs sm:text-sm">
                      {selectedOrder.history.map((entry) => (
                        <div key={entry.id} className="px-3.5 py-2">
                          <div className="flex items-center justify-between gap-2">
                            <AdminStatusBadge value={entry.toStatus} />
                            <span className="text-[11px] text-[#6A5E56]">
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
                  </AdminAccordion>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Generate Receipt Modal */}
      {receiptOpen && selectedOrder && (
        <OrderReceiptModal
          order={selectedOrder}
          onClose={() => setReceiptOpen(false)}
        />
      )}

      {productionSheetOpen && (
        <ProductionSheetModal
          orders={productionSheetOrders}
          loading={productionSheetLoading}
          filterSummary={productionFilterSummary}
          onClose={() => setProductionSheetOpen(false)}
        />
      )}

      {/* Create Studio Order Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#493D36]/40"
            onClick={() => setCreateOpen(false)}
          />
          <div className="relative bg-white border border-[#E9DED3] w-full max-w-2xl max-h-[92dvh] overflow-y-auto p-4 sm:p-6 z-10">
            <div className="flex items-center justify-between border-b border-[#E9DED3] pb-3 mb-4">
              <div>
                <h2 className="font-serif text-xl sm:text-2xl text-[#493D36]">
                  Create Studio Order
                </h2>
                <p className="text-xs text-[#6A5E56]">
                  All fields optional — fill in what you have or skip any detail.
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
              <div className="mb-3 p-3 bg-[#FDF5F4] border border-[#E2B9B4] text-xs sm:text-sm text-[#8F4A43]">
                {createError}
              </div>
            )}

            <form onSubmit={handleCreateOrder} className="space-y-3 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                    onChange={(e) => {
                      const next = e.target.value as FulfillmentType;
                      setFulfillmentType(next);
                      if (next === 'walk_in') {
                        setScheduledTimeSlot('');
                      }
                    }}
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
                {fulfillmentType !== 'walk_in' && (
                  <div className="min-w-0">
                    <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                      Time
                    </label>
                    <select
                      value={scheduledTimeSlot}
                      onChange={(e) => setScheduledTimeSlot(e.target.value)}
                      className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                    >
                      <option value="">— Skip / Select time slot —</option>
                      {TIME_SLOT_OPTIONS.map((slot) => (
                        <option key={slot.value} value={slot.value}>
                          {slot.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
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

              {fulfillmentType === 'delivery' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] uppercase tracking-[0.12em] text-[#6A5E56] mb-1">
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
                    <label className="block text-[11px] uppercase tracking-[0.12em] text-[#6A5E56] mb-1">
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
                    No active catalog products yet — you can still save this
                    order without items and enter an amount below.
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
                              i === idx
                                ? { ...row, productId: e.target.value }
                                : row
                            )
                          )
                        }
                        className="flex-1 min-w-0 px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                      >
                        <option value="">
                          — Skip / Select an arrangement —
                        </option>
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

              {/* Payment Entry Section */}
              <div className="border border-[#E9DED3] p-4 space-y-3 bg-[#F7F4EF]/40">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs uppercase tracking-[0.14em] text-[#6A5E56]">
                    Payment
                  </span>
                  {estimatedCreateTotalCentavos > 0 && (
                    <span className="text-xs text-[#777C68] tabular-nums">
                      Catalog + Fee Total:{' '}
                      {formatPhp(estimatedCreateTotalCentavos)}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                      {paymentStatus === 'partially_paid'
                        ? 'Amount Paid (₱)'
                        : 'Amount (₱)'}
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={paymentAmountPesos}
                      onChange={(e) => setPaymentAmountPesos(e.target.value)}
                      placeholder={
                        estimatedCreateTotalCentavos > 0
                          ? centavosToPesoString(estimatedCreateTotalCentavos)
                          : '0.00'
                      }
                      className="w-full px-3 py-2 bg-white border border-[#E9DED3] tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                      Status
                    </label>
                    <select
                      value={paymentStatus}
                      onChange={(e) =>
                        setPaymentStatus(e.target.value as SimplePaymentStatus)
                      }
                      className="w-full px-3 py-2 bg-white border border-[#E9DED3]"
                    >
                      {PAYMENT_STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                      Method
                    </label>
                    <select
                      value={paymentMethod}
                      onChange={(e) =>
                        setPaymentMethod(e.target.value as PaymentMethod)
                      }
                      className="w-full px-3 py-2 bg-white border border-[#E9DED3]"
                    >
                      {PAYMENT_METHOD_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {paymentStatus === 'partially_paid' &&
                  draftItemsTotalCentavos === 0 && (
                    <div>
                      <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                        Full Order Total (₱, Optional)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={customTotalPesos}
                        onChange={(e) => setCustomTotalPesos(e.target.value)}
                        placeholder="Enter full order total to calculate balance due"
                        className="w-full px-3 py-2 bg-white border border-[#E9DED3] tabular-nums"
                      />
                    </div>
                  )}
              </div>

              <AdminAccordion
                compact
                title="Recipient, Card & Notes (Optional)"
                subtitle="Expand to add recipient contact, card message, or internal notes."
              >
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] uppercase tracking-[0.12em] text-[#6A5E56] mb-1">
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
                      <label className="block text-[11px] uppercase tracking-[0.12em] text-[#6A5E56] mb-1">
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

                  <div>
                    <label className="block text-[11px] uppercase tracking-[0.12em] text-[#6A5E56] mb-1">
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
                    <label className="block text-[11px] uppercase tracking-[0.12em] text-[#6A5E56] mb-1">
                      Internal Notes
                    </label>
                    <input
                      type="text"
                      value={orderNotes}
                      onChange={(e) => setOrderNotes(e.target.value)}
                      className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                    />
                  </div>
                </div>
              </AdminAccordion>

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
