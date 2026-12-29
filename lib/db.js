import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

export const DATA_DIR = path.join(process.cwd(), 'data');

function open() {
  mkdirSync(path.join(DATA_DIR, 'uploads'), { recursive: true });
  const db = new DatabaseSync(path.join(DATA_DIR, 'nasta.db'));
  db.exec(`PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY, slug TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
    bangla TEXT DEFAULT '', category TEXT NOT NULL, price INTEGER NOT NULL, weight TEXT DEFAULT '',
    stock INTEGER NOT NULL DEFAULT 0, color TEXT NOT NULL DEFAULT '#E5341F', description TEXT DEFAULT '',
    image TEXT DEFAULT '', gallery TEXT NOT NULL DEFAULT '[]', active INTEGER NOT NULL DEFAULT 1);
  CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, name TEXT, phone TEXT,
    address TEXT, area TEXT, payment TEXT, trx TEXT DEFAULT '', note TEXT DEFAULT '', subtotal INTEGER,
    delivery INTEGER, total INTEGER, status TEXT DEFAULT 'New', created TEXT DEFAULT (datetime('now')));
  CREATE TABLE IF NOT EXISTS order_items(order_id INTEGER REFERENCES orders(id), product_id INTEGER, name TEXT,
    price INTEGER, qty INTEGER);
  CREATE TABLE IF NOT EXISTS order_status_log(id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id),
    status TEXT NOT NULL, changed_at TEXT NOT NULL DEFAULT (datetime('now')));
  CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT);
  CREATE TABLE IF NOT EXISTS offers(id INTEGER PRIMARY KEY, title TEXT NOT NULL, percent INTEGER NOT NULL DEFAULT 0,
    target TEXT NOT NULL DEFAULT 'all', starts TEXT DEFAULT '', ends TEXT DEFAULT '', active INTEGER NOT NULL DEFAULT 1);
  CREATE TABLE IF NOT EXISTS customers(id INTEGER PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL UNIQUE,
    email TEXT, google_sub TEXT, address TEXT NOT NULL DEFAULT '', password_hash TEXT NOT NULL,
    created TEXT DEFAULT (datetime('now')), session_version INTEGER NOT NULL DEFAULT 0);
  CREATE TABLE IF NOT EXISTS customer_notifications(id INTEGER PRIMARY KEY,
    customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE, kind TEXT NOT NULL,
    title TEXT NOT NULL, message TEXT NOT NULL, href TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')), read_at TEXT);
  CREATE INDEX IF NOT EXISTS customer_notifications_unread ON customer_notifications(customer_id,read_at,id);`);
  if (!db.prepare('SELECT COUNT(*) n FROM products').get().n) seed(db);
  return db;
}

