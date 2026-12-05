import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Shield,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import type {
  AdminUnassignedCustomer,
  AdminUserRole,
  StudioRole,
} from '../../types/admin';
import type { BranchId } from '../../types/storefront';
import {
  adminApi,
  formatBranchLabel,
  formatShortDate,
} from '../api/adminClient';
import { AdminAccordion, AdminRowAccordion } from '../components/AdminAccordion';

interface RolesPageProps {
  currentRole?: StudioRole;
  currentEmail?: string;
}

const ROLE_DESCRIPTIONS: Array<{
  role: StudioRole;
  label: string;
  summary: string;
}> = [
  {
    role: 'super_admin',
    label: 'Super Admin',
    summary: 'Full ownership, branch settings, and all team role permissions.',
  },
  {
    role: 'admin',
    label: 'Admin',
    summary: 'Full studio operations, settings, and Staff/Customer role management.',
  },
  {
    role: 'staff',
    label: 'Staff',
    summary: 'Orders, products, payments, expenses, customers, and inquiries.',
  },
  {
    role: 'customer',
    label: 'Customer',
    summary: 'Storefront account access only (no Studio Admin dashboard).',
  },
];

function roleLabel(role: StudioRole): string {
  if (role === 'super_admin') return 'Super Admin';
  if (role === 'admin') return 'Admin';
  if (role === 'staff') return 'Staff';
  return 'Customer';
}

