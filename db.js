const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const path = require('node:path');
const { randomBytes, scrypt } = require('node:crypto');
const { promisify } = require('node:util');

const scryptAsync = promisify(scrypt);
const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'rohanes-art-center.sqlite');
const LEGACY_JSON_PATH = path.join(DATA_DIR, 'rohanes-art-center.json');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const db = new DatabaseSync(DB_PATH);

// Configure WAL mode for high concurrency (concurrent readers, non-blocking writes)
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = NORMAL;
  PRAGMA foreign_keys = ON;
  PRAGMA cache_size = -64000;
  PRAGMA busy_timeout = 5000;
`);

// Create tables and indexes
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    passwordHash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'customer',
    createdAt TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    userId TEXT NOT NULL,
    expiresAt INTEGER NOT NULL,
    FOREIGN KEY(userId) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS paintings (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT,
    size TEXT,
    medium TEXT,
    price REAL NOT NULL,
    image TEXT NOT NULL,
    position TEXT,
    category TEXT,
    displayOrder INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS enquiries (
    id TEXT PRIMARY KEY,
    service TEXT NOT NULL,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT,
    details TEXT,
    referenceImage TEXT,
    userId TEXT,
    status TEXT NOT NULL DEFAULT 'New',
    createdAt TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    userId TEXT NOT NULL,
    items TEXT NOT NULL,
    total REAL NOT NULL,
    status TEXT NOT NULL DEFAULT 'Mock payment received',
    createdAt TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
  CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token);
  CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expiresAt);
  CREATE INDEX IF NOT EXISTS idx_paintings_order ON paintings(displayOrder DESC);
  CREATE INDEX IF NOT EXISTS idx_enquiries_userId ON enquiries(userId);
  CREATE INDEX IF NOT EXISTS idx_orders_userId ON orders(userId);
`);

// Prepared Statements
const stmt = {
  getUserByEmail: db.prepare('SELECT * FROM users WHERE email = ?'),
  getUserById: db.prepare('SELECT id, name, email, role, createdAt FROM users WHERE id = ?'),
  insertUser: db.prepare('INSERT INTO users (id, name, email, passwordHash, role, createdAt) VALUES (?, ?, ?, ?, ?, ?)'),

  insertSession: db.prepare('INSERT INTO sessions (token, userId, expiresAt) VALUES (?, ?, ?)'),
  deleteSession: db.prepare('DELETE FROM sessions WHERE token = ?'),
  getUserByToken: db.prepare(`
    SELECT u.id, u.name, u.email, u.role, u.createdAt
    FROM sessions s
    JOIN users u ON s.userId = u.id
    WHERE s.token = ? AND s.expiresAt > ?
  `),
  cleanExpiredSessions: db.prepare('DELETE FROM sessions WHERE expiresAt <= ?'),
  deleteUserSessions: db.prepare('DELETE FROM sessions WHERE userId = ?'),

  getAllPaintings: db.prepare('SELECT * FROM paintings ORDER BY displayOrder DESC'),
  getPaintingById: db.prepare('SELECT * FROM paintings WHERE id = ?'),
  insertPainting: db.prepare(`
    INSERT INTO paintings (id, title, description, size, medium, price, image, position, category, displayOrder)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `),
  updatePainting: db.prepare(`
    UPDATE paintings
    SET title = ?, description = ?, size = ?, medium = ?, price = ?, image = ?, position = ?, category = ?
    WHERE id = ?
  `),
  deletePainting: db.prepare('DELETE FROM paintings WHERE id = ?'),
  getMaxPaintingOrder: db.prepare('SELECT COALESCE(MAX(displayOrder), 0) AS maxOrder FROM paintings'),

  insertEnquiry: db.prepare(`
    INSERT INTO enquiries (id, service, name, phone, email, details, referenceImage, userId, status, createdAt)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `),
  getAllEnquiries: db.prepare('SELECT * FROM enquiries ORDER BY createdAt DESC'),
  getEnquiriesByUser: db.prepare('SELECT * FROM enquiries WHERE userId = ? ORDER BY createdAt DESC'),

  insertOrder: db.prepare(`
    INSERT INTO orders (id, userId, items, total, status, createdAt)
    VALUES (?, ?, ?, ?, ?, ?)
  `),
  getAllOrders: db.prepare('SELECT * FROM orders ORDER BY createdAt DESC'),
  getOrdersByUser: db.prepare('SELECT * FROM orders WHERE userId = ? ORDER BY createdAt DESC'),

  countUsers: db.prepare('SELECT COUNT(*) AS count FROM users'),
  countPaintings: db.prepare('SELECT COUNT(*) AS count FROM paintings')
};

