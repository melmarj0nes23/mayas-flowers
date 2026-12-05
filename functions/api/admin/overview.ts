import type { AdminOverviewData } from '../../../src/types/admin';
import { requireAdminAuth } from '../../lib/auth';
import {
  isValidBranchId,
  jsonError,
  jsonOk,
  requireDb,
  type PagesFunction,
} from '../../lib/cloudflare';
import { mapOrderRow, type DbOrderRow } from '../../lib/mappers';

export const onRequestGet: PagesFunction = async (context) => {
  const db = requireDb(context.env);
  if (!db) {
    return jsonError('D1 database binding DB is not configured.', 503, 'D1_MISSING');
  }

  const authError = await requireAdminAuth(context, db);
  if (authError) return authError;

  const url = new URL(context.request.url);
  const branchParam = url.searchParams.get('branchId');
  const branchFilter = isValidBranchId(branchParam) ? branchParam : null;

  const branchClause = branchFilter ? ' AND branch_id = ?' : '';
  const branchArgs = branchFilter ? [branchFilter] : [];

  const [
    salesRow,
    pendingOrdersRow,
    completedOrdersRow,
    pendingPaymentsRow,
    expensesRow,
    inquiriesRow,
    recentOrdersResult,
  ] = await Promise.all([
    db
      .prepare(
        `SELECT COALESCE(SUM(amount_centavos), 0) AS total
         FROM payments
         WHERE verification_status = 'verified'${branchClause}`
      )
      .bind(...branchArgs)
      .first<{ total: number }>(),
    db
      .prepare(
        `SELECT COUNT(*) AS count
         FROM orders
         WHERE order_status IN ('pending', 'confirmed', 'preparing', 'ready', 'out_for_delivery')${branchClause}`
      )
      .bind(...branchArgs)
      .first<{ count: number }>(),
    db
      .prepare(
        `SELECT COUNT(*) AS count
         FROM orders
         WHERE order_status = 'completed'${branchClause}`
      )
      .bind(...branchArgs)
      .first<{ count: number }>(),
    db
      .prepare(
        `SELECT COUNT(*) AS count
         FROM payments
         WHERE verification_status = 'pending_verification'${branchClause}`
      )
      .bind(...branchArgs)
      .first<{ count: number }>(),
    db
      .prepare(
        `SELECT COALESCE(SUM(amount_centavos), 0) AS total
         FROM expenses
         WHERE status != 'voided'${branchClause}`
      )
      .bind(...branchArgs)
      .first<{ total: number }>(),
    db
      .prepare(
        `SELECT COUNT(*) AS count
         FROM inquiries
         WHERE status IN ('new', 'in_progress', 'quoted')${branchClause}`
      )
      .bind(...branchArgs)
      .first<{ count: number }>(),
    db
      .prepare(
        `SELECT * FROM orders
         WHERE 1 = 1${branchClause}
         ORDER BY created_at DESC
         LIMIT 8`
      )
      .bind(...branchArgs)
      .all<DbOrderRow>(),
  ]);

  const payload: AdminOverviewData = {
    metrics: {
      totalSalesCentavos: Number(salesRow?.total ?? 0),
      pendingOrdersCount: Number(pendingOrdersRow?.count ?? 0),
      completedOrdersCount: Number(completedOrdersRow?.count ?? 0),
      pendingPaymentsCount: Number(pendingPaymentsRow?.count ?? 0),
      totalExpensesCentavos: Number(expensesRow?.total ?? 0),
      openInquiriesCount: Number(inquiriesRow?.count ?? 0),
    },
    recentOrders: (recentOrdersResult.results ?? []).map(mapOrderRow),
  };

  return jsonOk(payload);
};
