/**
 * Rohane's Art Center — Express + Supabase Server
 *
 * Replaces the original plain node:http server. Preserves the exact same
 * API contract so the existing frontend (index.html / app.js / styles.css)
 * works without any changes.
 */

require('dotenv').config();

const express = require('express');
const cors = require('cors');
const path = require('path');
const { randomBytes } = require('node:crypto');
const { supabaseAdmin } = require('./lib/supabase');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
const PUBLIC_DIR = path.join(__dirname, 'public');
const MAX_BODY_BYTES = 6 * 1024 * 1024;
const allowedOrigins = (process.env.FRONTEND_ORIGINS || process.env.FRONTEND_ORIGIN || `http://localhost:${PORT}`)
  .split(',')
  .map(origin => origin.trim())
  .filter(Boolean);

// ── Utilities ───────────────────────────────────────────────

function clean(value, limit = 5000) {
  return String(value ?? '').trim().slice(0, limit);
}

function genId(prefix) {
  return `${prefix}_${randomBytes(12).toString('hex')}`;
}

function safeImage(value) {
  const input = clean(value, MAX_BODY_BYTES);
  if (!input) return '';
  if (input.startsWith('/assets/') || input.startsWith('data:image/')) return input;
  return '';
}

function normalisePainting(input, existing = {}) {
  return {
    id: existing.id || genId('art'),
    title: clean(input.title, 120),
    description: clean(input.description, 1000),
    size: clean(input.size, 80),
    medium: clean(input.medium, 80),
    price: Math.max(0, Number(input.price) || 0),
    image: safeImage(input.image) || existing.image || '/assets/portfolio-artwork.jpeg',
    position: clean(input.position, 40) || existing.position || '50% 50%',
    category: clean(input.category, 80) || existing.category || 'Canvas painting',
    artist_id: input.artist_id || existing.artist_id || null,
  };
}

function publicUser(profile) {
  return { id: profile.id, name: profile.name, email: profile.email, role: profile.role, status: profile.status };
}

async function logAudit(adminId, action, targetId) {
  await supabaseAdmin.from('audit_logs').insert({
    admin_user_id: adminId,
    action,
    target_id: targetId,
    created_at: new Date().toISOString()
  });
}

// ── Middleware ───────────────────────────────────────────────

app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  next();
});
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error('Origin not allowed by CORS'));
  },
  credentials: true,
}));
app.use(express.json({ limit: '6mb' }));
app.use(express.static(PUBLIC_DIR, {
  extensions: ['html'],
  setHeaders(res, filePath) {
    if (filePath.includes('/assets/')) {
      res.setHeader('Cache-Control', 'public, max-age=86400');
    } else {
      res.setHeader('Cache-Control', 'no-cache');
    }
  },
}));

/**
 * Auth middleware
 */
async function attachUser(req, _res, next) {
  req.user = null;
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return next();

  try {
    const { data: { user }, error } = await supabaseAdmin.auth.getUser(token);
    if (error || !user) return next();

    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('id, name, role, status')
      .eq('id', user.id)
      .single();

    if (profile) {
      req.user = { ...profile, email: user.email };
      req.supabaseToken = token;
    }
  } catch {
    // Token invalid or expired — continue as unauthenticated
  }
  next();
}

function requireUser(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Please sign in to continue.' });
  next();
}

function requireAdmin(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Please sign in to continue.' });
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'This area is only available to the studio administrator.' });
  next();
}

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'rohanes-art-center', time: new Date().toISOString() });
});

app.use('/api', attachUser);

// ── Public API Routes ───────────────────────────────────────

// Config
app.get('/api/config', (_req, res) => {
  res.json({ phone: '919619955782', displayPhone: '96199 55782', alternatePhone: '86899 22642' });
});

// Paintings — list all
app.get('/api/paintings', async (_req, res) => {
  const { data, error } = await supabaseAdmin
    .from('paintings')
    .select('*, profiles(name)')
    .order('created_at', { ascending: true });

  if (error) return res.status(500).json({ error: 'Could not load paintings.' });
  
  const mapped = data.map(p => ({
    ...p,
    artistName: p.profiles?.name || 'Studio Artist'
  }));
  res.json(mapped);
});

