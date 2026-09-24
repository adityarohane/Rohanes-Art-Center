const os = require('node:os');

// Scale UV thread pool for concurrent scrypt / crypto hashing and async file I/O
if (!process.env.UV_THREADPOOL_SIZE) {
  process.env.UV_THREADPOOL_SIZE = String(Math.max(16, os.cpus().length * 4));
}

const cluster = require('node:cluster');
const http = require('node:http');
const fs = require('node:fs');
const { stat } = require('node:fs/promises');
const path = require('node:path');
const zlib = require('node:zlib');
const { randomBytes, scrypt, timingSafeEqual } = require('node:crypto');
const { promisify } = require('node:util');

const scryptAsync = promisify(scrypt);
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const MAX_BODY_BYTES = 6 * 1024 * 1024;
const ENABLE_CLUSTER = process.env.CLUSTER === 'true' || process.argv.includes('--cluster');

// -------------------------------------------------------------
// Cluster Mode Primary Process Management
// -------------------------------------------------------------
if (ENABLE_CLUSTER && cluster.isPrimary) {
  const numCPUs = Number(process.env.WORKERS) || os.cpus().length;
  console.log(`[Primary ${process.pid}] Starting Rohane's Art Center across ${numCPUs} CPU cores...`);

  // Initialize and migrate DB once in primary
  const { initDatabase } = require('./db.js');
  initDatabase().then(() => {
    for (let i = 0; i < numCPUs; i++) {
      cluster.fork();
    }
  }).catch((err) => {
    console.error('Failed to initialize database in primary:', err);
    process.exit(1);
  });

  cluster.on('exit', (worker, code, signal) => {
    console.warn(`[Primary] Worker ${worker.process.pid} died (${signal || code}). Spawning replacement...`);
    cluster.fork();
  });

  // Relay termination signals to workers
  ['SIGINT', 'SIGTERM'].forEach((signal) => {
    process.on(signal, () => {
      console.log(`[Primary] Received ${signal}. Shutting down worker processes...`);
      for (const id in cluster.workers) {
        cluster.workers[id]?.kill(signal);
      }
      process.exit(0);
    });
  });

  return;
}

// -------------------------------------------------------------
// Worker / Single Instance Execution
// -------------------------------------------------------------
const { initDatabase, stmt } = require('./db.js');

function clean(value, limit = 5000) {
  return String(value ?? '').trim().slice(0, limit);
}

function id(prefix) {
  return `${prefix}_${randomBytes(12).toString('hex')}`;
}

async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const derived = await scryptAsync(password, salt, 64);
  return `${salt}:${derived.toString('hex')}`;
}

async function passwordMatches(password, stored) {
  const [salt, storedHash] = stored.split(':');
  if (!salt || !storedHash) return false;
  const actual = await scryptAsync(password, salt, 64);
  const expected = Buffer.from(storedHash, 'hex');
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

function json(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN'
  });
  res.end(payload);
}

function fail(res, status, message) {
  json(res, status, { error: message });
}

// -------------------------------------------------------------
// Lightweight In-Memory Sliding-Window Rate Limiter
// -------------------------------------------------------------
const rateLimits = new Map();

function isRateLimited(ip, endpointType) {
  const now = Date.now();
  const key = `${ip}:${endpointType}`;
  const rule = endpointType === 'auth'
    ? { limit: 25, windowMs: 15 * 60 * 1000 } // 25 attempts per 15 mins for login/signup
    : { limit: 300, windowMs: 60 * 1000 };    // 300 requests per minute for general API

  let entry = rateLimits.get(key);
  if (!entry || now - entry.resetTime > rule.windowMs) {
    entry = { count: 1, resetTime: now };
    rateLimits.set(key, entry);
    return false;
  }

  entry.count++;
  if (entry.count > rule.limit) {
    return true;
  }
  return false;
}

// Clean up stale rate limits every 10 minutes
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of rateLimits.entries()) {
    if (now - entry.resetTime > 15 * 60 * 1000) {
      rateLimits.delete(key);
    }
  }
}, 10 * 60 * 1000);

async function readJson(req) {
  let total = 0;
  const chunks = [];
  for await (const chunk of req) {
    total += chunk.length;
    if (total > MAX_BODY_BYTES) throw new Error('Request is too large. Please choose a smaller image.');
    chunks.push(chunk);
  }
  if (!chunks.length) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new Error('Please submit the form again.');
  }
}

function tokenFrom(req) {
  const value = req.headers.authorization || '';
  return value.startsWith('Bearer ') ? value.slice(7) : '';
}

function currentUser(req) {
  const token = tokenFrom(req);
  if (!token) return null;
  return stmt.getUserByToken.get(token, Date.now()) || null;
}

