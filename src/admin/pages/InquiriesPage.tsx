import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { ArrowRight, Eye, MessageSquare, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import type { AdminInquiry, InquiryStatus, OrderDraftPrefill } from '../../types/admin';
import type { BranchId } from '../../types/storefront';
import { TARGET_BUDGET_OPTIONS } from '../../utils/inquiryOptions';
import {
  adminApi,
  formatBranchLabel,
  formatShortDate,
} from '../api/adminClient';
import { AdminRowAccordion } from '../components/AdminAccordion';
import { AdminStatusBadge } from '../components/AdminStatusBadge';
import { useAdminToast } from '../components/AdminToastContext';

interface InquiriesPageProps {
  branchId: BranchId | 'all';
  focusedInquiryId?: string | null;
  onClearFocusedInquiry?: () => void;
  onConvertToOrder?: (prefill: OrderDraftPrefill) => void;
  onDataChanged?: () => void;
}

const INQUIRY_STATUS_OPTIONS: Array<{ value: InquiryStatus; label: string }> = [
  { value: 'new', label: 'New' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'quoted', label: 'Quoted' },
  { value: 'closed', label: 'Closed' },
];

export function InquiriesPage({
  branchId,
  focusedInquiryId,
  onClearFocusedInquiry,
  onConvertToOrder,
  onDataChanged,
}: InquiriesPageProps) {
  const toast = useAdminToast();
  const [inquiries, setInquiries] = useState<AdminInquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [budgetFilter, setBudgetFilter] = useState<string>('all');

  // Detail Drawer
  const [selectedInquiry, setSelectedInquiry] = useState<AdminInquiry | null>(
    null
  );
  const [nextStatus, setNextStatus] = useState<InquiryStatus>('new');
  const [nextTargetBudget, setNextTargetBudget] = useState('');
  const [staffNotes, setStaffNotes] = useState('');
  const [updating, setUpdating] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Create Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formBranchId, setFormBranchId] = useState<BranchId>(
    branchId === 'all' ? 'calaca' : branchId
  );
  const [customerName, setCustomerName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [occasion, setOccasion] = useState('Custom Bouquet / Event');
  const [preferredDate, setPreferredDate] = useState('');
  const [targetBudget, setTargetBudget] = useState('');
  const [message, setMessage] = useState('');

  const loadInquiries = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminApi.getInquiries({
        branchId,
        status: statusFilter,
      });
      setInquiries(res.inquiries);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load inquiries.'
      );
    } finally {
      setLoading(false);
    }
  }, [branchId, statusFilter]);

  useEffect(() => {
    loadInquiries();
  }, [loadInquiries]);

  useEffect(() => {
    if (!focusedInquiryId || inquiries.length === 0) return;
    const match = inquiries.find((i) => i.id === focusedInquiryId);
    if (match) {
      openDetail(match);
    }
    onClearFocusedInquiry?.();
  }, [focusedInquiryId, inquiries, onClearFocusedInquiry]);

  const visibleInquiries = useMemo(() => {
    if (budgetFilter === 'all') return inquiries;
    if (budgetFilter === 'flexible') {
      return inquiries.filter((inq) => !inq.targetBudget);
    }
    return inquiries.filter((inq) => inq.targetBudget === budgetFilter);
  }, [inquiries, budgetFilter]);

  const openDetail = (inquiry: AdminInquiry) => {
    setSelectedInquiry(inquiry);
    setNextStatus(inquiry.status);
    setNextTargetBudget(inquiry.targetBudget ?? '');
    setStaffNotes(inquiry.staffNotes ?? '');
    setConfirmDeleteOpen(false);
  };

  const handleDeleteInquiry = async () => {
    if (!selectedInquiry) return;
    setDeleting(true);
    try {
      await adminApi.deleteInquiry(selectedInquiry.id);
      setSelectedInquiry(null);
      setConfirmDeleteOpen(false);
      toast.info('Inquiry deleted');
      await loadInquiries();
      onDataChanged?.();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to delete inquiry.'
      );
    } finally {
      setDeleting(false);
    }
  };

  const handleUpdateInquiry = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedInquiry) return;
    setUpdating(true);
    try {
      const res = await adminApi.updateInquiry(selectedInquiry.id, {
        status: nextStatus,
        targetBudget: nextTargetBudget.trim(),
        staffNotes: staffNotes.trim(),
      });
      setSelectedInquiry(res.inquiry);
      toast.success('Inquiry updated');
      await loadInquiries();
      onDataChanged?.();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to update inquiry.'
      );
    } finally {
      setUpdating(false);
    }
  };

  const handleCreateInquiry = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!customerName.trim() || (!phone.trim() && !email.trim()) || !message.trim()) {
      setFormError('Customer name, mobile number (or email), and message are required.');
      return;
    }

    setSaving(true);
    try {
      await adminApi.createInquiry({
        branchId: formBranchId,
        customerName: customerName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        occasion: occasion.trim(),
        preferredDate,
        targetBudget: targetBudget.trim(),
        message: message.trim(),
        staffNotes: '',
      });
      setModalOpen(false);
      setCustomerName('');
      setEmail('');
      setPhone('');
      setTargetBudget('');
      setMessage('');
      toast.success('Inquiry logged');
      await loadInquiries();
      onDataChanged?.();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to save inquiry.'
      );
    } finally {
      setSaving(false);
    }
  };

  const hasFilters = statusFilter !== 'all' || budgetFilter !== 'all';

  return (
    <div className="space-y-4">
      {error && (
        <div className="p-3 bg-[#FDF5F4] border border-[#E2B9B4] text-xs sm:text-sm text-[#8F4A43]">
          {error}
        </div>
      )}

      <div className="bg-white border border-[#E9DED3] p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 min-w-0">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter inquiries by status"
            className="w-full sm:w-auto px-3 py-1.5 bg-[#F7F4EF] border border-[#E9DED3] text-sm text-[#493D36]"
          >
            <option value="all">All Inquiry Statuses</option>
            {INQUIRY_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            value={budgetFilter}
            onChange={(e) => setBudgetFilter(e.target.value)}
            aria-label="Filter inquiries by target budget"
            className="w-full sm:w-auto px-3 py-1.5 bg-[#F7F4EF] border border-[#E9DED3] text-sm text-[#493D36]"
          >
            <option value="all">All Target Budgets</option>
            {TARGET_BUDGET_OPTIONS.map((range) => (
              <option key={range} value={range}>
                {range}
              </option>
            ))}
            <option value="flexible">Flexible / Unspecified</option>
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setStatusFilter('all');
                setBudgetFilter('all');
              }}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1 px-2.5 py-1.5 border border-[#E9DED3] bg-[#FAF8F4] text-xs text-[#493D36] hover:bg-[#EFE9E0]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            setFormBranchId(branchId === 'all' ? 'calaca' : branchId);
            setFormError(null);
            setModalOpen(true);
          }}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-[#493D36] text-white text-xs sm:text-sm font-medium hover:bg-[#3A302A] shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Log Inquiry</span>
        </button>
      </div>

      <div className="bg-white border border-[#E9DED3]">
        {loading ? (
          <div className="p-4 space-y-2.5">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-10 bg-[#F7F4EF] animate-pulse" />
            ))}
          </div>
        ) : visibleInquiries.length === 0 ? (
          <div className="px-5 py-12 text-center max-w-md mx-auto">
            <MessageSquare className="w-7 h-7 text-[#C9AFA3] mx-auto mb-2.5" />
            <p className="font-serif text-xl text-[#493D36] mb-1.5">
              {hasFilters ? 'No inquiries match these filters' : 'No inquiries logged yet'}
            </p>
            <p className="text-xs sm:text-sm text-[#6A5E56] mb-5">
              {hasFilters
                ? 'Try clearing your status or budget filter to view all quote requests.'
                : 'Track custom wedding florals, bespoke bouquet requests, and branch Messenger or phone inquiries here.'}
            </p>
            {hasFilters ? (
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('all');
                  setBudgetFilter('all');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#493D36] text-[#493D36] text-sm font-medium hover:bg-[#F7F4EF]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Clear Filters</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#493D36] text-white text-sm font-medium hover:bg-[#3A302A]"
              >
                <Plus className="w-4 h-4" />
                <span>Log Inquiry</span>
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Mobile & Tablet Accordion Rows */}
            <div className="lg:hidden divide-y divide-[#E9DED3]">
              {visibleInquiries.map((inq) => (
                <AdminRowAccordion
                  key={inq.id}
                  header={
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-[#493D36] truncate">
                          {inq.customerName}
                        </span>
                        <AdminStatusBadge value={inq.status} />
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs text-[#6A5E56] truncate">
                          {inq.occasion || 'General Inquiry'}
                          {inq.targetBudget ? ` · ${inq.targetBudget}` : ''}
                        </span>
                        <span className="text-[11px] text-[#777C68] tabular-nums shrink-0">
                          {formatShortDate(inq.preferredDate)}
                        </span>
                      </div>
                    </div>
                  }
                >
                  <div className="grid grid-cols-2 gap-2 text-[#493D36]">
                    <div className="min-w-0">
                      <span className="text-[10px] uppercase tracking-[0.12em] text-[#6A5E56] block">
                        Contact
                      </span>
                      <span className="break-all">
                        {inq.phone || inq.email || '—'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase tracking-[0.12em] text-[#6A5E56] block">
                        Branch
                      </span>
                      <span>{formatBranchLabel(inq.branchId)}</span>
                    </div>
                    <div className="col-span-2">
                      <span className="text-[10px] uppercase tracking-[0.12em] text-[#6A5E56] block">
                        Target Budget
                      </span>
                      <span>{inq.targetBudget || 'Flexible / Unspecified'}</span>
                    </div>
                  </div>
                  <p className="text-[#493D36] whitespace-pre-wrap line-clamp-3">
                    {inq.message}
                  </p>
                  <div className="flex items-center gap-2 pt-1">
                    {onConvertToOrder && (
                      <button
                        type="button"
                        onClick={() =>
                          onConvertToOrder({
                            branchId: inq.branchId,
                            customerName: inq.customerName,
                            customerEmail: inq.email,
                            customerPhone: inq.phone ?? '',
                            scheduledDate: inq.preferredDate ?? undefined,
                            notes: [
                              inq.occasion ? `Occasion: ${inq.occasion}` : '',
                              inq.targetBudget ? `Budget: ${inq.targetBudget}` : '',
                              inq.message ? `Inquiry: ${inq.message}` : '',
                            ]
                              .filter(Boolean)
                              .join('\n'),
                            sourceInquiryId: inq.id,
                          })
                        }
                        className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-[#777C68] text-white text-xs font-medium hover:bg-[#646957]"
                      >
                        <span>To Order</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openDetail(inq)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-[#493D36] text-white text-xs font-medium"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Manage</span>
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
                    <th className="py-2.5 px-4 font-medium">Customer</th>
                    <th className="py-2.5 px-3 font-medium">Occasion &amp; Message</th>
                    <th className="py-2.5 px-3 font-medium">Target Budget</th>
                    <th className="py-2.5 px-3 font-medium">Branch</th>
                    <th className="py-2.5 px-3 font-medium">Preferred Date</th>
                    <th className="py-2.5 px-3 font-medium">Status</th>
                    <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9DED3] text-xs sm:text-sm">
                  {visibleInquiries.map((inq) => (
                    <tr
                      key={inq.id}
                      onClick={() => openDetail(inq)}
                      className="hover:bg-[#F7F4EF]/50 cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <div className="font-medium text-[#493D36]">
                          {inq.customerName}
                        </div>
                        <div className="text-[11px] text-[#6A5E56] tabular-nums">
                          {inq.phone || inq.email || '—'}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 max-w-sm">
                        <div className="font-medium text-[#493D36] whitespace-nowrap">
                          {inq.occasion || 'General Inquiry'}
                        </div>
                        <div className="text-[11px] text-[#6A5E56] line-clamp-1 min-w-[180px]">
                          {inq.message}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap tabular-nums">
                        {inq.targetBudget ? (
                          <span className="font-medium text-[#493D36]">
                            {inq.targetBudget}
                          </span>
                        ) : (
                          <span className="text-xs text-[#7D7068]">Flexible</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-[#6A5E56] whitespace-nowrap">
                        {formatBranchLabel(inq.branchId)}
                      </td>
                      <td className="py-2.5 px-3 tabular-nums text-[#6A5E56] whitespace-nowrap">
                        {formatShortDate(inq.preferredDate)}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <AdminStatusBadge value={inq.status} />
                      </td>
                      <td
                        className="py-2.5 px-4 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {onConvertToOrder ? (
                          <button
                            type="button"
                            onClick={() =>
                              onConvertToOrder({
                                branchId: inq.branchId,
                                customerName: inq.customerName,
                                customerEmail: inq.email,
                                customerPhone: inq.phone ?? '',
                                scheduledDate: inq.preferredDate ?? undefined,
                                notes: [
                                  inq.occasion ? `Occasion: ${inq.occasion}` : '',
                                  inq.targetBudget ? `Budget: ${inq.targetBudget}` : '',
                                  inq.message ? `Inquiry: ${inq.message}` : '',
                                ]
                                  .filter(Boolean)
                                  .join('\n'),
                                sourceInquiryId: inq.id,
                              })
                            }
                            className="w-[116px] inline-flex items-center justify-center gap-1 px-2.5 py-1 bg-[#493D36] text-white text-xs font-medium hover:bg-[#3A302A] transition-colors"
                          >
                            <span>To Order</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openDetail(inq)}
                            className="w-[96px] inline-flex items-center justify-center gap-1 px-2.5 py-1 border border-[#E9DED3] text-xs font-medium text-[#493D36] hover:bg-[#F7F4EF]"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Manage</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Manage Inquiry Drawer */}
      {selectedInquiry && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-[#493D36]/35"
            onClick={() => setSelectedInquiry(null)}
          />
          <div className="relative w-full max-w-lg bg-white h-dvh overflow-y-auto border-l border-[#E9DED3] p-4 sm:p-6 z-10 space-y-4">
            <div className="flex items-start justify-between border-b border-[#E9DED3] pb-3">
              <div>
                <p className="text-[11px] uppercase tracking-[0.16em] text-[#777C68]">
                  Customer Inquiry
                </p>
                <h2 className="font-serif text-2xl sm:text-3xl text-[#493D36]">
                  {selectedInquiry.customerName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedInquiry(null)}
                className="p-1.5 text-[#6A5E56]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-[#F7F4EF] border border-[#E9DED3] p-4 space-y-3 text-sm break-words">
              <div className="leading-snug">
                <p>
                  <span className="text-[#6A5E56]">Branch:</span>{' '}
                  {formatBranchLabel(selectedInquiry.branchId)}
                </p>
                <p>
                  <span className="text-[#6A5E56]">Phone:</span>{' '}
                  {selectedInquiry.phone || '—'}
                </p>
                <p className="break-all">
                  <span className="text-[#6A5E56]">Email:</span>{' '}
                  {selectedInquiry.email || '—'}
                </p>
                <p>
                  <span className="text-[#6A5E56]">Occasion:</span>{' '}
                  {selectedInquiry.occasion || 'General'}
                </p>
                <p>
                  <span className="text-[#6A5E56]">Preferred Date:</span>{' '}
                  {formatShortDate(selectedInquiry.preferredDate)}
                </p>
                <p>
                  <span className="text-[#6A5E56]">Target Budget:</span>{' '}
                  <span className="font-medium text-[#493D36]">
                    {selectedInquiry.targetBudget || 'Flexible / Unspecified'}
                  </span>
                </p>
              </div>
              <div className="pt-2 border-t border-[#E9DED3]">
                <p className="text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                  Message &amp; Requested Arrangements
                </p>
                <p className="text-[#493D36] whitespace-pre-wrap">
                  {selectedInquiry.message}
                </p>
              </div>
            </div>

            <form onSubmit={handleUpdateInquiry} className="space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                    Inquiry Status
                  </label>
                  <select
                    value={nextStatus}
                    onChange={(e) =>
                      setNextStatus(e.target.value as InquiryStatus)
                    }
                    className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                  >
                    {INQUIRY_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                    Target Budget
                  </label>
                  <select
                    value={nextTargetBudget}
                    onChange={(e) => setNextTargetBudget(e.target.value)}
                    className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                  >
                    <option value="">Flexible / Unspecified</option>
                    {TARGET_BUDGET_OPTIONS.map((range) => (
                      <option key={range} value={range}>
                        {range}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                  Staff Notes &amp; Quote Summary
                </label>
                <textarea
                  rows={4}
                  value={staffNotes}
                  onChange={(e) => setStaffNotes(e.target.value)}
                  placeholder="Record quote sent, stem availability, or follow-up details..."
                  className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                />
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  type="submit"
                  disabled={updating}
                  className="flex-1 py-2.5 bg-[#493D36] text-white font-medium hover:bg-[#3A302A] disabled:opacity-60"
                >
                  {updating ? 'Saving...' : 'Save Inquiry Update'}
                </button>
                {onConvertToOrder && (
                  <button
                    type="button"
                    onClick={() => {
                      const inq = selectedInquiry;
                      setSelectedInquiry(null);
                      onConvertToOrder({
                        branchId: inq.branchId,
                        customerName: inq.customerName,
                        customerEmail: inq.email,
                        customerPhone: inq.phone ?? '',
                        scheduledDate: inq.preferredDate ?? undefined,
                        notes: [
                          inq.occasion ? `Occasion: ${inq.occasion}` : '',
                          inq.targetBudget ? `Budget: ${inq.targetBudget}` : '',
                          inq.message ? `Inquiry: ${inq.message}` : '',
                        ]
                          .filter(Boolean)
                          .join('\n'),
                        sourceInquiryId: inq.id,
                      });
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#777C68] text-white font-medium hover:bg-[#646957] transition-colors whitespace-nowrap"
                  >
                    <span>Convert to Order</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteOpen((prev) => !prev)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 border border-[#E2B9B4] bg-[#FDF5F4] text-[#8F4A43] text-xs font-medium uppercase tracking-[0.06em] hover:bg-[#F9E7E5] transition-colors whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>

                {confirmDeleteOpen && (
                  <div className="p-3 bg-[#FDF5F4] border border-[#E2B9B4] space-y-2.5 text-xs text-[#8F4A43]">
                    <p className="font-medium">
                      Permanently delete this inquiry from {selectedInquiry.customerName}?
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={deleting}
                        onClick={handleDeleteInquiry}
                        className="px-3 py-1.5 bg-[#8F4A43] text-white font-medium hover:bg-[#733A34] disabled:opacity-60"
                      >
                        {deleting ? 'Deleting...' : 'Confirm Delete'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteOpen(false)}
                        className="px-3 py-1.5 bg-white border border-[#E2B9B4] text-[#493D36] hover:bg-[#F7F4EF]"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
            </form>
          </div>
        </div>
      )}

      {/* Log Inquiry Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#493D36]/40"
            onClick={() => setModalOpen(false)}
          />
          <div className="relative bg-white border border-[#E9DED3] w-full max-w-lg max-h-[90dvh] overflow-y-auto p-5 sm:p-8 z-10">
            <div className="flex items-center justify-between border-b border-[#E9DED3] pb-4 mb-5">
              <h2 className="font-serif text-2xl text-[#493D36]">
                Log Customer Inquiry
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

            <form onSubmit={handleCreateInquiry} className="space-y-4 text-sm">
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
                    Preferred Date
                  </label>
                  <input
                    type="date"
                    value={preferredDate}
                    onChange={(e) => setPreferredDate(e.target.value)}
                    className="w-full min-w-0 max-w-full appearance-none px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                    Customer Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                    Mobile Number *
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="09XX XXX XXXX"
                    className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                    Email (Optional)
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                    Moment / Occasion
                  </label>
                  <input
                    type="text"
                    value={occasion}
                    onChange={(e) => setOccasion(e.target.value)}
                    className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                  Target Budget (Optional)
                </label>
                <select
                  value={targetBudget}
                  onChange={(e) => setTargetBudget(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                >
                  <option value="">Flexible / Prefer not to say</option>
                  {TARGET_BUDGET_OPTIONS.map((range) => (
                    <option key={range} value={range}>
                      {range}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                  Inquiry Message *
                </label>
                <textarea
                  rows={3}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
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
                  {saving ? 'Saving...' : 'Save Inquiry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