// Paintings — single by id
app.get('/api/paintings/:id', async (req, res) => {
  const { data, error } = await supabaseAdmin
    .from('paintings')
    .select('*, profiles(name)')
    .eq('id', req.params.id)
    .single();

  if (error || !data) return res.status(404).json({ error: 'Painting not found.' });
  data.artistName = data.profiles?.name || 'Studio Artist';
  res.json(data);
});

// ── Cart Routes ─────────────────────────────────────────────

app.get('/api/cart', requireUser, async (req, res) => {
  const { data, error } = await supabaseAdmin
    .from('cart_items')
    .select('painting_id, quantity')
    .eq('user_id', req.user.id);
  if (error) return res.status(500).json({ error: 'Could not load cart.' });
  res.json(data.map(item => ({ id: item.painting_id, quantity: item.quantity })));
});

app.post('/api/cart', requireUser, async (req, res) => {
  const { id, quantity = 1 } = req.body;
  if (!id) return res.status(400).json({ error: 'Painting ID is required.' });
  const { error } = await supabaseAdmin
    .from('cart_items')
    .upsert({ user_id: req.user.id, painting_id: id, quantity }, { onConflict: 'user_id, painting_id' });
  if (error) return res.status(500).json({ error: 'Could not add to cart.' });
  res.status(200).json({ success: true });
});

app.delete('/api/cart/:paintingId', requireUser, async (req, res) => {
  await supabaseAdmin
    .from('cart_items')
    .delete()
    .match({ user_id: req.user.id, painting_id: req.params.paintingId });
  res.status(200).json({ success: true });
});

app.put('/api/cart/sync', requireUser, async (req, res) => {
  const localCart = Array.isArray(req.body.cart) ? req.body.cart : [];
  for (const item of localCart) {
    if (item.id) {
      await supabaseAdmin.from('cart_items').upsert(
        { user_id: req.user.id, painting_id: item.id, quantity: item.quantity || 1 },
        { onConflict: 'user_id, painting_id' }
      );
    }
  }
  const { data } = await supabaseAdmin.from('cart_items').select('painting_id, quantity').eq('user_id', req.user.id);
  res.json((data || []).map(item => ({ id: item.painting_id, quantity: item.quantity })));
});

// ── Auth Routes ─────────────────────────────────────────────

app.post('/api/auth/signup', async (req, res) => {
  const name = clean(req.body.name, 80);
  const email = clean(req.body.email, 160).toLowerCase();
  const password = String(req.body.password || '');
  const applyAsArtist = !!req.body.applyAsArtist;

  if (!name || !/^\S+@\S+\.\S+$/.test(email) || password.length < 8) {
    return res.status(400).json({ error: 'Add your name, a valid email and a password with at least 8 characters.' });
  }

  const { data, error } = await supabaseAdmin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { name, role: applyAsArtist ? 'artist' : 'customer' },
  });

  if (error) {
    if (error.message?.includes('already been registered') || error.status === 422) {
      return res.status(409).json({ error: 'An account already exists for this email. Please sign in instead.' });
    }
    return res.status(400).json({ error: error.message || 'Could not create account.' });
  }

  if (applyAsArtist) {
    await supabaseAdmin.from('profiles').update({ status: 'pending' }).eq('id', data.user.id);
  }

  const { data: session, error: signInError } = await supabaseAdmin.auth.signInWithPassword({ email, password });
  if (signInError) return res.status(500).json({ error: 'Account created but could not sign in. Please try signing in.' });

  const { data: profile } = await supabaseAdmin
    .from('profiles')
    .select('id, name, role, status')
    .eq('id', data.user.id)
    .single();

  res.status(201).json({
    token: session.session.access_token,
    user: publicUser({ ...profile, email }),
  });
});

