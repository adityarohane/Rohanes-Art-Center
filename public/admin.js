/**
 * Rohane's Art Center — Studio Admin Dashboard
 * Standalone JS for /admin page
 */

// ── State ───────────────────────────────────────────────────
const S = {
  token:   localStorage.getItem('rac-token') || '',
  refreshToken: localStorage.getItem('rac-refresh-token') || '',
  user:    null,
  tab:     'overview',
  paintings: [],
  paintingsLoaded: false,
  portfolio: null,
  enqFilter: 'all',
  cache: Object.create(null),
};

// ── Utilities ────────────────────────────────────────────────
const $  = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const currency = v =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(v);

const dateMed = v =>
  new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(new Date(v));

const dateLong = v =>
  new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(v));

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[c])
  );
}

function paintingImages(painting) {
  const images = Array.isArray(painting?.images) && painting.images.length
    ? painting.images
    : [painting?.image];
  return [...new Set(images.filter(Boolean))];
}

function mediumGroup(medium = '') {
  const value = String(medium).toLowerCase().replace(/\s+/g, ' ').trim();
  if (value.includes('watercolour') || value.includes('watercolor') || value.includes('water colour')) return 'Watercolour';
  if (value.includes('acrylic')) return 'Acrylic';
  if (value.includes('oil')) return 'Oil';
  if (value.includes('pastel')) return 'Soft pastel';
  return String(medium).trim();
}

function sortPaintings(paintings = []) {
  const mediumOrder = { Acrylic: 1, Watercolour: 2, Oil: 3, 'Soft pastel': 4 };
  return [...paintings].sort((a, b) => {
    const soldOrder = Number(Boolean(a.soldOut)) - Number(Boolean(b.soldOut));
    if (soldOrder) return soldOrder;
    const aMedium = mediumGroup(a.medium);
    const bMedium = mediumGroup(b.medium);
    const mediumOrderDiff = (mediumOrder[aMedium] || 99) - (mediumOrder[bMedium] || 99);
    if (mediumOrderDiff) return mediumOrderDiff;
    return String(a.title || '').localeCompare(String(b.title || ''), undefined, { numeric: true, sensitivity: 'base' });
  });
}

let toastTimer;
function toast(msg, isErr = false) {
  const el = $('#admin-toast');
  el.textContent = msg;
  el.classList.toggle('err', isErr);
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3600);
}

let refreshPromise = null;

async function refreshAuthSession() {
  if (refreshPromise) return refreshPromise;
  refreshPromise = fetch('/api/auth/refresh', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify(S.refreshToken ? { refreshToken: S.refreshToken } : {})
  }).then(async response => {
    let data = {};
    try { data = await response.json(); } catch {}
    if (!response.ok || !data.user) throw new Error('Session refresh failed.');
    S.token = '';
    S.refreshToken = '';
    S.user = data.user;
    localStorage.removeItem('rac-token');
    localStorage.removeItem('rac-refresh-token');
    return true;
  }).catch(() => false).finally(() => { refreshPromise = null; });
  return refreshPromise;
}

async function api(path, opts = {}, canRefresh = true) {
  const headers = { ...(opts.body ? { 'Content-Type': 'application/json' } : {}), ...(opts.headers || {}) };
  if (S.token) headers.Authorization = `Bearer ${S.token}`;
  const res = await fetch(path, { ...opts, headers, credentials: 'same-origin' });
  let data = {};
  try { data = await res.json(); } catch {}
  if (!res.ok && res.status === 401 && canRefresh && path !== '/api/auth/refresh' && await refreshAuthSession()) {
    return api(path, opts, false);
  }
  if (!res.ok) {
    const message = data.error || (res.status === 413
      ? 'The image upload is too large. Please choose fewer or smaller images.'
      : 'Something went wrong.');
    throw new Error(message);
  }
  return data;
}

function cachedApi(key, path) {
  if (S.cache[key]) return S.cache[key];
  S.cache[key] = api(path).catch(error => {
    delete S.cache[key];
    throw error;
  });
  return S.cache[key];
}

function invalidateCache(...keys) {
  keys.forEach(key => { delete S.cache[key]; });
}

function blobFromCanvas(canvas, type, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Could not process image.')), type, quality);
  });
}

async function readDataUrl(file) {
  if (!file || !file.type.startsWith('image/')) throw new Error('Please choose a valid image file.');
  if (file.size > 12 * 1024 * 1024) throw new Error('Image is too large. Please choose an image under 12 MB.');

  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Could not read image file.'));
      img.src = objectUrl;
    });

    const maxSide = 1600;
    const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);

    let blob = await blobFromCanvas(canvas, 'image/jpeg', .82);
    if (blob.size > 900 * 1024) blob = await blobFromCanvas(canvas, 'image/jpeg', .68);
    if (blob.size > 900 * 1024) {
      const shrink = document.createElement('canvas');
      const shrinkScale = 1100 / Math.max(canvas.width, canvas.height);
      shrink.width = Math.max(1, Math.round(canvas.width * shrinkScale));
      shrink.height = Math.max(1, Math.round(canvas.height * shrinkScale));
      shrink.getContext('2d').drawImage(canvas, 0, 0, shrink.width, shrink.height);
      blob = await blobFromCanvas(shrink, 'image/jpeg', .68);
    }
    if (blob.size > 1024 * 1024) throw new Error('Image could not be compressed below 1 MB. Please choose a smaller image.');

    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Could not prepare image upload.'));
      reader.readAsDataURL(blob);
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function badgeClass(value) {
  const map = {
    new: 'b-new', contacted: 'b-contacted', closed: 'b-closed',
    active: 'b-active', pending: 'b-pending', rejected: 'b-rejected',
    admin: 'b-admin', artist: 'b-artist', customer: 'b-customer',
    'payment received': 'b-paymentreceived', refunded: 'b-refunded',
  };
  return map[(value || '').toLowerCase()] || 'b-pending';
}

function avatar(name, size = 32, bg = 'var(--coral)') {
  const letter = esc((name || '?')[0].toUpperCase());
  return `<div style="width:${size}px;height:${size}px;border-radius:50%;background:${bg};display:flex;align-items:center;justify-content:center;color:white;font-weight:800;font-size:${Math.round(size*0.4)}px;flex-shrink:0">${letter}</div>`;
}

