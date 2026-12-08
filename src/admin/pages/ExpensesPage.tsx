import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Check, Plus, Receipt, Search, Trash2, X } from 'lucide-react';
import type {
  AdminExpense,
  ExpenseStatus,
  PaymentMethod,
} from '../../types/admin';
import type { BranchId } from '../../types/storefront';
import { getManilaScheduleInfo } from '../../utils/studioSchedule';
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

interface ExpensesPageProps {
  branchId: BranchId | 'all';
}

const EXPENSE_CATEGORIES = [
  'Fresh Stems & Foliage',
  'Wrapping & Ribbons',
  'Delivery & Rider Fuel',
  'Branch Utilities',
  'Packaging & Boxes',
  'Staff & Operations',
  'Other',
];

export function ExpensesPage({ branchId }: ExpensesPageProps) {
  const toast = useAdminToast();
  const [expenses, setExpenses] = useState<AdminExpense[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [formBranchId, setFormBranchId] = useState<BranchId>(
    branchId === 'all' ? 'calaca' : branchId
  );
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [vendorName, setVendorName] = useState('');
  const [description, setDescription] = useState('');
  const [amountPesos, setAmountPesos] = useState('');
  const [expenseDate, setExpenseDate] = useState(
    () => getManilaScheduleInfo().todayDateStr
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [referenceNumber, setReferenceNumber] = useState('');

  const loadExpenses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminApi.getExpenses(branchId);
      setExpenses(res.expenses);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load expenses.'
      );
    } finally {
      setLoading(false);
    }
  }, [branchId]);

  useEffect(() => {
    loadExpenses();
  }, [loadExpenses]);

  const filteredExpenses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return expenses.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) {
        return false;
      }
      if (
        q &&
        !item.vendorName.toLowerCase().includes(q) &&
        !item.description.toLowerCase().includes(q) &&
        !item.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [expenses, categoryFilter, searchQuery]);

  const activeTotalCentavos = filteredExpenses
    .filter((item) => item.status !== 'voided')
    .reduce((sum, item) => sum + item.amountCentavos, 0);

  const openModal = () => {
    setFormBranchId(branchId === 'all' ? 'calaca' : branchId);
    setCategory(EXPENSE_CATEGORIES[0]);
    setVendorName('');
    setDescription('');
    setAmountPesos('');
    setExpenseDate(getManilaScheduleInfo().todayDateStr);
    setPaymentMethod('cash');
    setReferenceNumber('');
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const amountCentavos = parsePesoInputToCentavos(amountPesos);
    if (!vendorName.trim() || !description.trim() || amountCentavos <= 0) {
      setFormError('Vendor, description, and positive amount are required.');
      return;
    }

    setSaving(true);
    try {
      await adminApi.createExpense({
        branchId: formBranchId,
        category,
        vendorName: vendorName.trim(),
        description: description.trim(),
        amountCentavos,
        expenseDate,
        paymentMethod,
        referenceNumber: referenceNumber.trim(),
      });
      setModalOpen(false);
      toast.success('Expense recorded');
      await loadExpenses();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to save expense.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (id: string, status: ExpenseStatus) => {
    try {
      await adminApi.updateExpenseStatus(id, status);
      toast.success(`Expense marked ${status}`);
      await loadExpenses();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to update expense status.'
      );
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await adminApi.deleteExpense(id);
      setConfirmDeleteId(null);
      toast.info('Expense deleted');
      await loadExpenses();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to delete expense.'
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

      <div className="bg-white border border-[#E9DED3] p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <p className="text-[10px] sm:text-[11px] uppercase tracking-[0.14em] text-[#6A5E56]">
              Active Studio Expenses
            </p>
            <p className="font-serif text-2xl sm:text-3xl text-[#493D36] tabular-nums leading-tight">
              {formatPhp(activeTotalCentavos)}
            </p>
          </div>
          <button
            type="button"
            onClick={openModal}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-[#493D36] text-white text-xs sm:text-sm font-medium hover:bg-[#3A302A] shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add Expense</span>
          </button>
        </div>

        <div className="pt-3 border-t border-[#E9DED3]/70 flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="relative flex-1 min-w-0 sm:max-w-xs">
            <Search className="w-4 h-4 text-[#6A5E56] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search vendor or description..."
              className="w-full pl-9 pr-3 py-1.5 bg-[#F7F4EF] border border-[#E9DED3] text-sm text-[#493D36] focus:outline-none focus:border-[#777C68]"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-full sm:w-auto px-3 py-1.5 bg-[#F7F4EF] border border-[#E9DED3] text-sm text-[#493D36]"
          >
            <option value="all">All Categories</option>
            {EXPENSE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="bg-white border border-[#E9DED3]">
        {loading ? (
          <div className="p-4 space-y-2.5">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-10 bg-[#F7F4EF] animate-pulse" />
            ))}
          </div>
        ) : filteredExpenses.length === 0 ? (
          <div className="px-5 py-12 text-center max-w-md mx-auto">
            <Receipt className="w-7 h-7 text-[#C9AFA3] mx-auto mb-2.5" />
            <p className="font-serif text-xl text-[#493D36] mb-1.5">
              No business expenses recorded
            </p>
            <p className="text-xs sm:text-sm text-[#6A5E56] mb-5">
              Track stem purchases, wrapping supplies, delivery fuel, and branch
              operating costs in Philippine pesos.
            </p>
            <button
              type="button"
              onClick={openModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#493D36] text-white text-sm font-medium hover:bg-[#3A302A]"
            >
              <Plus className="w-4 h-4" />
              <span>Record First Expense</span>
            </button>
          </div>
        ) : (
          <>
            {/* Mobile & Tablet Accordion Rows */}
            <div className="lg:hidden divide-y divide-[#E9DED3]">
              {filteredExpenses.map((exp) => (
                <AdminRowAccordion
                  key={exp.id}
                  header={
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-[#493D36] truncate">
                          {exp.vendorName}
                        </span>
                        <span className="text-xs font-medium tabular-nums text-[#493D36] shrink-0">
                          {formatPhp(exp.amountCentavos)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-[#6A5E56] tabular-nums">
                          {formatShortDate(exp.expenseDate)} ·{' '}
                          {formatBranchLabel(exp.branchId)}
                        </span>
                        <AdminStatusBadge value={exp.status} />
                      </div>
                    </div>
                  }
                >
                  <p className="text-[#493D36]">{exp.description}</p>
                  <p className="text-[11px] text-[#6A5E56]">
                    Category: {exp.category}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {exp.status === 'recorded' && (
                      <button
                        type="button"
                        onClick={() => handleStatusChange(exp.id, 'approved')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#777C68] text-white text-xs font-medium"
                      >
                        <Check className="w-3 h-3" />
                        <span>Approve</span>
                      </button>
                    )}
                    {exp.status !== 'voided' && (
                      <button
                        type="button"
                        onClick={() => handleStatusChange(exp.id, 'voided')}
                        className="px-2.5 py-1.5 bg-white border border-[#E9DED3] text-xs text-[#6A5E56]"
                      >
                        Void
                      </button>
                    )}
                    {confirmDeleteId === exp.id ? (
                      <button
                        type="button"
                        onClick={() => handleDelete(exp.id)}
                        className="ml-auto px-2.5 py-1.5 bg-[#8F4A43] text-white text-xs font-medium"
                      >
                        Confirm
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(exp.id)}
                        className="ml-auto p-1.5 bg-white border border-[#E9DED3] text-[#8F4A43]"
                        aria-label="Delete expense"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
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
                    <th className="py-2.5 px-4 font-medium">Date</th>
                    <th className="py-2.5 px-3 font-medium">Vendor &amp; Description</th>
                    <th className="py-2.5 px-3 font-medium">Category</th>
                    <th className="py-2.5 px-3 font-medium">Branch</th>
                    <th className="py-2.5 px-3 font-medium">Status</th>
                    <th className="py-2.5 px-3 font-medium text-right">Amount</th>
                    <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9DED3] text-xs sm:text-sm">
                  {filteredExpenses.map((exp) => (
                    <tr key={exp.id} className="hover:bg-[#F7F4EF]/40">
                      <td className="py-2.5 px-4 tabular-nums text-[#6A5E56] whitespace-nowrap">
                        {formatShortDate(exp.expenseDate)}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="font-medium text-[#493D36]">
                          {exp.vendorName}
                        </div>
                        <div className="text-[11px] text-[#6A5E56]">
                          {exp.description}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-[#6A5E56] whitespace-nowrap">
                        {exp.category}
                      </td>
                      <td className="py-2.5 px-3 text-[#6A5E56] whitespace-nowrap">
                        {formatBranchLabel(exp.branchId)}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <AdminStatusBadge value={exp.status} />
                      </td>
                      <td className="py-2.5 px-3 text-right font-medium tabular-nums whitespace-nowrap">
                        {formatPhp(exp.amountCentavos)}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {exp.status === 'recorded' && (
                            <button
                              type="button"
                              onClick={() =>
                                handleStatusChange(exp.id, 'approved')
                              }
                              className="inline-flex items-center gap-1 px-2 py-1 bg-[#777C68] text-white text-xs font-medium"
                            >
                              <Check className="w-3 h-3" />
                              <span>Approve</span>
                            </button>
                          )}
                          {exp.status !== 'voided' && (
                            <button
                              type="button"
                              onClick={() =>
                                handleStatusChange(exp.id, 'voided')
                              }
                              className="px-2 py-1 border border-[#E9DED3] text-xs text-[#6A5E56] hover:text-[#8F4A43]"
                            >
                              Void
                            </button>
                          )}
                          {confirmDeleteId === exp.id ? (
                            <button
                              type="button"
                              onClick={() => handleDelete(exp.id)}
                              className="px-2 py-1 bg-[#8F4A43] text-white text-xs font-medium"
                            >
                              Confirm
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(exp.id)}
                              className="p-1.5 border border-[#E9DED3] text-[#6A5E56] hover:text-[#8F4A43]"
                              aria-label="Delete expense"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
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

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
          <div
            className="fixed inset-0 bg-[#493D36]/40"
            onClick={() => setModalOpen(false)}
          />
          <div className="relative bg-white border border-[#E9DED3] w-full max-w-lg max-h-[92dvh] overflow-y-auto p-4 sm:p-6 z-10">
            <div className="flex items-center justify-between border-b border-[#E9DED3] pb-3 mb-4">
              <h2 className="font-serif text-xl sm:text-2xl text-[#493D36]">
                Record Business Expense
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
              <div className="mb-3 p-3 bg-[#FDF5F4] border border-[#E2B9B4] text-xs sm:text-sm text-[#8F4A43]">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="min-w-0">
                  <label className="block text-[11px] uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                    Branch
                  </label>
                  <select
                    value={formBranchId}
                    onChange={(e) => setFormBranchId(e.target.value as BranchId)}
                    className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                  >
                    <option value="calaca">Calaca Branch</option>
                    <option value="lemery">Lemery Branch</option>
                  </select>
                </div>
                <div className="min-w-0">
                  <label className="block text-[11px] uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                    Expense Date
                  </label>
                  <input
                    type="date"
                    required
                    value={expenseDate}
                    onChange={(e) => setExpenseDate(e.target.value)}
                    className="w-full min-w-0 max-w-full appearance-none px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                  >
                    {EXPENSE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                    Amount (₱) *
                  </label>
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
              </div>

              <div>
                <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                  Supplier / Vendor *
                </label>
                <input
                  type="text"
                  required
                  value={vendorName}
                  onChange={(e) => setVendorName(e.target.value)}
                  placeholder="e.g., Dangwa Flower Market Supplier"
                  className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                />
              </div>

              <div>
                <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                  Description *
                </label>
                <input
                  type="text"
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g., 10 bundles Ecuadorian roses & eucalyptus"
                  className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                    Payment Method
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) =>
                      setPaymentMethod(e.target.value as PaymentMethod)
                    }
                    className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                  >
                    <option value="cash">Cash</option>
                    <option value="gcash">GCash</option>
                    <option value="bank_transfer">Bank Transfer</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                    Reference No.
                  </label>
                  <input
                    type="text"
                    value={referenceNumber}
                    onChange={(e) => setReferenceNumber(e.target.value)}
                    className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                  />
                </div>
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
                  {saving ? 'Saving...' : 'Save Expense'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
