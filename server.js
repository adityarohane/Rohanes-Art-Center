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
const fs = require('node:fs');
const path = require('path');
const { randomBytes } = require('node:crypto');
const { supabaseAdmin, supabaseClient, supabaseOAuthClient } = require('./lib/supabase');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const IS_PRODUCTION = process.env.NODE_ENV === 'production';
// Bind to both localhost address families during local development. Render and
// other container hosts override this with HOST=0.0.0.0 in their deployment config.
const HOST = process.env.HOST || '::';
const PUBLIC_DIR = path.join(__dirname, 'public');
const PORTFOLIO_DEFAULT_PATH = path.join(__dirname, 'data', 'portfolio-default.json');
const PORTFOLIO_ID = 'default';
const MAX_IMAGE_BYTES = 1024 * 1024;
const MAX_GALLERY_IMAGES = 8;
const MAX_CART_ITEMS = 50;
const MAX_CART_QUANTITY = 10;
const ACCESS_COOKIE = 'rac-access-token';
const REFRESH_COOKIE = 'rac-refresh-token';
const allowedOrigins = (process.env.FRONTEND_ORIGINS || process.env.FRONTEND_ORIGIN || `http://localhost:${PORT}`)
  .split(',')
  .map(origin => origin.trim())
  .filter(Boolean);

function loadDefaultPortfolio() {
  try { return JSON.parse(fs.readFileSync(PORTFOLIO_DEFAULT_PATH, 'utf8')); } catch (error) {
    console.error('[portfolio] Could not load default portfolio content:', error.message);
    return { version: 1, profile: {}, skills: [], projects: [], experience: [], education: [], certifications: [], sections: [], resume: {} };
  }
}

const DEFAULT_PORTFOLIO = loadDefaultPortfolio();

function withTimeout(promise, milliseconds = 5000) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('Database request timed out.')), milliseconds)),
  ]);
}

// ── Utilities ───────────────────────────────────────────────

function clean(value, limit = 5000) {
  return String(value ?? '').trim().slice(0, limit);
}

function genId(prefix) {
  return `${prefix}_${randomBytes(12).toString('hex')}`;
}

function safeImage(value) {
  const input = clean(value, MAX_IMAGE_BYTES * 2);
  if (!input) return '';
  if (/^\/assets\/[a-z0-9._/-]+$/i.test(input) && !input.includes('..')) return input;
  const match = input.match(/^data:(image\/(?:jpeg|png|webp));base64,([a-z0-9+/=\s]+)$/i);
  if (!match) return '';
  const base64 = match[2].replace(/\s/g, '');
  const byteLength = Math.floor((base64.length * 3) / 4) - (base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0);
  if (byteLength > MAX_IMAGE_BYTES) return '';
  return `data:${match[1].toLowerCase()};base64,${base64}`;
}

function safePortfolioMedia(value, maxBytes = MAX_IMAGE_BYTES) {
  const input = clean(value, maxBytes * 2);
  if (!input) return '';
  if (/^\/(?:assets|Portfolio)\/[a-z0-9._/ ()%+&-]+$/i.test(input) && !input.includes('..')) return input;
  const match = input.match(/^data:(image\/(?:jpeg|png|webp));base64,([a-z0-9+/=\s]+)$/i);
  if (!match) return '';
  const base64 = match[2].replace(/\s/g, '');
  const byteLength = Math.floor((base64.length * 3) / 4) - (base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0);
  if (byteLength > maxBytes) return '';
  return `data:${match[1].toLowerCase()};base64,${base64}`;
}

function safePortfolioUrl(value) {
  const input = clean(value, 1000);
  if (!input) return '';
  if (/^https?:\/\//i.test(input)) {
    try {
      const url = new URL(input);
      return ['http:', 'https:'].includes(url.protocol) ? url.toString() : '';
    } catch { return ''; }
  }
  return safePortfolioMedia(input, MAX_IMAGE_BYTES);
}