// ── Auth ─────────────────────────────────────────────────────
async function checkAuth() {
  try {
    if (S.token && S.refreshToken) {
      try {
        await api('/api/auth/session', {
          method: 'POST',
          body: JSON.stringify({ accessToken: S.token, refreshToken: S.refreshToken }),
        }, false);
        S.token = '';
        S.refreshToken = '';
        localStorage.removeItem('rac-token');
        localStorage.removeItem('rac-refresh-token');
      } catch { /* the cookie/refresh path below handles expired legacy sessions */ }
    }
    let user;
    try {
      ({ user } = await api('/api/auth/me', {}, false));
    } catch {
      if (!(await refreshAuthSession())) { redirectHome(); return false; }
      ({ user } = await api('/api/auth/me', {}, false));
    }
    if (!user || user.role !== 'admin') { redirectHome(); return false; }
    S.user = user;
    const name = user.name || 'Admin';
    $('#sb-avatar').textContent = (name[0] || 'A').toUpperCase();
    $('#sb-name').textContent   = name;
    return true;
  } catch {
    redirectHome();
    return false;
  }
}

function redirectHome() {
  fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin', keepalive: true }).catch(() => {});
  localStorage.removeItem('rac-token');
  localStorage.removeItem('rac-refresh-token');
  window.location.href = '/';
}

// ── Navigation ────────────────────────────────────────────────
const TAB_LABELS = {
  overview:  'Overview',
  paintings: 'Canvas Paintings',
  portfolio: 'Portfolio',
  enquiries: 'Enquiries',
  orders:    'Orders',
  users:     'All Users',
  artists:   'Pending Artists',
  audit:     'Audit Log',
};

function setTab(tab) {
  S.tab = tab;
  $$('.sidebar-link').forEach(btn => btn.classList.toggle('active', btn.dataset.tab === tab));
  $('#topbar-page').textContent = TAB_LABELS[tab] || tab;
  // Close mobile sidebar
  $('#admin-sidebar').classList.remove('open');
  $('#sb-overlay').classList.remove('show');
  renderTab();
}

async function renderTab() {
  $('#admin-content').innerHTML = `<div class="loading"><span class="loading-spinner" aria-hidden="true"></span><span>Loading…</span></div>`;
  try {
    switch (S.tab) {
      case 'overview':  await renderOverview();  break;
      case 'paintings': await renderPaintings(); break;
      case 'portfolio': await renderPortfolio(); break;
      case 'enquiries': await renderEnquiries(); break;
      case 'orders':    await renderOrders();    break;
      case 'users':     await renderUsers();     break;
      case 'artists':   await renderArtists();   break;
      case 'audit':     await renderAudit();     break;
    }
  } catch (err) {
    $('#admin-content').innerHTML = `<div class="empty">⚠ Failed to load: ${esc(err.message)}</div>`;
  }
}

// ══════════════════════════════════════════════════════════════
// OVERVIEW
// ══════════════════════════════════════════════════════════════