function requireUser(req, res) {
  const user = currentUser(req);
  if (!user) {
    fail(res, 401, 'Please sign in to continue.');
    return null;
  }
  return user;
}

function requireAdmin(req, res) {
  const user = requireUser(req, res);
  if (!user) return null;
  if (user.role !== 'admin') {
    fail(res, 403, 'This area is only available to the studio administrator.');
    return null;
  }
  return user;
}

function createSession(userId) {
  const token = randomBytes(32).toString('hex');
  const expiresAt = Date.now() + 1000 * 60 * 60 * 24 * 30;
  stmt.insertSession.run(token, userId, expiresAt);
  return token;
}

function safeImage(value) {
  const input = clean(value, MAX_BODY_BYTES);
  if (!input) return '';
  if (input.startsWith('/assets/') || input.startsWith('data:image/')) return input;
  return '';
}

function normalisePainting(input, existing = {}) {
  return {
    id: existing.id || id('art'),
    title: clean(input.title, 120),
    description: clean(input.description, 1000),
    size: clean(input.size, 80),
    medium: clean(input.medium, 80),
    price: Math.max(0, Number(input.price) || 0),
    image: safeImage(input.image) || existing.image || '/assets/portfolio-artwork.jpeg',
    position: clean(input.position, 40) || existing.position || '50% 50%',
    category: clean(input.category, 80) || existing.category || 'Canvas painting'
  };
}

function staticMime(file) {
  return ({
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.jpeg': 'image/jpeg',
    '.jpg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon'
  })[path.extname(file).toLowerCase()] || 'application/octet-stream';
}

// -------------------------------------------------------------
// High-Performance Streaming Static File Server with Compression & ETag
// -------------------------------------------------------------
async function serveStatic(req, res, pathname) {
  const requested = pathname === '/' ? '/index.html' : (pathname === '/admin' || pathname === '/admin/' ? '/admin.html' : pathname);
  const target = path.resolve(PUBLIC_DIR, `.${requested}`);

  if (!target.startsWith(PUBLIC_DIR)) {
    return fail(res, 403, 'Not allowed.');
  }

  try {
    const stats = await stat(target);
    if (!stats.isFile()) return fail(res, 404, 'Not found.');

    const etag = `W/"${stats.size.toString(16)}-${stats.mtime.getTime().toString(16)}"`;
    if (req.headers['if-none-match'] === etag) {
      res.writeHead(304, { 'ETag': etag });
      return res.end();
    }

    const contentType = staticMime(target);
    const isCompressible = /text|javascript|json|svg/i.test(contentType);
    const acceptEncoding = req.headers['accept-encoding'] || '';

    const headers = {
      'Content-Type': contentType,
      'ETag': etag,
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'SAMEORIGIN',
      'Referrer-Policy': 'strict-origin-when-cross-origin'
    };

    if (requested.includes('/assets/')) {
      headers['Cache-Control'] = 'public, max-age=86400, immutable';
    } else {
      headers['Cache-Control'] = 'public, max-age=0, must-revalidate';
    }

    const readStream = fs.createReadStream(target);

    if (isCompressible && /\bgzip\b/.test(acceptEncoding)) {
      headers['Content-Encoding'] = 'gzip';
      headers['Vary'] = 'Accept-Encoding';
      res.writeHead(200, headers);
      readStream.pipe(zlib.createGzip({ level: 6 })).pipe(res);
    } else if (isCompressible && /\bdeflate\b/.test(acceptEncoding)) {
      headers['Content-Encoding'] = 'deflate';
      headers['Vary'] = 'Accept-Encoding';
      res.writeHead(200, headers);
      readStream.pipe(zlib.createDeflate()).pipe(res);
    } else {
      headers['Content-Length'] = stats.size;
      res.writeHead(200, headers);
      readStream.pipe(res);
    }

    readStream.on('error', (err) => {
      console.error('Static stream error:', err);
      if (!res.headersSent) fail(res, 500, 'Error streaming file.');
    });
  } catch {
    if (!path.extname(requested)) {
      return serveStatic(req, res, '/index.html');
    }
    fail(res, 404, 'Not found.');
  }
}

