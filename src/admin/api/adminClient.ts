import type {
  AdminAuthStatus,
  AdminCustomer,
  AdminExpense,
  AdminInquiry,
  AdminOrder,
  AdminOverviewData,
  AdminPayment,
  AdminProduct,
  AdminRolesResponse,
  AdminSettingsResponse,
  AdminUserRole,
  ExpenseStatus,
  FulfillmentType,
  InquiryStatus,
  OrderStatus,
  PaymentKind,
  PaymentMethod,
  StudioRole,
} from '../../types/admin';
import type {
  BranchId,
  HeroContent,
  OccasionCoversMap,
  OurCraftContent,
} from '../../types/storefront';

let dynamicTokenResolver: (() => Promise<string | null>) | null = null;

export function setAdminTokenResolver(
  resolver: (() => Promise<string | null>) | null
): void {
  dynamicTokenResolver = resolver;
}

export function formatPhp(centavos: number): string {
  const pesos = (centavos || 0) / 100;
  return `₱${pesos.toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function parsePesoInputToCentavos(raw: string): number {
  const cleaned = raw.replace(/[^0-9.]/g, '');
  const numeric = Number.parseFloat(cleaned);
  if (!Number.isFinite(numeric) || numeric < 0) return 0;
  return Math.round(numeric * 100);
}

export function formatBranchLabel(branchId: string | null | undefined): string {
  if (branchId === 'calaca') return 'Calaca';
  if (branchId === 'lemery') return 'Lemery';
  return 'All Branches';
}

export function formatFulfillmentLabel(
  fulfillmentType: FulfillmentType | string | null | undefined
): string {
  if (fulfillmentType === 'walk_in') return 'Walk-in';
  if (fulfillmentType === 'pickup') return 'Branch Pickup';
  return 'Delivery';
}

export function formatPaymentMethodLabel(
  method: PaymentMethod | string | null | undefined
): string {
  if (method === 'gcash') return 'GCash';
  if (method === 'bank_transfer') return 'Bank Transfer';
  if (method === 'cash') return 'Cash';
  return '—';
}

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export class AdminApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'AdminApiError';
    this.status = status;
    this.code = code;
  }
}

async function requestJson<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  const resolvedToken = dynamicTokenResolver
    ? await dynamicTokenResolver()
    : null;
  if (resolvedToken) {
    headers.set('Authorization', `Bearer ${resolvedToken}`);
  }
  if (
    options.body &&
    !(options.body instanceof FormData) &&
    !headers.has('Content-Type')
  ) {
    headers.set('Content-Type', 'application/json');
  }

  let response: Response;
  try {
    response = await fetch(path, {
      ...options,
      headers,
    });
  } catch {
    throw new AdminApiError(
      'Unable to reach Cloudflare Pages Functions API.',
      0,
      'NETWORK_ERROR'
    );
  }

  const contentType = response.headers.get('Content-Type') ?? '';
  if (!contentType.toLowerCase().includes('application/json')) {
    throw new AdminApiError(
      'Backend API endpoint is unavailable in the current preview server. Run with Cloudflare Pages Functions (wrangler pages dev) or deploy to Cloudflare Pages with D1 bound.',
      response.status || 503,
      'API_UNAVAILABLE'
    );
  }

  const payload = (await response.json()) as T & {
    error?: string;
    code?: string;
  };

  if (!response.ok) {
    throw new AdminApiError(
      payload.error || `Request failed (${response.status})`,
      response.status,
      payload.code
    );
  }

  return payload;
}

export const adminApi = {
  getAuthStatus(): Promise<AdminAuthStatus> {
    return requestJson<AdminAuthStatus>('/api/admin/auth/status');
  },

  claimClerkOwner(): Promise<{ role: AdminUserRole }> {
    return requestJson<{ role: AdminUserRole }>(
      '/api/admin/auth/claim-clerk',
      {
        method: 'POST',
      }
    );
  },

  getOverview(branchId: BranchId | 'all'): Promise<AdminOverviewData> {
    const qs = branchId !== 'all' ? `?branchId=${branchId}` : '';
    return requestJson<AdminOverviewData>(`/api/admin/overview${qs}`);
  },

  getOrders(params: {
    branchId: BranchId | 'all';
    status?: string;
    q?: string;
  }): Promise<{ orders: AdminOrder[] }> {
    const search = new URLSearchParams();
    if (params.branchId !== 'all') search.set('branchId', params.branchId);
    if (params.status && params.status !== 'all') search.set('status', params.status);
    if (params.q && params.q.trim()) search.set('q', params.q.trim());
    const qs = search.toString();
    return requestJson<{ orders: AdminOrder[] }>(
      `/api/admin/orders${qs ? `?${qs}` : ''}`
    );
  },

  getOrderDetail(id: string): Promise<{ order: AdminOrder }> {
    return requestJson<{ order: AdminOrder }>(`/api/admin/orders/${id}`);
  },

  createOrder(payload: {
    branchId?: BranchId;
    customerName?: string;
    customerEmail?: string;
    customerPhone?: string;
    recipientName?: string;
    recipientPhone?: string;
    fulfillmentType?: FulfillmentType;
    deliveryAddress?: string;
    scheduledDate?: string;
    scheduledTimeSlot?: string;
    cardMessage?: string;
    deliveryFeeCentavos?: number;
    amountCentavos?: number;
    customTotalCentavos?: number;
    paymentStatus?: 'unpaid' | 'partially_paid' | 'paid';
    paymentMethod?: PaymentMethod;
    notes?: string;
    items?: Array<{
      productId: string | null;
      productNameSnapshot?: string;
      unitPriceCentavos?: number;
      quantity: number;
    }>;
  }): Promise<{ order: AdminOrder }> {
    return requestJson<{ order: AdminOrder }>('/api/admin/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateOrder(
    id: string,
    payload: {
      orderStatus?: OrderStatus;
      statusNote?: string;
      notes?: string;
      branchId?: BranchId;
      fulfillmentType?: FulfillmentType;
      scheduledDate?: string;
      scheduledTimeSlot?: string;
      customerName?: string;
      customerEmail?: string;
      customerPhone?: string;
      recipientName?: string;
      recipientPhone?: string;
      deliveryAddress?: string;
      deliveryFeeCentavos?: number;
      totalCentavos?: number;
      cardMessage?: string;
      items?: Array<{
        productId: string | null;
        productNameSnapshot?: string;
        unitPriceCentavos?: number;
        quantity: number;
      }>;
      paymentUpdate?: {
        status: 'unpaid' | 'partially_paid' | 'paid';
        amountCentavos?: number;
        method: PaymentMethod;
        referenceNumber?: string;
        notes?: string;
      };
    }
  ): Promise<{ order: AdminOrder }> {
    return requestJson<{ order: AdminOrder }>(`/api/admin/orders/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deleteOrder(id: string): Promise<{ deletedId: string }> {
    return requestJson<{ deletedId: string }>(`/api/admin/orders/${id}`, {
      method: 'DELETE',
    });
  },

  getProducts(): Promise<{ products: AdminProduct[] }> {
    return requestJson<{ products: AdminProduct[] }>('/api/admin/products');
  },

  createProduct(payload: {
    name: string;
    slug?: string;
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
  }): Promise<{ product: AdminProduct }> {
    return requestJson<{ product: AdminProduct }>('/api/admin/products', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateProduct(
    id: string,
    payload: Partial<{
      name: string;
      slug: string;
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
    }>
  ): Promise<{ product: AdminProduct }> {
    return requestJson<{ product: AdminProduct }>(`/api/admin/products/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deleteProduct(id: string): Promise<{ deletedId: string }> {
    return requestJson<{ deletedId: string }>(`/api/admin/products/${id}`, {
      method: 'DELETE',
    });
  },

  uploadProductImage(
    file: File,
    folder: 'products' | 'landing' = 'products'
  ): Promise<{
    url: string;
    key: string;
    sizeBytes: number;
    contentType: string;
  }> {
    const formData = new FormData();
    formData.append('folder', folder);
    formData.append('file', file, file.name);
    return requestJson('/api/admin/uploads', {
      method: 'POST',
      body: formData,
    });
  },

  getPayments(params: {
    branchId: BranchId | 'all';
    status?: string;
  }): Promise<{ payments: AdminPayment[] }> {
    const search = new URLSearchParams();
    if (params.branchId !== 'all') search.set('branchId', params.branchId);
    if (params.status && params.status !== 'all') search.set('status', params.status);
    const qs = search.toString();
    return requestJson<{ payments: AdminPayment[] }>(
      `/api/admin/payments${qs ? `?${qs}` : ''}`
    );
  },

  recordPayment(payload: {
    orderId: string;
    paymentMethod: PaymentMethod;
    paymentKind: PaymentKind;
    amountCentavos: number;
    referenceNumber: string;
    notes: string;
    verifyCashImmediately?: boolean;
  }): Promise<{ payment: AdminPayment }> {
    return requestJson<{ payment: AdminPayment }>('/api/admin/payments', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  verifyPayment(
    id: string,
    decision: 'verified' | 'rejected',
    rejectionReason?: string
  ): Promise<{ payment: AdminPayment }> {
    return requestJson<{ payment: AdminPayment }>(
      `/api/admin/payments/${id}/verify`,
      {
        method: 'POST',
        body: JSON.stringify({ decision, rejectionReason }),
      }
    );
  },

  getExpenses(branchId: BranchId | 'all'): Promise<{ expenses: AdminExpense[] }> {
    const qs = branchId !== 'all' ? `?branchId=${branchId}` : '';
    return requestJson<{ expenses: AdminExpense[] }>(`/api/admin/expenses${qs}`);
  },

  createExpense(payload: {
    branchId: BranchId;
    category: string;
    vendorName: string;
    description: string;
    amountCentavos: number;
    expenseDate: string;
    paymentMethod: PaymentMethod;
    referenceNumber: string;
  }): Promise<{ expense: AdminExpense }> {
    return requestJson<{ expense: AdminExpense }>('/api/admin/expenses', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateExpenseStatus(
    id: string,
    status: ExpenseStatus
  ): Promise<{ expense: AdminExpense }> {
    return requestJson<{ expense: AdminExpense }>(`/api/admin/expenses/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },

  deleteExpense(id: string): Promise<{ deletedId: string }> {
    return requestJson<{ deletedId: string }>(`/api/admin/expenses/${id}`, {
      method: 'DELETE',
    });
  },

  getCustomers(q?: string): Promise<{ customers: AdminCustomer[] }> {
    const qs = q && q.trim() ? `?q=${encodeURIComponent(q.trim())}` : '';
    return requestJson<{ customers: AdminCustomer[] }>(`/api/admin/customers${qs}`);
  },

  getCustomerDetail(
    id: string
  ): Promise<{ customer: AdminCustomer; orders: AdminOrder[] }> {
    return requestJson<{ customer: AdminCustomer; orders: AdminOrder[] }>(
      `/api/admin/customers/${id}`
    );
  },

  createCustomer(payload: {
    name: string;
    email: string;
    phone: string;
    preferredBranchId: BranchId | '';
    address: string;
    notes: string;
  }): Promise<{ customer: AdminCustomer }> {
    return requestJson<{ customer: AdminCustomer }>('/api/admin/customers', {
      method: 'POST',
      body: JSON.stringify({
        ...payload,
        preferredBranchId: payload.preferredBranchId || null,
      }),
    });
  },

  updateCustomer(
    id: string,
    payload: {
      name: string;
      phone: string;
      preferredBranchId: BranchId | '';
      address: string;
      notes: string;
    }
  ): Promise<{ customer: AdminCustomer }> {
    return requestJson<{ customer: AdminCustomer }>(
      `/api/admin/customers/${id}`,
      {
        method: 'PATCH',
        body: JSON.stringify({
          ...payload,
          preferredBranchId: payload.preferredBranchId || null,
        }),
      }
    );
  },

  getInquiries(params: {
    branchId: BranchId | 'all';
    status?: string;
  }): Promise<{ inquiries: AdminInquiry[] }> {
    const search = new URLSearchParams();
    if (params.branchId !== 'all') search.set('branchId', params.branchId);
    if (params.status && params.status !== 'all') search.set('status', params.status);
    const qs = search.toString();
    return requestJson<{ inquiries: AdminInquiry[] }>(
      `/api/admin/inquiries${qs ? `?${qs}` : ''}`
    );
  },

  createInquiry(payload: {
    branchId: BranchId;
    customerName: string;
    email: string;
    phone: string;
    occasion: string;
    preferredDate: string;
    targetBudget?: string;
    message: string;
    staffNotes: string;
  }): Promise<{ inquiry: AdminInquiry }> {
    return requestJson<{ inquiry: AdminInquiry }>('/api/admin/inquiries', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateInquiry(
    id: string,
    payload: {
      status?: InquiryStatus;
      staffNotes?: string;
      targetBudget?: string;
    }
  ): Promise<{ inquiry: AdminInquiry }> {
    return requestJson<{ inquiry: AdminInquiry }>(`/api/admin/inquiries/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  getSettings(): Promise<AdminSettingsResponse> {
    return requestJson<AdminSettingsResponse>('/api/admin/settings');
  },

  updateSettings(payload: {
    shopName?: string;
    tagline?: string;
    hero?: HeroContent;
    ourCraft?: OurCraftContent;
    occasionCovers?: Partial<OccasionCoversMap>;
    branch?: {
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
    };
  }): Promise<AdminSettingsResponse> {
    return requestJson<AdminSettingsResponse>('/api/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  getRoles(): Promise<AdminRolesResponse> {
    return requestJson<AdminRolesResponse>('/api/admin/roles');
  },

  upsertRole(payload: {
    email: string;
    displayName?: string;
    role: StudioRole;
    assignedBranchId?: BranchId | null;
  }): Promise<{ role: AdminUserRole }> {
    return requestJson<{ role: AdminUserRole }>('/api/admin/roles', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateRole(
    id: string,
    payload: {
      role?: StudioRole;
      assignedBranchId?: BranchId | null;
      displayName?: string;
    }
  ): Promise<{ role: AdminUserRole }> {
    return requestJson<{ role: AdminUserRole }>(`/api/admin/roles/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deleteRole(id: string): Promise<{ deletedId: string }> {
    return requestJson<{ deletedId: string }>(`/api/admin/roles/${id}`, {
      method: 'DELETE',
    });
  },
};