async function renderOverview() {
  const overview = await cachedApi('overview', '/api/admin/overview');
  const newEnq = overview.newEnquiries || 0;
  const orderValue = overview.orderValue || 0;
  const recentEnq = overview.recentEnquiries || [];
  const recentOrders = overview.recentOrders || [];

  // Update sidebar badges
  if (newEnq > 0) {
    const badge = $('#enq-badge');
    badge.textContent = newEnq;
    badge.style.display = '';
  }

  $('#admin-content').innerHTML = `
    <div class="sec-head">
      <div>
        <h2>Good to see you, ${esc(S.user?.name?.split(' ')[0] || 'Admin')}. 👋</h2>
        <p>Here's what's happening at Rohane's Art Center right now.</p>
      </div>
    </div>

    <div class="stat-grid">
      <div class="stat-card sc-coral">
        <div class="stat-icon-bg">✉</div>
        <div class="stat-label">New enquiries</div>
        <div class="stat-val">${newEnq}</div>
        <div class="stat-sub">${overview.totalEnquiries || 0} total across all services</div>
      </div>
      <div class="stat-card sc-navy">
        <div class="stat-icon-bg">✦</div>
        <div class="stat-label">Paintings in shop</div>
        <div class="stat-val">${overview.paintingsCount || 0}</div>
        <div class="stat-sub">Canvas originals available</div>
      </div>
      <div class="stat-card sc-gold">
        <div class="stat-icon-bg">☑</div>
        <div class="stat-label">WhatsApp orders</div>
        <div class="stat-val">${overview.ordersCount || 0}</div>
        <div class="stat-sub">${currency(orderValue)} total value</div>
      </div>
      <div class="stat-card sc-green">
        <div class="stat-icon-bg">✿</div>
        <div class="stat-label">Registered users</div>
        <div class="stat-val">${overview.usersCount || 0}</div>
        <div class="stat-sub">Customers, artists &amp; admins</div>
      </div>
    </div>

    <div class="two-col">
      <div class="panel">
        <div class="panel-hd">
          <div>
            <div class="panel-title">Recent Enquiries</div>
            <div class="panel-sub">${newEnq} new awaiting response</div>
          </div>
          <button class="btn btn-ghost btn-sm" data-nav-tab="enquiries">View all →</button>
        </div>
        ${recentEnq.length ? `
        <div class="panel-scroll">
          <table class="dtable">
            <thead><tr><th>Service</th><th>Person</th><th>Status</th><th>Date</th></tr></thead>
            <tbody>
              ${recentEnq.map(e => `
                <tr>
                  <td><strong>${esc(e.service)}</strong></td>
                  <td>${esc(e.name)}<small>${esc(e.phone)}</small></td>
                  <td><span class="badge ${badgeClass(e.status)}">${esc(e.status)}</span></td>
                  <td><small>${dateMed(e.createdAt || e.created_at)}</small></td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>` : `<div class="empty" style="padding:36px">No enquiries yet.</div>`}
      </div>

      <div class="panel">
        <div class="panel-hd">
          <div>
            <div class="panel-title">Recent Orders</div>
            <div class="panel-sub">${currency(orderValue)} total revenue</div>
          </div>
          <button class="btn btn-ghost btn-sm" data-nav-tab="orders">View all →</button>
        </div>
        ${recentOrders.length ? `
        <div class="panel-scroll">
          <table class="dtable">
            <thead><tr><th>Order</th><th>Paintings</th><th>Total</th><th>Status</th></tr></thead>
            <tbody>
              ${recentOrders.map(o => `
                <tr>
                  <td><strong>#${esc(o.id.slice(-6).toUpperCase())}</strong><small>${dateMed(o.createdAt || o.created_at)}</small></td>
                  <td>${(o.items || []).map(i => `<small>${esc(i.title)}</small>`).join('<br>')}</td>
                  <td><strong>${currency(o.total)}</strong></td>
                  <td><span class="badge ${badgeClass(o.status)}">${esc(o.status)}</span></td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>` : `<div class="empty" style="padding:36px">No orders yet.</div>`}
      </div>
    </div>
  `;
}

// ══════════════════════════════════════════════════════════════
// PAINTINGS
// ══════════════════════════════════════════════════════════════

async function renderPaintings() {
  if (!S.paintingsLoaded) {
    S.paintings = await api('/api/paintings');
    S.paintingsLoaded = true;
  }
  const paintings = sortPaintings(S.paintings);

  $('#admin-content').innerHTML = `
    <div class="sec-head">
      <div>
        <h2>Canvas Paintings</h2>
        <p>${paintings.length} painting${paintings.length !== 1 ? 's' : ''} in the shop right now</p>
      </div>
      <button class="btn btn-coral" id="add-painting-btn">+ Add painting</button>
    </div>

    <div class="panel">
      ${paintings.length ? `
      <div class="panel-scroll">
        <table class="dtable">
          <thead>
            <tr>
              <th style="width:68px">Image</th>
              <th>Painting</th>
              <th>Details</th>
              <th>Price</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${paintings.map(p => `
              <tr>
                <td>
                  <img class="thumb" src="${esc(p.image)}" alt="" loading="lazy" />
                </td>
                <td>
                  <strong>${esc(p.title)}</strong>
                  <small>${esc(p.category)}${paintingImages(p).length > 1 ? ` · ${paintingImages(p).length} views` : ''}</small>
                </td>
                <td>
                  ${esc(p.size)}
                  <small>${esc(p.medium)}</small>
                </td>
                <td><strong>${currency(p.price)}</strong></td>
                <td><span class="badge ${p.soldOut ? 'b-closed' : 'b-active'}">${p.soldOut ? 'Sold out' : 'Available'}</span></td>
                <td>
                  <div class="act-row">
                    <button class="act-btn" data-edit-p="${esc(p.id)}">Edit</button>
                    <button class="act-btn ${p.soldOut ? 'primary' : ''}" data-toggle-sold="${esc(p.id)}">${p.soldOut ? 'Mark available' : 'Mark sold out'}</button>
                    <button class="act-btn danger" data-del-p="${esc(p.id)}">Delete</button>
                  </div>
                </td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>` : `<div class="empty">No paintings yet.<br/>Add your first canvas to the shop.</div>`}
    </div>
  `;

  $('#add-painting-btn')?.addEventListener('click', () => openPaintingModal());
}

// ── Painting Modal ───────────────────────────────────────────

async function openPaintingModal(paintingId = null) {
  const form    = $('#painting-form');
  const preview = $('#pf-preview');

  form.reset();
  $('[name="id"]', form).value = '';
  preview.classList.remove('show');
  preview.src = '';

  if (paintingId) {
    let p = S.paintings.find(x => x.id === paintingId);
    try { p = await api(`/api/paintings/${encodeURIComponent(paintingId)}`); } catch {}
    if (p) {
      const index = S.paintings.findIndex(x => x.id === paintingId);
      if (index > -1) S.paintings[index] = p;
      Object.entries(p).forEach(([k, v]) => {
        const el = $(`[name="${k}"]`, form);
        if (el) el.value = v;
      });
      const imagesInput = $('[name="images"]', form);
      if (imagesInput) imagesInput.value = JSON.stringify(paintingImages(p));
      preview.src = p.image;
      preview.classList.add('show');
    }
    $('#pm-title').textContent = 'Edit painting';
    $('#pm-sub').textContent   = 'Update the details below and click Save.';
  } else {
    $('#pm-title').textContent = 'Add new painting';
    $('#pm-sub').textContent   = 'Fill in the details below. The painting will appear in the shop immediately.';
  }

  $('#painting-modal').classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closePaintingModal() {
  $('#painting-modal').classList.remove('open');
  document.body.style.overflow = '';
}

async function savePainting(form) {
  const btn = $('#pm-submit');
  btn.disabled = true;
  btn.textContent = 'Saving…';

  try {
    const data = Object.fromEntries(new FormData(form));
    const files = [...$('#pf-img').files];
    if (files.length) {
      data.images = await Promise.all(files.slice(0, 8).map(readDataUrl));
      data.image = data.images[0];
    }
    delete data.imageFile;

    const existing = data.id;
    const painting = await api(
      existing ? `/api/admin/paintings/${existing}` : '/api/admin/paintings',
      { method: existing ? 'PATCH' : 'POST', body: JSON.stringify(data) }
    );

    const idx = S.paintings.findIndex(p => p.id === painting.id);
    if (idx > -1) S.paintings[idx] = painting; else S.paintings.unshift(painting);
    S.paintingsLoaded = true;
    invalidateCache('overview');

    closePaintingModal();
    toast('Painting saved in the shop ✓');
    await renderPaintings();
  } catch (err) {
    toast(err.message, true);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Save painting →';
  }
}

async function toggleSoldOut(id) {
  const painting = S.paintings.find((item) => item.id === id);
  if (!painting) return;
  try {
    const updated = await api(`/api/admin/paintings/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ soldOut: !painting.soldOut })
    });
    const index = S.paintings.findIndex((item) => item.id === id);
    if (index > -1) S.paintings[index] = updated;
    invalidateCache('overview');
    toast(updated.soldOut ? 'Painting marked sold out ✓' : 'Painting marked available ✓');
    await renderPaintings();
  } catch (err) { toast(err.message, true); }
}

async function deletePainting(id) {
  const p = S.paintings.find(x => x.id === id);
  if (!p || !confirm(`Remove "${p.title}" from the shop? This cannot be undone.`)) return;
  try {
    await api(`/api/admin/paintings/${id}`, { method: 'DELETE' });
    S.paintings = S.paintings.filter(x => x.id !== id);
    S.paintingsLoaded = true;
    invalidateCache('overview');
    toast('Painting removed from the shop.');
    await renderPaintings();
  } catch (err) { toast(err.message, true); }
}

