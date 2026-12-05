import { writeAuditLog } from '../../../lib/audit';
import { requireAdminAuth } from '../../../lib/auth';
import {
  cleanNullableString,
  cleanString,
  isValidBranchId,
  jsonError,
  jsonOk,
  newId,
  parseJsonBody,
  requireDb,
  type PagesFunction,
} from '../../../lib/cloudflare';
import { mapExpenseRow, type DbExpenseRow } from '../../../lib/mappers';
import { sanitizePositiveCentavos } from '../../../lib/money';

const VALID_METHODS = new Set(['cash', 'gcash', 'bank_transfer']);

export const onRequestGet: PagesFunction = async (context) => {
  const db = requireDb(context.env);
  if (!db) {
    return jsonError('D1 database binding DB is not configured.', 503, 'D1_MISSING');
  }
  const authError = await requireAdminAuth(context, db);
  if (authError) return authError;

  const url = new URL(context.request.url);
  const branchParam = url.searchParams.get('branchId');

  const conditions: string[] = ['1 = 1'];
  const params: unknown[] = [];

  if (isValidBranchId(branchParam)) {
    conditions.push('branch_id = ?');
    params.push(branchParam);
  }

  const result = await db
    .prepare(
      `SELECT * FROM expenses
       WHERE ${conditions.join(' AND ')}
       ORDER BY expense_date DESC, created_at DESC
       LIMIT 150`
    )
    .bind(...params)
    .all<DbExpenseRow>();

  return jsonOk({
    expenses: (result.results ?? []).map(mapExpenseRow),
  });
};

export const onRequestPost: PagesFunction = async (context) => {
  const db = requireDb(context.env);
  if (!db) {
    return jsonError('D1 database binding DB is not configured.', 503, 'D1_MISSING');
  }
  const authError = await requireAdminAuth(context, db);
  if (authError) return authError;

  const body = await parseJsonBody<{
    branchId?: unknown;
    category?: unknown;
    vendorName?: unknown;
    description?: unknown;
    amountCentavos?: unknown;
    expenseDate?: unknown;
    paymentMethod?: unknown;
    referenceNumber?: unknown;
  }>(context.request);

  if (!body) {
    return jsonError('Valid JSON request body is required.', 400);
  }

  if (!isValidBranchId(body.branchId)) {
    return jsonError('Valid branchId is required.', 400);
  }

  const category = cleanString(body.category, 80);
  const vendorName = cleanString(body.vendorName, 140);
  const description = cleanString(body.description, 400);
  const amountCentavos = sanitizePositiveCentavos(body.amountCentavos);
  const expenseDate = cleanString(body.expenseDate, 32);
  const paymentMethod =
    typeof body.paymentMethod === 'string' && VALID_METHODS.has(body.paymentMethod)
      ? body.paymentMethod
      : 'cash';
  const referenceNumber = cleanNullableString(body.referenceNumber, 120);

  if (
    !category ||
    !vendorName ||
    !description ||
    amountCentavos === null ||
    !expenseDate
  ) {
    return jsonError(
      'Category, vendor, description, expense date, and positive amount are required.',
      400
    );
  }

  const expenseId = newId();
  await db
    .prepare(
      `INSERT INTO expenses (
        id, branch_id, category, vendor_name, description,
        amount_centavos, expense_date, payment_method, reference_number, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'recorded')`
    )
    .bind(
      expenseId,
      body.branchId,
      category,
      vendorName,
      description,
      amountCentavos,
      expenseDate,
      paymentMethod,
      referenceNumber
    )
    .run();

  await writeAuditLog(db, {
    branchId: body.branchId,
    action: 'expense_recorded',
    entityType: 'expense',
    entityId: expenseId,
    summary: `Recorded ${category} expense for ${vendorName}.`,
  });

  const created = await db
    .prepare('SELECT * FROM expenses WHERE id = ?')
    .bind(expenseId)
    .first<DbExpenseRow>();

  return jsonOk({ expense: created ? mapExpenseRow(created) : null }, 201);
};