function safeResumeValue(value) {
  const input = clean(value, 6 * 1024 * 1024);
  if (!input) return '';
  if (/^https?:\/\//i.test(input)) return safePortfolioUrl(input);
  const match = input.match(/^data:application\/pdf;base64,([a-z0-9+/=\s]+)$/i);
  if (!match) return '';
  const base64 = match[1].replace(/\s/g, '');
  const byteLength = Math.floor((base64.length * 3) / 4) - (base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0);
  return byteLength <= 4 * 1024 * 1024 ? `data:application/pdf;base64,${base64}` : '';
}

function listValue(value, limit = 12) {
  const items = Array.isArray(value) ? value : String(value || '').split(',');
  return items.map(item => clean(item, 100)).filter(Boolean).slice(0, limit);
}

function normalisePortfolioList(items, type) {
  return (Array.isArray(items) ? items : []).slice(0, 200).map((item, index) => {
    const source = item && typeof item === 'object' ? item : {};
    const base = {
      id: clean(source.id, 120) || genId(`portfolio_${type}`),
      visible: source.visible !== false,
      order: Number.isFinite(Number(source.order)) ? Number(source.order) : index,
    };
    if (type === 'skills') return { ...base, name: clean(source.name, 120), category: clean(source.category, 120), level: clean(source.level, 80) };
    if (type === 'projects') {
      const images = listValue(source.images, 8).map(safePortfolioMedia).filter(Boolean);
      const image = safePortfolioMedia(source.image) || images[0] || '';
      return { ...base, title: clean(source.title, 160), description: clean(source.description, 1200), category: clean(source.category, 120), image, images: [...new Set([image, ...images].filter(Boolean))].slice(0, 8), position: clean(source.position, 40) || '50% 50%', technologies: listValue(source.technologies), githubUrl: safePortfolioUrl(source.githubUrl), liveUrl: safePortfolioUrl(source.liveUrl), featured: source.featured === true, featuredOrder: Number.isFinite(Number(source.featuredOrder)) ? Number(source.featuredOrder) : 999 };
    }
    if (type === 'experience') return { ...base, company: clean(source.company, 160), title: clean(source.title, 160), startDate: clean(source.startDate, 40), endDate: clean(source.endDate, 40), description: clean(source.description, 1200) };
    if (type === 'education') return { ...base, institution: clean(source.institution, 160), degree: clean(source.degree, 160), specialization: clean(source.specialization, 160), startDate: clean(source.startDate, 40), endDate: clean(source.endDate, 40), description: clean(source.description, 1200) };
    return { ...base, title: clean(source.title, 160), issuer: clean(source.issuer, 160), issueDate: clean(source.issueDate, 40), description: clean(source.description, 800), credentialUrl: safePortfolioUrl(source.credentialUrl), image: safePortfolioMedia(source.image) };
  });
}

function normalisePortfolio(input = {}) {
  const source = input && typeof input === 'object' ? input : {};
  const profile = source.profile && typeof source.profile === 'object' ? source.profile : {};
  const social = profile.social && typeof profile.social === 'object' ? profile.social : {};
  const sections = (Array.isArray(source.sections) ? source.sections : []).slice(0, 20).map((section, index) => ({
    key: clean(section?.key, 60) || `section-${index + 1}`,
    label: clean(section?.label, 120),
    heading: clean(section?.heading, 200),
    description: clean(section?.description, 800),
    visible: section?.visible !== false,
    order: Number.isFinite(Number(section?.order)) ? Number(section.order) : index,
  }));
  const resume = source.resume && typeof source.resume === 'object' ? source.resume : {};
  return {
    version: 1,
    profile: {
      fullName: clean(profile.fullName, 160),
      professionalTitle: clean(profile.professionalTitle, 200),
      introduction: clean(profile.introduction, 500),
      about: clean(profile.about, 1600),
      profileImage: safePortfolioMedia(profile.profileImage),
      email: clean(profile.email, 160),
      phone: clean(profile.phone, 80),
      location: clean(profile.location, 240),
      social: { instagram: safePortfolioUrl(social.instagram), facebook: safePortfolioUrl(social.facebook), github: safePortfolioUrl(social.github), linkedin: safePortfolioUrl(social.linkedin) },
    },
    skills: normalisePortfolioList(source.skills, 'skills'),
    projects: normalisePortfolioList(source.projects, 'projects'),
    experience: normalisePortfolioList(source.experience, 'experience'),
    education: normalisePortfolioList(source.education, 'education'),
    certifications: normalisePortfolioList(source.certifications, 'certifications'),
    sections,
    resume: { fileName: clean(resume.fileName, 200), url: safeResumeValue(resume.url) },
  };
}

// Older database installs have only the `image` column. To keep those installs
// compatible, a painting with multiple images stores a JSON array in that
// column; the API exposes it as `image` (cover image) plus `images` (gallery).
function storedPaintingImages(value) {
  if (Array.isArray(value)) return value.filter(Boolean).map(String);
  const text = String(value ?? '').trim();
  if (!text) return [];
  if (text.startsWith('[')) {
    try {
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed)) return parsed.filter(Boolean).map(String);
    } catch { /* keep the value as a normal single image */ }
  }
  if (text.startsWith('{')) {
    try {
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed.images)) return parsed.images.filter(Boolean).map(String);
    } catch { /* keep the value as a normal single image */ }
  }
  return [text];
}