app.post('/api/auth/login', async (req, res) => {
  const email = clean(req.body.email, 160).toLowerCase();
  const password = String(req.body.password || '');

  const { data, error } = await supabaseAdmin.auth.signInWithPassword({ email, password });

  if (error) {
    return res.status(401).json({ error: 'Email or password is incorrect.' });
  }

  const { data: profile } = await supabaseAdmin
    .from('profiles')
    .select('id, name, role, status')
    .eq('id', data.user.id)
    .single();

  res.json({
    token: data.session.access_token,
    user: publicUser({ ...profile, email }),
  });
});

app.get('/api/auth/me', (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'Not signed in.' });
  res.json({ user: publicUser(req.user) });
});

// ── Enquiry Routes ──────────────────────────────────────────

app.post('/api/enquiries', async (req, res) => {
  const service = clean(req.body.service, 60);
  const name = clean(req.body.name, 100);
  const phone = clean(req.body.phone, 40);
  const email = clean(req.body.email, 160);
  const details = req.body.details && typeof req.body.details === 'object' ? req.body.details : {};
  const referenceImage = safeImage(req.body.referenceImage);
  const userId = req.user?.id || null;

  if (!service || !name || !phone) {
    return res.status(400).json({ error: 'Please add your name and phone number.' });
  }

  const id = genId('enq');
  const base = { id, user_id: userId, name, phone, email, status: 'New', created_at: new Date().toISOString() };
  let table = '';
  let payload = {};

  if (service === 'Painting classes') {
    table = 'enquiry_painting_classes';
    const extras = [
      details.age ? `Age: ${clean(details.age, 50)}` : '',
      details.education ? `Education/Standard: ${clean(details.education, 100)}` : '',
      details.message ? clean(details.message, 800) : ''
    ].filter(Boolean).join(' | ');
    payload = { ...base, preferred_batch: clean(details.ageGroup, 100), message: extras };
  } else if (service === 'Custom portrait') {
    table = 'enquiry_custom_portraits';
    payload = { ...base, size_style: clean(details.preference, 200), budget: clean(details.budget, 100), reference_image: referenceImage };
  } else if (service === 'Wall mural') {
    table = 'enquiry_wall_murals';
    payload = { ...base, location: clean(details.location, 200), description: clean(details.message, 1000), photos: referenceImage };
  } else if (service === 'Idol painting') {
    table = 'enquiry_idol_paintings';
    payload = { ...base, idol_type: clean(details.idolType, 100), size: clean(details.size, 100), needed_by_date: clean(details.timeline, 100) };
  } else if (service === 'Custom painting') {
    table = 'enquiry_custom_paintings';
    payload = { ...base, size: clean(details.size, 100), budget_range: clean(details.budget, 100), description_theme: clean(details.message, 1000), reference_image: referenceImage };
  } else {
    return res.status(400).json({ error: 'Unknown service type.' });
  }

  const { error } = await supabaseAdmin.from(table).insert(payload);
  if (error) return res.status(500).json({ error: 'Could not save enquiry.' });

  res.status(201).json({
    enquiry: { ...payload, service, referenceImage: payload.reference_image || payload.photos, userId: payload.user_id, createdAt: payload.created_at }
  });
});

app.get('/api/enquiries/mine', requireUser, async (req, res) => {
  const tables = [
    { name: 'enquiry_painting_classes', service: 'Painting classes' },
    { name: 'enquiry_custom_portraits', service: 'Custom portrait' },
    { name: 'enquiry_wall_murals', service: 'Wall mural' },
    { name: 'enquiry_idol_paintings', service: 'Idol painting' },
    { name: 'enquiry_mehendi_bookings', service: 'Mehendi booking' },
    { name: 'enquiry_custom_paintings', service: 'Custom painting' }
  ];

  let allEnquiries = [];
  for (const { name, service } of tables) {
    const { data, error } = await supabaseAdmin.from(name).select('*').eq('user_id', req.user.id);
    if (data) {
      allEnquiries.push(...data.map(d => {
        const { id, user_id, name, phone, email, status, created_at, reference_image, photos, ...details } = d;
        return { ...d, service, details, reference_image: reference_image || photos };
      }));
    }
  }
  allEnquiries.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  res.json(toCamelCaseList(allEnquiries));
});

