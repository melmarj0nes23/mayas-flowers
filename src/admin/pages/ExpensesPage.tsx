import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Check, Plus, Receipt, Trash2, X } from 'lucide-react';
import type {
  AdminExpense,
  ExpenseStatus,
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
import { AdminStatusBadge } from '../components/AdminStatusBadge';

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
  const [expenses, setExpenses] = useState<AdminExpense[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
    new Date().toISOString().slice(0, 10)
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

  const activeTotalCentavos = expenses
    .filter((item) => item.status !== 'voided')
    .reduce((sum, item) => sum + item.amountCentavos, 0);

  const openModal = () => {
    setFormBranchId(branchId === 'all' ? 'calaca' : branchId);
    setCategory(EXPENSE_CATEGORIES[0]);
    setVendorName('');
    setDescription('');
    setAmountPesos('');
    setExpenseDate(new Date().toISOString().slice(0, 10));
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
      await loadExpenses();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to delete expense.'
      );
    }
  };

  return (
    <div className="space-y-6">
      {error && (
        <div className="p-4 bg-[#FDF5F4] border border-[#E2B9B4] text-sm text-[#8F4A43]">
          {error}
        </div>
      )}

      <div className="bg-white border border-[#E9DED3] p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.16em] text-[#6A5E56]">
            Active Studio Expenses
          </p>
          <p className="font-serif text-3xl text-[#493D36] tabular-nums">
            {formatPhp(activeTotalCentavos)}
          </p>
        </div>
        <button
          type="button"
          onClick={openModal}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#493D36] text-white text-sm font-medium hover:bg-[#3A302A] shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add Expense</span>
        </button>
      </div>

      <div className="bg-white border border-[#E9DED3]">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-12 bg-[#F7F4EF] animate-pulse" />
            ))}
          </div>
        ) : expenses.length === 0 ? (
          <div className="px-6 py-16 text-center max-w-md mx-auto">
            <Receipt className="w-8 h-8 text-[#C9AFA3] mx-auto mb-3" />
            <p className="font-serif text-2xl text-[#493D36] mb-2">
              No business expenses recorded
            </p>
            <p className="text-sm text-[#6A5E56] mb-6">
              Track stem purchases, wrapping supplies, delivery fuel, and branch
              operating costs in Philippine pesos.
            </p>
            <button
              type="button"
              onClick={openModal}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#493D36] text-white text-sm font-medium hover:bg-[#3A302A]"
            >
              <Plus className="w-4 h-4" />
              <span>Record First Expense</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E9DED3] bg-[#F7F4EF]/60 text-[11px] uppercase tracking-[0.14em] text-[#6A5E56]">
                  <th className="py-3 px-6 font-medium">Date</th>
                  <th className="py-3 px-4 font-medium">Vendor &amp; Description</th>
                  <th className="py-3 px-4 font-medium">Category</th>
                  <th className="py-3 px-4 font-medium">Branch</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Amount</th>
                  <th className="py-3 px-6 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9DED3] text-sm">
                {expenses.map((exp) => (
                  <tr key={exp.id} className="hover:bg-[#F7F4EF]/40">
                    <td className="py-3.5 px-6 tabular-nums text-[#6A5E56] whitespace-nowrap">
                      {formatShortDate(exp.expenseDate)}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-medium text-[#493D36]">
                        {exp.vendorName}
                      </div>
                      <div className="text-xs text-[#6A5E56]">
                        {exp.description}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-[#6A5E56] whitespace-nowrap">
                      {exp.category}
                    </td>
                    <td className="py-3.5 px-4 text-[#6A5E56] whitespace-nowrap">
                      {formatBranchLabel(exp.branchId)}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <AdminStatusBadge value={exp.status} />
                    </td>
                    <td className="py-3.5 px-4 text-right font-medium tabular-nums whitespace-nowrap">
                      {formatPhp(exp.amountCentavos)}
                    </td>
                    <td className="py-3.5 px-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {exp.status === 'recorded' && (
                          <button
                            type="button"
                            onClick={() =>
                              handleStatusChange(exp.id, 'approved')
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#777C68] text-white text-xs font-medium"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Approve</span>
                          </button>
                        )}
                        {exp.status !== 'voided' && (
                          <button
                            type="button"
                            onClick={() => handleStatusChange(exp.id, 'voided')}
                            className="px-2.5 py-1.5 border border-[#E9DED3] text-xs text-[#6A5E56] hover:text-[#8F4A43]"
                          >
                            Void
                          </button>
                        )}
                        {confirmDeleteId === exp.id ? (
                          <button
                            type="button"
                            onClick={() => handleDelete(exp.id)}
                            className="px-2.5 py-1.5 bg-[#8F4A43] text-white text-xs font-medium"
                          >
                            Confirm
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(exp.id)}
                            className="p-2 border border-[#E9DED3] text-[#6A5E56] hover:text-[#8F4A43]"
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
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#493D36]/40"
            onClick={() => setModalOpen(false)}
          />
          <div className="relative bg-white border border-[#E9DED3] w-full max-w-lg max-h-[90dvh] overflow-y-auto p-5 sm:p-8 z-10">
            <div className="flex items-center justify-between border-b border-[#E9DED3] pb-4 mb-5">
              <h2 className="font-serif text-2xl text-[#493D36]">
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
              <div className="mb-4 p-3 bg-[#FDF5F4] border border-[#E2B9B4] text-sm text-[#8F4A43]">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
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
                <div>
                  <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                    Expense Date
                  </label>
                  <input
                    type="date"
                    required
                    value={expenseDate}
                    onChange={(e) => setExpenseDate(e.target.value)}
                    className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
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
