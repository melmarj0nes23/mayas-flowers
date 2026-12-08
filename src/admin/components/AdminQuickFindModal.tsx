import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Flower2,
  MessageSquare,
  Plus,
  Search,
  ShoppingBag,
  Users,
  X,
} from 'lucide-react';
import type {
  AdminCustomer,
  AdminInquiry,
  AdminOrder,
  AdminProduct,
  AdminSection,
} from '../../types/admin';
import type { BranchId } from '../../types/storefront';
import { adminApi, formatBranchLabel, formatPhp } from '../api/adminClient';
import { AdminStatusBadge } from './AdminStatusBadge';

interface AdminQuickFindModalProps {
  open: boolean;
  branchId: BranchId | 'all';
  onClose: () => void;
  onSelectOrder: (orderId: string) => void;
  onSelectCustomer: (customerId: string) => void;
  onSelectInquiry: (inquiryId: string) => void;
  onNavigateSection: (section: AdminSection) => void;
  onCreateNewOrder: () => void;
}

export function AdminQuickFindModal({
  open,
  branchId,
  onClose,
  onSelectOrder,
  onSelectCustomer,
  onSelectInquiry,
  onNavigateSection,
  onCreateNewOrder,
}: AdminQuickFindModalProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [customers, setCustomers] = useState<AdminCustomer[]>([]);
  const [inquiries, setInquiries] = useState<AdminInquiry[]>([]);
  const [products, setProducts] = useState<AdminProduct[]>([]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setLoading(true);
    Promise.all([
      adminApi.getOrders({ branchId }),
      adminApi.getCustomers(),
      adminApi.getInquiries({ branchId }),
      adminApi.getProducts(),
    ])
      .then(([ordRes, custRes, inqRes, prodRes]) => {
        setOrders(ordRes.orders);
        setCustomers(custRes.customers);
        setInquiries(inqRes.inquiries);
        setProducts(prodRes.products);
      })
      .catch(() => {
        // ignore quick-find background errors
      })
      .finally(() => setLoading(false));

    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 30);
    return () => window.clearTimeout(timer);
  }, [open, branchId]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const needle = query.trim().toLowerCase();

  const matchedOrders = useMemo(() => {
    if (!needle) return orders.slice(0, 4);
    return orders
      .filter(
        (o) =>
          (o.receiptNumber ?? '').toLowerCase().includes(needle) ||
          (o.customerName ?? '').toLowerCase().includes(needle) ||
          (o.recipientName ?? '').toLowerCase().includes(needle) ||
          (o.customerPhone ?? '').toLowerCase().includes(needle)
      )
      .slice(0, 5);
  }, [orders, needle]);

  const matchedCustomers = useMemo(() => {
    if (!needle) return [];
    return customers
      .filter(
        (c) =>
          c.name.toLowerCase().includes(needle) ||
          c.email.toLowerCase().includes(needle) ||
          (c.phone ?? '').toLowerCase().includes(needle)
      )
      .slice(0, 4);
  }, [customers, needle]);

  const matchedInquiries = useMemo(() => {
    if (!needle) return inquiries.filter((i) => i.status !== 'closed').slice(0, 3);
    return inquiries
      .filter(
        (i) =>
          i.customerName.toLowerCase().includes(needle) ||
          (i.phone ?? '').toLowerCase().includes(needle) ||
          i.message.toLowerCase().includes(needle)
      )
      .slice(0, 4);
  }, [inquiries, needle]);

  const matchedProducts = useMemo(() => {
    if (!needle) return [];
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(needle) ||
          p.shortDescription.toLowerCase().includes(needle)
      )
      .slice(0, 4);
  }, [products, needle]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Quick find in Maya's Studio Admin"
      className="fixed inset-0 z-[65] flex items-start justify-center bg-[#493D36]/40 backdrop-blur-[1px] pt-12 sm:pt-20 px-3 sm:px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white border border-[#E9DED3] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 px-3.5 py-3 border-b border-[#E9DED3] bg-[#F7F4EF]/70">
          <Search className="w-4 h-4 text-[#6A5E56] shrink-0" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to receipt #, customer, phone, inquiry, or bouquet..."
            className="flex-1 bg-transparent text-sm text-[#493D36] placeholder:text-[#6A5E56]/70 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick find"
            className="p-1 text-[#6A5E56] hover:text-[#493D36]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[65dvh] overflow-y-auto divide-y divide-[#E9DED3]">
          {/* Quick Actions */}
          <div className="p-2.5 bg-[#F7F4EF]/40">
            <p className="px-2 pb-1.5 text-[10px] uppercase tracking-[0.14em] text-[#777C68]">
              Quick Actions
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onCreateNewOrder();
                }}
                className="flex items-center gap-1.5 px-2.5 py-2 bg-white border border-[#E9DED3] text-xs font-medium text-[#493D36] hover:border-[#493D36] transition-colors"
              >
                <Plus className="w-3.5 h-3.5 text-[#777C68]" />
                <span>New Order</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigateSection('payments');
                }}
                className="flex items-center justify-between px-2.5 py-2 bg-white border border-[#E9DED3] text-xs text-[#493D36] hover:border-[#493D36] transition-colors"
              >
                <span>Payments</span>
                <ArrowRight className="w-3 h-3 text-[#6A5E56]" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigateSection('inquiries');
                }}
                className="flex items-center justify-between px-2.5 py-2 bg-white border border-[#E9DED3] text-xs text-[#493D36] hover:border-[#493D36] transition-colors"
              >
                <span>Inquiries</span>
                <ArrowRight className="w-3 h-3 text-[#6A5E56]" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigateSection('expenses');
                }}
                className="flex items-center justify-between px-2.5 py-2 bg-white border border-[#E9DED3] text-xs text-[#493D36] hover:border-[#493D36] transition-colors"
              >
                <span>Expenses</span>
                <ArrowRight className="w-3 h-3 text-[#6A5E56]" />
              </button>
            </div>
          </div>

          {loading ? (
            <div className="p-4 text-xs text-[#6A5E56]">Searching studio records...</div>
          ) : (
            <>
              {matchedOrders.length > 0 && (
                <div className="p-2">
                  <p className="px-2 py-1 text-[10px] uppercase tracking-[0.14em] text-[#777C68] flex items-center gap-1.5">
                    <ShoppingBag className="w-3 h-3" />
                    <span>{needle ? 'Matching Orders' : 'Recent Orders'}</span>
                  </p>
                  {matchedOrders.map((order) => (
                    <button
                      key={order.id}
                      type="button"
                      onClick={() => {
                        onClose();
                        onSelectOrder(order.id);
                      }}
                      className="w-full text-left px-2.5 py-2 hover:bg-[#F7F4EF] flex items-center justify-between gap-2 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold tabular-nums text-[#493D36]">
                            {order.receiptNumber}
                          </span>
                          <AdminStatusBadge value={order.orderStatus} />
                        </div>
                        <p className="text-xs text-[#6A5E56] truncate">
                          {order.customerName || 'Walk-in'} · {formatBranchLabel(order.branchId)} ·{' '}
                          {order.scheduledDate}
                        </p>
                      </div>
                      <span className="text-xs font-medium tabular-nums text-[#493D36] shrink-0">
                        {formatPhp(order.totalCentavos)}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {matchedCustomers.length > 0 && (
                <div className="p-2">
                  <p className="px-2 py-1 text-[10px] uppercase tracking-[0.14em] text-[#777C68] flex items-center gap-1.5">
                    <Users className="w-3 h-3" />
                    <span>Customers</span>
                  </p>
                  {matchedCustomers.map((customer) => (
                    <button
                      key={customer.id}
                      type="button"
                      onClick={() => {
                        onClose();
                        onSelectCustomer(customer.id);
                      }}
                      className="w-full text-left px-2.5 py-2 hover:bg-[#F7F4EF] flex items-center justify-between gap-2 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#493D36] truncate">
                          {customer.name}
                        </p>
                        <p className="text-[11px] text-[#6A5E56] truncate">
                          {customer.phone || customer.email}
                        </p>
                      </div>
                      <span className="text-[11px] text-[#6A5E56] tabular-nums shrink-0">
                        {customer.ordersCount} orders
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {matchedInquiries.length > 0 && (
                <div className="p-2">
                  <p className="px-2 py-1 text-[10px] uppercase tracking-[0.14em] text-[#777C68] flex items-center gap-1.5">
                    <MessageSquare className="w-3 h-3" />
                    <span>{needle ? 'Inquiries' : 'Open Inquiries'}</span>
                  </p>
                  {matchedInquiries.map((inquiry) => (
                    <button
                      key={inquiry.id}
                      type="button"
                      onClick={() => {
                        onClose();
                        onSelectInquiry(inquiry.id);
                      }}
                      className="w-full text-left px-2.5 py-2 hover:bg-[#F7F4EF] flex items-center justify-between gap-2 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#493D36] truncate">
                          {inquiry.customerName} · {inquiry.occasion || 'Inquiry'}
                        </p>
                        <p className="text-[11px] text-[#6A5E56] truncate">
                          {inquiry.message}
                        </p>
                      </div>
                      <AdminStatusBadge value={inquiry.status} />
                    </button>
                  ))}
                </div>
              )}

              {matchedProducts.length > 0 && (
                <div className="p-2">
                  <p className="px-2 py-1 text-[10px] uppercase tracking-[0.14em] text-[#777C68] flex items-center gap-1.5">
                    <Flower2 className="w-3 h-3" />
                    <span>Catalog</span>
                  </p>
                  {matchedProducts.map((product) => (
                    <button
                      key={product.id}
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigateSection('products');
                      }}
                      className="w-full text-left px-2.5 py-2 hover:bg-[#F7F4EF] flex items-center justify-between gap-2 transition-colors"
                    >
                      <span className="text-xs font-medium text-[#493D36] truncate">
                        {product.name}
                      </span>
                      <span className="text-xs text-[#6A5E56] tabular-nums shrink-0">
                        {formatPhp(product.priceCentavos)}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {needle &&
                matchedOrders.length === 0 &&
                matchedCustomers.length === 0 &&
                matchedInquiries.length === 0 &&
                matchedProducts.length === 0 && (
                  <div className="p-6 text-center text-xs text-[#6A5E56]">
                    No matching orders, customers, inquiries, or bouquets for &ldquo;{query}&rdquo;.
                  </div>
                )}
            </>
          )}
        </div>

        <div className="px-3.5 py-2 bg-[#F7F4EF] border-t border-[#E9DED3] flex items-center justify-between text-[11px] text-[#6A5E56]">
          <span>Press Esc to close</span>
          <span className="hidden sm:inline">Shortcut: ⌘K / Ctrl+K</span>
        </div>
      </div>
    </div>
  );
}