// ── Order Routes ────────────────────────────────────────────

app.post('/api/orders', requireUser, async (req, res) => {
  const items = Array.isArray(req.body.items) ? req.body.items : [];

  const { data: paintings } = await supabaseAdmin.from('paintings').select('*');
  const safeItems = items.map((item) => {
    const painting = paintings?.find((p) => p.id === item.id);
    return painting ? {
      id: painting.id,
      title: painting.title,
      price: painting.price,
      quantity: Math.max(1, Number(item.quantity) || 1),
    } : null;
  }).filter(Boolean);

  if (!safeItems.length) return res.status(400).json({ error: 'Your cart is empty.' });

  const order = {
    id: genId('ord'),
    user_id: req.user.id,
    items: safeItems,
    total: safeItems.reduce((sum, item) => sum + item.price * item.quantity, 0),
    status: 'Payment received',
    created_at: new Date().toISOString(),
  };

  // TODO: Replace with Razorpay order creation and payment verification here

  const { error } = await supabaseAdmin.from('orders').insert(order);
  if (error) return res.status(500).json({ error: 'Could not place order.' });

  // Clear user's cart after successful checkout
  await supabaseAdmin.from('cart_items').delete().eq('user_id', req.user.id);

  res.status(201).json({
    order: {
      ...order,
      userId: order.user_id,
      createdAt: order.created_at,
    },
  });
});

app.get('/api/orders/mine', requireUser, async (req, res) => {
  const { data, error } = await supabaseAdmin
    .from('orders')
    .select('*')
    .eq('user_id', req.user.id)
    .order('created_at', { ascending: false });

  if (error) return res.status(500).json({ error: 'Could not load orders.' });
  res.json(toCamelCaseList(data));
});

// ── Admin Routes ────────────────────────────────────────────

app.get('/api/admin/enquiries', requireAdmin, async (_req, res) => {
  const tables = [
    { name: 'enquiry_painting_classes', service: 'Painting classes' },
    { name: 'enquiry_custom_portraits', service: 'Custom portrait' },
    { name: 'enquiry_wall_murals', service: 'Wall mural' },
    { name: 'enquiry_idol_paintings', service: 'Idol painting' },
    { name: 'enquiry_mehendi_bookings', service: 'Mehendi booking' },
    { name: 'enquiry_custom_paintings', service: 'Custom painting' }
  ];

  let allEnquiries = [];
  for (const { name, service } of tables) {
    const { data } = await supabaseAdmin.from(name).select('*');
    if (data) {
      allEnquiries.push(...data.map(d => {
        const { id, user_id, name, phone, email, status, created_at, reference_image, photos, ...details } = d;
        return { ...d, service, details, reference_image: reference_image || photos };
      }));
    }
  }
  allEnquiries.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  res.json(toCamelCaseList(allEnquiries));
});

app.patch('/api/admin/enquiries/:type/:id', requireAdmin, async (req, res) => {
  const types = {
    'Painting classes': 'enquiry_painting_classes',
    'Custom portrait': 'enquiry_custom_portraits',
    'Wall mural': 'enquiry_wall_murals',
    'Idol painting': 'enquiry_idol_paintings',
    'Mehendi booking': 'enquiry_mehendi_bookings',
    'Custom painting': 'enquiry_custom_paintings'
  };
  const table = types[req.params.type];
  if (!table) return res.status(400).json({ error: 'Invalid enquiry type' });
  const status = req.body.status;
  if (!['New', 'Contacted', 'Closed'].includes(status)) return res.status(400).json({ error: 'Invalid status' });

  const { error } = await supabaseAdmin.from(table).update({ status }).eq('id', req.params.id);
  if (error) return res.status(500).json({ error: 'Could not update status' });
  await logAudit(req.user.id, `Updated enquiry status to ${status}`, req.params.id);
  res.json({ success: true });
});

