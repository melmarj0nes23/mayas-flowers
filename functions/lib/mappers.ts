import type {
  AdminBranchSetting,
  AdminCustomer,
  AdminExpense,
  AdminInquiry,
  AdminOrder,
  AdminOrderItem,
  AdminOrderStatusHistoryEntry,
  AdminPayment,
  AdminProduct,
  AdminUserRole,
  ExpenseStatus,
  InquiryStatus,
  OrderStatus,
  PaymentKind,
  PaymentMethod,
  PaymentStatus,
  StudioRole,
  VerificationStatus,
} from '../../src/types/admin';
import type { BranchId } from '../../src/types/storefront';
import { normalizeOccasionList } from '../../src/utils/momentCategories';
import { buildProductImageAlt } from '../../src/utils/productText';

export interface DbOrderRow {
  id: string;
  receipt_number: string;
  branch_id: string;
  customer_id: string | null;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  recipient_name: string;
  recipient_phone: string;
  fulfillment_type: string;
  delivery_address: string | null;
  scheduled_date: string;
  scheduled_time_slot?: string | null;
  card_message: string | null;
  order_status: string;
  payment_status: string;
  payment_method?: string | null;
  subtotal_centavos: number;
  delivery_fee_centavos: number;
  total_centavos: number;
  amount_paid_centavos: number;
  balance_due_centavos: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export function mapOrderRow(row: DbOrderRow): AdminOrder {
  return {
    id: row.id,
    receiptNumber: row.receipt_number,
    branchId: row.branch_id as BranchId,
    customerId: row.customer_id,
    customerName: row.customer_name,
    customerEmail: row.customer_email,
    customerPhone: row.customer_phone,
    recipientName: row.recipient_name,
    recipientPhone: row.recipient_phone,
    fulfillmentType:
      row.fulfillment_type === 'pickup'
        ? 'pickup'
        : row.fulfillment_type === 'walk_in'
          ? 'walk_in'
          : 'delivery',
    deliveryAddress: row.delivery_address,
    scheduledDate: row.scheduled_date,
    scheduledTimeSlot: row.scheduled_time_slot ?? null,
    cardMessage: row.card_message,
    orderStatus: row.order_status as OrderStatus,
    paymentStatus: row.payment_status as PaymentStatus,
    paymentMethod:
      row.payment_method === 'cash' ||
      row.payment_method === 'gcash' ||
      row.payment_method === 'bank_transfer'
        ? row.payment_method
        : null,
    subtotalCentavos: row.subtotal_centavos,
    deliveryFeeCentavos: row.delivery_fee_centavos,
    totalCentavos: row.total_centavos,
    amountPaidCentavos: row.amount_paid_centavos,
    balanceDueCentavos: row.balance_due_centavos,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export interface DbOrderItemRow {
  id: string;
  order_id: string;
  product_id: string | null;
  product_name_snapshot: string;
  unit_price_centavos: number;
  quantity: number;
  line_total_centavos: number;
}

export function mapOrderItemRow(row: DbOrderItemRow): AdminOrderItem {
  return {
    id: row.id,
    orderId: row.order_id,
    productId: row.product_id,
    productNameSnapshot: row.product_name_snapshot,
    unitPriceCentavos: row.unit_price_centavos,
    quantity: row.quantity,
    lineTotalCentavos: row.line_total_centavos,
  };
}

export interface DbOrderHistoryRow {
  id: string;
  order_id: string;
  from_status: string | null;
  to_status: string;
  note: string | null;
  created_at: string;
}

export function mapOrderHistoryRow(
  row: DbOrderHistoryRow
): AdminOrderStatusHistoryEntry {
  return {
    id: row.id,
    orderId: row.order_id,
    fromStatus: row.from_status,
    toStatus: row.to_status as OrderStatus,
    note: row.note,
    createdAt: row.created_at,
  };
}

export interface DbProductRow {
  id: string;
  slug: string;
  name: string;
  short_description: string;
  full_description: string;
  price_centavos: number;
  image_url: string;
  image_alt: string;
  occasions_json: string;
  available_branches_json: string;
  stems_note: string;
  wrapping_note: string;
  dimensions_note: string;
  is_best_seller: number;
  is_active: number;
  created_at: string;
  updated_at: string;
}

function safeJsonArray(raw: string, fallback: string[]): string[] {
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string')
      : fallback;
  } catch {
    return fallback;
  }
}

export function mapProductRow(row: DbProductRow): AdminProduct {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    shortDescription: row.short_description,
    fullDescription: row.full_description,
    priceCentavos: row.price_centavos,
    imageUrl: row.image_url,
    imageAlt: buildProductImageAlt(
      row.name,
      row.short_description,
      row.image_alt
    ),
    occasions: normalizeOccasionList(safeJsonArray(row.occasions_json, [])),
    availableBranches: safeJsonArray(row.available_branches_json, [
      'calaca',
      'lemery',
    ]) as BranchId[],
    stemsNote: row.stems_note,
    wrappingNote: row.wrapping_note,
    dimensionsNote: row.dimensions_note,
    isBestSeller: row.is_best_seller === 1,
    isActive: row.is_active === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export interface DbPaymentRow {
  id: string;
  order_id: string;
  receipt_number?: string;
  customer_name?: string;
  branch_id: string;
  payment_method: string;
  payment_kind: string;
  amount_centavos: number;
  reference_number: string | null;
  verification_status: string;
  rejection_reason: string | null;
  verified_at: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export function mapPaymentRow(row: DbPaymentRow): AdminPayment {
  return {
    id: row.id,
    orderId: row.order_id,
    receiptNumber: row.receipt_number,
    customerName: row.customer_name,
    branchId: row.branch_id as BranchId,
    paymentMethod: row.payment_method as PaymentMethod,
    paymentKind: row.payment_kind as PaymentKind,
    amountCentavos: row.amount_centavos,
    referenceNumber: row.reference_number,
    verificationStatus: row.verification_status as VerificationStatus,
    rejectionReason: row.rejection_reason,
    verifiedAt: row.verified_at,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export interface DbExpenseRow {
  id: string;
  branch_id: string;
  category: string;
  vendor_name: string;
  description: string;
  amount_centavos: number;
  expense_date: string;
  payment_method: string;
  reference_number: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}

export function mapExpenseRow(row: DbExpenseRow): AdminExpense {
  return {
    id: row.id,
    branchId: row.branch_id as BranchId,
    category: row.category,
    vendorName: row.vendor_name,
    description: row.description,
    amountCentavos: row.amount_centavos,
    expenseDate: row.expense_date,
    paymentMethod: row.payment_method as PaymentMethod,
    referenceNumber: row.reference_number,
    status: row.status as ExpenseStatus,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export interface DbCustomerRow {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  preferred_branch_id: string | null;
  address: string | null;
  notes: string | null;
  orders_count?: number;
  total_spent_centavos?: number;
  created_at: string;
  updated_at: string;
}

export function mapCustomerRow(row: DbCustomerRow): AdminCustomer {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    preferredBranchId: (row.preferred_branch_id as BranchId | null) ?? null,
    address: row.address,
    notes: row.notes,
    ordersCount: Number(row.orders_count ?? 0),
    totalSpentCentavos: Number(row.total_spent_centavos ?? 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export interface DbInquiryRow {
  id: string;
  branch_id: string;
  customer_name: string;
  email: string;
  phone: string | null;
  occasion: string | null;
  preferred_date: string | null;
  target_budget?: string | null;
  message: string;
  status: string;
  staff_notes: string | null;
  created_at: string;
  updated_at: string;
}

export function mapInquiryRow(row: DbInquiryRow): AdminInquiry {
  return {
    id: row.id,
    branchId: row.branch_id as BranchId,
    customerName: row.customer_name,
    email: row.email,
    phone: row.phone,
    occasion: row.occasion,
    preferredDate: row.preferred_date,
    targetBudget: row.target_budget ?? null,
    message: row.message,
    status: row.status as InquiryStatus,
    staffNotes: row.staff_notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export interface DbBranchRow {
  id: string;
  name: string;
  address: string;
  hours: string;
  phone: string;
  email: string;
  facebook_url: string;
  pickup_note: string;
  default_delivery_fee_centavos: number;
  is_active: number;
  updated_at: string;
}

export function mapBranchRow(row: DbBranchRow): AdminBranchSetting {
  return {
    id: row.id as BranchId,
    name: row.name,
    address: row.address,
    hours: row.hours,
    phone: row.phone,
    email: row.email,
    facebookUrl: row.facebook_url,
    pickupNote: row.pickup_note,
    defaultDeliveryFeeCentavos: row.default_delivery_fee_centavos,
    isActive: row.is_active === 1,
    updatedAt: row.updated_at,
  };
}

export interface DbUserRoleRow {
  id: string;
  clerk_user_id: string | null;
  email: string;
  display_name: string | null;
  role: string;
  assigned_branch_id: string | null;
  invited_by_email: string | null;
  created_at: string;
  updated_at: string;
}

export function mapUserRoleRow(
  row: DbUserRoleRow,
  isEnvManaged = false
): AdminUserRole {
  return {
    id: row.id,
    clerkUserId: row.clerk_user_id,
    email: row.email,
    displayName: row.display_name,
    role: row.role as StudioRole,
    assignedBranchId: (row.assigned_branch_id as BranchId | null) ?? null,
    invitedByEmail: row.invited_by_email,
    ...(isEnvManaged ? { isEnvManaged: true } : {}),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
