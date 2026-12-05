-- Maya's Flower Shop — Link Clerk Accounts to D1 Customers
-- Additive migration (safe for existing D1 rows).

ALTER TABLE customers ADD COLUMN clerk_user_id TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_customers_clerk_user_id
  ON customers(clerk_user_id)
  WHERE clerk_user_id IS NOT NULL;
