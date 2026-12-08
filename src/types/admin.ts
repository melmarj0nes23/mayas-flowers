import type { BranchId, LandingContentSettings } from './storefront';

export type AdminSection =
  | 'overview'
  | 'orders'
  | 'products'
  | 'payments'
  | 'expenses'
  | 'customers'
  | 'inquiries'
  | 'roles'
  | 'settings';

export type StudioRole = 'super_admin' | 'admin' | 'staff' | 'customer';

export type FulfillmentType = 'delivery' | 'pickup' | 'walk_in';
export type OrderTimeSlot = '8:00 AM - 12:00 PM' | '1:00 PM - 4:00 PM';

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'ready'
  | 'out_for_delivery'
  | 'completed'
  | 'cancelled';

export type PaymentStatus =
  | 'unpaid'
  | 'pending_verification'
  | 'deposit_paid'
  | 'partially_paid'
  | 'paid'
  | 'refunded'
  | 'voided';

export type PaymentMethod = 'cash' | 'gcash' | 'bank_transfer';
export type PaymentKind = 'deposit' | 'partial' | 'full' | 'balance';
export type VerificationStatus = 'pending_verification' | 'verified' | 'rejected';

export type InquiryStatus = 'new' | 'in_progress' | 'quoted' | 'closed';
export type ExpenseStatus = 'recorded' | 'approved' | 'voided';

export interface AdminOverviewData {
  metrics: {
    totalSalesCentavos: number;
    pendingOrdersCount: number;
    completedOrdersCount: number;
    pendingPaymentsCount: number;
    totalExpensesCentavos: number;
    openInquiriesCount: number;
  };
  recentOrders: AdminOrder[];
}

export interface AdminOrderItem {
  id: string;
  orderId: string;
  productId: string | null;
  productNameSnapshot: string;
  unitPriceCentavos: number;
  quantity: number;
  lineTotalCentavos: number;
}

export interface AdminOrderStatusHistoryEntry {
  id: string;
  orderId: string;
  fromStatus: string | null;
  toStatus: OrderStatus;
  note: string | null;
  createdAt: string;
}

export interface AdminOrder {
  id: string;
  receiptNumber: string;
  branchId: BranchId;
  customerId: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  recipientName: string;
  recipientPhone: string;
  fulfillmentType: FulfillmentType;
  deliveryAddress: string | null;
  scheduledDate: string;
  scheduledTimeSlot?: string | null;
  cardMessage: string | null;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod?: PaymentMethod | null;
  subtotalCentavos: number;
  deliveryFeeCentavos: number;
  totalCentavos: number;
  amountPaidCentavos: number;
  balanceDueCentavos: number;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  items?: AdminOrderItem[];
  history?: AdminOrderStatusHistoryEntry[];
  payments?: AdminPayment[];
}

export interface AdminProduct {
  id: string;
  slug: string;
  name: string;
  shortDescription: string;
  fullDescription: string;
  priceCentavos: number;
  imageUrl: string;
  imageAlt: string;
  occasions: string[];
  availableBranches: BranchId[];
  stemsNote: string;
  wrappingNote: string;
  dimensionsNote: string;
  isBestSeller: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminPayment {
  id: string;
  orderId: string;
  receiptNumber?: string;
  customerName?: string;
  branchId: BranchId;
  paymentMethod: PaymentMethod;
  paymentKind: PaymentKind;
  amountCentavos: number;
  referenceNumber: string | null;
  verificationStatus: VerificationStatus;
  rejectionReason: string | null;
  verifiedAt: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminExpense {
  id: string;
  branchId: BranchId;
  category: string;
  vendorName: string;
  description: string;
  amountCentavos: number;
  expenseDate: string;
  paymentMethod: PaymentMethod;
  referenceNumber: string | null;
  status: ExpenseStatus;
  createdAt: string;
  updatedAt: string;
}

export interface AdminCustomer {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  preferredBranchId: BranchId | null;
  address: string | null;
  notes: string | null;
  ordersCount: number;
  totalSpentCentavos: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminInquiry {
  id: string;
  branchId: BranchId;
  customerName: string;
  email: string;
  phone: string | null;
  occasion: string | null;
  preferredDate: string | null;
  targetBudget: string | null;
  message: string;
  status: InquiryStatus;
  staffNotes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminBranchSetting {
  id: BranchId;
  name: string;
  address: string;
  hours: string;
  phone: string;
  email: string;
  facebookUrl: string;
  pickupNote: string;
  defaultDeliveryFeeCentavos: number;
  isActive: boolean;
  updatedAt: string;
}

export interface AdminSettingsResponse {
  shopName: string;
  tagline: string;
  landingContent: LandingContentSettings;
  branches: AdminBranchSetting[];
  integrations: {
    d1Configured: boolean;
    clerkConfigured: boolean;
    resendConfigured: boolean;
    r2Configured: boolean;
  };
}

export interface AdminUserRole {
  id: string;
  clerkUserId: string | null;
  email: string;
  displayName: string | null;
  role: StudioRole;
  assignedBranchId: BranchId | null;
  invitedByEmail: string | null;
  isEnvManaged?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminUnassignedCustomer {
  id: string;
  clerkUserId: string | null;
  name: string;
  email: string;
  preferredBranchId: BranchId | null;
  createdAt: string;
}

export interface AdminRolesResponse {
  roles: AdminUserRole[];
  unassignedCustomers: AdminUnassignedCustomer[];
}

export interface AdminAuthStatus {
  authenticated: boolean;
  d1Available: boolean;
  canClaimClerkOwner?: boolean;
  currentRole?: StudioRole;
  currentEmail?: string;
  authMethod?: 'clerk';
  integrations: {
    d1Configured: boolean;
    clerkConfigured: boolean;
    resendConfigured: boolean;
    r2Configured: boolean;
  };
}

export interface OrderDraftPrefill {
  branchId?: BranchId;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  recipientName?: string;
  recipientPhone?: string;
  fulfillmentType?: FulfillmentType;
  deliveryAddress?: string;
  scheduledDate?: string;
  notes?: string;
  sourceInquiryId?: string;
}