// ══════════════════════════════════════════════════════════════
// PORTFOLIO CMS
// ══════════════════════════════════════════════════════════════

const PORTFOLIO_COLLECTIONS = {
  skills: {
    title: 'Skills',
    empty: { name: '', category: '', level: '', visible: true, order: 0 },
    fields: [['name', 'Skill name'], ['category', 'Category'], ['level', 'Level / proficiency']]
  },
  projects: {
    title: 'Projects & selected work',
    empty: { title: '', category: '', description: '', image: '', images: [], technologies: [], githubUrl: '', liveUrl: '', featured: false, visible: true, order: 0 },
    fields: [['title', 'Title'], ['category', 'Category'], ['description', 'Description', 'textarea'], ['image', 'Cover image URL'], ['images', 'Additional image URLs (comma separated)'], ['technologies', 'Technologies / materials (comma separated)'], ['githubUrl', 'GitHub / source URL'], ['liveUrl', 'Live / enquiry URL']]
  },
  experience: {
    title: 'Experience',
    empty: { company: '', title: '', startDate: '', endDate: '', description: '', visible: true, order: 0 },
    fields: [['company', 'Company / studio'], ['title', 'Role / title'], ['startDate', 'Start date'], ['endDate', 'End date'], ['description', 'Description', 'textarea']]
  },
  education: {
    title: 'Education',
    empty: { institution: '', degree: '', specialization: '', startDate: '', endDate: '', description: '', visible: true, order: 0 },
    fields: [['institution', 'Institution'], ['degree', 'Degree / qualification'], ['specialization', 'Specialization'], ['startDate', 'Start date'], ['endDate', 'End date'], ['description', 'Description', 'textarea']]
  },
  certifications: {
    title: 'Certifications & achievements',
    empty: { title: '', issuer: '', issueDate: '', credentialUrl: '', description: '', image: '', visible: true, order: 0 },
    fields: [['title', 'Certificate / award'], ['issuer', 'Issuing organization'], ['issueDate', 'Issue date'], ['credentialUrl', 'Credential URL'], ['description', 'Description', 'textarea'], ['image', 'Certificate image URL']]
  },
  sections: {
    title: 'Public section settings',
    empty: { key: '', label: '', heading: '', description: '', visible: true, order: 0 },
    fields: [['key', 'Section key'], ['label', 'Navigation label'], ['heading', 'Heading'], ['description', 'Description', 'textarea']]
  }
};

function portfolioCollectionValue(item, key) {
  const value = item?.[key];
  if (Array.isArray(value)) return value.join(', ');
  return value ?? '';
}

function portfolioCollectionMarkup(key, items = []) {
  const definition = PORTFOLIO_COLLECTIONS[key];
  return `<section class="portfolio-cms-section"><div class="portfolio-cms-section-head"><div><h3>${esc(definition.title)}</h3><p>${items.length} item${items.length === 1 ? '' : 's'}</p></div><button class="btn btn-ghost btn-sm" type="button" data-portfolio-add="${key}">+ Add</button></div><div class="portfolio-repeater" data-collection="${key}">${items.length ? items.map((item, index) => `<article class="portfolio-row" data-collection="${key}" data-index="${index}" data-id="${esc(item.id || '')}"><div class="portfolio-row-head"><strong>${esc(item.title || item.name || item.company || item.institution || item.label || `Item ${index + 1}`)}</strong><div class="portfolio-row-actions"><button type="button" class="act-btn" data-portfolio-row-action="up" data-collection="${key}" data-index="${index}" aria-label="Move item up">↑</button><button type="button" class="act-btn" data-portfolio-row-action="down" data-collection="${key}" data-index="${index}" aria-label="Move item down">↓</button><button type="button" class="act-btn danger" data-portfolio-row-action="delete" data-collection="${key}" data-index="${index}">Delete</button></div></div><div class="portfolio-row-fields">${definition.fields.map(([field, label, type]) => `<label class="portfolio-field${type === 'textarea' ? ' full' : ''}">${esc(label)}${type === 'textarea' ? `<textarea data-field="${field}" rows="3">${esc(portfolioCollectionValue(item, field))}</textarea>` : `<input data-field="${field}" value="${esc(portfolioCollectionValue(item, field))}" />`}</label>`).join('')}<label class="portfolio-check"><input type="checkbox" data-field="featured" ${item.featured ? 'checked' : ''} /> Featured</label><label class="portfolio-check"><input type="checkbox" data-field="visible" ${item.visible !== false ? 'checked' : ''} /> Visible publicly</label><label class="portfolio-field"><span>Display order</span><input type="number" data-field="order" value="${Number(item.order) || index}" min="0" /></label>${key === 'projects' ? '<label class="portfolio-field full">Upload project image(s)<input type="file" accept="image/*" multiple data-portfolio-upload="images" /><small class="field-note">Uploaded images are compressed in your browser before saving.</small></label>' : ''}</div></article>`).join('') : '<p class="portfolio-cms-empty">Nothing here yet. Add the first item.</p>'}</div></section>`;
}

function portfolioPathValue(data, path) {
  return path.split('.').reduce((value, key) => value?.[key], data) ?? '';
}