export function RolesPage({ currentRole, currentEmail }: RolesPageProps) {
  const [roles, setRoles] = useState<AdminUserRole[]>([]);
  const [unassignedCustomers, setUnassignedCustomers] = useState<
    AdminUnassignedCustomer[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Assign Role Form
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [newRole, setNewRole] = useState<StudioRole>('staff');
  const [assignedBranchId, setAssignedBranchId] = useState<BranchId | ''>('');
  const [submitting, setSubmitting] = useState(false);
  const [busyRowId, setBusyRowId] = useState<string | null>(null);

  const canAssignSuperAdmin = currentRole === 'super_admin';

  const loadRoles = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await adminApi.getRoles();
      setRoles(data.roles);
      setUnassignedCustomers(data.unassignedCustomers);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load team roles.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRoles();
  }, [loadRoles]);

  const handleAssignSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const cleanedEmail = email.trim().toLowerCase();
    if (!cleanedEmail || !cleanedEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      await adminApi.upsertRole({
        email: cleanedEmail,
        displayName: displayName.trim() || undefined,
        role: newRole,
        assignedBranchId: assignedBranchId || null,
      });
      setEmail('');
      setDisplayName('');
      setNewRole('staff');
      setAssignedBranchId('');
      setNotice(`Saved "${roleLabel(newRole)}" role for ${cleanedEmail}.`);
      await loadRoles();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to assign role.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleInlineRoleChange = async (
    item: AdminUserRole,
    nextRole: StudioRole
  ) => {
    setError(null);
    setNotice(null);
    setBusyRowId(item.id);
    try {
      await adminApi.updateRole(item.id, { role: nextRole });
      setNotice(`Updated ${item.email} to ${roleLabel(nextRole)}.`);
      await loadRoles();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update role.');
    } finally {
      setBusyRowId(null);
    }
  };

  const handleInlineBranchChange = async (
    item: AdminUserRole,
    nextBranch: BranchId | ''
  ) => {
    setError(null);
    setNotice(null);
    setBusyRowId(item.id);
    try {
      await adminApi.updateRole(item.id, {
        assignedBranchId: nextBranch || null,
      });
      setNotice(
        `Updated branch scope for ${item.email} to ${
          nextBranch ? formatBranchLabel(nextBranch) : 'All Branches'
        }.`
      );
      await loadRoles();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to update branch scope.'
      );
    } finally {
      setBusyRowId(null);
    }
  };

  const handleRemoveRole = async (item: AdminUserRole) => {
    setError(null);
    setNotice(null);
    setBusyRowId(item.id);
    try {
      await adminApi.deleteRole(item.id);
      setNotice(`Removed studio role for ${item.email}.`);
      await loadRoles();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove role.');
    } finally {
      setBusyRowId(null);
    }
  };

  const handleQuickPromote = async (
    customer: AdminUnassignedCustomer,
    targetRole: StudioRole
  ) => {
    setError(null);
    setNotice(null);
    setBusyRowId(customer.id);
    try {
      await adminApi.upsertRole({
        email: customer.email,
        displayName: customer.name,
        role: targetRole,
        assignedBranchId: customer.preferredBranchId ?? null,
      });
      setNotice(
        `Promoted ${customer.email} to ${roleLabel(targetRole)}.`
      );
      await loadRoles();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to promote account.'
      );
    } finally {
      setBusyRowId(null);
    }
  };

  return (
    <div className="space-y-3.5">
      {error && (
        <div className="p-3 bg-[#FDF5F4] border border-[#E2B9B4] text-xs sm:text-sm text-[#8F4A43]">
          {error}
        </div>
      )}

      {notice && (
        <div className="p-3 bg-[#EEF2EB] border border-[#C6D1BF] text-xs sm:text-sm text-[#493D36] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#777C68] shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Role Permissions Guide (Compact Accordion) */}
      <AdminAccordion
        compact
        title="Role Permissions Guide"
        subtitle="Access levels for Super Admin, Admin, Staff, and Customer accounts."
        rightMeta={
          <Shield className="w-3.5 h-3.5 text-[#777C68] hidden sm:block" />
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {ROLE_DESCRIPTIONS.map((item) => (
            <div
              key={item.role}
              className="bg-[#FAF8F4] border border-[#E9DED3] p-3 space-y-1"
            >
              <p className="text-[11px] uppercase tracking-[0.14em] font-medium text-[#493D36]">
                {item.label}
              </p>
              <p className="text-xs text-[#6A5E56] leading-relaxed">
                {item.summary}
              </p>
            </div>
          ))}
        </div>
      </AdminAccordion>

      {/* Assign or Pre-Authorize by Email (Compact Accordion) */}
      <AdminAccordion
        compact
        title="Assign Studio Role by Email"
        subtitle="Pre-authorize team members or update existing Clerk accounts."
        rightMeta={
          <UserPlus className="w-3.5 h-3.5 text-[#777C68] hidden sm:block" />
        }
      >
        <form onSubmit={handleAssignSubmit} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                User Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                required
                className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3] text-sm text-[#493D36] focus:outline-none focus:border-[#777C68]"
              />
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                Display Name (Optional)
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Maya Velasco"
                className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3] text-sm text-[#493D36] focus:outline-none focus:border-[#777C68]"
              />
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                Role
              </label>
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as StudioRole)}
                className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3] text-sm text-[#493D36] focus:outline-none focus:border-[#777C68]"
              >
                {canAssignSuperAdmin && (
                  <option value="super_admin">Super Admin</option>
                )}
                <option value="admin">Admin</option>
                <option value="staff">Staff</option>
                <option value="customer">Customer (Revoke Admin)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                Branch Scope
              </label>
              <select
                value={assignedBranchId}
                onChange={(e) =>
                  setAssignedBranchId(e.target.value as BranchId | '')
                }
                className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3] text-sm text-[#493D36] focus:outline-none focus:border-[#777C68]"
              >
                <option value="">All Batangas Branches</option>
                <option value="calaca">Calaca Branch</option>
                <option value="lemery">Lemery Branch</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#493D36] text-white text-xs sm:text-sm font-medium hover:bg-[#3A302A] disabled:opacity-60 transition-colors"
            >
              <UserCheck className="w-4 h-4" />
              <span>
                {submitting ? 'Saving Role...' : 'Save Role Assignment'}
              </span>
            </button>
          </div>
        </form>
      </AdminAccordion>

      {/* Active Studio Role Assignments */}
      <div className="bg-white border border-[#E9DED3]">
        <div className="px-4 py-3 border-b border-[#E9DED3] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-serif text-xl text-[#493D36] leading-tight">
              Team &amp; Role Assignments
            </h2>
            <p className="text-xs text-[#6A5E56]">
              Clerk accounts matching these emails receive Studio Admin access
              automatically on sign-in.
            </p>
          </div>
          <span className="text-[11px] uppercase tracking-[0.14em] text-[#777C68] whitespace-nowrap">
            {roles.length} {roles.length === 1 ? 'account' : 'accounts'}
          </span>
        </div>

        {loading ? (
          <div className="p-4 space-y-2.5">
            <div className="h-10 bg-[#F7F4EF] animate-pulse" />
            <div className="h-10 bg-[#F7F4EF] animate-pulse" />
          </div>
        ) : roles.length === 0 ? (
          <div className="p-8 text-center text-xs sm:text-sm text-[#6A5E56]">
            No email roles are assigned in D1 yet. Expand &ldquo;Assign Studio
            Role by Email&rdquo; above or promote a client account below.
          </div>
        ) : (
          <>
            {/* Mobile & Tablet Accordion Rows */}
            <div className="lg:hidden divide-y divide-[#E9DED3]">
              {roles.map((item) => {
                const isSelf =
                  Boolean(currentEmail) &&
                  item.email.toLowerCase() === currentEmail?.toLowerCase();
                const lockedSuperAdmin =
                  item.role === 'super_admin' && currentRole !== 'super_admin';
                const rowDisabled =
                  Boolean(item.isEnvManaged) ||
                  isSelf ||
                  lockedSuperAdmin ||
                  busyRowId === item.id;

                return (
                  <AdminRowAccordion
                    key={item.id}
                    header={
                      <div className="space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium text-[#493D36] truncate">
                            {item.displayName || item.email}
                          </span>
                          <span className="text-[10px] uppercase tracking-[0.12em] px-1.5 py-0.5 bg-[#F7F4EF] border border-[#E9DED3] text-[#493D36] shrink-0">
                            {roleLabel(item.role)}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#6A5E56] truncate">
                          {item.email}
                        </p>
                      </div>
                    }
                  >
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] uppercase tracking-[0.12em] text-[#6A5E56] mb-1">
                          Role
                        </label>
                        <select
                          aria-label={`Role for ${item.email}`}
                          value={item.role}
                          disabled={rowDisabled}
                          onChange={(e) =>
                            handleInlineRoleChange(
                              item,
                              e.target.value as StudioRole
                            )
                          }
                          className="w-full px-2 py-1.5 bg-white border border-[#E9DED3] text-xs text-[#493D36] disabled:opacity-60"
                        >
                          {(canAssignSuperAdmin ||
                            item.role === 'super_admin') && (
                            <option value="super_admin">Super Admin</option>
                          )}
                          <option value="admin">Admin</option>
                          <option value="staff">Staff</option>
                          <option value="customer">Customer</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] uppercase tracking-[0.12em] text-[#6A5E56] mb-1">
                          Branch
                        </label>
                        <select
                          aria-label={`Branch for ${item.email}`}
                          value={item.assignedBranchId ?? ''}
                          disabled={
                            Boolean(item.isEnvManaged) ||
                            lockedSuperAdmin ||
                            busyRowId === item.id
                          }
                          onChange={(e) =>
                            handleInlineBranchChange(
                              item,
                              e.target.value as BranchId | ''
                            )
                          }
                          className="w-full px-2 py-1.5 bg-white border border-[#E9DED3] text-xs text-[#493D36] disabled:opacity-60"
                        >
                          <option value="">All Branches</option>
                          <option value="calaca">Calaca</option>
                          <option value="lemery">Lemery</option>
                        </select>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-[11px] text-[#6A5E56]">
                        By: {item.invitedByEmail || 'Studio'}
                      </span>
                      <button
                        type="button"
                        disabled={rowDisabled}
                        onClick={() => handleRemoveRole(item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs text-[#8F4A43] bg-white border border-[#E2B9B4] disabled:opacity-40"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Remove</span>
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
                    <th className="py-2.5 px-4 font-medium">Account</th>
                    <th className="py-2.5 px-3 font-medium">Role</th>
                    <th className="py-2.5 px-3 font-medium">Branch Scope</th>
                    <th className="py-2.5 px-3 font-medium">Assigned By</th>
                    <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9DED3] text-xs sm:text-sm">
                  {roles.map((item) => {
                    const isSelf =
                      Boolean(currentEmail) &&
                      item.email.toLowerCase() === currentEmail?.toLowerCase();
                    const lockedSuperAdmin =
                      item.role === 'super_admin' &&
                      currentRole !== 'super_admin';
                    const rowDisabled =
                      Boolean(item.isEnvManaged) ||
                      isSelf ||
                      lockedSuperAdmin ||
                      busyRowId === item.id;

                    return (
                      <tr key={item.id} className="hover:bg-[#F7F4EF]/40">
                        <td className="py-2.5 px-4">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-medium text-[#493D36]">
                              {item.displayName || item.email}
                            </span>
                            {isSelf && (
                              <span className="px-1.5 py-0.5 text-[10px] uppercase tracking-[0.12em] bg-[#EEF2EB] text-[#493D36] border border-[#C6D1BF]">
                                You
                              </span>
                            )}
                            {item.clerkUserId && (
                              <span className="px-1.5 py-0.5 text-[10px] uppercase tracking-[0.12em] bg-[#F7F4EF] text-[#6A5E56] border border-[#E9DED3]">
                                Clerk
                              </span>
                            )}
                            {item.isEnvManaged && (
                              <span className="px-1.5 py-0.5 text-[10px] uppercase tracking-[0.12em] bg-[#F7F4EF] text-[#777C68] border border-[#E9DED3]">
                                Env
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#6A5E56]">
                            {item.email}
                          </p>
                        </td>

                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <select
                            aria-label={`Role for ${item.email}`}
                            value={item.role}
                            disabled={rowDisabled}
                            onChange={(e) =>
                              handleInlineRoleChange(
                                item,
                                e.target.value as StudioRole
                              )
                            }
                            className="px-2 py-1 bg-[#F7F4EF] border border-[#E9DED3] text-xs text-[#493D36] focus:outline-none focus:border-[#777C68] disabled:opacity-60"
                          >
                            {(canAssignSuperAdmin ||
                              item.role === 'super_admin') && (
                              <option value="super_admin">Super Admin</option>
                            )}
                            <option value="admin">Admin</option>
                            <option value="staff">Staff</option>
                            <option value="customer">Customer</option>
                          </select>
                        </td>

                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <select
                            aria-label={`Branch for ${item.email}`}
                            value={item.assignedBranchId ?? ''}
                            disabled={
                              Boolean(item.isEnvManaged) ||
                              lockedSuperAdmin ||
                              busyRowId === item.id
                            }
                            onChange={(e) =>
                              handleInlineBranchChange(
                                item,
                                e.target.value as BranchId | ''
                              )
                            }
                            className="px-2 py-1 bg-[#F7F4EF] border border-[#E9DED3] text-xs text-[#493D36] focus:outline-none focus:border-[#777C68] disabled:opacity-60"
                          >
                            <option value="">All Branches</option>
                            <option value="calaca">Calaca</option>
                            <option value="lemery">Lemery</option>
                          </select>
                        </td>

                        <td className="py-2.5 px-3 text-xs text-[#6A5E56] whitespace-nowrap">
                          {item.invitedByEmail || 'Studio'}
                        </td>

                        <td className="py-2.5 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            disabled={rowDisabled}
                            onClick={() => handleRemoveRole(item)}
                            title={
                              item.isEnvManaged
                                ? 'Managed via CLERK_ADMIN_EMAILS environment variable'
                                : isSelf
                                  ? 'You cannot remove your own active access'
                                  : 'Remove role assignment'
                            }
                            className="inline-flex items-center gap-1 px-2 py-1 text-xs text-[#8F4A43] hover:bg-[#FDF5F4] border border-transparent hover:border-[#E2B9B4] disabled:opacity-40 disabled:pointer-events-none transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove</span>
                          </button>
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

      {/* Signed-Up Client Accounts (Quick Promote Accordion) */}
      <AdminAccordion
        compact
        title="Registered Storefront Accounts"
        subtitle="Promote signed-up clients or order records to Staff or Admin in one click."
        rightMeta={
          <div className="flex items-center gap-1.5 text-[11px] text-[#6A5E56]">
            <Users className="w-3.5 h-3.5 text-[#777C68] hidden sm:block" />
            <span className="tabular-nums">{unassignedCustomers.length}</span>
          </div>
        }
        contentClassName="p-0"
      >
        {loading ? (
          <div className="p-4 h-16 bg-[#F7F4EF]/40 animate-pulse" />
        ) : unassignedCustomers.length === 0 ? (
          <div className="p-6 text-center text-xs sm:text-sm text-[#6A5E56]">
            All synced storefront accounts already have assigned roles, or no
            additional customer accounts have signed up yet.
          </div>
        ) : (
          <>
            {/* Mobile & Tablet Accordion Rows */}
            <div className="lg:hidden divide-y divide-[#E9DED3]">
              {unassignedCustomers.map((customer) => (
                <AdminRowAccordion
                  key={customer.id}
                  header={
                    <div className="space-y-0.5">
                      <p className="text-sm font-medium text-[#493D36] truncate">
                        {customer.name}
                      </p>
                      <p className="text-[11px] text-[#6A5E56] truncate">
                        {customer.email}
                      </p>
                    </div>
                  }
                >
                  <div className="flex items-center justify-between text-[11px] text-[#6A5E56]">
                    <span>
                      {customer.clerkUserId ? 'Clerk Account' : 'Order Record'}
                    </span>
                    <span>Joined {formatShortDate(customer.createdAt)}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <button
                      type="button"
                      disabled={busyRowId === customer.id}
                      onClick={() => handleQuickPromote(customer, 'staff')}
                      className="px-2.5 py-1.5 border border-[#E9DED3] bg-white text-xs text-[#493D36] disabled:opacity-50"
                    >
                      Make Staff
                    </button>
                    <button
                      type="button"
                      disabled={busyRowId === customer.id}
                      onClick={() => handleQuickPromote(customer, 'admin')}
                      className="px-2.5 py-1.5 bg-[#493D36] text-xs text-white disabled:opacity-50"
                    >
                      Make Admin
                    </button>
                    {canAssignSuperAdmin && (
                      <button
                        type="button"
                        disabled={busyRowId === customer.id}
                        onClick={() =>
                          handleQuickPromote(customer, 'super_admin')
                        }
                        className="px-2.5 py-1.5 bg-[#777C68] text-xs text-white disabled:opacity-50"
                      >
                        Super Admin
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
                    <th className="py-2.5 px-4 font-medium">Customer</th>
                    <th className="py-2.5 px-3 font-medium">Auth Status</th>
                    <th className="py-2.5 px-3 font-medium">Preferred Branch</th>
                    <th className="py-2.5 px-3 font-medium">Joined</th>
                    <th className="py-2.5 px-4 font-medium text-right">
                      Quick Promote
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9DED3] text-xs sm:text-sm">
                  {unassignedCustomers.map((customer) => (
                    <tr key={customer.id} className="hover:bg-[#F7F4EF]/40">
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <p className="font-medium text-[#493D36]">
                          {customer.name}
                        </p>
                        <p className="text-[11px] text-[#6A5E56]">
                          {customer.email}
                        </p>
                      </td>
                      <td className="py-2.5 px-3 text-xs text-[#6A5E56] whitespace-nowrap">
                        {customer.clerkUserId
                          ? 'Clerk Account'
                          : 'Order Record'}
                      </td>
                      <td className="py-2.5 px-3 text-xs text-[#6A5E56] whitespace-nowrap">
                        {customer.preferredBranchId
                          ? formatBranchLabel(customer.preferredBranchId)
                          : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-xs text-[#6A5E56] whitespace-nowrap">
                        {formatShortDate(customer.createdAt)}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyRowId === customer.id}
                            onClick={() => handleQuickPromote(customer, 'staff')}
                            className="px-2.5 py-1 border border-[#E9DED3] bg-[#F7F4EF] text-xs text-[#493D36] hover:border-[#493D36] disabled:opacity-50 transition-colors"
                          >
                            Make Staff
                          </button>
                          <button
                            type="button"
                            disabled={busyRowId === customer.id}
                            onClick={() => handleQuickPromote(customer, 'admin')}
                            className="px-2.5 py-1 bg-[#493D36] text-xs text-white hover:bg-[#3A302A] disabled:opacity-50 transition-colors"
                          >
                            Make Admin
                          </button>
                          {canAssignSuperAdmin && (
                            <button
                              type="button"
                              disabled={busyRowId === customer.id}
                              onClick={() =>
                                handleQuickPromote(customer, 'super_admin')
                              }
                              className="px-2.5 py-1 bg-[#777C68] text-xs text-white hover:bg-[#646957] disabled:opacity-50 transition-colors"
                            >
                              Super Admin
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
      </AdminAccordion>
    </div>
  );
}