app.get('/api/admin/orders', requireAdmin, async (_req, res) => {
  let { data, error } = await supabaseAdmin
    .from('orders')
    .select('*, profiles(name, email)')
    .order('created_at', { ascending: false });

  // If the foreign-key join fails (table relationship not configured), fall back to plain select
  if (error) {
    const fallback = await supabaseAdmin
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false });
    if (fallback.error) return res.status(500).json({ error: 'Could not load orders.' });
    data = fallback.data;
  }

  res.json(toCamelCaseList(data));
});


app.patch('/api/admin/orders/:id/refund', requireAdmin, async (req, res) => {
  const { error } = await supabaseAdmin
    .from('orders')
    .update({ status: 'Refunded' })
    .eq('id', req.params.id);
  if (error) return res.status(500).json({ error: 'Could not refund order.' });
  await logAudit(req.user.id, 'Marked order as refunded', req.params.id);
  res.json({ success: true });
});

// Admin Artists endpoints
app.get('/api/admin/artists/pending', requireAdmin, async (_req, res) => {
  const { data, error } = await supabaseAdmin
    .from('profiles')
    .select('id, name, role, status, created_at')
    .eq('role', 'artist')
    .eq('status', 'pending');
  if (error) return res.status(500).json({ error: 'Could not load pending artists.' });
  res.json(data);
});

app.post('/api/admin/artists/:id/approve', requireAdmin, async (req, res) => {
  const { error } = await supabaseAdmin.from('profiles').update({ status: 'active' }).eq('id', req.params.id);
  if (error) return res.status(500).json({ error: 'Could not approve artist.' });
  await logAudit(req.user.id, 'Approved artist signup', req.params.id);
  res.json({ success: true });
});

app.post('/api/admin/artists/:id/reject', requireAdmin, async (req, res) => {
  const { error } = await supabaseAdmin.from('profiles').update({ status: 'rejected' }).eq('id', req.params.id);
  if (error) return res.status(500).json({ error: 'Could not reject artist.' });
  await logAudit(req.user.id, 'Rejected artist signup', req.params.id);
  res.json({ success: true });
});

// Admin Users
app.get('/api/admin/users', requireAdmin, async (_req, res) => {
  const { data: authList, error: authError } = await supabaseAdmin.auth.admin.listUsers();
  if (authError) return res.status(500).json({ error: 'Could not load users.' });

  const { data: profiles, error: profileError } = await supabaseAdmin
    .from('profiles')
    .select('id, name, role, status, created_at');
  if (profileError) return res.status(500).json({ error: 'Could not load profiles.' });

  const profileMap = Object.fromEntries((profiles || []).map(p => [p.id, p]));
  const users = (authList?.users || []).map(u => {
    const profile = profileMap[u.id] || {};
    return {
      id: u.id,
      name: profile.name || u.user_metadata?.name || '',
      email: u.email,
      role: profile.role || 'customer',
      status: profile.status || 'active',
      created_at: profile.created_at || u.created_at,
    };
  }).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

  res.json(users);
});

app.patch('/api/admin/users/:id/role', requireAdmin, async (req, res) => {
  const allowedRoles = ['customer', 'artist', 'admin'];
  const role = req.body.role;
  if (!allowedRoles.includes(role)) return res.status(400).json({ error: 'Invalid role.' });
  if (req.params.id === req.user.id) return res.status(400).json({ error: 'You cannot change your own role.' });

  const { error } = await supabaseAdmin.from('profiles').update({ role }).eq('id', req.params.id);
  if (error) return res.status(500).json({ error: 'Could not update role.' });
  await logAudit(req.user.id, `Changed user role to ${role}`, req.params.id);
  res.json({ success: true });
});

app.patch('/api/admin/users/:id/status', requireAdmin, async (req, res) => {
  const allowedStatuses = ['active', 'pending', 'rejected'];
  const status = req.body.status;
  if (!allowedStatuses.includes(status)) return res.status(400).json({ error: 'Invalid status.' });
  if (req.params.id === req.user.id) return res.status(400).json({ error: 'You cannot change your own status.' });

  const { error } = await supabaseAdmin.from('profiles').update({ status }).eq('id', req.params.id);
  if (error) return res.status(500).json({ error: 'Could not update status.' });
  await logAudit(req.user.id, `Changed user status to ${status}`, req.params.id);
  res.json({ success: true });
});