// Seed paintings
const seedPaintings = [
  {
    id: 'maratha-legacy',
    title: 'Maratha Legacy',
    description: 'A vivid historical watercolour inspired by the courage, movement and colour of the Maratha era.',
    size: '24 × 18 in',
    medium: 'Watercolour on paper',
    price: 8500,
    image: '/assets/portfolio-artwork.jpeg',
    position: '50% 96%',
    category: 'Historical'
  },
  {
    id: 'golden-vase',
    title: 'Golden Garden Vase',
    description: 'An intricate decorative vase illustration alive with curling gold motifs and jewel-bright flowers.',
    size: '16 × 20 in',
    medium: 'Acrylic on canvas',
    price: 6200,
    image: '/assets/portfolio-artwork.jpeg',
    position: '83% 25%',
    category: 'Decorative'
  },
  {
    id: 'everyday-colours',
    title: 'Everyday Colours',
    description: 'A joyful still-life study of familiar objects, fruit and colour in soft pastel.',
    size: '18 × 24 in',
    medium: 'Soft pastel on paper',
    price: 5600,
    image: '/assets/portfolio-students.jpeg',
    position: '26% 50%',
    category: 'Still life'
  },
  {
    id: 'vase-and-bananas',
    title: 'Vase & Bananas',
    description: 'A detailed still life painted from observation, celebrating texture, light and everyday form.',
    size: '18 × 24 in',
    medium: 'Watercolour on paper',
    price: 6400,
    image: '/assets/portfolio-artwork.jpeg',
    position: '26% 24%',
    category: 'Still life'
  }
];

async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const derived = await scryptAsync(password, salt, 64);
  return `${salt}:${derived.toString('hex')}`;
}

// Initialise or migrate database
async function initDatabase() {
  const userCount = stmt.countUsers.get().count;

  // Check if legacy JSON file exists and migrate if DB is empty
  if (userCount === 0 && fs.existsSync(LEGACY_JSON_PATH)) {
    try {
      const data = JSON.parse(fs.readFileSync(LEGACY_JSON_PATH, 'utf8'));
      console.log('Migrating existing data from data/rohanes-art-center.json to SQLite...');

      db.exec('BEGIN TRANSACTION');
      try {
        if (Array.isArray(data.users)) {
          for (const u of data.users) {
            stmt.insertUser.run(u.id, u.name, u.email, u.passwordHash, u.role || 'customer', u.createdAt || new Date().toISOString());
          }
        }
        if (Array.isArray(data.sessions)) {
          for (const s of data.sessions) {
            stmt.insertSession.run(s.token, s.userId, s.expiresAt);
          }
        }
        if (Array.isArray(data.paintings)) {
          let order = 0;
          for (const p of data.paintings) {
            stmt.insertPainting.run(p.id, p.title, p.description || '', p.size || '', p.medium || '', p.price || 0, p.image || '', p.position || '50% 50%', p.category || '', ++order);
          }
        }
        if (Array.isArray(data.enquiries)) {
          for (const e of data.enquiries) {
            stmt.insertEnquiry.run(e.id, e.service, e.name, e.phone, e.email || '', JSON.stringify(e.details || {}), e.referenceImage || '', e.userId || null, e.status || 'New', e.createdAt || new Date().toISOString());
          }
        }
        if (Array.isArray(data.orders)) {
          for (const o of data.orders) {
            stmt.insertOrder.run(o.id, o.userId, JSON.stringify(o.items || []), o.total || 0, o.status || 'Mock payment received', o.createdAt || new Date().toISOString());
          }
        }
        db.exec('COMMIT');
        console.log('Migration to SQLite completed successfully!');
        return;
      } catch (err) {
        db.exec('ROLLBACK');
        console.error('Migration failed, rolling back:', err);
      }
    } catch (err) {
      console.error('Could not read legacy json:', err);
    }
  }

  // Seed default admin and paintings if database is still fresh
  if (stmt.countUsers.get().count === 0) {
    const adminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    const adminPassword = process.env.ADMIN_PASSWORD || '';
    if (!adminEmail || !adminPassword) {
      throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD before starting with a fresh database.');
    }
    const passwordHash = await hashPassword(adminPassword);
    const adminId = `usr_${randomBytes(12).toString('hex')}`;
    stmt.insertUser.run(adminId, 'Rohane’s Art Center Admin', adminEmail, passwordHash, 'admin', new Date().toISOString());
    console.log(`Created default admin account: ${adminEmail}`);
  }

  if (stmt.countPaintings.get().count === 0) {
    let order = 0;
    for (const p of seedPaintings) {
      stmt.insertPainting.run(p.id, p.title, p.description, p.size, p.medium, p.price, p.image, p.position, p.category, ++order);
    }
    console.log('Seeded initial paintings.');
  }
}

// Clean expired sessions periodically
setInterval(() => {
  try {
    stmt.cleanExpiredSessions.run(Date.now());
  } catch (err) {
    console.error('Error cleaning expired sessions:', err);
  }
}, 1000 * 60 * 30); // every 30 minutes

module.exports = {
  db,
  stmt,
  initDatabase
};