function storedPaintingThumbs(value) {
  const text = String(value ?? '').trim();
  if (text.startsWith('{')) {
    try {
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed.thumbs) && parsed.thumbs.length) return parsed.thumbs.filter(Boolean).map(String);
    } catch { /* use full images as the fallback */ }
  }
  return storedPaintingImages(value);
}

function storedPaintingSoldOut(value) {
  const text = String(value ?? '').trim();
  if (!text.startsWith('{')) return false;
  try { return Boolean(JSON.parse(text).soldOut); } catch { return false; }
}

function inputPaintingImages(input = {}, existing = {}) {
  let raw = input.images;
  if (typeof raw === 'string') {
    try { raw = JSON.parse(raw); } catch { raw = [raw]; }
  }
  if (!Array.isArray(raw) || !raw.length) raw = input.image ? [input.image] : [];

  let images = raw.map(safeImage).filter(Boolean).slice(0, MAX_GALLERY_IMAGES);
  if (!images.length && existing.image) {
    images = storedPaintingImages(existing.image)
      .map((image) => safeImage(image) || image)
      .filter(Boolean)
      .slice(0, MAX_GALLERY_IMAGES);
  }
  return images;
}

function storedPaintingImageValue(images, fallback = '/assets/portfolio-artwork.webp', soldOut = false, thumbs = []) {
  if (!images.length) return fallback;
  const safeThumbs = Array.isArray(thumbs) && thumbs.length === images.length ? thumbs : [];
  return images.length === 1 && !soldOut && !safeThumbs.length
    ? images[0]
    : JSON.stringify({ images, ...(safeThumbs.length ? { thumbs: safeThumbs } : {}), soldOut: Boolean(soldOut) });
}

function publicPainting(row, { thumbnailsOnly = false } = {}) {
  const images = storedPaintingImages(row.image);
  const thumbs = storedPaintingThumbs(row.image);
  const visibleImages = thumbnailsOnly ? thumbs : images;
  return {
    ...row,
    image: visibleImages[0] || '/assets/portfolio-artwork.webp',
    images: visibleImages,
    soldOut: row.sold_out !== undefined ? Boolean(row.sold_out) : storedPaintingSoldOut(row.image),
    artistName: row.profiles?.name || row.artistName || 'Studio Artist',
  };
}

function safeQuantity(value) {
  const quantity = Number(value);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_CART_QUANTITY) return null;
  return quantity;
}

function parseCookies(header = '') {
  return Object.fromEntries(header.split(';').map(part => {
    const index = part.indexOf('=');
    if (index < 0) return ['', ''];
    const rawValue = part.slice(index + 1).trim();
    try { return [part.slice(0, index).trim(), decodeURIComponent(rawValue)]; }
    catch { return [part.slice(0, index).trim(), rawValue]; }
  }).filter(([key]) => key));
}

