-- Allow 'walk_in' fulfillment_type on orders while preserving all child rows safely
PRAGMA defer_foreign_keys = ON;

CREATE TABLE _mig_orders (
  id TEXT PRIMARY KEY,
  receipt_number TEXT NOT NULL UNIQUE,
  branch_id TEXT NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
  customer_id TEXT REFERENCES customers(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  recipient_name TEXT NOT NULL,
  recipient_phone TEXT NOT NULL,
  fulfillment_type TEXT NOT NULL CHECK (fulfillment_type IN ('delivery', 'pickup', 'walk_in')),
  delivery_address TEXT,
  scheduled_date TEXT NOT NULL,
  card_message TEXT,
  order_status TEXT NOT NULL DEFAULT 'pending' CHECK (
    order_status IN ('pending', 'confirmed', 'preparing', 'ready', 'out_for_delivery', 'completed', 'cancelled')
  ),
  payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK (
    payment_status IN ('unpaid', 'pending_verification', 'deposit_paid', 'partially_paid', 'paid', 'refunded', 'voided')
  ),
  subtotal_centavos INTEGER NOT NULL CHECK (subtotal_centavos >= 0),
  delivery_fee_centavos INTEGER NOT NULL DEFAULT 0 CHECK (delivery_fee_centavos >= 0),
  total_centavos INTEGER NOT NULL CHECK (total_centavos >= 0),
  amount_paid_centavos INTEGER NOT NULL DEFAULT 0 CHECK (amount_paid_centavos >= 0),
  balance_due_centavos INTEGER NOT NULL CHECK (balance_due_centavos >= 0),
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

INSERT INTO _mig_orders (
  id, receipt_number, branch_id, customer_id,
  customer_name, customer_email, customer_phone,
  recipient_name, recipient_phone, fulfillment_type,
  delivery_address, scheduled_date, card_message,
  order_status, payment_status,
  subtotal_centavos, delivery_fee_centavos, total_centavos,
  amount_paid_centavos, balance_due_centavos, notes,
  created_at, updated_at
)
SELECT
  id, receipt_number, branch_id, customer_id,
  customer_name, customer_email, customer_phone,
  recipient_name, recipient_phone, fulfillment_type,
  delivery_address, scheduled_date, card_message,
  order_status, payment_status,
  subtotal_centavos, delivery_fee_centavos, total_centavos,
  amount_paid_centavos, balance_due_centavos, notes,
  created_at, updated_at
FROM orders;

CREATE TABLE _mig_order_items AS SELECT * FROM order_items;
CREATE TABLE _mig_order_status_history AS SELECT * FROM order_status_history;
CREATE TABLE _mig_payments AS SELECT * FROM payments;

DROP TABLE orders;
ALTER TABLE _mig_orders RENAME TO orders;

CREATE INDEX IF NOT EXISTS idx_orders_branch_status ON orders(branch_id, order_status, created_at);
CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders(customer_id, created_at);

INSERT OR IGNORE INTO order_items SELECT * FROM _mig_order_items;
INSERT OR IGNORE INTO order_status_history SELECT * FROM _mig_order_status_history;
INSERT OR IGNORE INTO payments SELECT * FROM _mig_payments;

DROP TABLE _mig_order_items;
DROP TABLE _mig_order_status_history;
DROP TABLE _mig_payments;