// -------------------------------------------------------------
// High-Concurrency API Handler (Direct SQLite Prepared Statements)
// -------------------------------------------------------------
async function handleApi(req, res, url) {
  const { pathname } = url;
  const method = req.method;
  const clientIp = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown').split(',')[0].trim();

  // Health check for load balancers and orchestrators
  if (method === 'GET' && pathname === '/api/health') {
    return json(res, 200, {
      status: 'healthy',
      uptime: process.uptime(),
      pid: process.pid,
      cluster: cluster.isWorker ? `worker-${cluster.worker.id}` : 'standalone',
      memory: process.memoryUsage(),
      timestamp: new Date().toISOString()
    });
  }

  // Rate check
  const isAuthRoute = pathname.startsWith('/api/auth/') || pathname.startsWith('/api/admin/auth/');
  if (isRateLimited(clientIp, isAuthRoute ? 'auth' : 'api')) {
    res.setHeader('Retry-After', '60');
    return fail(res, 429, 'Too many requests. Please wait a moment and try again.');
  }

  if (method === 'GET' && pathname === '/api/config') {
    return json(res, 200, {
      phone: '919619955782',
      displayPhone: '96199 55782',
      alternatePhone: '86899 22642',
      creatorName: 'Aditya Rohane',
      creatorPhone: '919226000909',
      portfolioUrl: process.env.PORTFOLIO_URL || ''
    });
  }

  if (method === 'GET' && pathname === '/api/paintings') {
    const paintings = stmt.getAllPaintings.all();
    return json(res, 200, paintings);
  }

  if (method === 'GET' && /^\/api\/paintings\/[\w-]+$/.test(pathname)) {
    const paintingId = pathname.split('/').pop();
    const item = stmt.getPaintingById.get(paintingId);
    return item ? json(res, 200, item) : fail(res, 404, 'Painting not found.');
  }

  if (method === 'POST' && pathname === '/api/auth/signup') {
    const body = await readJson(req);
    const name = clean(body.name, 80);
    const email = clean(body.email, 160).toLowerCase();
    const password = String(body.password || '');

    if (!name || !/^\S+@\S+\.\S+$/.test(email) || password.length < 8) {
      return fail(res, 400, 'Add your name, a valid email and a password with at least 8 characters.');
    }

    const existing = stmt.getUserByEmail.get(email);
    if (existing) {
      return fail(res, 409, 'An account already exists for this email. Please sign in instead.');
    }

    const userId = id('usr');
    const passwordHash = await hashPassword(password);
    const createdAt = new Date().toISOString();

    stmt.insertUser.run(userId, name, email, passwordHash, 'customer', createdAt);

    const token = createSession(userId);

    return json(res, 201, {
      token,
      user: { id: userId, name, email, role: 'customer' }
    });
  }

  if (method === 'POST' && pathname === '/api/auth/login') {
    const body = await readJson(req);
    const email = clean(body.email, 160).toLowerCase();
    const user = stmt.getUserByEmail.get(email);

    if (!user || !(await passwordMatches(String(body.password || ''), user.passwordHash))) {
      return fail(res, 401, 'Email or password is incorrect.');
    }

    const token = createSession(user.id);

    return json(res, 200, {
      token,
      user: publicUser(user)
    });
  }

  if (method === 'POST' && pathname === '/api/admin/auth/login') {
    const body = await readJson(req);
    const email = clean(body.email, 160).toLowerCase();
    const user = stmt.getUserByEmail.get(email);

    if (!user || user.role !== 'admin' || !(await passwordMatches(String(body.password || ''), user.passwordHash))) {
      return fail(res, 401, 'Admin email or password is incorrect.');
    }

    const token = createSession(user.id);
    return json(res, 200, { token, user: publicUser(user) });
  }

  if (method === 'POST' && pathname === '/api/auth/logout') {
    const token = tokenFrom(req);
    if (token) stmt.deleteSession.run(token);
    return json(res, 200, { ok: true });
  }

  if (method === 'GET' && pathname === '/api/auth/me') {
    const user = currentUser(req);
    return user ? json(res, 200, { user: publicUser(user) }) : fail(res, 401, 'Not signed in.');
  }

  if (method === 'POST' && pathname === '/api/enquiries') {
    const body = await readJson(req);
    const service = clean(body.service, 60);
    const name = clean(body.name, 100);
    const phone = clean(body.phone, 40);

    if (!service || !name || !phone) {
      return fail(res, 400, 'Please add your name and phone number.');
    }

    const user = currentUser(req);
    const enquiryId = id('enq');
    const email = clean(body.email, 160);
    const details = body.details && typeof body.details === 'object' ? JSON.stringify(body.details) : '{}';
    const referenceImage = safeImage(body.referenceImage);
    const status = 'New';
    const createdAt = new Date().toISOString();

    stmt.insertEnquiry.run(
      enquiryId, service, name, phone, email, details,
      referenceImage, user?.id || null, status, createdAt
    );

    return json(res, 201, {
      enquiry: {
        id: enquiryId, service, name, phone, email,
        details: JSON.parse(details), referenceImage,
        userId: user?.id || null, status, createdAt
      }
    });
  }

  if (method === 'GET' && pathname === '/api/enquiries/mine') {
    const user = requireUser(req, res);
    if (!user) return;
    const records = stmt.getEnquiriesByUser.all(user.id);
    const formatted = records.map((r) => ({ ...r, details: JSON.parse(r.details || '{}') }));
    return json(res, 200, formatted);
  }

  if (method === 'POST' && pathname === '/api/orders') {
    const user = requireUser(req, res);
    if (!user) return;

    const body = await readJson(req);
    const items = Array.isArray(body.items) ? body.items : [];

    const safeItems = items.map((item) => {
      const painting = stmt.getPaintingById.get(item.id);
      return painting ? {
        id: painting.id,
        title: painting.title,
        price: painting.price,
        quantity: Math.max(1, Number(item.quantity) || 1)
      } : null;
    }).filter(Boolean);

    if (!safeItems.length) {
      return fail(res, 400, 'Your cart is empty.');
    }

    const orderId = id('ord');
    const total = safeItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const status = 'Mock payment received';
    const createdAt = new Date().toISOString();
    const itemsJson = JSON.stringify(safeItems);

    stmt.insertOrder.run(orderId, user.id, itemsJson, total, status, createdAt);

    return json(res, 201, {
      order: {
        id: orderId, userId: user.id, items: safeItems, total, status, createdAt
      }
    });
  }

  if (method === 'GET' && pathname === '/api/orders/mine') {
    const user = requireUser(req, res);
    if (!user) return;
    const records = stmt.getOrdersByUser.all(user.id);
    const formatted = records.map((r) => ({ ...r, items: JSON.parse(r.items || '[]') }));
    return json(res, 200, formatted);
  }

  // Admin Endpoints
  if (pathname.startsWith('/api/admin/')) {
    const admin = requireAdmin(req, res);
    if (!admin) return;

    if (method === 'GET' && pathname === '/api/admin/enquiries') {
      const records = stmt.getAllEnquiries.all();
      const formatted = records.map((r) => ({ ...r, details: JSON.parse(r.details || '{}') }));
      return json(res, 200, formatted);
    }

    if (method === 'GET' && pathname === '/api/admin/orders') {
      const records = stmt.getAllOrders.all();
      const formatted = records.map((r) => ({ ...r, items: JSON.parse(r.items || '[]') }));
      return json(res, 200, formatted);
    }

    if (method === 'POST' && pathname === '/api/admin/paintings') {
      const painting = normalisePainting(await readJson(req));
      if (!painting.title) return fail(res, 400, 'Painting title is required.');
      const maxOrder = (stmt.getMaxPaintingOrder.get()?.maxOrder || 0) + 1;
      stmt.insertPainting.run(
        painting.id, painting.title, painting.description,
        painting.size, painting.medium, painting.price,
        painting.image, painting.position, painting.category,
        maxOrder
      );
      return json(res, 201, painting);
    }

    if (/^\/api\/admin\/paintings\/[\w-]+$/.test(pathname)) {
      const paintingId = pathname.split('/').pop();
      const existing = stmt.getPaintingById.get(paintingId);
      if (!existing) return fail(res, 404, 'Painting not found.');

      if (method === 'PATCH') {
        const updated = normalisePainting(await readJson(req), existing);
        stmt.updatePainting.run(
          updated.title, updated.description, updated.size,
          updated.medium, updated.price, updated.image,
          updated.position, updated.category, paintingId
        );
        return json(res, 200, updated);
      }

      if (method === 'DELETE') {
        stmt.deletePainting.run(paintingId);
        return json(res, 200, existing);
      }
    }
  }

  fail(res, 404, 'Endpoint not found.');
}

// -------------------------------------------------------------
// Server Initialization & Graceful Shutdown
// -------------------------------------------------------------
async function startServer() {
  await initDatabase();

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
      if (url.pathname.startsWith('/api/')) {
        await handleApi(req, res, url);
      } else {
        await serveStatic(req, res, decodeURIComponent(url.pathname));
      }
    } catch (error) {
      console.error(error);
      fail(res, error.message.includes('too large') ? 413 : 500, error.message || 'Something went wrong.');
    }
  });

  server.listen(PORT, HOST, () => {
    const mode = ENABLE_CLUSTER ? `Cluster Worker ${process.pid}` : `Single Process ${process.pid}`;
    console.log(`Rohane's Art Center [${mode}] is running at http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`);
  });

  const shutdown = () => {
    console.log(`[Process ${process.pid}] Shutting down server gracefully...`);
    server.close(() => {
      console.log(`[Process ${process.pid}] Closed active connections.`);
      process.exit(0);
    });
    setTimeout(() => {
      console.error(`[Process ${process.pid}] Forceful shutdown after timeout.`);
      process.exit(1);
    }, 5000).unref();
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

startServer().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
