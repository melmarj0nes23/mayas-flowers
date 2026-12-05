import type { D1Database } from './cloudflare';

export async function generateNextReceiptNumber(db: D1Database): Promise<string> {
  const fiscalYear = new Date().getUTCFullYear();
  const [_, seqRow] = await db.batch<{ last_sequence: number }>([
    db
      .prepare(
        `INSERT INTO receipt_sequences (fiscal_year, last_sequence, updated_at)
         VALUES (?, 1, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
         ON CONFLICT(fiscal_year) DO UPDATE SET
           last_sequence = receipt_sequences.last_sequence + 1,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`
      )
      .bind(fiscalYear),
    db
      .prepare('SELECT last_sequence FROM receipt_sequences WHERE fiscal_year = ?')
      .bind(fiscalYear),
  ]);

  const seq = seqRow?.results?.[0]?.last_sequence ?? 1;
  return `MFS-${fiscalYear}-${String(seq).padStart(6, '0')}`;
}