function renderPortfolioEditor() {
  const draft = S.portfolio?.draft || {};
  const profile = draft.profile || {};
  const social = profile.social || {};
  const resume = draft.resume || {};
  $('#admin-content').innerHTML = `<div class="sec-head"><div><h2>Portfolio</h2><p>Manage the public portfolio without editing source code. Save a draft, preview it, then publish when ready.</p></div><div class="sec-head-actions"><span class="portfolio-status">${S.portfolio?.publishedAt ? `Published ${dateLong(S.portfolio.publishedAt)}` : 'Using the studio default'}</span><button class="btn btn-ghost" type="button" data-portfolio-save>Save draft</button><button class="btn btn-coral" type="button" data-portfolio-publish>Publish live</button></div></div><form id="portfolio-form" class="portfolio-cms-form"><section class="portfolio-cms-section"><div class="portfolio-cms-section-head"><div><h3>Personal information</h3><p>This content powers your public profile and contact details.</p></div></div><div class="portfolio-row-fields"><label class="portfolio-field">Full name<input data-portfolio-path="profile.fullName" value="${esc(profile.fullName)}" /></label><label class="portfolio-field">Professional title<input data-portfolio-path="profile.professionalTitle" value="${esc(profile.professionalTitle)}" /></label><label class="portfolio-field full">Introduction<input data-portfolio-path="profile.introduction" value="${esc(profile.introduction)}" /></label><label class="portfolio-field full">About me<textarea data-portfolio-path="profile.about" rows="4">${esc(profile.about)}</textarea></label><label class="portfolio-field">Email<input type="email" data-portfolio-path="profile.email" value="${esc(profile.email)}" /></label><label class="portfolio-field">Phone<input data-portfolio-path="profile.phone" value="${esc(profile.phone)}" /></label><label class="portfolio-field">Location<input data-portfolio-path="profile.location" value="${esc(profile.location)}" /></label><label class="portfolio-field">Profile image URL<input data-portfolio-path="profile.profileImage" value="${esc(profile.profileImage)}" /></label><label class="portfolio-field full">Upload profile photograph<input type="file" accept="image/*" data-portfolio-upload="profileImage" /><small class="field-note">An uploaded file replaces the URL when you save.</small></label><label class="portfolio-field">Instagram<input data-portfolio-path="profile.social.instagram" value="${esc(social.instagram)}" /></label><label class="portfolio-field">Facebook<input data-portfolio-path="profile.social.facebook" value="${esc(social.facebook)}" /></label><label class="portfolio-field">GitHub<input data-portfolio-path="profile.social.github" value="${esc(social.github)}" /></label><label class="portfolio-field">LinkedIn<input data-portfolio-path="profile.social.linkedin" value="${esc(social.linkedin)}" /></label></div></section><section class="portfolio-cms-section"><div class="portfolio-cms-section-head"><div><h3>Resume</h3><p>Keep a downloadable resume attached to the published portfolio.</p></div></div><div class="portfolio-row-fields"><label class="portfolio-field">File name<input data-portfolio-path="resume.fileName" value="${esc(resume.fileName)}" /></label><label class="portfolio-field">Resume URL<input data-portfolio-path="resume.url" value="${esc(resume.url)}" /></label><label class="portfolio-field full">Upload resume PDF<input type="file" accept="application/pdf" data-portfolio-upload="resume" /><small class="field-note">PDF files up to 4 MB are accepted.</small></label></div></section>${portfolioCollectionMarkup('skills', draft.skills)}${portfolioCollectionMarkup('projects', draft.projects)}${portfolioCollectionMarkup('experience', draft.experience)}${portfolioCollectionMarkup('education', draft.education)}${portfolioCollectionMarkup('certifications', draft.certifications)}${portfolioCollectionMarkup('sections', draft.sections)}</form>`;
}

async function renderPortfolio() {
  if (!S.portfolio) S.portfolio = await api('/api/admin/portfolio');
  renderPortfolioEditor();
}

function portfolioDefaultItem(key) {
  const item = PORTFOLIO_COLLECTIONS[key]?.empty || {};
  return { ...item, id: `portfolio_${key}_${Date.now()}`, order: (S.portfolio?.draft?.[key] || []).length };
}

function setPortfolioPath(target, path, value) {
  const keys = path.split('.');
  let cursor = target;
  keys.slice(0, -1).forEach(key => { cursor[key] = cursor[key] && typeof cursor[key] === 'object' ? cursor[key] : {}; cursor = cursor[key]; });
  cursor[keys.at(-1)] = value;
}

async function readPortfolioFile(file, maxBytes = 4 * 1024 * 1024) {
  if (!file) return '';
  if (file.size > maxBytes) throw new Error(`File is too large. Keep it under ${Math.round(maxBytes / 1024 / 1024)} MB.`);
  return await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => reject(new Error('Could not read the selected file.')); reader.readAsDataURL(file); });
}

async function collectPortfolioDraft() {
  const draft = structuredClone(S.portfolio?.draft || {});
  draft.profile = draft.profile || {}; draft.profile.social = draft.profile.social || {}; draft.resume = draft.resume || {};
  $$('[data-portfolio-path]').forEach(input => setPortfolioPath(draft, input.dataset.portfolioPath, input.value));
  const profileFile = $('[data-portfolio-upload="profileImage"]')?.files?.[0];
  if (profileFile) draft.profile.profileImage = await readPortfolioFile(profileFile, 1024 * 1024);
  const resumeFile = $('[data-portfolio-upload="resume"]')?.files?.[0];
  if (resumeFile) { draft.resume.url = await readPortfolioFile(resumeFile); draft.resume.fileName = resumeFile.name; }
  for (const key of Object.keys(PORTFOLIO_COLLECTIONS)) {
    draft[key] = await Promise.all($$('.portfolio-row[data-collection="' + key + '"]').map(async row => {
      const item = { id: row.dataset.id || `portfolio_${key}_${Date.now()}_${Math.random().toString(16).slice(2)}` };
      $$('[data-field]', row).forEach(input => { const field = input.dataset.field; item[field] = input.type === 'checkbox' ? input.checked : input.value; });
      ['order'].forEach(field => { if (item[field] !== undefined) item[field] = Number(item[field]) || 0; });
      ['featured', 'visible'].forEach(field => { if (item[field] === undefined) item[field] = true; });
      ['images', 'technologies'].forEach(field => { if (typeof item[field] === 'string') item[field] = item[field].split(',').map(value => value.trim()).filter(Boolean); });
      if (key === 'projects') {
        const files = [...($('[data-portfolio-upload="images"]', row)?.files || [])].slice(0, 8);
        if (files.length) { const uploads = await Promise.all(files.map(file => readPortfolioFile(file, 1024 * 1024))); item.images = [...(item.images || []), ...uploads]; item.image = item.image || uploads[0]; }
      }
      return item;
    }));
  }
  return draft;
}