// Audit Logs
app.get('/api/admin/audit_logs', requireAdmin, async (_req, res) => {
  const { data, error } = await supabaseAdmin
    .from('audit_logs')
    .select('*, profiles(name)')
    .order('created_at', { ascending: false });
  if (error) return res.status(500).json({ error: 'Could not load audit logs.' });
  res.json(data);
});

// Admin Paintings
app.post('/api/admin/paintings', requireAdmin, async (req, res) => {
  const painting = normalisePainting(req.body);
  if (!painting.title) return res.status(400).json({ error: 'Painting title is required.' });

  painting.created_at = new Date().toISOString();

  const { error } = await supabaseAdmin.from('paintings').insert(painting);
  if (error) return res.status(500).json({ error: 'Could not save painting.' });
  await logAudit(req.user.id, `Added painting "${painting.title}"`, painting.id);
  res.status(201).json(painting);
});

app.patch('/api/admin/paintings/:id', requireAdmin, async (req, res) => {
  const { data: existing } = await supabaseAdmin
    .from('paintings')
    .select('*')
    .eq('id', req.params.id)
    .single();

  if (!existing) return res.status(404).json({ error: 'Painting not found.' });

  const updated = normalisePainting(req.body, existing);
  const { error } = await supabaseAdmin
    .from('paintings')
    .update(updated)
    .eq('id', req.params.id);

  if (error) return res.status(500).json({ error: 'Could not update painting.' });
  
  if (existing.price !== updated.price) {
    await logAudit(req.user.id, `Changed price for painting "${updated.title}" from ${existing.price} to ${updated.price}`, updated.id);
  } else {
    await logAudit(req.user.id, `Updated painting "${updated.title}"`, updated.id);
  }

  res.json(updated);
});

app.delete('/api/admin/paintings/:id', requireAdmin, async (req, res) => {
  const { data: existing } = await supabaseAdmin
    .from('paintings')
    .select('*')
    .eq('id', req.params.id)
    .single();

  if (!existing) return res.status(404).json({ error: 'Painting not found.' });

  const { error } = await supabaseAdmin
    .from('paintings')
    .delete()
    .eq('id', req.params.id);

  if (error) return res.status(500).json({ error: 'Could not delete painting.' });
  await logAudit(req.user.id, `Deleted painting "${existing.title}"`, existing.id);
  res.json(existing);
});

// ── SPA Fallback ────────────────────────────────────────────

app.get('/*path', (_req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

// ── Helpers ─────────────────────────────────────────────────

function toCamelCase(row) {
  if (!row) return row;
  return {
    ...row,
    ...(row.reference_image !== undefined ? { referenceImage: row.reference_image } : {}),
    ...(row.user_id !== undefined ? { userId: row.user_id } : {}),
    ...(row.created_at !== undefined ? { createdAt: row.created_at } : {}),
  };
}

function toCamelCaseList(rows) {
  return (rows || []).map(toCamelCase);
}

// ── Start ───────────────────────────────────────────────────

app.use((err, _req, res, _next) => {
  if (err?.message === 'Origin not allowed by CORS') {
    return res.status(403).json({ error: 'Origin not allowed.' });
  }
  console.error(err);
  return res.status(500).json({ error: 'Unexpected server error.' });
});

if (require.main === module) {
  const server = app.listen(PORT, HOST, () => {
    console.log(`Rohane's Art Center is running at http://localhost:${PORT}`);
  });

  const shutdown = signal => {
    console.log(`${signal} received; shutting down.`);
    server.close(() => process.exit(0));
  };
  process.once('SIGTERM', () => shutdown('SIGTERM'));
  process.once('SIGINT', () => shutdown('SIGINT'));
}

module.exports = { app };
