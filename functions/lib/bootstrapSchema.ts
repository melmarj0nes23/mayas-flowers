import type { D1Database } from './cloudflare';

let schemaInitialized = false;
let initPromise: Promise<void> | null = null;

const REQUIRED_TABLES = [
  'app_settings',
  'branches',
  'products',
  'customers',
  'receipt_sequences',
  'orders',
  'order_items',
  'order_status_history',
  'payments',
  'expenses',
  'inquiries',
  'audit_logs',
  'user_roles',
];

const SCHEMA_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  )`,
  `CREATE TABLE IF NOT EXISTS branches (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    city_province TEXT NOT NULL,
    address TEXT NOT NULL,
    hours TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT NOT NULL,
    facebook_url TEXT NOT NULL,
    pickup_note TEXT NOT NULL,
    default_delivery_fee_centavos INTEGER NOT NULL DEFAULT 15000 CHECK (default_delivery_fee_centavos >= 0),
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  )`,
  `CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    short_description TEXT NOT NULL,
    full_description TEXT NOT NULL,
    price_centavos INTEGER NOT NULL CHECK (price_centavos >= 0),
    image_url TEXT NOT NULL,
    image_alt TEXT NOT NULL,
    occasions_json TEXT NOT NULL DEFAULT '[]',
    available_branches_json TEXT NOT NULL DEFAULT '["calaca","lemery"]',
    stems_note TEXT NOT NULL DEFAULT '',
    wrapping_note TEXT NOT NULL DEFAULT '',
    dimensions_note TEXT NOT NULL DEFAULT '',
    is_best_seller INTEGER NOT NULL DEFAULT 0 CHECK (is_best_seller IN (0, 1)),
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  )`,
  `CREATE TABLE IF NOT EXISTS customers (
    id TEXT PRIMARY KEY,
    clerk_user_id TEXT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    phone TEXT,
    preferred_branch_id TEXT REFERENCES branches(id) ON DELETE SET NULL,
    address TEXT,
    notes TEXT,
    saved_bag_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  )`,
  `CREATE TABLE IF NOT EXISTS receipt_sequences (
    fiscal_year INTEGER PRIMARY KEY,
    last_sequence INTEGER NOT NULL DEFAULT 0 CHECK (last_sequence >= 0),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  )`,
  `CREATE TABLE IF NOT EXISTS orders (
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
    scheduled_time_slot TEXT,
    card_message TEXT,
    order_status TEXT NOT NULL DEFAULT 'pending' CHECK (
      order_status IN ('pending', 'confirmed', 'preparing', 'ready', 'out_for_delivery', 'completed', 'cancelled')
    ),
    payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK (
      payment_status IN ('unpaid', 'pending_verification', 'deposit_paid', 'partially_paid', 'paid', 'refunded', 'voided')
    ),
    payment_method TEXT,
    subtotal_centavos INTEGER NOT NULL CHECK (subtotal_centavos >= 0),
    delivery_fee_centavos INTEGER NOT NULL DEFAULT 0 CHECK (delivery_fee_centavos >= 0),
    total_centavos INTEGER NOT NULL CHECK (total_centavos >= 0),
    amount_paid_centavos INTEGER NOT NULL DEFAULT 0 CHECK (amount_paid_centavos >= 0),
    balance_due_centavos INTEGER NOT NULL CHECK (balance_due_centavos >= 0),
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  )`,
  `CREATE TABLE IF NOT EXISTS order_items (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id TEXT REFERENCES products(id) ON DELETE SET NULL,
    product_name_snapshot TEXT NOT NULL,
    unit_price_centavos INTEGER NOT NULL CHECK (unit_price_centavos >= 0),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    line_total_centavos INTEGER NOT NULL CHECK (line_total_centavos >= 0),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  )`,
  `CREATE TABLE IF NOT EXISTS order_status_history (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    from_status TEXT,
    to_status TEXT NOT NULL,
    note TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  )`,
  `CREATE TABLE IF NOT EXISTS payments (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    branch_id TEXT NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
    payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'gcash', 'bank_transfer')),
    payment_kind TEXT NOT NULL CHECK (payment_kind IN ('deposit', 'partial', 'full', 'balance')),
    amount_centavos INTEGER NOT NULL CHECK (amount_centavos > 0),
    reference_number TEXT,
    verification_status TEXT NOT NULL DEFAULT 'pending_verification' CHECK (
      verification_status IN ('pending_verification', 'verified', 'rejected')
    ),
    rejection_reason TEXT,
    verified_at TEXT,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  )`,
  `CREATE TABLE IF NOT EXISTS expenses (
    id TEXT PRIMARY KEY,
    branch_id TEXT NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
    category TEXT NOT NULL,
    vendor_name TEXT NOT NULL,
    description TEXT NOT NULL,
    amount_centavos INTEGER NOT NULL CHECK (amount_centavos > 0),
    expense_date TEXT NOT NULL,
    payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'gcash', 'bank_transfer')),
    reference_number TEXT,
    status TEXT NOT NULL DEFAULT 'recorded' CHECK (status IN ('recorded', 'approved', 'voided')),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  )`,
  `CREATE TABLE IF NOT EXISTS inquiries (
    id TEXT PRIMARY KEY,
    branch_id TEXT NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
    customer_name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT,
    occasion TEXT,
    preferred_date TEXT,
    target_budget TEXT,
    message TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'in_progress', 'quoted', 'closed')),
    staff_notes TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  )`,
  `CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    branch_id TEXT,
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    summary TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  )`,
  `CREATE TABLE IF NOT EXISTS user_roles (
    id TEXT PRIMARY KEY,
    clerk_user_id TEXT UNIQUE,
    email TEXT NOT NULL UNIQUE,
    display_name TEXT,
    role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('super_admin', 'admin', 'staff', 'customer')),
    assigned_branch_id TEXT REFERENCES branches(id) ON DELETE SET NULL,
    invited_by_email TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  )`,
  `CREATE INDEX IF NOT EXISTS idx_products_active ON products(is_active, is_best_seller)`,
  `CREATE INDEX IF NOT EXISTS idx_customers_email ON customers(email)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_customers_clerk_user_id ON customers(clerk_user_id) WHERE clerk_user_id IS NOT NULL`,
  `CREATE INDEX IF NOT EXISTS idx_orders_branch_status ON orders(branch_id, order_status, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders(customer_id, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id)`,
  `CREATE INDEX IF NOT EXISTS idx_order_history_order ON order_status_history(order_id, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_payments_order ON payments(order_id, verification_status)`,
  `CREATE INDEX IF NOT EXISTS idx_payments_branch ON payments(branch_id, verification_status, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_expenses_branch_date ON expenses(branch_id, expense_date, status)`,
  `CREATE INDEX IF NOT EXISTS idx_inquiries_branch_status ON inquiries(branch_id, status, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON audit_logs(entity_type, entity_id, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_user_roles_role ON user_roles(role)`,
  `INSERT OR IGNORE INTO app_settings (key, value) VALUES
    ('shop_name', 'Maya''s Flower Shop'),
    ('shop_tagline', 'Make Every Moment Bloom.')`,
  `INSERT OR IGNORE INTO branches (
    id, name, city_province, address, hours, phone, email, facebook_url, pickup_note, default_delivery_fee_centavos, is_active
  ) VALUES
    (
      'calaca',
      'Calaca, Batangas',
      'Calaca, Batangas',
      'San Rafael St., Poblacion 3, Calaca, Batangas, Philippines, 4212',
      'Monday – Sunday, 8:00 AM – 7:00 PM',
      '0952 407 2418',
      'flowershopmaya@gmail.com',
      'https://www.facebook.com/profile.php?id=61596202048450',
      'Same-day studio pickup and local Batangas courier preparation.',
      15000,
      1
    ),
    (
      'lemery',
      'Lemery, Batangas',
      'Lemery, Batangas',
      '66 General Luna St, Lemery, 4209 Batangas',
      'Monday – Sunday, 8:00 AM – 7:00 PM',
      '0917 821 3659',
      'flowershopmaya@gmail.com',
      'https://www.facebook.com/profile.php?id=61570833030065',
      'Same-day studio pickup and coastal Batangas delivery dispatch.',
      15000,
      1
    )`,
  `INSERT OR IGNORE INTO products (
    id, slug, name, short_description, full_description, price_centavos,
    image_url, image_alt, occasions_json, available_branches_json,
    stems_note, wrapping_note, dimensions_note, is_best_seller, is_active
  ) VALUES
    (
      'maya-classic',
      'the-maya-classic',
      'The Maya Classic',
      'Blush and ivory garden roses wrapped in cotton paper with silk ribbon.',
      'Our signature atelier hand-tied bouquet pairing velvety blush roses with fragrant ivory garden roses and silver-dollar eucalyptus, finished in archival cream cotton paper and an espresso silk ribbon.',
      285000,
      '/src/assets/images/product_maya_classic_1796464755430.jpg',
      'The Maya Classic bouquet of blush pink and ivory roses tied with an espresso ribbon',
      '["celebrations","wedding"]',
      '["calaca","lemery"]',
      'Blush roses, ivory garden roses, astilbe, and eucalyptus.',
      'Warm cream cotton paper with hand-frayed espresso silk ribbon.',
      'Approx. 38 cm height · 32 cm diameter',
      1,
      1
    ),
    (
      'pure-elegance',
      'pure-elegance',
      'Pure Elegance',
      'Cascading white phalaenopsis orchids and ivory roses in matte ceramic.',
      'An architectural study in white and soft olive. Cascading phalaenopsis orchid stems meet luminous ivory garden roses and delicate sweet pea inside a keepsake matte stone vessel.',
      365000,
      '/src/assets/images/product_pure_elegance_1796464757027.jpg',
      'Pure Elegance white orchids and ivory garden roses in a matte beige ceramic vase',
      '["sympathy","altars","wedding"]',
      '["calaca","lemery"]',
      'White phalaenopsis orchids, ivory garden roses, sweet pea, olive branches.',
      'Presented in a reusable warm beige matte ceramic vessel.',
      'Approx. 44 cm height · 40 cm span',
      1,
      1
    ),
    (
      'blush-romance',
      'blush-romance',
      'Blush Romance',
      'Dusty blush peonies, cream dahlias, and spray roses in woven linen.',
      'Generously layered for milestone celebrations and quiet declarations alike. Lush blush peonies and sculptural cream dahlias are softened by silvery sage foliage and muted blush silk.',
      340000,
      '/src/assets/images/product_blush_romance_1796464756152.jpg',
      'Blush Romance bouquet with blush peonies, cream dahlias, and spray roses',
      '["celebrations","wedding"]',
      '["calaca","lemery"]',
      'Blush peonies, cream dahlias, pink spray roses, lamb''s ear, eucalyptus.',
      'Textured beige linen wrap finished with muted blush silk ribbon.',
      'Approx. 40 cm height · 36 cm diameter',
      1,
      1
    ),
    (
      'garden-dreams',
      'garden-dreams',
      'Garden Dreams',
      'Airy cream ranunculus, champagne lisianthus, and chamomile in fluted glass.',
      'Inspired by early morning harvests, this meadow-toned arrangement pairs ruffled cream ranunculus and apricot-blush garden roses with wild chamomile sprigs in a fluted glass vase.',
      295000,
      '/src/assets/images/product_garden_dreams_1796464757406.jpg',
      'Garden Dreams arrangement of cream ranunculus and peach roses in fluted glass vase',
      '["celebrations","altars"]',
      '["calaca","lemery"]',
      'Cream ranunculus, peach garden roses, lisianthus, chamomile, trailing greens.',
      'Arranged in a clear fluted glass vase ready for display.',
      'Approx. 36 cm height · 30 cm diameter',
      1,
      1
    )`,
];

async function ensureOrdersWalkInSupport(db: D1Database): Promise<void> {
  const tableDef = await db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'orders'")
    .first<{ sql: string }>();

  if (!tableDef?.sql || tableDef.sql.includes("'walk_in'")) {
    return;
  }

  await db.batch([
    db.prepare('PRAGMA defer_foreign_keys = ON'),
    db.prepare('DROP TABLE IF EXISTS _mig_orders'),
    db.prepare('DROP TABLE IF EXISTS _mig_order_items'),
    db.prepare('DROP TABLE IF EXISTS _mig_order_status_history'),
    db.prepare('DROP TABLE IF EXISTS _mig_payments'),
    db.prepare(
      `CREATE TABLE _mig_orders (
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
      )`
    ),
    db.prepare(
      `INSERT INTO _mig_orders (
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
      FROM orders`
    ),
    db.prepare('CREATE TABLE _mig_order_items AS SELECT * FROM order_items'),
    db.prepare(
      'CREATE TABLE _mig_order_status_history AS SELECT * FROM order_status_history'
    ),
    db.prepare('CREATE TABLE _mig_payments AS SELECT * FROM payments'),
    db.prepare('DROP TABLE orders'),
    db.prepare('ALTER TABLE _mig_orders RENAME TO orders'),
    db.prepare(
      'CREATE INDEX IF NOT EXISTS idx_orders_branch_status ON orders(branch_id, order_status, created_at)'
    ),
    db.prepare(
      'CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders(customer_id, created_at)'
    ),
    db.prepare('INSERT OR IGNORE INTO order_items SELECT * FROM _mig_order_items'),
    db.prepare(
      'INSERT OR IGNORE INTO order_status_history SELECT * FROM _mig_order_status_history'
    ),
    db.prepare('INSERT OR IGNORE INTO payments SELECT * FROM _mig_payments'),
    db.prepare('DROP TABLE _mig_order_items'),
    db.prepare('DROP TABLE _mig_order_status_history'),
    db.prepare('DROP TABLE _mig_payments'),
  ]);
}

async function runSchemaCheckAndInit(db: D1Database): Promise<void> {
  const tablesRes = await db
    .prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'"
    )
    .all<{ name: string }>();

  const existingTables = new Set(
    (tablesRes.results ?? []).map((row) => row.name)
  );
  const allTablesExist = REQUIRED_TABLES.every((t) => existingTables.has(t));

  if (!allTablesExist) {
    await db.batch(SCHEMA_STATEMENTS.map((sql) => db.prepare(sql)));
  }

  // Ensure clerk_user_id and saved_bag_json exist if an older customers table existed
  const colsRes = await db
    .prepare('PRAGMA table_info(customers)')
    .all<{ name: string }>();
  const existingCols = new Set((colsRes.results ?? []).map((col) => col.name));
  const alters: ReturnType<D1Database['prepare']>[] = [];
  if (!existingCols.has('clerk_user_id')) {
    alters.push(
      db.prepare('ALTER TABLE customers ADD COLUMN clerk_user_id TEXT'),
      db.prepare(
        'CREATE UNIQUE INDEX IF NOT EXISTS idx_customers_clerk_user_id ON customers(clerk_user_id) WHERE clerk_user_id IS NOT NULL'
      )
    );
  }
  if (!existingCols.has('saved_bag_json')) {
    alters.push(
      db.prepare(
        "ALTER TABLE customers ADD COLUMN saved_bag_json TEXT NOT NULL DEFAULT '[]'"
      )
    );
  }
  if (alters.length > 0) {
    await db.batch(alters);
  }

  await ensureOrdersWalkInSupport(db);

  // Ensure scheduled_time_slot and payment_method exist on existing orders tables
  const orderColsRes = await db
    .prepare('PRAGMA table_info(orders)')
    .all<{ name: string }>();
  const existingOrderCols = new Set(
    (orderColsRes.results ?? []).map((col) => col.name)
  );
  const orderAlters: ReturnType<D1Database['prepare']>[] = [];
  if (!existingOrderCols.has('scheduled_time_slot')) {
    orderAlters.push(
      db.prepare('ALTER TABLE orders ADD COLUMN scheduled_time_slot TEXT')
    );
  }
  if (!existingOrderCols.has('payment_method')) {
    orderAlters.push(
      db.prepare('ALTER TABLE orders ADD COLUMN payment_method TEXT')
    );
  }
  if (orderAlters.length > 0) {
    await db.batch(orderAlters);
  }

  // Ensure target_budget exists on existing inquiries tables
  const inquiryColsRes = await db
    .prepare('PRAGMA table_info(inquiries)')
    .all<{ name: string }>();
  const existingInquiryCols = new Set(
    (inquiryColsRes.results ?? []).map((col) => col.name)
  );
  if (!existingInquiryCols.has('target_budget')) {
    await db.prepare('ALTER TABLE inquiries ADD COLUMN target_budget TEXT').run();
  }

  // Correct historical Calaca branch address typo ("Calaca, Batangas City" -> "Calaca, Batangas")
  await db
    .prepare(
      `UPDATE branches
       SET address = REPLACE(address, 'Calaca, Batangas City', 'Calaca, Batangas'),
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = 'calaca' AND address LIKE '%Calaca, Batangas City%'`
    )
    .run();

  schemaInitialized = true;
}

export async function ensureD1Schema(db: D1Database): Promise<void> {
  if (schemaInitialized) return;
  if (!initPromise) {
    initPromise = runSchemaCheckAndInit(db).catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  await initPromise;
}