async function savePortfolio(publish = false) {
  const buttons = $$('[data-portfolio-save], [data-portfolio-publish]');
  buttons.forEach(button => { button.disabled = true; button.dataset.label = button.textContent; button.textContent = 'Saving…'; });
  try {
    const draft = await collectPortfolioDraft();
    const saved = await api('/api/admin/portfolio', { method: 'PUT', body: JSON.stringify({ draft }) });
    S.portfolio = { ...S.portfolio, ...saved, draft: saved.draft };
    if (publish) {
      const live = await api('/api/admin/portfolio/publish', { method: 'POST' });
      S.portfolio.published = live.portfolio; S.portfolio.publishedAt = live.publishedAt;
      toast('Portfolio published live ✓');
    } else toast('Portfolio draft saved ✓');
    renderPortfolioEditor();
  } catch (error) { toast(error.message, true); } finally { buttons.forEach(button => { button.disabled = false; button.textContent = button.dataset.label || button.textContent; }); }
}

// ══════════════════════════════════════════════════════════════
// ENQUIRIES
// ══════════════════════════════════════════════════════════════

const SERVICES = [
  'Painting classes', 'Custom portrait', 'Wall mural',
  'Idol painting', 'Custom painting'
];

async function renderEnquiries() {
  const all     = await cachedApi('enquiries', '/api/admin/enquiries');
  const filter  = S.enqFilter;
  const shown   = filter === 'all' ? all : all.filter(e => e.service === filter);
  const newCount = all.filter(e => e.status === 'New').length;

  const svcCounts = {};
  all.forEach(e => { svcCounts[e.service] = (svcCounts[e.service] || 0) + 1; });

  // Update sidebar badge
  const badge = $('#enq-badge');
  badge.textContent = newCount || '';
  badge.style.display = newCount ? '' : 'none';

  $('#admin-content').innerHTML = `
    <div class="sec-head">
      <div>
        <h2>Enquiries</h2>
        <p>${all.length} total · <b>${newCount} new</b> awaiting response</p>
      </div>
    </div>

    <div class="filter-tabs">
      <button class="ftab ${filter === 'all' ? 'active' : ''}" data-ef="all">All (${all.length})</button>
      ${SERVICES.map(s =>
        `<button class="ftab ${filter === s ? 'active' : ''}" data-ef="${esc(s)}">${esc(s)} (${svcCounts[s] || 0})</button>`
      ).join('')}
    </div>

    <div class="panel">
      ${shown.length ? `
      <div class="panel-scroll">
        <table class="dtable">
          <thead>
            <tr>
              <th>Date</th>
              <th>Service</th>
              <th>Person</th>
              <th>Details</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${shown.map(e => `
              <tr>
                <td><small>${dateMed(e.createdAt || e.created_at)}</small></td>
                <td><strong>${esc(e.service)}</strong></td>
                <td>
                  <strong>${esc(e.name)}</strong>
                  <small>${esc(e.phone)}</small>
                  ${e.email ? `<small>${esc(e.email)}</small>` : ''}
                </td>
                <td style="max-width:190px">
                  ${Object.entries(e.details || {})
                    .filter(([,v]) => v)
                    .slice(0, 3)
                    .map(([k,v]) => `<small><b>${esc(k.replace(/([A-Z])/g,' $1'))}:</b> ${esc(String(v).slice(0, 70))}</small>`)
                    .join('<br>') || '<small style="color:var(--muted)">—</small>'}
                </td>
                <td><span class="badge ${badgeClass(e.status)}">${esc(e.status)}</span></td>
                <td>
                  <div class="act-row">
                    ${e.status !== 'Contacted' && e.status !== 'Closed'
                      ? `<button class="act-btn" data-enq-id="${esc(e.id)}" data-enq-type="${esc(e.service)}" data-enq-val="Contacted">Contacted</button>`
                      : ''}
                    ${e.status !== 'Closed'
                      ? `<button class="act-btn danger" data-enq-id="${esc(e.id)}" data-enq-type="${esc(e.service)}" data-enq-val="Closed">Close</button>`
                      : ''}
                  </div>
                </td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>` : `<div class="empty">No enquiries match this filter.</div>`}
    </div>
  `;
}

async function updateEnquiryStatus(id, type, status) {
  try {
    await api(`/api/admin/enquiries/${encodeURIComponent(type)}/${id}`, {
      method: 'PATCH', body: JSON.stringify({ status })
    });
    invalidateCache('enquiries', 'overview');
    toast(`Marked as ${status} ✓`);
    await renderEnquiries();
  } catch (err) { toast(err.message, true); }
}

// ══════════════════════════════════════════════════════════════
// ORDERS
// ══════════════════════════════════════════════════════════════

async function renderOrders() {
  const orders = await cachedApi('orders', '/api/admin/orders');
  const total  = orders.reduce((s, o) => s + (o.total || 0), 0);

  $('#admin-content').innerHTML = `
    <div class="sec-head">
      <div>
        <h2>WhatsApp Orders</h2>
        <p>${orders.length} order${orders.length !== 1 ? 's' : ''} · ${currency(total)} total value</p>
      </div>
    </div>

    <div class="panel">
      ${orders.length ? `
      <div class="panel-scroll">
        <table class="dtable">
          <thead>
            <tr>
              <th>Order ID</th>
              <th>Date</th>
              <th>Paintings</th>
              <th>Total</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${orders.map(o => `
              <tr>
                <td><strong>#${esc(o.id.slice(-8).toUpperCase())}</strong></td>
                <td><small>${dateMed(o.createdAt || o.created_at)}</small></td>
                <td>
                  ${(o.items || []).map(i =>
                    `<small><b>${esc(i.title)}</b> × ${i.quantity} — ${currency(i.price)}</small>`
                  ).join('<br>')}
                </td>
                <td><strong>${currency(o.total)}</strong></td>
                <td><span class="badge ${badgeClass(o.status)}">${esc(o.status)}</span></td>
                <td>
                  ${o.status !== 'Refunded'
                    ? `<button class="act-btn danger" data-refund="${esc(o.id)}">Mark refunded</button>`
                    : '<small style="color:var(--muted)">—</small>'}
                </td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>` : `<div class="empty">No WhatsApp orders yet.<br/>They'll appear here when customers order via cart.</div>`}
    </div>
  `;
}

async function refundOrder(id) {
  if (!confirm('Mark this order as refunded?')) return;
  try {
    await api(`/api/admin/orders/${id}/refund`, { method: 'PATCH' });
    invalidateCache('orders', 'overview');
    toast('Order marked as refunded ✓');
    await renderOrders();
  } catch (err) { toast(err.message, true); }
}

// ══════════════════════════════════════════════════════════════
// USERS
// ══════════════════════════════════════════════════════════════

async function renderUsers() {
  const users = await cachedApi('users', '/api/admin/users');
  const rc    = users.reduce((a, u) => { a[u.role] = (a[u.role] || 0) + 1; return a; }, {});

  $('#admin-content').innerHTML = `
    <div class="sec-head">
      <div>
        <h2>All Users</h2>
        <p>${users.length} total · ${rc.admin || 0} admin · ${rc.artist || 0} artist${rc.artist !== 1 ? 's' : ''} · ${rc.customer || 0} customer${rc.customer !== 1 ? 's' : ''}</p>
      </div>
    </div>

    <div class="panel">
      ${users.length ? `
      <div class="panel-scroll">
        <table class="dtable">
          <thead>
            <tr>
              <th>User</th>
              <th>Email</th>
              <th>Joined</th>
              <th>Role</th>
              <th>Status</th>
              <th>Change role</th>
              <th>Change status</th>
            </tr>
          </thead>
          <tbody>
            ${users.map(u => `
              <tr>
                <td>
                  <div style="display:flex;align-items:center;gap:10px">
                    ${avatar(u.name, 32)}
                    <strong>${esc(u.name || '—')}</strong>
                  </div>
                </td>
                <td><small>${esc(u.email)}</small></td>
                <td><small>${dateMed(u.created_at)}</small></td>
                <td><span class="badge b-${esc(u.role)}">${esc(u.role)}</span></td>
                <td><span class="badge b-${esc(u.status)}">${esc(u.status)}</span></td>
                <td>
                  <div class="act-row">
                    <select class="isel" data-role-sel="${esc(u.id)}">
                      ${['customer','artist','admin'].map(r =>
                        `<option value="${r}" ${r===u.role?'selected':''}>${r}</option>`
                      ).join('')}
                    </select>
                    <button class="act-btn primary" data-set-role="${esc(u.id)}">Set</button>
                  </div>
                </td>
                <td>
                  <div class="act-row">
                    <select class="isel" data-status-sel="${esc(u.id)}">
                      ${['active','pending','rejected'].map(s =>
                        `<option value="${s}" ${s===u.status?'selected':''}>${s}</option>`
                      ).join('')}
                    </select>
                    <button class="act-btn" data-set-status="${esc(u.id)}">Set</button>
                  </div>
                </td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>` : `<div class="empty">No users found.</div>`}
    </div>
  `;
}

async function setUserRole(userId) {
  const sel = $(`[data-role-sel="${userId}"]`);
  if (!sel) return;
  try {
    await api(`/api/admin/users/${userId}/role`, { method: 'PATCH', body: JSON.stringify({ role: sel.value }) });
    invalidateCache('users', 'overview');
    toast(`Role set to "${sel.value}" ✓`);
    await renderUsers();
  } catch (err) { toast(err.message, true); }
}

async function setUserStatus(userId) {
  const sel = $(`[data-status-sel="${userId}"]`);
  if (!sel) return;
  try {
    await api(`/api/admin/users/${userId}/status`, { method: 'PATCH', body: JSON.stringify({ status: sel.value }) });
    invalidateCache('users', 'overview');
    toast(`Status set to "${sel.value}" ✓`);
    await renderUsers();
  } catch (err) { toast(err.message, true); }
}

// ══════════════════════════════════════════════════════════════
// PENDING ARTISTS
// ══════════════════════════════════════════════════════════════

async function renderArtists() {
  const artists = await cachedApi('artists', '/api/admin/artists/pending');

  // Update sidebar badge
  const badge = $('#artist-badge');
  badge.textContent = artists.length || '';
  badge.style.display = artists.length ? '' : 'none';

  $('#admin-content').innerHTML = `
    <div class="sec-head">
      <div>
        <h2>Pending Artists</h2>
        <p>${artists.length} application${artists.length !== 1 ? 's' : ''} waiting for your review</p>
      </div>
    </div>

    <div class="panel">
      ${artists.length ? `
      <div class="panel-scroll">
        <table class="dtable">
          <thead>
            <tr><th>Artist</th><th>Applied</th><th>Status</th><th>Actions</th></tr>
          </thead>
          <tbody>
            ${artists.map(a => `
              <tr>
                <td>
                  <div style="display:flex;align-items:center;gap:10px">
                    ${avatar(a.name, 32, 'var(--navy)')}
                    <strong>${esc(a.name)}</strong>
                  </div>
                </td>
                <td><small>${dateMed(a.created_at)}</small></td>
                <td><span class="badge b-pending">pending</span></td>
                <td>
                  <div class="act-row">
                    <button class="act-btn primary" data-approve="${esc(a.id)}">✓ Approve</button>
                    <button class="act-btn danger"  data-reject="${esc(a.id)}">✕ Reject</button>
                  </div>
                </td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>` : `
        <div class="empty">
          All clear! ✓<br/>
          No pending artist applications.
        </div>`}
    </div>
  `;
}

async function approveArtist(id) {
  if (!confirm('Approve this artist application?')) return;
  try {
    await api(`/api/admin/artists/${id}/approve`, { method: 'POST' });
    invalidateCache('artists', 'overview');
    toast('Artist approved ✓');
    await renderArtists();
  } catch (err) { toast(err.message, true); }
}

async function rejectArtist(id) {
  if (!confirm('Reject this artist application?')) return;
  try {
    await api(`/api/admin/artists/${id}/reject`, { method: 'POST' });
    invalidateCache('artists', 'overview');
    toast('Artist rejected.');
    await renderArtists();
  } catch (err) { toast(err.message, true); }
}

// ══════════════════════════════════════════════════════════════
// AUDIT LOG
// ══════════════════════════════════════════════════════════════

async function renderAudit() {
  const logs = await cachedApi('audit', '/api/admin/audit_logs');

  $('#admin-content').innerHTML = `
    <div class="sec-head">
      <div>
        <h2>Audit Log</h2>
        <p>${logs.length} admin action${logs.length !== 1 ? 's' : ''} recorded</p>
      </div>
    </div>

    <div class="panel">
      ${logs.length ? `
      <div class="panel-scroll">
        <table class="dtable">
          <thead>
            <tr><th>When</th><th>Admin</th><th>Action</th><th>Target ID</th></tr>
          </thead>
          <tbody>
            ${logs.map(l => `
              <tr>
                <td><small>${dateLong(l.created_at)}</small></td>
                <td>
                  <div style="display:flex;align-items:center;gap:8px">
                    ${avatar(l.profiles?.name, 26, 'var(--navy)')}
                    <strong>${esc(l.profiles?.name || 'Unknown')}</strong>
                  </div>
                </td>
                <td>${esc(l.action)}</td>
                <td><small style="font-family:monospace;font-size:10px;color:var(--muted)">${esc(l.target_id || '—')}</small></td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>` : `<div class="empty">No audit log entries yet.</div>`}
    </div>
  `;
}

// ══════════════════════════════════════════════════════════════
// EVENT BINDING
// ══════════════════════════════════════════════════════════════

function bindEvents() {
  // ── Sidebar nav links ──
  $$('.sidebar-link').forEach(btn =>
    btn.addEventListener('click', () => setTab(btn.dataset.tab))
  );

  // ── Mobile sidebar toggle ──
  const sidebar  = $('#admin-sidebar');
  const overlay  = $('#sb-overlay');
  const toggle   = $('#sidebar-toggle');

  function openSidebar()  { sidebar.classList.add('open'); overlay.classList.add('show'); }
  function closeSidebar() { sidebar.classList.remove('open'); overlay.classList.remove('show'); }

  toggle.addEventListener('click', () =>
    sidebar.classList.contains('open') ? closeSidebar() : openSidebar()
  );
  overlay.addEventListener('click', closeSidebar);

  // ── Sidebar buttons ──
  $('#btn-back-site').addEventListener('click', () => window.location.href = '/');
  $('#btn-logout').addEventListener('click', () => {
    fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin', keepalive: true }).catch(() => {});
    localStorage.removeItem('rac-token');
    localStorage.removeItem('rac-refresh-token');
    window.location.href = '/';
  });

  // ── Painting modal ──
  $('#pm-close').addEventListener('click', closePaintingModal);
  $('#pm-cancel').addEventListener('click', closePaintingModal);
  $('#painting-modal').addEventListener('click', e => {
    if (e.target === e.currentTarget) closePaintingModal();
  });

  // ── Image preview ──
  $('#pf-img').addEventListener('change', e => {
    const file = e.target.files[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const preview = $('#pf-preview');
    preview.src = url;
    preview.classList.add('show');
  });

  // ── Painting form submit ──
  $('#painting-form').addEventListener('submit', e => {
    e.preventDefault();
    savePainting(e.target);
  });

  // ── Delegated clicks in the content area ──
  $('#admin-content').addEventListener('click', async e => {
    const savePortfolioButton = e.target.closest('[data-portfolio-save]');
    if (savePortfolioButton) { await savePortfolio(false); return; }

    const publishPortfolioButton = e.target.closest('[data-portfolio-publish]');
    if (publishPortfolioButton) { await savePortfolio(true); return; }

    const addPortfolio = e.target.closest('[data-portfolio-add]');
    if (addPortfolio) {
      S.portfolio.draft = await collectPortfolioDraft();
      const key = addPortfolio.dataset.portfolioAdd;
      S.portfolio.draft[key] = [...(S.portfolio.draft[key] || []), portfolioDefaultItem(key)];
      renderPortfolioEditor();
      return;
    }

    const portfolioRowAction = e.target.closest('[data-portfolio-row-action]');
    if (portfolioRowAction) {
      S.portfolio.draft = await collectPortfolioDraft();
      const key = portfolioRowAction.dataset.collection;
      const items = [...(S.portfolio.draft[key] || [])];
      const index = Number(portfolioRowAction.dataset.index);
      const action = portfolioRowAction.dataset.portfolioRowAction;
      if (action === 'delete') items.splice(index, 1);
      if (action === 'up' && index > 0) [items[index - 1], items[index]] = [items[index], items[index - 1]];
      if (action === 'down' && index < items.length - 1) [items[index + 1], items[index]] = [items[index], items[index + 1]];
      items.forEach((item, itemIndex) => { item.order = itemIndex; });
      S.portfolio.draft[key] = items;
      renderPortfolioEditor();
      return;
    }

    // Edit painting
    const ep = e.target.closest('[data-edit-p]');
    if (ep) { openPaintingModal(ep.dataset.editP); return; }

    // Delete painting
    const dp = e.target.closest('[data-del-p]');
    if (dp) { deletePainting(dp.dataset.delP); return; }

    // Toggle sold-out status
    const sold = e.target.closest('[data-toggle-sold]');
    if (sold) { toggleSoldOut(sold.dataset.toggleSold); return; }

    // Enquiry filter tab
    const ef = e.target.closest('[data-ef]');
    if (ef) { S.enqFilter = ef.dataset.ef; await renderEnquiries(); return; }

    // Enquiry status update
    const enq = e.target.closest('[data-enq-id]');
    if (enq) { updateEnquiryStatus(enq.dataset.enqId, enq.dataset.enqType, enq.dataset.enqVal); return; }

    // Refund order
    const rf = e.target.closest('[data-refund]');
    if (rf) { refundOrder(rf.dataset.refund); return; }

    // Set user role
    const sr = e.target.closest('[data-set-role]');
    if (sr) { setUserRole(sr.dataset.setRole); return; }

    // Set user status
    const ss = e.target.closest('[data-set-status]');
    if (ss) { setUserStatus(ss.dataset.setStatus); return; }

    // Approve artist
    const ap = e.target.closest('[data-approve]');
    if (ap) { approveArtist(ap.dataset.approve); return; }

    // Reject artist
    const rj = e.target.closest('[data-reject]');
    if (rj) { rejectArtist(rj.dataset.reject); return; }

    // Overview quick-nav buttons
    const nav = e.target.closest('[data-nav-tab]');
    if (nav) { setTab(nav.dataset.navTab); return; }
  });

  // ── Keyboard ──
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closePaintingModal();
  });
}

// ══════════════════════════════════════════════════════════════
// INIT
// ══════════════════════════════════════════════════════════════

async function init() {
  const ok = await checkAuth();
  if (!ok) return;

  bindEvents();
  setTab('overview');
}

init();