// Adds columns and tables to databases made by earlier versions, keeping their data
function migrate(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS order_status_log(id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id),
    status TEXT NOT NULL, changed_at TEXT NOT NULL DEFAULT (datetime('now')));
    CREATE INDEX IF NOT EXISTS order_status_log_order_id ON order_status_log(order_id);
    INSERT INTO order_status_log(order_id,status,changed_at)
      SELECT id,'New',COALESCE(created,datetime('now')) FROM orders WHERE NOT EXISTS (
        SELECT 1 FROM order_status_log WHERE order_id=orders.id
      );`);
  db.exec(`CREATE TABLE IF NOT EXISTS customers(id INTEGER PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL UNIQUE,
    email TEXT, google_sub TEXT, address TEXT NOT NULL DEFAULT '', password_hash TEXT NOT NULL,
    created TEXT DEFAULT (datetime('now')), session_version INTEGER NOT NULL DEFAULT 0);`);
  const orderColumns = db.prepare('PRAGMA table_info(orders)').all().map(c => c.name);
  if (!orderColumns.includes('client_ip')) db.exec('ALTER TABLE orders ADD COLUMN client_ip TEXT');
  if (!orderColumns.includes('customer_id'))
    db.exec('ALTER TABLE orders ADD COLUMN customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL');
  db.exec(`CREATE INDEX IF NOT EXISTS orders_customer_id ON orders(customer_id);
    CREATE INDEX IF NOT EXISTS orders_phone_created ON orders(phone,created);
    CREATE INDEX IF NOT EXISTS orders_client_ip_created ON orders(client_ip,created);`);
  const customerColumns = db.prepare('PRAGMA table_info(customers)').all().map(c => c.name);
  if (!customerColumns.includes('email')) db.exec('ALTER TABLE customers ADD COLUMN email TEXT');
  if (!customerColumns.includes('google_sub')) db.exec('ALTER TABLE customers ADD COLUMN google_sub TEXT');
  if (!customerColumns.includes('session_version'))
    db.exec('ALTER TABLE customers ADD COLUMN session_version INTEGER NOT NULL DEFAULT 0');
  db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS customers_email ON customers(email) WHERE email IS NOT NULL AND email <> '';
    CREATE UNIQUE INDEX IF NOT EXISTS customers_google_sub ON customers(google_sub) WHERE google_sub IS NOT NULL;`);
  db.exec(`CREATE TABLE IF NOT EXISTS password_resets(
      id INTEGER PRIMARY KEY,
      customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS password_resets_customer_id ON password_resets(customer_id);
    CREATE INDEX IF NOT EXISTS password_resets_expires_at ON password_resets(expires_at);
    CREATE TABLE IF NOT EXISTS password_reset_requests(
      id INTEGER PRIMARY KEY,
      email_hash TEXT NOT NULL,
      ip_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS password_reset_requests_email_created ON password_reset_requests(email_hash,created_at);
    CREATE INDEX IF NOT EXISTS password_reset_requests_ip_created ON password_reset_requests(ip_hash,created_at);
    CREATE INDEX IF NOT EXISTS password_reset_requests_created ON password_reset_requests(created_at);`);
  db.exec(`CREATE TABLE IF NOT EXISTS customer_notifications(id INTEGER PRIMARY KEY,
    customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE, kind TEXT NOT NULL,
    title TEXT NOT NULL, message TEXT NOT NULL, href TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')), read_at TEXT);
    CREATE INDEX IF NOT EXISTS customer_notifications_unread ON customer_notifications(customer_id,read_at,id);`);
  db.exec(`CREATE TABLE IF NOT EXISTS customer_addresses(
      id INTEGER PRIMARY KEY,
      customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      label TEXT NOT NULL,
      house_no TEXT NOT NULL,
      road_no TEXT NOT NULL,
      area_name TEXT NOT NULL,
      delivery_area TEXT NOT NULL CHECK(delivery_area IN ('dhaka','outside')),
      is_default INTEGER NOT NULL DEFAULT 0 CHECK(is_default IN (0,1)),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS customer_addresses_customer ON customer_addresses(customer_id,is_default,id);
    CREATE UNIQUE INDEX IF NOT EXISTS customer_addresses_one_default ON customer_addresses(customer_id) WHERE is_default=1;
    CREATE TABLE IF NOT EXISTS customer_wishlist(
      customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY(customer_id,product_id)
    );
    CREATE INDEX IF NOT EXISTS customer_wishlist_product ON customer_wishlist(product_id,customer_id);`);

  const have = db.prepare('PRAGMA table_info(products)').all().map(c => c.name);
  if (!have.includes('gallery')) db.exec("ALTER TABLE products ADD COLUMN gallery TEXT NOT NULL DEFAULT '[]'");
  db.exec(`CREATE TABLE IF NOT EXISTS product_reviews(
      id INTEGER PRIMARY KEY,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
      comment TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(product_id,customer_id)
    );
    CREATE INDEX IF NOT EXISTS product_reviews_product_id ON product_reviews(product_id,created_at);`);
  if (!have.includes('offer')) db.exec(`ALTER TABLE products ADD COLUMN offer INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE products ADD COLUMN badge TEXT NOT NULL DEFAULT '';
    ALTER TABLE products ADD COLUMN badge_style TEXT NOT NULL DEFAULT 'burst';`);
  if (have.includes('hero')) return;
  db.exec(`ALTER TABLE products ADD COLUMN hero INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE products ADD COLUMN hero_order INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE products ADD COLUMN hero_image TEXT NOT NULL DEFAULT '';
    UPDATE products SET hero=1, hero_order=id WHERE id IN (SELECT id FROM products WHERE active=1 ORDER BY id LIMIT 5);`);
}

function seed(db) {
  const add = db.prepare('INSERT OR IGNORE INTO products(slug,name,bangla,category,price,weight,stock,color,description) VALUES(?,?,?,?,?,?,?,?,?)');
  [
    ['jhal-chanachur', 'Jhal Chanachur', 'ঝাল চানাচুর', 'Chanachur', 90, '200 g', 60, '#E5341F', 'A hot mix of fried lentils, peanuts and sev with dried chili. Made for the evening adda.'],
    ['tok-jhal-mix', 'Tok Jhal Mix', 'টক ঝাল মিক্স', 'Chanachur', 100, '200 g', 45, '#1F7A4C', 'Chanachur with a sour kick of mango powder and black salt.'],
    ['masala-peanuts', 'Masala Peanuts', 'মশলা বাদাম', 'Nuts', 75, '150 g', 50, '#C2560C', 'Peanuts in a crisp, spiced gram-flour coat.'],
    ['salted-potato-chips', 'Salted Potato Chips', 'আলুর চিপস', 'Chips', 60, '100 g', 80, '#1D5FD1', 'Thin potato slices, fried crisp and lightly salted.'],
    ['nimki', 'Kalojira Nimki', 'কালোজিরা নিমকি', 'Bakery', 70, '200 g', 35, '#7A2E9E', 'Flaky diamond-cut crackers with nigella seed. Good with milk tea.'],
    ['toast-biscuit', 'Tea Toast Biscuit', 'টোস্ট বিস্কুট', 'Bakery', 85, '300 g', 40, '#9A5B13', 'Twice-baked, crunchy toast that holds up to a proper dunk.'],
  ].forEach(p => add.run(...p));
}

let migratedConnection;
export const db = () => {
  const connection = globalThis.__nastaDb ??= open();
  if (migratedConnection !== connection) {
    migrate(connection);
    migratedConnection = connection;
  }
  return connection;
};
export const all = (sql, ...a) => db().prepare(sql).all(...a).map(r => ({ ...r }));
export const one = (sql, ...a) => { const r = db().prepare(sql).get(...a); return r ? { ...r } : null; };
export const run = (sql, ...a) => db().prepare(sql).run(...a);

export function settings() {
  const s = { delivery_dhaka: '60', delivery_outside: '120', bkash: '', nagad: '', phone: '', email: '',
    hero_title: 'Tea is poured. Bring the nasta.', hero_text: 'Crunchy, spicy snacks for every evening adda, delivered to your door.',
    hero_button: 'Shop all snacks', hero_bg: '', hero_bits: '1' };
  for (const r of all('SELECT * FROM settings')) s[r.key] = r.value;
  return s;
}
