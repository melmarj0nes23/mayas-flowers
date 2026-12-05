import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Eye, Plus, Search, Users, X } from 'lucide-react';
import type { AdminCustomer, AdminOrder } from '../../types/admin';
import type { BranchId } from '../../types/storefront';
import {
  adminApi,
  formatBranchLabel,
  formatPhp,
  formatShortDate,
} from '../api/adminClient';
import { AdminStatusBadge } from '../components/AdminStatusBadge';

export function CustomersPage() {
  const [customers, setCustomers] = useState<AdminCustomer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Detail Drawer
  const [selectedCustomer, setSelectedCustomer] =
    useState<AdminCustomer | null>(null);
  const [customerOrders, setCustomerOrders] = useState<AdminOrder[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);

  // Add / Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [preferredBranchId, setPreferredBranchId] = useState<BranchId | ''>(
    'calaca'
  );
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminApi.getCustomers(searchQuery);
      setCustomers(res.customers);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load customers.'
      );
    } finally {
      setLoading(false);
    }
  }, [searchQuery]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  const openCustomerDetail = async (id: string) => {
    setDetailLoading(true);
    try {
      const res = await adminApi.getCustomerDetail(id);
      setSelectedCustomer(res.customer);
      setCustomerOrders(res.orders);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load customer details.'
      );
    } finally {
      setDetailLoading(false);
    }
  };

  const openAddModal = () => {
    setEditingId(null);
    setName('');
    setEmail('');
    setPhone('');
    setPreferredBranchId('calaca');
    setAddress('');
    setNotes('');
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (customer: AdminCustomer) => {
    setEditingId(customer.id);
    setName(customer.name);
    setEmail(customer.email);
    setPhone(customer.phone ?? '');
    setPreferredBranchId(customer.preferredBranchId ?? '');
    setAddress(customer.address ?? '');
    setNotes(customer.notes ?? '');
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!name.trim() || (!editingId && !email.trim())) {
      setFormError('Customer name and valid email are required.');
      return;
    }

    setSaving(true);
    try {
      if (editingId) {
        await adminApi.updateCustomer(editingId, {
          name: name.trim(),
          phone: phone.trim(),
          preferredBranchId,
          address: address.trim(),
          notes: notes.trim(),
        });
        if (selectedCustomer?.id === editingId) {
          await openCustomerDetail(editingId);
        }
      } else {
        await adminApi.createCustomer({
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          preferredBranchId,
          address: address.trim(),
          notes: notes.trim(),
        });
      }
      setModalOpen(false);
      await loadCustomers();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to save customer.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {error && (
        <div className="p-4 bg-[#FDF5F4] border border-[#E2B9B4] text-sm text-[#8F4A43]">
          {error}
        </div>
      )}

      <div className="bg-white border border-[#E9DED3] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="relative flex-1 min-w-0 sm:max-w-sm">
          <Search className="w-4 h-4 text-[#6A5E56] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search customer name, email, phone..."
            className="w-full pl-9 pr-3 py-2 bg-[#F7F4EF] border border-[#E9DED3] text-sm text-[#493D36] focus:outline-none focus:border-[#777C68]"
          />
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#493D36] text-white text-sm font-medium hover:bg-[#3A302A] shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add Customer</span>
        </button>
      </div>

      <div className="bg-white border border-[#E9DED3]">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-12 bg-[#F7F4EF] animate-pulse" />
            ))}
          </div>
        ) : customers.length === 0 ? (
          <div className="px-6 py-16 text-center max-w-md mx-auto">
            <Users className="w-8 h-8 text-[#C9AFA3] mx-auto mb-3" />
            <p className="font-serif text-2xl text-[#493D36] mb-2">
              No customer profiles yet
            </p>
            <p className="text-sm text-[#6A5E56] mb-6">
              Customers are saved automatically when studio orders are created,
              or you can add VIP client profiles directly.
            </p>
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#493D36] text-white text-sm font-medium hover:bg-[#3A302A]"
            >
              <Plus className="w-4 h-4" />
              <span>Add First Customer</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E9DED3] bg-[#F7F4EF]/60 text-[11px] uppercase tracking-[0.14em] text-[#6A5E56]">
                  <th className="py-3 px-6 font-medium">Customer</th>
                  <th className="py-3 px-4 font-medium">Phone</th>
                  <th className="py-3 px-4 font-medium">Preferred Branch</th>
                  <th className="py-3 px-4 font-medium text-right">Orders</th>
                  <th className="py-3 px-4 font-medium text-right">Total Paid</th>
                  <th className="py-3 px-6 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9DED3] text-sm">
                {customers.map((customer) => (
                  <tr key={customer.id} className="hover:bg-[#F7F4EF]/40">
                    <td className="py-3.5 px-6 whitespace-nowrap">
                      <div className="font-medium text-[#493D36]">
                        {customer.name}
                      </div>
                      <div className="text-xs text-[#6A5E56]">
                        {customer.email}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-[#6A5E56] whitespace-nowrap">
                      {customer.phone || '—'}
                    </td>
                    <td className="py-3.5 px-4 text-[#6A5E56] whitespace-nowrap">
                      {customer.preferredBranchId
                        ? formatBranchLabel(customer.preferredBranchId)
                        : 'No preference'}
                    </td>
                    <td className="py-3.5 px-4 text-right tabular-nums whitespace-nowrap">
                      {customer.ordersCount}
                    </td>
                    <td className="py-3.5 px-4 text-right font-medium tabular-nums whitespace-nowrap">
                      {formatPhp(customer.totalSpentCentavos)}
                    </td>
                    <td className="py-3.5 px-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openCustomerDetail(customer.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#E9DED3] text-xs font-medium text-[#493D36] hover:bg-[#F7F4EF]"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Profile</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(customer)}
                          className="px-3 py-1.5 border border-[#E9DED3] text-xs font-medium text-[#493D36] hover:bg-[#F7F4EF]"
                        >
                          Edit
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Customer Detail Drawer */}
      {(selectedCustomer || detailLoading) && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-[#493D36]/35"
            onClick={() => setSelectedCustomer(null)}
          />
          <div className="relative w-full max-w-lg bg-white h-dvh overflow-y-auto border-l border-[#E9DED3] p-5 sm:p-8 z-10 space-y-6">
            <div className="flex items-start justify-between border-b border-[#E9DED3] pb-4">
              <div>
                <p className="text-xs uppercase tracking-[0.16em] text-[#777C68]">
                  Customer Profile
                </p>
                <h2 className="font-serif text-3xl text-[#493D36]">
                  {selectedCustomer?.name ?? 'Loading...'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCustomer(null)}
                className="p-2 text-[#6A5E56] hover:text-[#493D36]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {detailLoading || !selectedCustomer ? (
              <div className="h-32 bg-[#F7F4EF] animate-pulse" />
            ) : (
              <>
                <div className="bg-[#F7F4EF] border border-[#E9DED3] p-4 space-y-2 text-sm break-words">
                  <p className="break-all">
                    <span className="text-[#6A5E56]">Email:</span>{' '}
                    {selectedCustomer.email}
                  </p>
                  <p>
                    <span className="text-[#6A5E56]">Phone:</span>{' '}
                    {selectedCustomer.phone || '—'}
                  </p>
                  <p>
                    <span className="text-[#6A5E56]">Preferred Branch:</span>{' '}
                    {selectedCustomer.preferredBranchId
                      ? formatBranchLabel(selectedCustomer.preferredBranchId)
                      : '—'}
                  </p>
                  <p>
                    <span className="text-[#6A5E56]">Address:</span>{' '}
                    {selectedCustomer.address || '—'}
                  </p>
                  {selectedCustomer.notes && (
                    <p>
                      <span className="text-[#6A5E56]">Notes:</span>{' '}
                      {selectedCustomer.notes}
                    </p>
                  )}
                </div>

                <div className="space-y-3">
                  <h3 className="text-xs uppercase tracking-[0.16em] text-[#6A5E56]">
                    Order History ({customerOrders.length})
                  </h3>
                  {customerOrders.length === 0 ? (
                    <p className="text-sm text-[#6A5E56]">
                      No orders linked to this customer yet.
                    </p>
                  ) : (
                    <div className="border border-[#E9DED3] divide-y divide-[#E9DED3] text-sm">
                      {customerOrders.map((ord) => (
                        <div
                          key={ord.id}
                          className="p-3.5 flex items-center justify-between"
                        >
                          <div>
                            <p className="font-medium tabular-nums">
                              {ord.receiptNumber}
                            </p>
                            <p className="text-xs text-[#6A5E56]">
                              {formatShortDate(ord.scheduledDate)} ·{' '}
                              {formatBranchLabel(ord.branchId)}
                            </p>
                          </div>
                          <div className="text-right space-y-1">
                            <p className="font-medium tabular-nums">
                              {formatPhp(ord.totalCentavos)}
                            </p>
                            <AdminStatusBadge value={ord.orderStatus} />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#493D36]/40"
            onClick={() => setModalOpen(false)}
          />
          <div className="relative bg-white border border-[#E9DED3] w-full max-w-lg max-h-[90dvh] overflow-y-auto p-5 sm:p-8 z-10">
            <div className="flex items-center justify-between border-b border-[#E9DED3] pb-4 mb-5">
              <h2 className="font-serif text-2xl text-[#493D36]">
                {editingId ? 'Edit Customer' : 'Add Customer'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-[#6A5E56]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="mb-4 p-3 bg-[#FDF5F4] border border-[#E2B9B4] text-sm text-[#8F4A43]">
                {formError}
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-4 text-sm">
              <div>
                <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                />
              </div>

              {!editingId && (
                <div>
                  <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                    Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                    Phone
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                    Preferred Branch
                  </label>
                  <select
                    value={preferredBranchId}
                    onChange={(e) =>
                      setPreferredBranchId(e.target.value as BranchId | '')
                    }
                    className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                  >
                    <option value="">No preference</option>
                    <option value="calaca">Calaca Branch</option>
                    <option value="lemery">Lemery Branch</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                  Delivery Address
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                />
              </div>

              <div>
                <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                  Client Preferences / Notes
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="w-full sm:w-auto px-4 py-2.5 border border-[#E9DED3]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="w-full sm:w-auto px-5 py-2.5 bg-[#493D36] text-white font-medium hover:bg-[#3A302A] disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save Customer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
