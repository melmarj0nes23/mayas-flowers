import {
  BRANCHES,
  DEFAULT_LANDING_CONTENT,
  SAMPLE_PRODUCTS,
} from '../../data/sampleStorefrontData';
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
import { getManilaScheduleInfo } from '../../utils/studioSchedule';

const PREVIEW_STORAGE_KEY = 'mayas_admin_local_preview_v1';

export function isLocalPreviewEnabled(): boolean {
  if (!import.meta.env.DEV) return false;
  try {
    return window.sessionStorage.getItem(PREVIEW_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setLocalPreviewEnabled(enabled: boolean): void {
  if (!import.meta.env.DEV) return;
  try {
    if (enabled) {
      window.sessionStorage.setItem(PREVIEW_STORAGE_KEY, '1');
    } else {
      window.sessionStorage.removeItem(PREVIEW_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

function addDaysToDateStr(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + days));
  return dt.toISOString().slice(0, 10);
}

const todayManila = getManilaScheduleInfo().todayDateStr;
const tomorrowManila = addDaysToDateStr(todayManila, 1);
const yesterdayManila = addDaysToDateStr(todayManila, -1);
const nowIso = new Date().toISOString();

let seedProducts: AdminProduct[] = SAMPLE_PRODUCTS.map((p, idx) => ({
  id: p.id,
  slug: p.slug,
  name: p.name,
  shortDescription: p.shortDescription,
  fullDescription: p.fullDescription,
  priceCentavos: (1850 + idx * 350) * 100,
  imageUrl: p.imageSrc,
  imageAlt: p.imageAlt,
  occasions: [...p.occasions],
  availableBranches: [...p.availableBranches],
  stemsNote: 'Ecuadorian roses, lisianthus, eucalyptus',
  wrappingNote: 'Matte Korean linen wrap with satin ribbon',
  dimensionsNote: 'Approx. 45 cm H × 32 cm W',
  isBestSeller: Boolean(p.isBestSeller),
  isActive: true,
  createdAt: nowIso,
  updatedAt: nowIso,
}));

let seedCustomers: AdminCustomer[] = [
  {
    id: 'cust-1',
    name: 'Clarisse Mendoza',
    email: 'clarisse.mendoza@example.com',
    phone: '0917 555 0142',
    preferredBranchId: 'calaca',
    address: 'Brgy. Dacanlao, Calaca, Batangas',
    notes: 'Prefers muted blush & ivory palettes. Regular anniversary client.',
    ordersCount: 3,
    totalSpentCentavos: 840000,
    createdAt: nowIso,
    updatedAt: nowIso,
  },
  {
    id: 'cust-2',
    name: 'Rafael Villanueva',
    email: 'rafael.v@example.com',
    phone: '0928 555 0198',
    preferredBranchId: 'lemery',
    address: 'Poblacion, Lemery, Batangas',
    notes: 'Usually picks up at Lemery studio before noon.',
    ordersCount: 2,
    totalSpentCentavos: 430000,
    createdAt: nowIso,
    updatedAt: nowIso,
  },
  {
    id: 'cust-3',
    name: 'Bea Soriano',
    email: 'bea.soriano@example.com',
    phone: '0918 555 0164',
    preferredBranchId: 'calaca',
    address: 'Balayan, Batangas',
    notes: '',
    ordersCount: 1,
    totalSpentCentavos: 220000,
    createdAt: nowIso,
    updatedAt: nowIso,
  },
];

let seedOrders: AdminOrder[] = [
  {
    id: 'ord-101',
    receiptNumber: 'MYF-2026-0148',
    branchId: 'calaca',
    customerId: 'cust-1',
    customerName: 'Clarisse Mendoza',
    customerEmail: 'clarisse.mendoza@example.com',
    customerPhone: '0917 555 0142',
    recipientName: 'Elena Mendoza',
    recipientPhone: '0917 555 0143',
    fulfillmentType: 'delivery',
    deliveryAddress: 'Poblacion 3, Calaca, Batangas (near Municipal Hall)',
    scheduledDate: todayManila,
    scheduledTimeSlot: '8:00 AM - 12:00 PM',
    cardMessage: 'Happy Birthday, Mama! With all our love.',
    orderStatus: 'preparing',
    paymentStatus: 'paid',
    paymentMethod: 'gcash',
    subtotalCentavos: 220000,
    deliveryFeeCentavos: 15000,
    totalCentavos: 235000,
    amountPaidCentavos: 235000,
    balanceDueCentavos: 0,
    notes: 'Include care card.',
    createdAt: nowIso,
    updatedAt: nowIso,
    items: [
      {
        id: 'oi-1',
        orderId: 'ord-101',
        productId: seedProducts[0]?.id ?? null,
        productNameSnapshot: seedProducts[0]?.name ?? 'Maya Classic',
        unitPriceCentavos: 220000,
        quantity: 1,
        lineTotalCentavos: 220000,
      },
    ],
    history: [
      { id: 'h-1', orderId: 'ord-101', fromStatus: null, toStatus: 'pending', note: 'Order logged', createdAt: nowIso },
      { id: 'h-2', orderId: 'ord-101', fromStatus: 'pending', toStatus: 'confirmed', note: 'GCash verified', createdAt: nowIso },
      { id: 'h-3', orderId: 'ord-101', fromStatus: 'confirmed', toStatus: 'preparing', note: 'Florist arranging stems', createdAt: nowIso },
    ],
    payments: [],
  },
  {
    id: 'ord-102',
    receiptNumber: 'MYF-2026-0149',
    branchId: 'lemery',
    customerId: 'cust-2',
    customerName: 'Rafael Villanueva',
    customerEmail: 'rafael.v@example.com',
    customerPhone: '0928 555 0198',
    recipientName: 'Rafael Villanueva',
    recipientPhone: '0928 555 0198',
    fulfillmentType: 'pickup',
    deliveryAddress: null,
    scheduledDate: todayManila,
    scheduledTimeSlot: '1:00 PM - 4:00 PM',
    cardMessage: 'For our 4th anniversary.',
    orderStatus: 'pending',
    paymentStatus: 'unpaid',
    paymentMethod: 'gcash',
    subtotalCentavos: 255000,
    deliveryFeeCentavos: 0,
    totalCentavos: 255000,
    amountPaidCentavos: 0,
    balanceDueCentavos: 255000,
    notes: 'Awaiting payment confirmation.',
    createdAt: nowIso,
    updatedAt: nowIso,
    items: [
      {
        id: 'oi-2',
        orderId: 'ord-102',
        productId: seedProducts[1]?.id ?? null,
        productNameSnapshot: seedProducts[1]?.name ?? 'Blush Romance',
        unitPriceCentavos: 255000,
        quantity: 1,
        lineTotalCentavos: 255000,
      },
    ],
    history: [
      { id: 'h-4', orderId: 'ord-102', fromStatus: null, toStatus: 'pending', note: 'Awaiting GCash check', createdAt: nowIso },
    ],
    payments: [],
  },
  {
    id: 'ord-103',
    receiptNumber: 'MYF-2026-0150',
    branchId: 'calaca',
    customerId: 'cust-3',
    customerName: 'Bea Soriano',
    customerEmail: 'bea.soriano@example.com',
    customerPhone: '0918 555 0164',
    recipientName: 'Marco Soriano',
    recipientPhone: '0918 555 0165',
    fulfillmentType: 'delivery',
    deliveryAddress: 'Brgy. Gumamela, Balayan, Batangas',
    scheduledDate: tomorrowManila,
    scheduledTimeSlot: '8:00 AM - 12:00 PM',
    cardMessage: 'Congratulations on the promotion!',
    orderStatus: 'confirmed',
    paymentStatus: 'partially_paid',
    paymentMethod: 'bank_transfer',
    subtotalCentavos: 185000,
    deliveryFeeCentavos: 20000,
    totalCentavos: 205000,
    amountPaidCentavos: 100000,
    balanceDueCentavos: 105000,
    notes: 'Balance on delivery.',
    createdAt: nowIso,
    updatedAt: nowIso,
    items: [
      {
        id: 'oi-3',
        orderId: 'ord-103',
        productId: seedProducts[2]?.id ?? null,
        productNameSnapshot: seedProducts[2]?.name ?? 'Pure Elegance',
        unitPriceCentavos: 185000,
        quantity: 1,
        lineTotalCentavos: 185000,
      },
    ],
    history: [],
    payments: [],
  },
  {
    id: 'ord-104',
    receiptNumber: 'MYF-2026-0145',
    branchId: 'lemery',
    customerId: 'cust-2',
    customerName: 'Walk-in Guest',
    customerEmail: '',
    customerPhone: '',
    recipientName: 'Walk-in Guest',
    recipientPhone: '',
    fulfillmentType: 'walk_in',
    deliveryAddress: null,
    scheduledDate: yesterdayManila,
    scheduledTimeSlot: null,
    cardMessage: null,
    orderStatus: 'completed',
    paymentStatus: 'paid',
    paymentMethod: 'cash',
    subtotalCentavos: 185000,
    deliveryFeeCentavos: 0,
    totalCentavos: 185000,
    amountPaidCentavos: 185000,
    balanceDueCentavos: 0,
    notes: 'Counter purchase.',
    createdAt: nowIso,
    updatedAt: nowIso,
    items: [],
    history: [],
    payments: [],
  },
];

let seedPayments: AdminPayment[] = [
  {
    id: 'pay-1',
    orderId: 'ord-101',
    receiptNumber: 'MYF-2026-0148',
    customerName: 'Clarisse Mendoza',
    branchId: 'calaca',
    paymentMethod: 'gcash',
    paymentKind: 'full',
    amountCentavos: 235000,
    referenceNumber: 'GC-904821734',
    verificationStatus: 'verified',
    rejectionReason: null,
    verifiedAt: nowIso,
    notes: 'Verified via GCash app',
    createdAt: nowIso,
    updatedAt: nowIso,
  },
  {
    id: 'pay-3',
    orderId: 'ord-103',
    receiptNumber: 'MYF-2026-0150',
    customerName: 'Bea Soriano',
    branchId: 'calaca',
    paymentMethod: 'bank_transfer',
    paymentKind: 'partial',
    amountCentavos: 100000,
    referenceNumber: 'BPI-448102',
    verificationStatus: 'verified',
    rejectionReason: null,
    verifiedAt: nowIso,
    notes: 'Partial payment (₱1,000 of ₱2,050)',
    createdAt: nowIso,
    updatedAt: nowIso,
  },
];

let seedExpenses: AdminExpense[] = [
  {
    id: 'exp-1',
    branchId: 'calaca',
    category: 'Fresh Stems & Foliage',
    vendorName: 'Dangwa Wholesale Blooms',
    description: '20 bundles blush & ivory roses, eucalyptus',
    amountCentavos: 485000,
    expenseDate: todayManila,
    paymentMethod: 'gcash',
    referenceNumber: 'GC-11223344',
    status: 'recorded',
    createdAt: nowIso,
    updatedAt: nowIso,
  },
  {
    id: 'exp-2',
    branchId: 'lemery',
    category: 'Delivery & Rider Fuel',
    vendorName: 'Petron Lemery',
    description: 'Morning delivery rider fuel allowance',
    amountCentavos: 45000,
    expenseDate: todayManila,
    paymentMethod: 'cash',
    referenceNumber: null,
    status: 'approved',
    createdAt: nowIso,
    updatedAt: nowIso,
  },
];

let seedInquiries: AdminInquiry[] = [
  {
    id: 'inq-1',
    branchId: 'calaca',
    customerName: 'Camille Reyes',
    email: 'camille.reyes@example.com',
    phone: '0917 882 3104',
    occasion: 'Celebrations (Birthday / Anniversary)',
    preferredDate: tomorrowManila,
    targetBudget: '₱2,500 – ₱3,500',
    message:
      'Fulfillment: Delivery\nRecipient / Location: Nasugbu town proper\nNotes: Looking for a soft blush & ivory hand-tied bouquet for my mom.',
    status: 'new',
    staffNotes: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  },
  {
    id: 'inq-2',
    branchId: 'lemery',
    customerName: 'Paolo Bautista',
    email: 'paolo.b@example.com',
    phone: '0927 441 9022',
    occasion: 'Wedding',
    preferredDate: addDaysToDateStr(todayManila, 14),
    targetBudget: '₱5,000+',
    message: 'Need a bridal bouquet and 2 entourage posies in sage & cream.',
    status: 'in_progress',
    staffNotes: 'Sent sample photos on Messenger.',
    createdAt: nowIso,
    updatedAt: nowIso,
  },
];

let seedRoles: AdminUserRole[] = [
  {
    id: 'role-1',
    clerkUserId: 'dev_owner',
    email: 'owner@mayasflowers.local',
    displayName: 'Maya Studio Owner (Local Preview)',
    role: 'super_admin',
    assignedBranchId: null,
    invitedByEmail: null,
    isEnvManaged: true,
    createdAt: nowIso,
    updatedAt: nowIso,
  },
];

let seedSettings: AdminSettingsResponse = {
  shopName: "Maya's Flower Shop",
  tagline: 'Make Every Moment Bloom',
  landingContent: DEFAULT_LANDING_CONTENT,
  branches: BRANCHES.map((b) => ({
    id: b.id,
    name: b.name,
    address: b.address,
    hours: b.hours,
    phone: b.phone,
    email: b.email,
    facebookUrl: b.facebookUrl,
    pickupNote: b.pickupNote,
    defaultDeliveryFeeCentavos: 15000,
    isActive: true,
    updatedAt: nowIso,
  })),
  integrations: {
    d1Configured: true,
    clerkConfigured: true,
    resendConfigured: false,
    r2Configured: false,
  },
};

function filterByBranch<T extends { branchId: BranchId }>(
  items: T[],
  branchId: BranchId | 'all'
): T[] {
  if (branchId === 'all') return items;
  return items.filter((item) => item.branchId === branchId);
}

export const localPreviewHandlers = {
  getAuthStatus(): AdminAuthStatus {
    return {
      authenticated: true,
      d1Available: true,
      canClaimClerkOwner: false,
      currentRole: 'super_admin',
      currentEmail: 'owner@mayasflowers.local',
      authMethod: 'clerk',
      integrations: {
        d1Configured: true,
        clerkConfigured: true,
        r2Configured: false,
        resendConfigured: false,
      },
    };
  },

  getOverview(branchId: BranchId | 'all'): AdminOverviewData {
    const orders = filterByBranch(seedOrders, branchId);
    const payments = filterByBranch(seedPayments, branchId);
    const expenses = filterByBranch(seedExpenses, branchId);
    const inquiries = filterByBranch(seedInquiries, branchId);

    return {
      metrics: {
        totalSalesCentavos: payments
          .filter((p) => p.verificationStatus === 'verified')
          .reduce((sum, p) => sum + p.amountCentavos, 0),
        pendingOrdersCount: orders.filter(
          (o) => o.orderStatus !== 'completed' && o.orderStatus !== 'cancelled'
        ).length,
        completedOrdersCount: orders.filter((o) => o.orderStatus === 'completed').length,
        pendingPaymentsCount: payments.filter(
          (p) => p.verificationStatus === 'pending_verification'
        ).length,
        totalExpensesCentavos: expenses
          .filter((e) => e.status !== 'voided')
          .reduce((sum, e) => sum + e.amountCentavos, 0),
        openInquiriesCount: inquiries.filter((i) => i.status !== 'closed').length,
      },
      recentOrders: orders.slice(0, 10),
    };
  },

  getOrders(params: { branchId: BranchId | 'all'; status?: string; q?: string }): {
    orders: AdminOrder[];
  } {
    let list = filterByBranch(seedOrders, params.branchId);
    if (params.status && params.status !== 'all') {
      list = list.filter((o) => o.orderStatus === params.status);
    }
    if (params.q && params.q.trim()) {
      const q = params.q.trim().toLowerCase();
      list = list.filter(
        (o) =>
          o.receiptNumber.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          o.recipientName.toLowerCase().includes(q) ||
          o.customerPhone.toLowerCase().includes(q)
      );
    }
    return { orders: list };
  },

  getOrderDetail(id: string): { order: AdminOrder } {
    const found = seedOrders.find((o) => o.id === id);
    if (!found) throw new Error('Order not found');
    const payments = seedPayments.filter((p) => p.orderId === id);
    return { order: { ...found, payments } };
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
  }): { order: AdminOrder } {
    const id = `ord-${Date.now()}`;
    const receiptNumber = `MYF-2026-${String(151 + seedOrders.length).padStart(4, '0')}`;
    const items = (payload.items ?? []).map((it, idx) => {
      const prod = seedProducts.find((p) => p.id === it.productId);
      const unit = it.unitPriceCentavos ?? prod?.priceCentavos ?? 185000;
      return {
        id: `oi-${Date.now()}-${idx}`,
        orderId: id,
        productId: it.productId,
        productNameSnapshot: it.productNameSnapshot ?? prod?.name ?? 'Custom Arrangement',
        unitPriceCentavos: unit,
        quantity: it.quantity,
        lineTotalCentavos: unit * it.quantity,
      };
    });
    const subtotalCentavos = items.reduce((s, i) => s + i.lineTotalCentavos, 0);
    const deliveryFeeCentavos = payload.deliveryFeeCentavos ?? 0;
    const computedTotal = subtotalCentavos + deliveryFeeCentavos;
    const totalCentavos =
      payload.customTotalCentavos && payload.customTotalCentavos > 0
        ? payload.customTotalCentavos
        : computedTotal;
    const amountPaidCentavos =
      payload.paymentStatus === 'paid'
        ? payload.amountCentavos && payload.amountCentavos > 0
          ? payload.amountCentavos
          : totalCentavos
        : payload.paymentStatus === 'partially_paid'
          ? payload.amountCentavos ?? 0
          : 0;
    const balanceDueCentavos = Math.max(0, totalCentavos - amountPaidCentavos);
    const now = new Date().toISOString();

    const order: AdminOrder = {
      id,
      receiptNumber,
      branchId: payload.branchId ?? 'calaca',
      customerId: null,
      customerName: payload.customerName ?? '',
      customerEmail: payload.customerEmail ?? '',
      customerPhone: payload.customerPhone ?? '',
      recipientName: payload.recipientName ?? '',
      recipientPhone: payload.recipientPhone ?? '',
      fulfillmentType: payload.fulfillmentType ?? 'delivery',
      deliveryAddress: payload.deliveryAddress ?? null,
      scheduledDate: payload.scheduledDate || todayManila,
      scheduledTimeSlot: payload.scheduledTimeSlot || null,
      cardMessage: payload.cardMessage || null,
      orderStatus: 'pending',
      paymentStatus: payload.paymentStatus ?? 'unpaid',
      paymentMethod: payload.paymentMethod ?? 'cash',
      subtotalCentavos,
      deliveryFeeCentavos,
      totalCentavos,
      amountPaidCentavos,
      balanceDueCentavos,
      notes: payload.notes || null,
      createdAt: now,
      updatedAt: now,
      items,
      history: [
        {
          id: `h-${Date.now()}`,
          orderId: id,
          fromStatus: null,
          toStatus: 'pending',
          note: 'Order created in Local Preview',
          createdAt: now,
        },
      ],
      payments: [],
    };
    seedOrders = [order, ...seedOrders];
    if (
      amountPaidCentavos > 0 &&
      (order.paymentStatus === 'paid' || order.paymentStatus === 'partially_paid')
    ) {
      seedPayments = [
        {
          id: `pay-${Date.now()}`,
          orderId: order.id,
          receiptNumber: order.receiptNumber,
          customerName: order.customerName,
          branchId: order.branchId,
          paymentMethod: order.paymentMethod ?? 'cash',
          paymentKind: order.paymentStatus === 'paid' ? 'full' : 'partial',
          amountCentavos: amountPaidCentavos,
          referenceNumber: null,
          verificationStatus: 'verified',
          rejectionReason: null,
          verifiedAt: now,
          notes:
            order.paymentStatus === 'paid'
              ? 'Recorded on order creation'
              : 'Partial payment recorded on order creation',
          createdAt: now,
          updatedAt: now,
        },
        ...seedPayments,
      ];
    }
    return { order };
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
  ): { order: AdminOrder } {
    const idx = seedOrders.findIndex((o) => o.id === id);
    if (idx === -1) throw new Error('Order not found');
    const current = seedOrders[idx];
    const now = new Date().toISOString();

    let nextHistory = [...(current.history ?? [])];
    if (payload.orderStatus && payload.orderStatus !== current.orderStatus) {
      nextHistory = [
        {
          id: `h-${Date.now()}`,
          orderId: id,
          fromStatus: current.orderStatus,
          toStatus: payload.orderStatus,
          note: payload.statusNote ?? null,
          createdAt: now,
        },
        ...nextHistory,
      ];
    }

    let nextTotal = payload.totalCentavos ?? current.totalCentavos;
    let nextPaid = current.amountPaidCentavos;
    let nextPayStatus = current.paymentStatus;
    let nextPayMethod = current.paymentMethod;

    if (payload.paymentUpdate) {
      nextPayStatus = payload.paymentUpdate.status;
      nextPayMethod = payload.paymentUpdate.method;
      const entered = Math.max(0, payload.paymentUpdate.amountCentavos ?? 0);

      if (payload.paymentUpdate.status === 'unpaid') {
        nextPaid = 0;
        seedPayments = seedPayments.filter((p) => p.orderId !== id);
      } else if (payload.paymentUpdate.status === 'paid') {
        const remaining = Math.max(0, nextTotal - current.amountPaidCentavos);
        const amountToRecord = entered > 0 ? entered : remaining;
        if (amountToRecord > 0) {
          seedPayments = [
            {
              id: `pay-${Date.now()}`,
              orderId: id,
              receiptNumber: current.receiptNumber,
              customerName: current.customerName,
              branchId: payload.branchId ?? current.branchId,
              paymentMethod: payload.paymentUpdate.method,
              paymentKind: current.amountPaidCentavos > 0 ? 'balance' : 'full',
              amountCentavos: amountToRecord,
              referenceNumber: payload.paymentUpdate.referenceNumber ?? null,
              verificationStatus: 'verified',
              rejectionReason: null,
              verifiedAt: now,
              notes:
                payload.paymentUpdate.notes ??
                (current.amountPaidCentavos > 0
                  ? 'Remaining balance paid in full'
                  : 'Marked paid from Order Details'),
              createdAt: now,
              updatedAt: now,
            },
            ...seedPayments,
          ];
          nextPaid = current.amountPaidCentavos + amountToRecord;
          if (nextPaid > nextTotal) nextTotal = nextPaid;
        } else {
          nextPaid = Math.max(current.amountPaidCentavos, nextTotal);
        }
      } else {
        // partially_paid: log only the actual partial amount paid
        if (entered > 0) {
          seedPayments = [
            {
              id: `pay-${Date.now()}`,
              orderId: id,
              receiptNumber: current.receiptNumber,
              customerName: current.customerName,
              branchId: payload.branchId ?? current.branchId,
              paymentMethod: payload.paymentUpdate.method,
              paymentKind: 'partial',
              amountCentavos: entered,
              referenceNumber: payload.paymentUpdate.referenceNumber ?? null,
              verificationStatus: 'verified',
              rejectionReason: null,
              verifiedAt: now,
              notes:
                payload.paymentUpdate.notes ??
                'Partial payment recorded from Order Details',
              createdAt: now,
              updatedAt: now,
            },
            ...seedPayments,
          ];
          nextPaid = current.amountPaidCentavos + entered;
          if (nextTotal > 0 && nextPaid >= nextTotal) {
            nextPayStatus = 'paid';
          }
        }
      }
    }

    const updated: AdminOrder = {
      ...current,
      orderStatus: payload.orderStatus ?? current.orderStatus,
      notes: payload.notes !== undefined ? payload.notes : current.notes,
      branchId: payload.branchId ?? current.branchId,
      fulfillmentType: payload.fulfillmentType ?? current.fulfillmentType,
      scheduledDate: payload.scheduledDate ?? current.scheduledDate,
      scheduledTimeSlot:
        payload.scheduledTimeSlot !== undefined
          ? payload.scheduledTimeSlot
          : current.scheduledTimeSlot,
      customerName: payload.customerName ?? current.customerName,
      customerEmail: payload.customerEmail ?? current.customerEmail,
      customerPhone: payload.customerPhone ?? current.customerPhone,
      recipientName: payload.recipientName ?? current.recipientName,
      recipientPhone: payload.recipientPhone ?? current.recipientPhone,
      deliveryAddress:
        payload.deliveryAddress !== undefined
          ? payload.deliveryAddress
          : current.deliveryAddress,
      deliveryFeeCentavos: payload.deliveryFeeCentavos ?? current.deliveryFeeCentavos,
      totalCentavos: nextTotal,
      amountPaidCentavos: nextPaid,
      balanceDueCentavos: Math.max(0, nextTotal - nextPaid),
      paymentStatus: nextPayStatus,
      paymentMethod: nextPayMethod,
      cardMessage:
        payload.cardMessage !== undefined ? payload.cardMessage : current.cardMessage,
      history: nextHistory,
      updatedAt: now,
    };
    seedOrders = seedOrders.map((o) => (o.id === id ? updated : o));
    return { order: updated };
  },

  deleteOrder(id: string): { deletedId: string } {
    seedOrders = seedOrders.filter((o) => o.id !== id);
    return { deletedId: id };
  },

  getProducts(): { products: AdminProduct[] } {
    return { products: seedProducts };
  },

  createProduct(payload: Omit<AdminProduct, 'id' | 'slug' | 'createdAt' | 'updatedAt'> & { slug?: string }): {
    product: AdminProduct;
  } {
    const now = new Date().toISOString();
    const product: AdminProduct = {
      ...payload,
      id: `prod-${Date.now()}`,
      slug:
        payload.slug ||
        payload.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, ''),
      createdAt: now,
      updatedAt: now,
    };
    seedProducts = [product, ...seedProducts];
    return { product };
  },

  updateProduct(id: string, payload: Partial<AdminProduct>): { product: AdminProduct } {
    const existing = seedProducts.find((p) => p.id === id);
    if (!existing) throw new Error('Product not found');
    const updated: AdminProduct = {
      ...existing,
      ...payload,
      updatedAt: new Date().toISOString(),
    };
    seedProducts = seedProducts.map((p) => (p.id === id ? updated : p));
    return { product: updated };
  },

  deleteProduct(id: string): { deletedId: string } {
    seedProducts = seedProducts.filter((p) => p.id !== id);
    return { deletedId: id };
  },

  getPayments(params: { branchId: BranchId | 'all'; status?: string }): {
    payments: AdminPayment[];
  } {
    const paidOrPartialOrderIds = new Set(
      seedOrders
        .filter(
          (o) =>
            o.orderStatus !== 'cancelled' &&
            (o.paymentStatus === 'paid' ||
              o.paymentStatus === 'partially_paid' ||
              o.paymentStatus === 'deposit_paid')
        )
        .map((o) => o.id)
    );
    let list = filterByBranch(seedPayments, params.branchId).filter((p) =>
      paidOrPartialOrderIds.has(p.orderId)
    );
    if (params.status && params.status !== 'all') {
      list = list.filter((p) => p.verificationStatus === params.status);
    }
    return { payments: list };
  },

  recordPayment(payload: {
    orderId: string;
    paymentMethod: PaymentMethod;
    paymentKind: PaymentKind;
    amountCentavos: number;
    referenceNumber: string;
    notes: string;
    verifyCashImmediately?: boolean;
  }): { payment: AdminPayment } {
    const order = seedOrders.find((o) => o.id === payload.orderId);
    const now = new Date().toISOString();
    const verified = payload.paymentMethod === 'cash' && payload.verifyCashImmediately;
    const payment: AdminPayment = {
      id: `pay-${Date.now()}`,
      orderId: payload.orderId,
      receiptNumber: order?.receiptNumber,
      customerName: order?.customerName,
      branchId: order?.branchId ?? 'calaca',
      paymentMethod: payload.paymentMethod,
      paymentKind: payload.paymentKind,
      amountCentavos: payload.amountCentavos,
      referenceNumber: payload.referenceNumber || null,
      verificationStatus: verified ? 'verified' : 'pending_verification',
      rejectionReason: null,
      verifiedAt: verified ? now : null,
      notes: payload.notes || null,
      createdAt: now,
      updatedAt: now,
    };
    seedPayments = [payment, ...seedPayments];
    return { payment };
  },

  verifyPayment(
    id: string,
    decision: 'verified' | 'rejected',
    rejectionReason?: string
  ): { payment: AdminPayment } {
    const existing = seedPayments.find((p) => p.id === id);
    if (!existing) throw new Error('Payment not found');
    const now = new Date().toISOString();
    const updated: AdminPayment = {
      ...existing,
      verificationStatus: decision,
      rejectionReason: decision === 'rejected' ? rejectionReason ?? 'Rejected' : null,
      verifiedAt: decision === 'verified' ? now : null,
      updatedAt: now,
    };
    seedPayments = seedPayments.map((p) => (p.id === id ? updated : p));
    return { payment: updated };
  },

  getExpenses(branchId: BranchId | 'all'): { expenses: AdminExpense[] } {
    return { expenses: filterByBranch(seedExpenses, branchId) };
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
  }): { expense: AdminExpense } {
    const now = new Date().toISOString();
    const expense: AdminExpense = {
      id: `exp-${Date.now()}`,
      ...payload,
      referenceNumber: payload.referenceNumber || null,
      status: 'recorded',
      createdAt: now,
      updatedAt: now,
    };
    seedExpenses = [expense, ...seedExpenses];
    return { expense };
  },

  updateExpenseStatus(id: string, status: ExpenseStatus): { expense: AdminExpense } {
    const existing = seedExpenses.find((e) => e.id === id);
    if (!existing) throw new Error('Expense not found');
    const updated: AdminExpense = {
      ...existing,
      status,
      updatedAt: new Date().toISOString(),
    };
    seedExpenses = seedExpenses.map((e) => (e.id === id ? updated : e));
    return { expense: updated };
  },

  deleteExpense(id: string): { deletedId: string } {
    seedExpenses = seedExpenses.filter((e) => e.id !== id);
    return { deletedId: id };
  },

  getCustomers(q?: string): { customers: AdminCustomer[] } {
    if (!q || !q.trim()) return { customers: seedCustomers };
    const needle = q.trim().toLowerCase();
    return {
      customers: seedCustomers.filter(
        (c) =>
          c.name.toLowerCase().includes(needle) ||
          c.email.toLowerCase().includes(needle) ||
          (c.phone ?? '').toLowerCase().includes(needle)
      ),
    };
  },

  getCustomerDetail(id: string): { customer: AdminCustomer; orders: AdminOrder[] } {
    const customer = seedCustomers.find((c) => c.id === id);
    if (!customer) throw new Error('Customer not found');
    const orders = seedOrders.filter((o) => o.customerId === id);
    return { customer, orders };
  },

  createCustomer(payload: {
    name: string;
    email: string;
    phone: string;
    preferredBranchId: BranchId | '';
    address: string;
    notes: string;
  }): { customer: AdminCustomer } {
    const now = new Date().toISOString();
    const customer: AdminCustomer = {
      id: `cust-${Date.now()}`,
      name: payload.name,
      email: payload.email,
      phone: payload.phone || null,
      preferredBranchId: payload.preferredBranchId || null,
      address: payload.address || null,
      notes: payload.notes || null,
      ordersCount: 0,
      totalSpentCentavos: 0,
      createdAt: now,
      updatedAt: now,
    };
    seedCustomers = [customer, ...seedCustomers];
    return { customer };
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
  ): { customer: AdminCustomer } {
    const existing = seedCustomers.find((c) => c.id === id);
    if (!existing) throw new Error('Customer not found');
    const updated: AdminCustomer = {
      ...existing,
      name: payload.name,
      phone: payload.phone || null,
      preferredBranchId: payload.preferredBranchId || null,
      address: payload.address || null,
      notes: payload.notes || null,
      updatedAt: new Date().toISOString(),
    };
    seedCustomers = seedCustomers.map((c) => (c.id === id ? updated : c));
    return { customer: updated };
  },

  getInquiries(params: { branchId: BranchId | 'all'; status?: string }): {
    inquiries: AdminInquiry[];
  } {
    let list = filterByBranch(seedInquiries, params.branchId);
    if (params.status && params.status !== 'all') {
      list = list.filter((i) => i.status === params.status);
    }
    return { inquiries: list };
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
  }): { inquiry: AdminInquiry } {
    const now = new Date().toISOString();
    const inquiry: AdminInquiry = {
      id: `inq-${Date.now()}`,
      branchId: payload.branchId,
      customerName: payload.customerName,
      email: payload.email,
      phone: payload.phone || null,
      occasion: payload.occasion || null,
      preferredDate: payload.preferredDate || null,
      targetBudget: payload.targetBudget || null,
      message: payload.message,
      status: 'new',
      staffNotes: payload.staffNotes || null,
      createdAt: now,
      updatedAt: now,
    };
    seedInquiries = [inquiry, ...seedInquiries];
    return { inquiry };
  },

  updateInquiry(
    id: string,
    payload: { status?: InquiryStatus; staffNotes?: string; targetBudget?: string }
  ): { inquiry: AdminInquiry } {
    const existing = seedInquiries.find((i) => i.id === id);
    if (!existing) throw new Error('Inquiry not found');
    const updated: AdminInquiry = {
      ...existing,
      status: payload.status ?? existing.status,
      staffNotes:
        payload.staffNotes !== undefined ? payload.staffNotes : existing.staffNotes,
      targetBudget:
        payload.targetBudget !== undefined
          ? payload.targetBudget
          : existing.targetBudget,
      updatedAt: new Date().toISOString(),
    };
    seedInquiries = seedInquiries.map((i) => (i.id === id ? updated : i));
    return { inquiry: updated };
  },

  deleteInquiry(id: string): { deletedId: string } {
    seedInquiries = seedInquiries.filter((i) => i.id !== id);
    return { deletedId: id };
  },

  getSettings(): AdminSettingsResponse {
    return seedSettings;
  },

  updateSettings(payload: {
    shopName?: string;
    tagline?: string;
    hero?: HeroContent;
    ourCraft?: OurCraftContent;
    occasionCovers?: Partial<OccasionCoversMap>;
    branch?: Omit<AdminSettingsResponse['branches'][number], 'updatedAt'>;
  }): AdminSettingsResponse {
    const now = new Date().toISOString();
    seedSettings = {
      ...seedSettings,
      shopName: payload.shopName ?? seedSettings.shopName,
      tagline: payload.tagline ?? seedSettings.tagline,
      landingContent: {
        hero: payload.hero ?? seedSettings.landingContent.hero,
        ourCraft: payload.ourCraft ?? seedSettings.landingContent.ourCraft,
        occasionCovers: payload.occasionCovers
          ? { ...seedSettings.landingContent.occasionCovers, ...payload.occasionCovers }
          : seedSettings.landingContent.occasionCovers,
      },
      branches: payload.branch
        ? seedSettings.branches.map((b) =>
            b.id === payload.branch!.id
              ? { ...b, ...payload.branch, updatedAt: now }
              : b
          )
        : seedSettings.branches,
    };
    return seedSettings;
  },

  getRoles(): AdminRolesResponse {
    return { roles: seedRoles, unassignedCustomers: [] };
  },

  upsertRole(payload: {
    email: string;
    displayName?: string;
    role: StudioRole;
    assignedBranchId?: BranchId | null;
  }): { role: AdminUserRole } {
    const now = new Date().toISOString();
    const role: AdminUserRole = {
      id: `role-${Date.now()}`,
      clerkUserId: null,
      email: payload.email,
      displayName: payload.displayName ?? null,
      role: payload.role,
      assignedBranchId: payload.assignedBranchId ?? null,
      invitedByEmail: 'owner@mayasflowers.local',
      createdAt: now,
      updatedAt: now,
    };
    seedRoles = [...seedRoles, role];
    return { role };
  },

  updateRole(
    id: string,
    payload: { role?: StudioRole; assignedBranchId?: BranchId | null; displayName?: string }
  ): { role: AdminUserRole } {
    const existing = seedRoles.find((r) => r.id === id);
    if (!existing) throw new Error('Role not found');
    const updated: AdminUserRole = { ...existing, ...payload, updatedAt: new Date().toISOString() };
    seedRoles = seedRoles.map((r) => (r.id === id ? updated : r));
    return { role: updated };
  },

  deleteRole(id: string): { deletedId: string } {
    seedRoles = seedRoles.filter((r) => r.id !== id);
    return { deletedId: id };
  },
};