function cookieHeader(name, value, maxAge) {
  const parts = [`${name}=${encodeURIComponent(value)}`, 'Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${maxAge}`];
  if (IS_PRODUCTION) parts.push('Secure');
  return parts.join('; ');
}

function setAuthCookies(res, session) {
  res.setHeader('Set-Cookie', [
    cookieHeader(ACCESS_COOKIE, session.access_token, Math.max(60, session.expires_in || 3600)),
    cookieHeader(REFRESH_COOKIE, session.refresh_token, 60 * 60 * 24 * 30),
  ]);
}

function clearAuthCookies(res) {
  res.setHeader('Set-Cookie', [cookieHeader(ACCESS_COOKIE, '', 0), cookieHeader(REFRESH_COOKIE, '', 0)]);
}

function rateLimit({ windowMs, max, message }) {
  const buckets = new Map();
  let lastCleanup = Date.now();
  return (req, res, next) => {
    const now = Date.now();
    if (now - lastCleanup > windowMs) {
      for (const [key, bucket] of buckets) if (now - bucket.startedAt > windowMs) buckets.delete(key);
      lastCleanup = now;
    }
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    const bucket = buckets.get(key);
    if (!bucket || now - bucket.startedAt > windowMs) {
      buckets.set(key, { startedAt: now, count: 1 });
      return next();
    }
    bucket.count += 1;
    if (bucket.count > max) {
      res.setHeader('Retry-After', Math.ceil((windowMs - (now - bucket.startedAt)) / 1000));
      return res.status(429).json({ error: message });
    }
    next();
  };
}

function requestOrigin(req) {
  const requestOrigin = req.get('origin');
  if (requestOrigin && allowedOrigins.includes(requestOrigin)) return requestOrigin;
  return allowedOrigins.find(value => /^https:\/\//.test(value)) || `${req.protocol}://${req.get('host')}`;
}

function sessionFromRequest(req) {
  const cookies = parseCookies(req.headers.cookie);
  const header = req.headers.authorization || '';
  return {
    accessToken: header.startsWith('Bearer ') ? header.slice(7) : (cookies[ACCESS_COOKIE] || ''),
    refreshToken: clean(req.body?.refreshToken || cookies[REFRESH_COOKIE], 2048),
  };
}

function authResponse(session, user) {
  return {
    expiresAt: session?.expires_at,
    user,
  };
}

function normalisePainting(input, existing = {}) {
  const soldOut = input.soldOut !== undefined
    ? ['true', '1', true, 1].includes(input.soldOut)
    : storedPaintingSoldOut(existing.image);
  const images = input.images !== undefined || input.image !== undefined
    ? inputPaintingImages(input, existing)
    : storedPaintingImages(existing.image);
  const thumbs = Array.isArray(input.thumbnails)
    ? input.thumbnails.map(safeImage).filter(Boolean).slice(0, MAX_GALLERY_IMAGES)
    : storedPaintingThumbs(existing.image);
  const painting = {
    id: existing.id || genId('art'),
    title: input.title === undefined ? (existing.title || '') : clean(input.title, 120),
    description: input.description === undefined ? (existing.description || '') : clean(input.description, 1000),
    size: input.size === undefined ? (existing.size || '') : clean(input.size, 80),
    medium: input.medium === undefined ? (existing.medium || '') : clean(input.medium, 80),
    price: input.price === undefined ? Math.max(0, Number(existing.price) || 0) : Math.max(0, Number(input.price) || 0),
    image: storedPaintingImageValue(images, existing.image || '/assets/portfolio-artwork.webp', soldOut, thumbs),
    position: input.position === undefined ? (existing.position || '50% 50%') : (clean(input.position, 40) || existing.position || '50% 50%'),
    category: input.category === undefined ? (existing.category || 'Canvas painting') : (clean(input.category, 80) || existing.category || 'Canvas painting'),
  };

  // artist_id was added after the first production schema. Only send it when
  // the caller or an existing row actually provides one, so older databases
  // can still create and edit studio paintings until the migration is run.
  const artistId = input.artist_id || existing.artist_id;
  if (artistId) painting.artist_id = artistId;

  return painting;
}

function reportDatabaseError(context, error) {
  if (!error) return;
  console.error(`[database] ${context}`, {
    message: error.message,
    code: error.code,
    details: error.details,
    hint: error.hint,
  });
}

function publicUser(profile) {
  return { id: profile.id, name: profile.name, email: profile.email, role: profile.role, status: profile.status };
}

async function profileForAuthUser(user) {
  const { data: profile } = await supabaseAdmin
    .from('profiles')
    .select('id, name, role, status')
    .eq('id', user.id)
    .single();

  return publicUser({
    id: user.id,
    email: user.email,
    name: profile?.name || user.user_metadata?.name || '',
    role: profile?.role || 'customer',
    status: profile?.status || 'active',
  });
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
if (IS_PRODUCTION) app.set('trust proxy', 1);
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Content-Security-Policy', [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'self'",
    "form-action 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data: https:",
    "connect-src 'self' https://*.supabase.co",
  ].join('; '));
  if (IS_PRODUCTION) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
});
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error('Origin not allowed by CORS'));
  },
  credentials: true,
}));
app.use(express.json({ limit: '12mb' }));
app.use(express.static(PUBLIC_DIR, {
  extensions: ['html'],
  setHeaders(res, filePath) {
    if (/\.(?:avif|webp|png|jpe?g|gif|svg|ico)$/i.test(filePath)) {
      res.setHeader('Cache-Control', 'public, max-age=604800, stale-while-revalidate=86400');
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
  const { accessToken: token } = sessionFromRequest(req);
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
app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, max: 20, message: 'Too many authentication attempts. Please try again later.' }));
const enquiryRateLimit = rateLimit({ windowMs: 10 * 60 * 1000, max: 10, message: 'Too many enquiries from this address. Please try again later.' });

// ── Public API Routes ───────────────────────────────────────

// Config
app.get('/api/config', (_req, res) => {
  res.json({ phone: '919619955782', displayPhone: '96199 55782', alternatePhone: '92268 28756' });
});

// Public portfolio — published content only. The checked-in portfolio keeps
// the public site useful before the first CMS publish or if the database is
// temporarily unavailable.
app.get('/api/portfolio', async (_req, res) => {
  let data = null;
  let error = null;
  try {
    ({ data, error } = await withTimeout(supabaseAdmin
      .from('portfolio_content')
      .select('published, published_at, updated_at')
      .eq('id', PORTFOLIO_ID)
      .maybeSingle()));
  } catch (requestError) { error = requestError; }
  if (error) reportDatabaseError('loading public portfolio', error);
  const portfolio = data?.published && Object.keys(data.published).length
    ? normalisePortfolio(data.published)
    : normalisePortfolio(DEFAULT_PORTFOLIO);
  res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
  res.json({ portfolio, publishedAt: data?.published_at || null, updatedAt: data?.updated_at || null });
});

// Portfolio CMS — administrators edit a draft, then explicitly publish it.
app.get('/api/admin/portfolio', requireAdmin, async (_req, res) => {
  const { data, error } = await supabaseAdmin
    .from('portfolio_content')
    .select('draft, published, updated_at, published_at')
    .eq('id', PORTFOLIO_ID)
    .maybeSingle();
  if (error) reportDatabaseError('loading admin portfolio', error);
  res.json({
    draft: normalisePortfolio(data?.draft && Object.keys(data.draft).length ? data.draft : DEFAULT_PORTFOLIO),
    published: normalisePortfolio(data?.published && Object.keys(data.published).length ? data.published : DEFAULT_PORTFOLIO),
    updatedAt: data?.updated_at || null,
    publishedAt: data?.published_at || null,
  });
});

app.put('/api/admin/portfolio', requireAdmin, async (req, res) => {
  const draft = normalisePortfolio(req.body?.draft || req.body);
  const { data: existing } = await supabaseAdmin
    .from('portfolio_content')
    .select('published, published_at')
    .eq('id', PORTFOLIO_ID)
    .maybeSingle();
  const payload = {
    id: PORTFOLIO_ID,
    draft,
    published: existing?.published && Object.keys(existing.published).length ? existing.published : normalisePortfolio(DEFAULT_PORTFOLIO),
    published_at: existing?.published_at || null,
    updated_by: req.user.id,
    updated_at: new Date().toISOString(),
  };
  const { error } = await supabaseAdmin.from('portfolio_content').upsert(payload, { onConflict: 'id' });
  if (error) {
    reportDatabaseError('saving portfolio draft', error);
    return res.status(500).json({ error: 'Could not save the portfolio draft. Run the portfolio database migration first.' });
  }
  await logAudit(req.user.id, 'Saved portfolio draft', PORTFOLIO_ID);
  res.json({ draft, published: normalisePortfolio(payload.published), updatedAt: payload.updated_at, publishedAt: payload.published_at });
});

app.post('/api/admin/portfolio/publish', requireAdmin, async (req, res) => {
  const { data: existing, error: readError } = await supabaseAdmin
    .from('portfolio_content')
    .select('draft, published')
    .eq('id', PORTFOLIO_ID)
    .maybeSingle();
  if (readError) reportDatabaseError('loading portfolio before publish', readError);
  const draft = normalisePortfolio(existing?.draft && Object.keys(existing.draft).length ? existing.draft : DEFAULT_PORTFOLIO);
  const publishedAt = new Date().toISOString();
  const { error } = await supabaseAdmin.from('portfolio_content').upsert({
    id: PORTFOLIO_ID,
    draft,
    published: draft,
    published_at: publishedAt,
    updated_by: req.user.id,
    updated_at: publishedAt,
  }, { onConflict: 'id' });
  if (error) {
    reportDatabaseError('publishing portfolio', error);
    return res.status(500).json({ error: 'Could not publish the portfolio. Run the portfolio database migration first.' });
  }
  await logAudit(req.user.id, 'Published portfolio updates', PORTFOLIO_ID);
  res.json({ portfolio: draft, publishedAt });
});

// Paintings — list all
app.get('/api/paintings', async (_req, res) => {
  let { data, error } = await supabaseAdmin
    .from('paintings')
    .select('*, profiles(name)')
    .order('created_at', { ascending: true });

  // The artist relationship is optional for older installations. Keep the
  // public shop usable if that relationship has not been migrated yet.
  if (error) {
    reportDatabaseError('loading paintings with artist relation', error);
    const fallback = await supabaseAdmin
      .from('paintings')
      .select('*')
      .order('created_at', { ascending: true });
    data = fallback.data;
    error = fallback.error;
  }

  if (error) {
    reportDatabaseError('loading paintings', error);
    return res.status(500).json({ error: 'Could not load paintings.' });
  }
  
  const mapped = data.map(row => publicPainting(row, { thumbnailsOnly: true }));
  res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
  res.json(mapped);
});

// Paintings — single by id
app.get('/api/paintings/:id', async (req, res) => {
  let { data, error } = await supabaseAdmin
    .from('paintings')
    .select('*, profiles(name)')
    .eq('id', req.params.id)
    .single();

  if (error) {
    reportDatabaseError('loading painting with artist relation', error);
    const fallback = await supabaseAdmin
      .from('paintings')
      .select('*')
      .eq('id', req.params.id)
      .single();
    data = fallback.data;
    error = fallback.error;
  }

  if (error || !data) return res.status(404).json({ error: 'Painting not found.' });
  res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
  res.json(publicPainting(data));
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
  const id = clean(req.body.id, 120);
  const quantity = safeQuantity(req.body.quantity ?? 1);
  if (!id) return res.status(400).json({ error: 'Painting ID is required.' });
  if (!quantity) return res.status(400).json({ error: `Quantity must be a whole number from 1 to ${MAX_CART_QUANTITY}.` });
  const { data: painting } = await supabaseAdmin.from('paintings').select('image').eq('id', id).single();
  if (!painting) return res.status(404).json({ error: 'Painting not found.' });
  if (storedPaintingSoldOut(painting.image)) return res.status(409).json({ error: 'This painting is sold out.' });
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
  const localCart = Array.isArray(req.body.cart) ? req.body.cart.slice(0, MAX_CART_ITEMS) : [];
  const { data: paintings } = await supabaseAdmin.from('paintings').select('id,image');
  const validIds = new Set((paintings || []).filter(painting => !storedPaintingSoldOut(painting.image)).map(painting => painting.id));
  const safeItems = localCart.map(item => ({
    user_id: req.user.id,
    painting_id: clean(item?.id, 120),
    quantity: safeQuantity(item?.quantity ?? 1),
  })).filter(item => item.painting_id && validIds.has(item.painting_id) && item.quantity);
  if (safeItems.length) {
    const { error } = await supabaseAdmin.from('cart_items').upsert(safeItems, { onConflict: 'user_id, painting_id' });
    if (error) return res.status(400).json({ error: 'Could not sync cart.' });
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

  const { data, error } = await supabaseClient.auth.signUp({
    email,
    password,
    options: {
      data: { name, role: applyAsArtist ? 'artist' : 'customer' },
      emailRedirectTo: `${requestOrigin(req)}/`,
    },
  });

  if (error) {
    if (error.message?.includes('already been registered') || error.message?.includes('already exists') || error.status === 422) {
      return res.status(409).json({ error: 'An account already exists for this email. Please sign in instead.' });
    }
    return res.status(400).json({ error: error.message || 'Could not create account.' });
  }

  if (!data.session) {
    return res.status(202).json({ requiresEmailConfirmation: true, message: 'Account created. Check your email to confirm your address before signing in.' });
  }
  setAuthCookies(res, data.session);
  const user = await profileForAuthUser({ ...data.user, email });
  res.status(201).json(authResponse(data.session, user));
});

app.post('/api/auth/login', async (req, res) => {
  const email = clean(req.body.email, 160).toLowerCase();
  const password = String(req.body.password || '');

  const { data, error } = await supabaseAdmin.auth.signInWithPassword({ email, password });

  if (error) {
    return res.status(401).json({ error: 'Email or password is incorrect.' });
  }

  const user = await profileForAuthUser({ ...data.user, email });
  setAuthCookies(res, data.session);
  res.json(authResponse(data.session, user));
});

app.post('/api/auth/refresh', async (req, res) => {
  const { refreshToken } = sessionFromRequest(req);
  if (!refreshToken) return res.status(400).json({ error: 'Refresh token is required.' });

  const { data, error } = await supabaseClient.auth.refreshSession({ refresh_token: refreshToken });
  if (error || !data.session || !data.user) {
    return res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
  }

  const user = await profileForAuthUser(data.user);
  setAuthCookies(res, data.session);
  res.json(authResponse(data.session, user));
});

app.post('/api/auth/session', async (req, res) => {
  const accessToken = clean(req.body.accessToken, 4096);
  const refreshToken = clean(req.body.refreshToken, 2048);
  if (!accessToken || !refreshToken) return res.status(400).json({ error: 'OAuth session is incomplete.' });
  const { data: { user }, error } = await supabaseAdmin.auth.getUser(accessToken);
  if (error || !user) return res.status(401).json({ error: 'Could not validate OAuth session.' });
  setAuthCookies(res, { access_token: accessToken, refresh_token: refreshToken, expires_in: 3600 });
  res.json(authResponse({ expires_at: undefined }, await profileForAuthUser(user)));
});

app.post('/api/auth/logout', (_req, res) => {
  clearAuthCookies(res);
  res.status(204).end();
});

app.get('/api/auth/oauth/:provider', async (req, res) => {
  const provider = clean(req.params.provider, 30).toLowerCase();
  if (provider !== 'google') return res.status(400).json({ error: 'This sign-in provider is not enabled.' });

  const origin = requestOrigin(req);
  const { data, error } = await supabaseOAuthClient.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: `${origin}/`,
      queryParams: { access_type: 'offline', prompt: 'select_account' },
    },
  });

  if (error || !data.url) return res.status(503).json({ error: 'Google sign-in is not configured yet.' });
  res.json({ url: data.url });
});

app.get('/api/auth/me', (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'Not signed in.' });
  res.json({ user: publicUser(req.user) });
});

// ── Enquiry Routes ──────────────────────────────────────────

app.post('/api/enquiries', enquiryRateLimit, async (req, res) => {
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
  const items = Array.isArray(req.body.items) ? req.body.items.slice(0, MAX_CART_ITEMS) : [];

  const { data: paintings } = await supabaseAdmin.from('paintings').select('*');
  const safeItems = items.map((item) => {
    const painting = paintings?.find((p) => p.id === item.id);
    return painting && !storedPaintingSoldOut(painting.image) ? {
      id: painting.id,
      title: painting.title,
      price: painting.price,
      quantity: safeQuantity(item.quantity),
    } : null;
  }).filter(item => item && item.quantity);

  if (!safeItems.length) return res.status(400).json({ error: 'Your cart is empty.' });

  const order = {
    id: genId('ord'),
    user_id: req.user.id,
    items: safeItems,
    total: safeItems.reduce((sum, item) => sum + item.price * item.quantity, 0),
    status: 'Pending confirmation',
    created_at: new Date().toISOString(),
  };

  // This flow records a WhatsApp order request; it does not confirm payment.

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

const ADMIN_ENQUIRY_TABLES = [
  { name: 'enquiry_painting_classes', service: 'Painting classes' },
  { name: 'enquiry_custom_portraits', service: 'Custom portrait' },
  { name: 'enquiry_wall_murals', service: 'Wall mural' },
  { name: 'enquiry_idol_paintings', service: 'Idol painting' },
  { name: 'enquiry_mehendi_bookings', service: 'Mehendi booking' },
  { name: 'enquiry_custom_paintings', service: 'Custom painting' },
];

// Keep the first dashboard response small: the full enquiry endpoint includes
// optional reference images and the users endpoint loads every auth user.
app.get('/api/admin/overview', requireAdmin, async (_req, res) => {
  const recentQueries = ADMIN_ENQUIRY_TABLES.map(({ name, service }) =>
    supabaseAdmin
      .from(name)
      .select('id, name, phone, status, created_at', { count: 'exact' })
      .order('created_at', { ascending: false })
      .then(result => ({ ...result, service }))
  );

  const [recentResults, orderResult, orderTotals, userCount, paintingCount] = await Promise.all([
    Promise.all(recentQueries),
    supabaseAdmin
      .from('orders')
      .select('id, items, total, status, created_at', { count: 'exact' })
      .order('created_at', { ascending: false })
      .limit(6),
    supabaseAdmin.from('orders').select('total'),
    supabaseAdmin.from('profiles').select('id', { count: 'exact', head: true }),
    supabaseAdmin.from('paintings').select('id', { count: 'exact', head: true }),
  ]);

  const firstError = [
    ...recentResults,
    orderResult,
    orderTotals,
    userCount,
    paintingCount,
  ].find(result => result.error)?.error;
  if (firstError) {
    reportDatabaseError('loading admin overview', firstError);
    return res.status(500).json({ error: 'Could not load the admin overview.' });
  }

  const allEnquiries = recentResults
    .flatMap(({ data, service }) => (data || []).map(row => ({ ...row, service })));
  const recentEnquiries = [...allEnquiries]
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .slice(0, 6);
  const orderRows = orderResult.data || [];

  res.json({
    newEnquiries: allEnquiries.filter(enquiry => enquiry.status === 'New').length,
    totalEnquiries: recentResults.reduce((sum, result) => sum + (result.count || 0), 0),
    paintingsCount: paintingCount.count || 0,
    usersCount: userCount.count || 0,
    ordersCount: orderResult.count || 0,
    orderValue: (orderTotals.data || []).reduce((sum, order) => sum + (Number(order.total) || 0), 0),
    recentEnquiries: toCamelCaseList(recentEnquiries),
    recentOrders: toCamelCaseList(orderRows),
  });
});

app.get('/api/admin/enquiries', requireAdmin, async (_req, res) => {
  const results = await Promise.all(ADMIN_ENQUIRY_TABLES.map(async ({ name, service }) => {
    const { data } = await supabaseAdmin.from(name).select('*');
    return (data || []).map(d => {
      const { id, user_id, name: personName, phone, email, status, created_at, reference_image, photos, ...details } = d;
      // Reference images are not rendered in the list and may be large
      // base64 values, so exclude them from the admin response.
      void reference_image;
      void photos;
      return { id, user_id, name: personName, phone, email, status, created_at, service, details };
    });
  }));
  const allEnquiries = results.flat();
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
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) return res.status(500).json({ error: 'Could not load audit logs.' });
  res.json(data);
});

// Admin Paintings
app.post('/api/admin/paintings', requireAdmin, async (req, res) => {
  const painting = normalisePainting(req.body);
  if (!painting.title) return res.status(400).json({ error: 'Painting title is required.' });

  painting.created_at = new Date().toISOString();

  const { error } = await supabaseAdmin.from('paintings').insert(painting);
  if (error) {
    reportDatabaseError('adding painting', error);
    return res.status(500).json({ error: 'Could not save painting.' });
  }
  await logAudit(req.user.id, `Added painting "${painting.title}"`, painting.id);
  res.status(201).json(publicPainting(painting));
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

  res.json(publicPainting(updated));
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
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'The request is too large. Please use a smaller image.' });
  }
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
