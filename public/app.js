const state = {
  paintings: [],
  portfolio: null,
  cart: JSON.parse(localStorage.getItem('rac-cart') || '[]'),
  token: localStorage.getItem('rac-token') || '',
  refreshToken: localStorage.getItem('rac-refresh-token') || '',
  user: null,
  authMode: 'login',
  selectedService: null,
  dashboardTab: 'overview',
  filters: { search: '', medium: '', price: '' },
  viewer: { paintingId: '', index: 0 },
  portfolioViewer: null,
  portfolioHighlights: [],
  portfolioLayoutFrame: 0
};

const galleryItems = [
  { title: 'Portrait in Progress', label: 'Portrait work · Studio visit', category: 'Classes & Workshops', image: '/Portfolio/WhatsApp Image 2026-12-21 at 1.18.51 PM (1).webp', position: '50% 50%' },
  { title: 'Seven Running Horses', label: 'Large-scale painting · In the studio', category: 'Studio & Canvas', image: '/Portfolio/WhatsApp Image 2026-12-21 at 1.18.51 PM.webp', position: '50% 50%' },
  { title: 'Mountain Lake Mural', label: 'Mural art · Interior wall', category: 'Wall & Mural Painting', image: '/Portfolio/WhatsApp Image 2026-12-21 at 1.18.52 PM (1).webp', position: '50% 50%' },
  { title: 'Mountain Lake Mural — Detail', label: 'Mural art · Landscape scene', category: 'Wall & Mural Painting', image: '/Portfolio/WhatsApp Image 2026-12-21 at 1.18.52 PM (2).jpeg', position: '50% 50%' },
  { title: 'Golden Courtyard Mural', label: 'Mural art · Decorative wall', category: 'Wall & Mural Painting', image: '/Portfolio/WhatsApp Image 2026-12-21 at 1.18.53 PM (2).webp', position: '50% 50%' },
  { title: 'Underwater Wall Mural', label: 'Wall painting · Public space', category: 'Wall & Mural Painting', image: '/Portfolio/WhatsApp Image 2026-12-21 at 1.29.01 PM.webp', position: '50% 50%' },
  { title: 'Large-Scale Installation', label: 'Wall painting · Site work', category: 'Wall & Mural Painting', image: '/Portfolio/WhatsApp Image 2026-12-21 at 1.29.04 PM (1).webp', position: '50% 50%' },
  { title: 'Folk Music Wall Mural', label: 'Wall painting · Cultural scene', category: 'Wall & Mural Painting', image: '/Portfolio/WhatsApp Image 2026-12-21 at 1.29.04 PM (2).webp', position: '50% 50%' },
  { title: 'Colourful Door Mural', label: 'Wall painting · Decorative art', category: 'Wall & Mural Painting', image: '/Portfolio/WhatsApp Image 2026-12-21 at 1.29.04 PM.webp', position: '50% 50%' },
  { title: 'Portrait Painting in Studio', label: 'Portrait work · In progress', category: 'Portraits', image: '/Portfolio/WhatsApp Image 2026-12-21 at 1.29.05 PM (1).webp', position: '50% 50%' },
  { title: 'Portrait Study', label: 'Portrait work · Studio visit', category: 'Portraits', image: '/Portfolio/WhatsApp Image 2026-12-21 at 1.29.05 PM (2).webp', position: '50% 50%' },
  { title: 'Lotus Wall Mural', label: 'Wall painting · Nature scene', category: 'Wall & Mural Painting', image: '/Portfolio/WhatsApp Image 2026-12-21 at 1.29.05 PM.webp', position: '50% 50%' },
  { title: 'Horse Painting in Studio', label: 'Canvas work · In progress', category: 'Studio & Canvas', image: '/Portfolio/WhatsApp Image 2026-12-21 at 1.29.06 PM (1).webp', position: '50% 50%' },
  { title: 'Temple Painting in Studio', label: 'Canvas work · In progress', category: 'Studio & Canvas', image: '/Portfolio/WhatsApp Image 2026-12-21 at 1.29.06 PM (2).webp', position: '50% 50%' },
  { title: 'Decorative Wall & Rangoli', label: 'Wall painting · Decorative work', category: 'Wall & Mural Painting', image: '/Portfolio/WhatsApp Image 2026-12-21 at 1.29.06 PM.webp', position: '50% 50%' },
  { title: 'Gallery Visit', label: 'Exhibition & events · Art community', category: 'Exhibitions & Events', image: '/Portfolio/WhatsApp Image 2026-12-22 at 8.52.15 AM.webp', position: '50% 50%' },
  { title: 'Art in the Community', label: 'Exhibition & events · Studio story', category: 'Exhibitions & Events', image: '/Portfolio/WhatsApp Image 2026-12-22 at 8.52.16 AM.webp', position: '50% 50%' },
  { title: 'Young Artists Workshop', label: 'Classes & workshops · Learning together', category: 'Classes & Workshops', image: '/Portfolio/WhatsApp Image 2026-12-22 at 8.54.01 AM.webp', position: '50% 50%' },
  { title: 'Painting Class in Session', label: 'Classes & workshops · Hands-on learning', category: 'Classes & Workshops', image: '/Portfolio/WhatsApp Image 2026-12-22 at 8.54.32 AM.webp', position: '50% 50%' },
  { title: 'Road Roller Study', label: 'Pencil sketch · Industrial study', category: 'Sketches & Studies', image: '/Portfolio/WhatsApp Image 2026-12-22 at 8.01.53 PM (1).webp', position: '50% 50%' },
  { title: 'Cement Mixer Study', label: 'Pencil sketch · Industrial study', category: 'Sketches & Studies', image: '/Portfolio/WhatsApp Image 2026-12-22 at 8.01.53 PM.webp', position: '50% 50%' },
  { title: 'JCB Construction Study', label: 'Pencil sketch · Industrial study', category: 'Sketches & Studies', image: '/Portfolio/WhatsApp Image 2026-12-22 at 8.01.54 PM.webp', position: '50% 50%' },
  { title: 'Portrait in Colour', label: 'Portrait work · Original artwork', category: 'Portraits', image: '/Portfolio/WhatsApp Image 2026-12-22 at 8.03.01 PM (1).webp', position: '50% 50%' },
  { title: 'Portrait Sketch', label: 'Portrait work · Graphite study', category: 'Portraits', image: '/Portfolio/WhatsApp Image 2026-12-22 at 8.03.01 PM.webp', position: '50% 50%' },
  { title: 'Baby Portrait', label: 'Portrait work · Watercolour portrait', category: 'Portraits', image: '/Portfolio/WhatsApp Image 2026-12-22 at 8.03.02 PM (1).webp', position: '50% 50%' },
  { title: 'Portrait in Colour — Study', label: 'Portrait work · Original artwork', category: 'Portraits', image: '/Portfolio/WhatsApp Image 2026-12-22 at 8.03.02 PM.webp', position: '50% 50%' },
  { title: 'Portrait in Turban', label: 'Portrait work · Colour portrait', category: 'Portraits', image: '/Portfolio/WhatsApp Image 2026-12-22 at 8.03.03 PM.webp', position: '50% 50%' },
  { title: 'Road Roller Drawing', label: 'Pencil sketch · Equipment study', category: 'Sketches & Studies', image: '/Portfolio/WhatsApp Image 2026-12-22 at 8.03.03 PM (1).webp', position: '50% 50%' },
  { title: 'Excavator Drawing', label: 'Pencil sketch · Equipment study', category: 'Sketches & Studies', image: '/Portfolio/WhatsApp Image 2026-12-22 at 8.03.04 PM (1).webp', position: '50% 50%' },
  { title: 'Dump Truck Drawing', label: 'Pencil sketch · Equipment study', category: 'Sketches & Studies', image: '/Portfolio/WhatsApp Image 2026-12-22 at 8.03.04 PM (2).webp', position: '50% 50%' },
  { title: 'Road Roller — Work in Progress', label: 'Pencil sketch · Studio study', category: 'Sketches & Studies', image: '/Portfolio/WhatsApp Image 2026-12-22 at 8.03.04 PM.webp', position: '50% 50%' },
  { title: 'With Our Guru & Mentor', label: 'Exhibition & events · With our teacher', category: 'Exhibitions & Events', image: '/Portfolio/Guru.webp', position: '50% 50%' },
  { title: 'Award Presentation', label: 'Exhibition & events · Community showcase', category: 'Exhibitions & Events', image: '/Portfolio/WhatsApp Image 2026-12-22 at 8.14.26 PM.webp', position: '50% 50%' },
  { title: 'Artist Outing', label: 'Exhibition & events · Studio community', category: 'Exhibitions & Events', image: '/Portfolio/WhatsApp Image 2026-12-22 at 8.17.14 PM.webp', position: '50% 50%' },
  { title: 'Ganpati & Idol Painting', label: 'Idol painting · Detailed festival artwork', category: 'Idol Painting', image: '/Portfolio/Ganpati aakhni/WhatsApp Image 2026-12-22 at 8.27.30 PM.webp', position: '50% 50%' },
  { title: 'Ganpati & Idol Painting — Detail 2', label: 'Idol painting · Detailed festival artwork', category: 'Idol Painting', image: '/Portfolio/Ganpati aakhni/WhatsApp Image 2026-12-22 at 8.27.26 PM.webp', position: '50% 50%' },
  { title: 'Ganpati & Idol Painting — Detail 3', label: 'Idol painting · Detailed festival artwork', category: 'Idol Painting', image: '/Portfolio/Ganpati aakhni/WhatsApp Image 2026-12-22 at 8.27.28 PM (1).webp', position: '50% 50%' },
  { title: 'Ganpati & Idol Painting — Detail 4', label: 'Idol painting · Detailed festival artwork', category: 'Idol Painting', image: '/Portfolio/Ganpati aakhni/WhatsApp Image 2026-12-22 at 8.27.28 PM.webp', position: '50% 50%' },
  { title: 'Ganpati & Idol Painting — Detail 5', label: 'Idol painting · Detailed festival artwork', category: 'Idol Painting', image: '/Portfolio/Ganpati aakhni/WhatsApp Image 2026-12-22 at 8.27.29 PM.webp', position: '50% 50%' }
];

const serviceProfiles = {
  'Painting classes': {
    intro: 'Share the learner’s age, class/standard, and the kind of batch you are looking for.',
    fields: [
      ['ageGroup', 'Preferred batch / type', 'select', [
        'Under 7 years',
        '7–12 years',
        '13–18 years',
        'Adult batch',
        'Weekend batch',
        'Elementary exam drawings',
        'Intermediate exam drawings',
        'Hobby'
      ]],
      ['age', 'Student age', 'text'],
      ['education', 'Class / standard / education level', 'text'],
      ['message', 'Anything we should know?', 'textarea']
    ]
  },
  'Custom portrait': {
    intro: 'Tell us about the person or memory you would like to turn into a portrait.',
    fields: [
      ['preference', 'Size and style (e.g. A4, charcoal)', 'text'],
      ['budget', 'Approximate budget (₹)', 'text'],
      ['referenceImage', 'Reference photo', 'file'],
      ['message', 'Tell us about the portrait', 'textarea']
    ]
  },
  'Wall mural': {
    intro: 'We’d love to hear about the wall and the story you want it to tell.',
    fields: [
      ['location', 'Location / full address', 'text'],
      ['referenceImage', 'Photo of the wall (optional)', 'file'],
      ['message', 'Description — what would you like painted?', 'textarea']
    ]
  },
  'Idol painting': {
    intro: 'Let us know the idol, its size, and when you need it ready.',
    fields: [
      ['idolType', 'Type of idol (e.g. Ganpati, Durga)', 'text'],
      ['size', 'Idol size / height', 'text'],
      ['timeline', 'Needed by date', 'date']
    ]
  },
  'Custom painting': {
    intro: 'Describe your idea and we will create an original canvas painting just for you.',
    fields: [
      ['message', 'Description / theme', 'textarea'],
      ['size', 'Preferred size (e.g. 18×24 in)', 'text'],
      ['budget', 'Budget range (₹)', 'text'],
      ['referenceImage', 'Reference image (optional)', 'file']
    ]
  }
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const currency = (value) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value);
const dateText = (value) => new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(new Date(value));

let refreshPromise = null;

async function refreshAuthSession() {
  if (refreshPromise) return refreshPromise;

  refreshPromise = fetch('/api/auth/refresh', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify(state.refreshToken ? { refreshToken: state.refreshToken } : {})
  }).then(async response => {
    let data = {};
    try { data = await response.json(); } catch { /* response has no JSON */ }
    if (!response.ok || !data.user) throw new Error(data.error || 'Session refresh failed.');
    state.token = '';
    state.refreshToken = '';
    state.user = data.user;
    localStorage.removeItem('rac-token');
    localStorage.removeItem('rac-refresh-token');
    return true;
  }).catch(() => {
    state.token = '';
    state.refreshToken = '';
    state.user = null;
    localStorage.removeItem('rac-token');
    localStorage.removeItem('rac-refresh-token');
    return false;
  }).finally(() => { refreshPromise = null; });

  return refreshPromise;
}

async function api(path, options = {}, canRefresh = true) {
  const headers = { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(options.headers || {}) };
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  const response = await fetch(path, { ...options, headers, credentials: 'same-origin' });
  let data = {};
  try { data = await response.json(); } catch { /* response has no JSON */ }
  if (!response.ok && response.status === 401 && canRefresh && path !== '/api/auth/refresh' && await refreshAuthSession()) {
    return api(path, options, false);
  }
  if (!response.ok) {
    const message = data.error || (response.status === 413
      ? 'The image upload is too large. Please choose fewer or smaller images.'
      : 'Something went wrong. Please try again.');
    throw new Error(message);
  }
  return data;
}

function toast(message, error = false) {
  const el = $('.toast');
  el.textContent = message;
  el.classList.toggle('error', error);
  el.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove('show'), 3500);
}

function imageStyle(position) {
  return position ? `style="object-position:${escapeAttribute(position)}"` : '';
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

function escapeHtml(value = '') {
  return String(value).replace(/[&<>'"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#039;', '"': '&quot;' })[char]);
}

function escapeAttribute(value = '') { return escapeHtml(value); }

function openModal(id) {
  $(`#${id}`).classList.add('show');
  document.body.classList.add('modal-open');
  $(`#${id}`).setAttribute('aria-hidden', 'false');
}

function closeModals() {
  $$('.modal.show').forEach((modal) => { modal.classList.remove('show'); modal.setAttribute('aria-hidden', 'true'); });
  state.portfolioViewer = null;
  if (!$('.cart-drawer').classList.contains('open')) document.body.classList.remove('modal-open');
}

function openCart() {
  $('.cart-drawer').classList.add('open');
  $('.overlay').classList.add('visible');
  $('.cart-drawer').setAttribute('aria-hidden', 'false');
  document.body.classList.add('cart-open');
}

function closeCart() {
  $('.cart-drawer').classList.remove('open');
  $('.overlay').classList.remove('visible');
  $('.cart-drawer').setAttribute('aria-hidden', 'true');
  document.body.classList.remove('cart-open');
}

function saveCart() {
  localStorage.setItem('rac-cart', JSON.stringify(state.cart));
  const count = state.cart.reduce((sum, item) => sum + item.quantity, 0);
  $$('.cart-count').forEach((el) => {
    el.textContent = count;
    el.classList.toggle('has-items', count > 0);
  });
  renderCart();
}

function cartItems() {
  return state.cart.map((entry) => ({ ...entry, painting: state.paintings.find((item) => item.id === entry.id) })).filter((entry) => entry.painting);
}

function renderCart() {
  const items = cartItems();
  const list = $('.cart-items');
  const bottom = $('.cart-bottom');
  const success = $('.cart-success');
  if (bottom) bottom.style.display = 'block';
  if (success) success.style.display = 'none';

  const total = items.filter((item) => !item.painting.soldOut).reduce((sum, item) => sum + item.painting.price * item.quantity, 0);
  $('.cart-total b').textContent = currency(total);
  if (!items.length) {
    list.innerHTML = '<p class="empty-cart">Your art collection is waiting.<br />Find a piece you love.</p>';
    return;
  }
  list.innerHTML = items.map(({ painting, quantity }) => `
    <article class="cart-item">
      <img src="${escapeAttribute(painting.image)}" ${imageStyle(painting.position)} alt="${escapeAttribute(painting.title)}" />
      <div><h4>${escapeHtml(painting.title)}</h4><p>${escapeHtml(painting.medium)}</p>${painting.soldOut ? '<p class="sold-out-cart">Sold out</p>' : `<p>Quantity: ${quantity}</p>`}<button class="remove-item" data-remove-cart="${escapeAttribute(painting.id)}">Remove</button></div>
      <b>${painting.soldOut ? 'Sold out' : currency(painting.price * quantity)}</b>
    </article>`).join('');
}

async function addToCart(id) {
  const painting = state.paintings.find((item) => item.id === id);
  if (!painting) return;
  if (painting.soldOut) { toast('This painting is sold out.', true); return; }
  const existing = state.cart.find((item) => item.id === id);
  if (existing) existing.quantity += 1;
  else state.cart.push({ id, quantity: 1 });
  saveCart();
  if (state.token) {
    try { await api('/api/cart', { method: 'POST', body: JSON.stringify({ id, quantity: existing ? existing.quantity : 1 }) }); } catch {}
  }
  openCart();
  toast(`${painting.title} added to your cart.`);
}

async function removeFromCart(id) {
  state.cart = state.cart.filter((item) => item.id !== id);
  saveCart();
  if (state.token) {
    try { await api(`/api/cart/${id}`, { method: 'DELETE' }); } catch {}
  }
}

async function syncCart() {
  if (!state.token) return;
  try {
    const serverCart = await api('/api/cart/sync', { method: 'PUT', body: JSON.stringify({ cart: state.cart }) });
    state.cart = serverCart;
    saveCart();
  } catch {}
}

function renderProducts() {
  const grid = $('#product-grid');
  if (!state.paintings.length) {
    grid.innerHTML = '<p class="loader">New original work is on its way. Please check back soon.</p>';
    return;
  }
  let filtered = sortPaintings(state.paintings);
  if (state.filters.search) {
    const term = state.filters.search.toLowerCase();
    filtered = filtered.filter(p => [p.title, p.description, p.medium, p.size, p.category, p.artistName].filter(Boolean).some(value => String(value).toLowerCase().includes(term)));
  }
  if (state.filters.medium) {
    filtered = filtered.filter(p => mediumGroup(p.medium) === state.filters.medium);
  }
  if (state.filters.price) {
    filtered = filtered.filter(p => {
      if (state.filters.price === 'under5000') return p.price < 5000;
      if (state.filters.price === '5000-10000') return p.price >= 5000 && p.price <= 10000;
      if (state.filters.price === 'over10000') return p.price > 10000;
      return true;
    });
  }

  if (!filtered.length) {
    grid.innerHTML = '<p class="loader" style="grid-column: 1 / -1;">No paintings found matching your criteria.</p>';
    return;
  }

  grid.innerHTML = filtered.map((painting) => `
    <article class="product-card">
      <button class="product-image" data-product-detail="${escapeAttribute(painting.id)}" data-open-image-viewer="${escapeAttribute(painting.id)}" data-image-index="0" aria-label="View ${escapeAttribute(painting.title)} full image">
        <img src="${escapeAttribute(painting.image)}" ${imageStyle(painting.position)} alt="${escapeAttribute(painting.title)}" loading="lazy" decoding="async" />
        <span class="product-category">${escapeHtml(painting.category)}</span>
        <span class="product-tap-hint">Tap to view full image ↗</span>
        ${painting.soldOut ? '<span class="product-status sold-out">Sold out</span>' : ''}
      </button>
      <div class="product-info"><h3>${escapeHtml(painting.title)}</h3><b>${currency(painting.price)}</b><p>${escapeHtml(painting.size)} · ${escapeHtml(painting.medium)}</p>${painting.soldOut ? '<span class="product-add sold-out-label">Sold out</span>' : `<button class="product-add" data-add-cart="${escapeAttribute(painting.id)}">Add to cart +</button>`}</div>
    </article>`).join('');
}

function showProduct(id) {
  const painting = state.paintings.find((item) => item.id === id);
  if (!painting) return;
  const images = paintingImages(painting);
  const whatsappText = encodeURIComponent(`Hi Rohane's Art Center, I'm interested in buying "${painting.title}" (${currency(painting.price)}). Please let me know if it's still available.`);
  const saleAction = painting.soldOut
    ? '<p class="product-sold-out-note">Sold out — this original is no longer available to purchase.</p>'
    : `<button class="button button-dark" data-add-cart="${escapeAttribute(painting.id)}">Add to collection <span>↗</span></button><a class="button button-whatsapp" style="margin-top: 10px; display: flex; text-decoration: none;" href="https://wa.me/919619955782?text=${whatsappText}" target="_blank" rel="noreferrer" id="chat-to-buy-${escapeAttribute(painting.id)}"><span style="font-size:20px;">💬</span> Chat to Buy <span>↗</span></a>`;
  $('.product-detail').innerHTML = `
    <div class="product-detail-visual"><button class="product-detail-image" data-open-image-viewer="${escapeAttribute(painting.id)}" aria-label="View ${escapeAttribute(painting.title)} full image"><img src="${escapeAttribute(images[0] || painting.image)}" ${imageStyle(painting.position)} alt="${escapeAttribute(painting.title)}" /><span class="product-image-hint">Tap to view full image ↗</span></button>${images.length > 1 ? `<div class="product-thumbnails" aria-label="More views of ${escapeAttribute(painting.title)}">${images.map((image, index) => `<button type="button" class="product-thumbnail${index === 0 ? ' active' : ''}" data-open-image-viewer="${escapeAttribute(painting.id)}" data-image-index="${index}" aria-label="View image ${index + 1}"><img src="${escapeAttribute(image)}" alt="" /></button>`).join('')}</div>` : ''}</div>
    <div class="product-detail-copy"><p class="eyebrow"><span class="brush-dot"></span> Original ${escapeHtml(painting.category)}</p><h3>${escapeHtml(painting.title)}</h3><p>By ${escapeHtml(painting.artistName)}</p><p>${escapeHtml(painting.description)}</p><div class="product-meta"><div><span>Medium</span><b>${escapeHtml(painting.medium)}</b></div><div><span>Size</span><b>${escapeHtml(painting.size)}</b></div></div><p class="product-price" style="margin-bottom: 5px;">${currency(painting.price)}</p>${saleAction}</div>`;
  openModal('product-modal');
}

function renderImageViewer() {
  const painting = state.paintings.find((item) => item.id === state.viewer.paintingId);
  if (!painting) return;
  const images = paintingImages(painting);
  if (!images.length) return;
  state.viewer.index = Math.max(0, Math.min(state.viewer.index, images.length - 1));
  const image = images[state.viewer.index];
  $('.viewer-image').src = image;
  $('.viewer-image').alt = painting.title;
  $('.viewer-image').style.objectPosition = painting.position || '50% 50%';
  $('.viewer-title').textContent = painting.title;
  $('.viewer-counter').textContent = images.length > 1 ? `${state.viewer.index + 1} / ${images.length}` : 'Original artwork';
  $('.viewer-thumbnails').innerHTML = images.length > 1
    ? images.map((item, index) => `<button type="button" class="viewer-thumbnail${index === state.viewer.index ? ' active' : ''}" data-viewer-thumb="${index}" aria-label="View image ${index + 1}"><img src="${escapeAttribute(item)}" alt="" /></button>`).join('')
    : '';
  $$('[data-viewer-prev], [data-viewer-next]').forEach((button) => { button.disabled = images.length < 2; });
}

function renderPortfolioViewer() {
  const project = state.portfolioViewer;
  if (!project) return;
  const images = project.images?.length ? project.images : [project.image];
  if (!images.length) return;
  state.portfolioViewer.index = Math.max(0, Math.min(state.portfolioViewer.index, images.length - 1));
  $('.viewer-image').src = images[state.portfolioViewer.index];
  $('.viewer-image').alt = project.title;
  $('.viewer-image').style.objectPosition = project.position || '50% 50%';
  $('.viewer-title').textContent = project.title;
  $('.viewer-counter').textContent = images.length > 1 ? `${state.portfolioViewer.index + 1} / ${images.length}` : 'Portfolio artwork';
  $('.viewer-thumbnails').innerHTML = images.length > 1
    ? images.map((image, index) => `<button type="button" class="viewer-thumbnail${index === state.portfolioViewer.index ? ' active' : ''}" data-viewer-thumb="${index}" aria-label="View image ${index + 1}"><img src="${escapeAttribute(image)}" alt="" /></button>`).join('')
    : '';
  $$('[data-viewer-prev], [data-viewer-next]').forEach((button) => { button.disabled = images.length < 2; });
}

function openPortfolioViewer(project) {
  state.portfolioViewer = { ...project, index: 0 };
  renderPortfolioViewer();
  openModal('image-viewer-modal');
}

function openImageViewer(id, index = 0) {
  state.portfolioViewer = null;
  state.viewer = { paintingId: id, index: Number(index) || 0 };
  renderImageViewer();
  openModal('image-viewer-modal');
  api(`/api/paintings/${encodeURIComponent(id)}`).then((detail) => {
    const paintingIndex = state.paintings.findIndex((item) => item.id === detail.id);
    if (paintingIndex > -1) state.paintings[paintingIndex] = detail;
    if (state.viewer.paintingId === id) renderImageViewer();
  }).catch(() => {});
}

function changeViewer(step) {
  const painting = state.paintings.find((item) => item.id === state.viewer.paintingId);
  const images = paintingImages(painting);
  if (images.length < 2) return;
  state.viewer.index = (state.viewer.index + step + images.length) % images.length;
  renderImageViewer();
}

function changeActiveViewer(step) {
  if (state.portfolioViewer) {
    const images = state.portfolioViewer.images?.length ? state.portfolioViewer.images : [state.portfolioViewer.image];
    if (images.length < 2) return;
    state.portfolioViewer.index = (state.portfolioViewer.index + step + images.length) % images.length;
    renderPortfolioViewer();
    return;
  }
  changeViewer(step);
}

function portfolioGalleryItems() {
  const projects = state.portfolio?.projects;
  if (!Array.isArray(projects) || !projects.length) return galleryItems;
  return projects
    .filter(project => project.visible !== false)
    .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0))
    .flatMap(project => {
      const images = [...new Set([project.image, ...(Array.isArray(project.images) ? project.images : [])].filter(Boolean))];
      return (images.length ? images : ['/assets/portfolio-artwork.webp']).map((image, index) => ({
        title: index ? `${project.title || 'Untitled project'} — View ${index + 1}` : (project.title || 'Untitled project'),
        label: [project.category, project.description].filter(Boolean).join(' · '),
        category: project.category || 'Other work',
        image,
        images,
        position: project.position || '50% 50%',
        featured: Boolean(project.featured) && index === 0,
        featuredOrder: Number.isFinite(Number(project.featuredOrder)) ? Number(project.featuredOrder) : 999,
      }));
    });
}

const PORTFOLIO_CATEGORY_LABELS = {
    'Idol Painting': 'Idol Painting',
    Portraits: 'Portraits',
    'Wall & Mural Painting': 'Wall Murals',
    'Studio & Canvas': 'Studio & Canvas',
    'Exhibitions & Events': 'Exhibitions',
    'Sketches & Studies': 'Sketches',
    'Classes & Workshops': 'Workshops',
};

function renderPortfolioContent(portfolio) {
  if (!portfolio || !Array.isArray(portfolio.projects)) return;
  state.portfolio = portfolio;
  const items = portfolioGalleryItems();
  const count = $('.portfolio-count');
  if (count) {
    const visibleProjects = portfolio.projects.filter(project => project.visible !== false).length;
    count.textContent = `${visibleProjects} works · Studio archive`;
  }

  const filterWrap = $('.portfolio-filters');
  if (filterWrap) {
    const categoryOrder = Object.keys(PORTFOLIO_CATEGORY_LABELS);
    const categories = categoryOrder.filter(category => items.some(item => item.category === category));
    filterWrap.innerHTML = [
      '<button class="portfolio-filter active" type="button" data-portfolio-filter="All work" aria-pressed="true">All Works</button>',
      ...categories.map(category => `<button class="portfolio-filter" type="button" data-portfolio-filter="${escapeAttribute(category)}" aria-pressed="false">${escapeHtml(PORTFOLIO_CATEGORY_LABELS[category])}</button>`),
    ].join('');
  }

  renderPortfolioHighlights();
}

function renderPortfolioHighlights(category = 'All work') {
  const grid = $('.portfolio-grid');
  if (grid) {
    const items = portfolioGalleryItems().filter(item => !/ — View \d+$/.test(item.title));
    const filtered = category === 'All work' ? items : items.filter(item => item.category === category);
    const featured = filtered.filter(item => item.featured).sort((a, b) => a.featuredOrder - b.featuredOrder);
    const highlights = [...featured, ...filtered.filter(item => !item.featured)].slice(0, 13);
    state.portfolioHighlights = highlights;
    grid.innerHTML = highlights.map((item, index) => `<button class="art-tile" type="button" data-portfolio-view="${index}" aria-label="View ${escapeAttribute(item.title)}"><img class="art-tile-image" src="${escapeAttribute(item.image)}" ${imageStyle(item.position)} loading="eager" decoding="async" alt="${escapeAttribute(item.title)}" /><span><small>${escapeHtml(PORTFOLIO_CATEGORY_LABELS[item.category] || item.category)}</small><strong>${escapeHtml(item.title)}</strong><i>→</i></span></button>`).join('');
    const images = [...grid.querySelectorAll('.art-tile-image')];
    images.forEach(image => {
      image.addEventListener('load', layoutPortfolioMasonry, { once: true });
      image.addEventListener('error', layoutPortfolioMasonry, { once: true });
    });
    layoutPortfolioMasonry();
    grid.classList.toggle('portfolio-grid-filtered', category !== 'All work');
  }
}

function layoutPortfolioMasonry() {
  const grid = $('.portfolio-grid');
  if (!grid) return;
  const cards = [...grid.querySelectorAll('.art-tile')]
    .sort((a, b) => Number(a.dataset.portfolioView) - Number(b.dataset.portfolioView));
  if (!cards.length) return;
  const images = cards.map(card => card.querySelector('.art-tile-image'));
  if (images.some(image => !image.complete)) return;

  const columnCount = Math.min(window.matchMedia('(max-width: 780px)').matches ? 2 : 3, cards.length);
  const gap = 10;
  const columnWidth = (grid.clientWidth - gap * (columnCount - 1)) / columnCount;
  const columnHeights = Array(columnCount).fill(0);
  const columns = Array.from({ length: columnCount }, () => []);
  const heightFor = image => image.naturalWidth && image.naturalHeight
    ? columnWidth * image.naturalHeight / image.naturalWidth + 2
    : columnWidth * .75;

  cards.slice(0, columnCount).forEach((card, index) => {
    columns[index].push(card);
    columnHeights[index] += heightFor(card.querySelector('.art-tile-image')) + gap;
  });
  const remainingCards = cards.slice(columnCount).sort((a, b) =>
    heightFor(b.querySelector('.art-tile-image')) - heightFor(a.querySelector('.art-tile-image'))
  );
  remainingCards.forEach(card => {
    const column = columnHeights.indexOf(Math.min(...columnHeights));
    columns[column].push(card);
    columnHeights[column] += heightFor(card.querySelector('.art-tile-image')) + gap;
  });

  grid.style.gridTemplateColumns = `repeat(${columnCount}, minmax(0, 1fr))`;
  grid.replaceChildren(...columns.map(cardsInColumn => {
    const column = document.createElement('div');
    column.className = 'portfolio-column';
    column.append(...cardsInColumn);
    return column;
  }));
}

async function loadPortfolio() {
  try {
    const data = await api('/api/portfolio');
    renderPortfolioContent(data.portfolio);
  } catch { /* the checked-in gallery remains available as a fallback */ }
}

function showGallery(category = 'All work') {
  const allItems = portfolioGalleryItems();
  const items = category === 'All work' ? allItems : allItems.filter(item => item.category === category);
  $$('.portfolio-filter').forEach(button => button.classList.toggle('active', button.dataset.portfolioFilter === category));
  const heading = $('#gallery-category');
  if (heading) heading.textContent = category === 'All work' ? 'Every artwork has a story.' : `${category}.`;
  $('.full-gallery').innerHTML = items.map((item) => `
    <article class="gallery-card"><img src="${item.image}" ${imageStyle(item.position)} alt="${escapeAttribute(item.title)}" loading="lazy" decoding="async" /><p>${escapeHtml(item.title)}<br /><small>${escapeHtml(item.label)}</small></p></article>`).join('');
  openModal('gallery-modal');
}

function openAuth(mode = 'login') {
  state.authMode = mode;
  const box = $('.auth-modal-box');
  box.classList.toggle('signup', mode === 'signup');
  $('.auth-title').textContent = mode === 'signup' ? 'Join our art circle' : 'Welcome back';
  $('.auth-subtitle').textContent = mode === 'signup' ? 'Create an account to follow your orders and enquiries.' : 'Sign in to follow your orders and enquiries.';
  $('.auth-form button').innerHTML = `${mode === 'signup' ? 'Create account' : 'Sign in'} <span>↗</span>`;
  $('.auth-switch').innerHTML = mode === 'signup'
    ? 'Already have an account? <button data-toggle-auth="login">Sign in</button>'
    : 'New here? <button data-toggle-auth="signup">Create an account</button>';
  $('.auth-form').reset();
  openModal('auth-modal');
}

async function restoreOAuthSession() {
  const params = new URLSearchParams(location.hash.startsWith('#') ? location.hash.slice(1) : '');
  const accessToken = params.get('access_token');
  const refreshToken = params.get('refresh_token');
  const errorDescription = params.get('error_description');

  if (errorDescription) {
    history.replaceState(null, '', `${location.pathname}${location.search}`);
    toast(decodeURIComponent(errorDescription.replace(/\+/g, ' ')), true);
    return false;
  }
  if (!accessToken || !refreshToken) return false;

  try {
    const data = await api('/api/auth/session', {
      method: 'POST',
      body: JSON.stringify({ accessToken, refreshToken }),
    }, false);
    state.token = '';
    state.refreshToken = '';
    state.user = data.user;
    localStorage.removeItem('rac-token');
    localStorage.removeItem('rac-refresh-token');
    history.replaceState(null, '', `${location.pathname}${location.search}`);
    return true;
  } catch (error) {
    history.replaceState(null, '', `${location.pathname}${location.search}`);
    toast(error.message, true);
    return false;
  }
}

async function startOAuth(provider) {
  const button = $(`[data-oauth="${provider}"]`);
  if (button) button.disabled = true;
  try {
    const data = await api(`/api/auth/oauth/${encodeURIComponent(provider)}`);
    if (!data.url) throw new Error('This sign-in provider is not available yet.');
    window.location.assign(data.url);
  } catch (error) {
    toast(error.message, true);
    if (button) button.disabled = false;
  }
}

function userLabel() {
  const button = $('.account-button');
  if (!button) return;
  const label = $('.account-label', button);
  if (label) label.textContent = 'Profile';
  if (!state.user) { button.setAttribute('aria-label', 'Profile'); return; }
  button.setAttribute('aria-label', state.user.role === 'admin' ? 'Open studio dashboard' : 'Open my account');
}

async function loadUser() {
  try {
    if (state.token && state.refreshToken) {
      try {
        await api('/api/auth/session', {
          method: 'POST',
          body: JSON.stringify({ accessToken: state.token, refreshToken: state.refreshToken }),
        }, false);
        state.token = '';
        state.refreshToken = '';
        localStorage.removeItem('rac-token');
        localStorage.removeItem('rac-refresh-token');
      } catch { /* the refresh path below handles expired legacy sessions */ }
    }
    let data;
    try {
      data = await api('/api/auth/me', {}, false);
    } catch {
      if (!(await refreshAuthSession())) return;
      data = await api('/api/auth/me', {}, false);
    }
    state.user = data.user;
    userLabel();
    await syncCart();
  } catch {
    state.token = ''; state.refreshToken = ''; state.user = null;
    localStorage.removeItem('rac-token'); localStorage.removeItem('rac-refresh-token'); userLabel();
  }
}

function profileFor(service) { return serviceProfiles[service] || serviceProfiles['Custom painting']; }

function fieldMarkup([name, label, type, choices]) {
  const full = type === 'textarea' || type === 'file' ? ' full' : '';
  const safeName = escapeAttribute(name);
  if (type === 'textarea') return `<label class="${full}">${escapeHtml(label)}<textarea name="${safeName}" data-detail="${safeName}" ${name === 'message' ? 'required' : ''}></textarea></label>`;
  if (type === 'select') return `<label>${escapeHtml(label)}<select name="${safeName}" data-detail="${safeName}" required><option value="">Select one</option>${choices.map((choice) => `<option>${escapeHtml(choice)}</option>`).join('')}</select></label>`;
  if (type === 'file') return `<label class="file-label${full}">${escapeHtml(label)}<input type="file" name="${safeName}" data-file="${safeName}" accept="image/*" /></label>`;
  return `<label>${escapeHtml(label)}<input type="${type}" name="${safeName}" data-detail="${safeName}" ${name === 'message' ? 'required' : ''} /></label>`;
}

function openService(service) {
  state.selectedService = service;
  const profile = profileFor(service);
  const titles = {
    'Painting classes': 'Painting Classes Enquiry',
    'Custom portrait': 'Custom Portrait Enquiry',
    'Wall mural': 'Wall / Mural Painting Enquiry',
    'Idol painting': 'Idol Painting Enquiry',
    'Custom painting': 'Custom Painting Request',
  };
  $('.service-form-title').textContent = titles[service] || service;
  $('.service-form-intro').textContent = profile.intro;
  $('.service-form').innerHTML = `
    <label>Your name<input name="name" required autocomplete="name" /></label>
    <label>Phone number<input name="phone" required type="tel" autocomplete="tel" /></label>
    <label class="full">Email address<input name="email" type="email" autocomplete="email" /></label>
    ${profile.fields.map(fieldMarkup).join('')}
    <p class="form-disclaimer">We use these details only to reply to this enquiry. Our studio will contact you personally.</p>
    <button class="button button-dark" type="submit">Send enquiry <span>↗</span></button>`;
  openModal('service-modal');
}


function blobFromCanvas(canvas, type, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Could not process image.')), type, quality);
  });
}

async function readAsDataUrl(file) {
  if (!file) return '';
  if (!file.type.startsWith('image/')) throw new Error('Please choose a valid image file.');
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

async function submitService(form) {
  const submit = $('button[type="submit"]', form);
  submit.disabled = true; submit.textContent = 'Sending…';
  try {
    const data = new FormData(form);
    const details = {};
    $$('[data-detail]', form).forEach((input) => { details[input.name] = input.value.trim(); });
    const imageInput = $('[data-file]', form);
    const referenceImage = imageInput?.files?.[0] ? await readAsDataUrl(imageInput.files[0]) : '';
    await api('/api/enquiries', { method: 'POST', body: JSON.stringify({ service: state.selectedService, name: data.get('name'), phone: data.get('phone'), email: data.get('email'), details, referenceImage }) });
    closeModals();
    toast('Your enquiry is with us. We’ll be in touch soon!');
  } catch (error) {
    toast(error.message, true);
  } finally {
    submit.disabled = false; submit.innerHTML = 'Send enquiry <span>↗</span>';
  }
}

async function submitQuickEnquiry(form) {
  const submit = $('button[type="submit"]', form);
  submit.disabled = true;
  submit.textContent = 'Sending…';
  try {
    const data = new FormData(form);
    await api('/api/enquiries', {
      method: 'POST',
      body: JSON.stringify({
        service: data.get('service'),
        name: data.get('name'),
        phone: data.get('phone'),
        email: data.get('email'),
        details: { message: data.get('message') }
      })
    });
    form.reset();
    toast('Your enquiry is with us. We’ll get back to you soon!');
  } catch (error) {
    toast(error.message, true);
  } finally {
    submit.disabled = false;
    submit.innerHTML = 'Send enquiry <span>→</span>';
  }
}

async function submitAuth(form) {
  const button = $('button[type="submit"]', form);
  button.disabled = true;
  try {
    const formData = new FormData(form);
    const payload = { email: formData.get('email'), password: formData.get('password') };
    if (state.authMode === 'signup') {
      payload.name = formData.get('name');
      if (formData.get('applyAsArtist')) payload.applyAsArtist = true;
    }
    const data = await api(`/api/auth/${state.authMode === 'signup' ? 'signup' : 'login'}`, { method: 'POST', body: JSON.stringify(payload) });
    if (data.requiresEmailConfirmation) {
      closeModals();
      toast(data.message || 'Check your email to confirm your account.');
      return;
    }
    if (!data.user) throw new Error('Could not start your session.');
    state.token = ''; state.refreshToken = ''; state.user = data.user;
    localStorage.removeItem('rac-token');
    localStorage.removeItem('rac-refresh-token');
    userLabel(); closeModals();
    await syncCart();
    if (state.user.role === 'admin') {
      // Redirect admin straight to the dedicated studio dashboard
      window.location.href = '/admin';
      return;
    }
    toast('Welcome to Rohane’s Art Center.');
    if (location.hash === '#dashboard' || location.hash.startsWith('#account') || location.pathname === '/account') renderDashboard();
  } catch (error) {
    toast(error.message, true);
  } finally { button.disabled = false; }
}

function detailList(details) {
  return Object.entries(details || {}).filter(([, value]) => value).map(([key, value]) => `<small><b>${escapeHtml(key.replace(/([A-Z])/g, ' $1'))}:</b> ${escapeHtml(value)}</small>`).join('<br />') || '<small>No extra details</small>';
}

async function renderDashboard() {
  const dashboard = $('#dashboard');
  const site = $('#site-content');
  if (!state.user) {
    location.hash = '#home';
    toast('Please sign in to view your dashboard.');
    openAuth();
    return;
  }
  site.hidden = true; dashboard.hidden = false; $('.site-header').hidden = true;
  $('footer').hidden = state.user.role === 'admin';
  const main = $('.dashboard-main');
  if (state.user.role === 'admin') {
    let enquiries = [], orders = [], pendingArtists = [], auditLogs = [], allUsers = [];
    try {
      [enquiries, orders] = await Promise.all([api('/api/admin/enquiries'), api('/api/admin/orders')]);
      if (state.dashboardTab === 'artists') pendingArtists = await api('/api/admin/artists/pending');
      if (state.dashboardTab === 'audit') auditLogs = await api('/api/admin/audit_logs');
      if (state.dashboardTab === 'users') allUsers = await api('/api/admin/users');
    } catch (error) { toast(error.message, true); }
    main.innerHTML = adminDashboardMarkup(enquiries, orders, pendingArtists, auditLogs, allUsers);
  } else {
    let enquiries = [], orders = [];
    try { [enquiries, orders] = await Promise.all([api('/api/enquiries/mine'), api('/api/orders/mine')]); } catch (error) { toast(error.message, true); }
    main.innerHTML = customerDashboardMarkup(enquiries, orders);
  }
}

function adminDashboardMarkup(enquiries, orders, pendingArtists, auditLogs, allUsers = []) {
  const grouped = Object.fromEntries(Object.keys(serviceProfiles).map((service) => [service, enquiries.filter((item) => item.service === service)]));
  const tab = state.dashboardTab;
  const tabs = [
    ['overview', 'Overview'],
    ['paintings', 'Canvas paintings'],
    ['enquiries', 'All enquiries'],
    ...Object.keys(grouped).map((service) => [`service:${service}`, service]),
    ['orders', 'Orders'],
    ['artists', 'Pending Artists'],
    ['users', 'Manage Users'],
    ['audit', 'Audit Logs']
  ];
  let panel = '';
  if (tab === 'paintings') panel = adminPaintingsMarkup();
  else if (tab === 'orders') panel = adminOrdersTableMarkup(orders);
  else if (tab === 'artists') panel = pendingArtistsMarkup(pendingArtists);
  else if (tab === 'audit') panel = auditLogsMarkup(auditLogs);
  else if (tab === 'users') panel = adminUsersMarkup(allUsers);
  else if (tab === 'enquiries') panel = enquiriesTableMarkup(enquiries);
  else if (tab.startsWith('service:')) panel = enquiriesTableMarkup(grouped[tab.slice(8)] || []);
  else panel = `<div class="dashboard-panel"><div class="dashboard-panel-heading"><h2>At a glance</h2></div><div class="summary-grid"><div class="summary-card"><span>New enquiries</span><b>${enquiries.length}</b><small>Across every service</small></div><div class="summary-card"><span>Canvas pieces</span><b>${state.paintings.length}</b><small>Available in the shop</small></div><div class="summary-card"><span>WhatsApp orders</span><b>${orders.length}</b><small>Ready to follow up</small></div></div><p class="dashboard-note">Use the tabs to manage original paintings and follow up on requests. Your customer data stays behind the protected admin API.</p></div>`;
  return `<p class="eyebrow"><span class="brush-dot"></span> Studio administration</p><h1>Good to see you,<br /><i>artist.</i></h1><p>Manage the collection, enquiries and orders from one place.</p><nav class="dashboard-tabs">${tabs.map(([value, label]) => `<button data-dashboard-tab="${escapeAttribute(value)}" class="${tab === value ? 'active' : ''}">${escapeHtml(label)}${value.startsWith('service:') ? ` (${grouped[value.slice(8)].length})` : ''}</button>`).join('')}</nav>${panel}`;
}

function adminOrdersTableMarkup(orders) {
  if (!orders.length) return '<p class="dashboard-empty">No mock checkout orders yet.</p>';
  return `<div class="dashboard-table-wrap"><table class="dashboard-table"><thead><tr><th>Order</th><th>When</th><th>Paintings</th><th>Total</th><th>Status</th><th>Actions</th></tr></thead><tbody>${orders.map((order) => `<tr><td><b>${escapeHtml(order.id.slice(-8).toUpperCase())}</b></td><td><small>${dateText(order.createdAt)}</small></td><td>${order.items.map((item) => `<b>${escapeHtml(item.title)} × ${item.quantity}</b>`).join('')}</td><td>${currency(order.total)}</td><td><span class="badge">${escapeHtml(order.status)}</span></td><td>${order.status !== 'Refunded' ? `<button class="small-button" data-refund-order="${escapeAttribute(order.id)}">Mark Refunded</button>` : ''}</td></tr>`).join('')}</tbody></table></div>`;
}

function pendingArtistsMarkup(artists) {
  if (!artists || !artists.length) return '<p class="dashboard-empty">No pending artist applications.</p>';
  return `<div class="dashboard-table-wrap"><table class="dashboard-table"><thead><tr><th>Artist Name</th><th>Applied</th><th>Status</th><th>Actions</th></tr></thead><tbody>${artists.map((artist) => `<tr><td><b>${escapeHtml(artist.name)}</b></td><td><small>${dateText(artist.created_at)}</small></td><td><span class="badge">${escapeHtml(artist.status)}</span></td><td><div class="dashboard-actions"><button class="small-button" data-approve-artist="${escapeAttribute(artist.id)}">Approve</button><button class="small-button" data-reject-artist="${escapeAttribute(artist.id)}">Reject</button></div></td></tr>`).join('')}</tbody></table></div>`;
}

function auditLogsMarkup(logs) {
  if (!logs || !logs.length) return '<p class="dashboard-empty">No audit logs available.</p>';
  return `<div class="dashboard-table-wrap"><table class="dashboard-table"><thead><tr><th>When</th><th>Admin</th><th>Action</th></tr></thead><tbody>${logs.map((log) => `<tr><td><small>${dateText(log.created_at)}</small></td><td><b>${escapeHtml(log.profiles?.name || 'Unknown')}</b></td><td>${escapeHtml(log.action)}</td></tr>`).join('')}</tbody></table></div>`;
}

function adminUsersMarkup(users) {
  if (!users || !users.length) return '<p class="dashboard-empty">No users found.</p>';
  const roleOptions = (currentRole, userId) => ['customer', 'artist', 'admin'].map(r =>
    `<option value="${r}" ${r === currentRole ? 'selected' : ''}>${r}</option>`
  ).join('');
  const statusOptions = (currentStatus) => ['active', 'pending', 'rejected'].map(s =>
    `<option value="${s}" ${s === currentStatus ? 'selected' : ''}>${s}</option>`
  ).join('');
  return `<div class="dashboard-panel"><div class="dashboard-panel-heading"><h2>All Users</h2><span class="badge">${users.length} total</span></div><div class="dashboard-table-wrap"><table class="dashboard-table"><thead><tr><th>Name</th><th>Email</th><th>Joined</th><th>Role</th><th>Status</th><th>Actions</th></tr></thead><tbody>${users.map(u => `<tr><td><b>${escapeHtml(u.name || '—')}</b></td><td><small>${escapeHtml(u.email)}</small></td><td><small>${dateText(u.created_at)}</small></td><td><span class="badge">${escapeHtml(u.role)}</span></td><td><span class="badge badge-status-${escapeAttribute(u.status)}">${escapeHtml(u.status)}</span></td><td><div class="dashboard-actions" style="gap:6px;flex-wrap:wrap;"><select class="small-select" data-change-role="${escapeAttribute(u.id)}">${roleOptions(u.role, u.id)}</select><button class="small-button" data-apply-role="${escapeAttribute(u.id)}">Set role</button><select class="small-select" data-change-status="${escapeAttribute(u.id)}">${statusOptions(u.status)}</select><button class="small-button" data-apply-status="${escapeAttribute(u.id)}">Set status</button></div></td></tr>`).join('')}</tbody></table></div></div>`;
}

async function changeUserRole(userId) {
  const sel = $(`[data-change-role="${userId}"]`);
  if (!sel) return;
  const role = sel.value;
  try {
    await api(`/api/admin/users/${userId}/role`, { method: 'PATCH', body: JSON.stringify({ role }) });
    toast(`Role updated to ${role}.`);
    state.dashboardTab = 'users';
    renderDashboard();
  } catch (e) { toast(e.message, true); }
}

async function changeUserStatus(userId) {
  const sel = $(`[data-change-status="${userId}"]`);
  if (!sel) return;
  const status = sel.value;
  try {
    await api(`/api/admin/users/${userId}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
    toast(`Status updated to ${status}.`);
    state.dashboardTab = 'users';
    renderDashboard();
  } catch (e) { toast(e.message, true); }
}

function customerDashboardMarkup(enquiries, orders) {
  const name = state.user.name || 'Art lover';
  const firstName = name.split(' ')[0];
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase() || 'A';
  const enquiryLabel = enquiries.length === 1 ? 'enquiry' : 'enquiries';
  const orderLabel = orders.length === 1 ? 'order' : 'orders';
  return `<div class="account-page">
    <section class="account-hero"><div><p class="eyebrow"><span class="brush-dot"></span> Your art circle</p><h1>Welcome back,<br /><i>${escapeHtml(firstName)}.</i></h1><p class="account-hero-copy">Keep your art requests, canvas orders and studio conversations in one calm place.</p></div><div class="account-profile-card"><div class="account-avatar">${escapeHtml(initials)}</div><div class="account-profile-copy"><strong>${escapeHtml(name)}</strong><span>${escapeHtml(state.user.email || '')}</span><small>Member since your first enquiry</small></div><button class="account-signout" type="button" data-account-action="signout">Sign out</button></div></section>
    <div class="account-layout"><aside class="account-side-panel"><p class="account-side-label">Your space</p><nav class="account-nav" aria-label="Account navigation"><a class="active" href="#account">Overview</a><a href="#account-enquiries">My enquiries</a><a href="#account-orders">Canvas orders</a></nav><div class="account-side-note"><span>✦</span><p>Have an idea for a painting, portrait or mural?</p><button type="button" data-open-service="Custom painting">Start an enquiry <span>→</span></button></div></aside><main class="account-content"><div class="account-stat-grid"><div class="account-stat-card"><span>Open conversations</span><b>${enquiries.length}</b><small>${enquiryLabel} with the studio</small></div><div class="account-stat-card"><span>Canvas orders</span><b>${orders.length}</b><small>${orderLabel} in your history</small></div><div class="account-stat-card account-stat-highlight"><span>Saved for later</span><b>${state.cart.length}</b><small>pieces in your collection</small></div></div><section class="account-card" id="account-enquiries"><div class="account-card-heading"><div><p class="eyebrow">Studio conversations</p><h2>Your enquiries</h2></div><button class="button button-line" type="button" data-open-service="Custom painting">New enquiry <span>↗</span></button></div>${enquiries.length ? enquiriesTableMarkup(enquiries) : '<div class="account-empty"><span>✎</span><h3>Your next idea starts here.</h3><p>Tell us what you would like to make and we will get back to you personally.</p><button class="button button-dark" type="button" data-open-service="Custom painting">Start an enquiry <span>↗</span></button></div>'}</section><section class="account-card" id="account-orders"><div class="account-card-heading"><div><p class="eyebrow">Your collection</p><h2>Canvas orders</h2></div><a class="button button-line" href="/#shop">Browse originals <span>↗</span></a></div>${orders.length ? ordersTableMarkup(orders) : '<div class="account-empty account-empty-compact"><span>◌</span><h3>No canvas orders yet.</h3><p>Find an original that feels like yours.</p><a class="button button-dark" href="/#shop">Explore the shop <span>↗</span></a></div>'}</section></main></div>
  </div>`;
}

async function signOut() {
  await api('/api/auth/logout', { method: 'POST' }, false).catch(() => {});
  state.token = ''; state.refreshToken = ''; state.user = null;
  localStorage.removeItem('rac-token');
  localStorage.removeItem('rac-refresh-token');
  userLabel();
  window.location.href = '/';
}

function adminPaintingsMarkup() {
  return `<div class="dashboard-panel"><div class="dashboard-panel-heading"><h2>Canvas paintings</h2><span class="badge">${state.paintings.length} in shop</span></div><form class="admin-form" id="painting-form"><input type="hidden" name="id" /><label>Painting title<input name="title" required /></label><label>Price (₹)<input name="price" required type="number" min="0" /></label><label>Size<input name="size" required placeholder="e.g. 18 × 24 in" /></label><label>Medium<input name="medium" required placeholder="e.g. Acrylic on canvas" /></label><label>Category<input name="category" required placeholder="e.g. Still life" /></label><label>Image crop position<input name="position" placeholder="e.g. 50% 50%" /></label><label class="full">Description<textarea name="description" required></textarea></label><label class="full">Painting images <small>(select up to 8 views)</small><input name="imageFile" type="file" accept="image/*" multiple /><input name="image" type="hidden" /><input name="images" type="hidden" /></label><button class="button button-dark" type="submit">Save painting <span>↗</span></button></form><div class="dashboard-table-wrap"><table class="dashboard-table"><thead><tr><th>Painting</th><th>Details</th><th>Price</th><th>Status</th><th></th></tr></thead><tbody>${state.paintings.map((painting) => `<tr><td><b>${escapeHtml(painting.title)}</b><small>${escapeHtml(painting.category)}${paintingImages(painting).length > 1 ? ` · ${paintingImages(painting).length} views` : ''}</small></td><td>${escapeHtml(painting.size)}<br /><small>${escapeHtml(painting.medium)}</small></td><td>${currency(painting.price)}</td><td><span class="badge ${painting.soldOut ? 'sold-out-badge' : ''}">${painting.soldOut ? 'Sold out' : 'Available'}</span></td><td><div class="dashboard-actions"><button class="small-button" data-edit-painting="${escapeAttribute(painting.id)}">Edit</button><button class="small-button" data-toggle-sold="${escapeAttribute(painting.id)}">${painting.soldOut ? 'Mark available' : 'Mark sold out'}</button><button class="small-button" data-delete-painting="${escapeAttribute(painting.id)}">Delete</button></div></td></tr>`).join('')}</tbody></table></div></div>`;
}

function enquiriesTableMarkup(enquiries) {
  if (!enquiries.length) return '<p class="dashboard-empty">No enquiries yet. New messages will appear here.</p>';
  return `<div class="dashboard-table-wrap"><table class="dashboard-table"><thead><tr><th>When</th><th>Service</th><th>Person</th><th>Request</th><th>Status</th>${state.user.role === 'admin' ? '<th>Actions</th>' : ''}</tr></thead><tbody>${enquiries.map((item) => `<tr><td><small>${dateText(item.createdAt)}</small></td><td><b>${escapeHtml(item.service)}</b></td><td><b>${escapeHtml(item.name)}</b><small>${escapeHtml(item.phone)}<br />${escapeHtml(item.email)}</small></td><td>${detailList(item.details)}${item.referenceImage ? `<br /><small><a href="${escapeAttribute(item.referenceImage)}" target="_blank">View reference</a></small>` : ''}</td><td><span class="badge">${escapeHtml(item.status)}</span></td>${state.user.role === 'admin' ? `<td><div class="dashboard-actions">${item.status !== 'Contacted' && item.status !== 'Closed' ? `<button class="small-button" data-status-enquiry="${escapeAttribute(item.id)}" data-type="${escapeAttribute(item.service)}" data-status="Contacted">Mark Contacted</button>` : ''}${item.status !== 'Closed' ? `<button class="small-button" data-status-enquiry="${escapeAttribute(item.id)}" data-type="${escapeAttribute(item.service)}" data-status="Closed">Mark Closed</button>` : ''}</div></td>` : ''}</tr>`).join('')}</tbody></table></div>`;
}

async function updateEnquiryStatus(type, id, status) {
  try {
    await api(`/api/admin/enquiries/${encodeURIComponent(type)}/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
    toast(`Enquiry marked as ${status}.`);
    renderDashboard();
  } catch(e) { toast(e.message, true); }
}

function ordersTableMarkup(orders) {
  if (!orders.length) return '<p class="dashboard-empty">No mock checkout orders yet.</p>';
  return `<div class="dashboard-table-wrap"><table class="dashboard-table"><thead><tr><th>Order</th><th>When</th><th>Paintings</th><th>Total</th><th>Status</th></tr></thead><tbody>${orders.map((order) => `<tr><td><b>${escapeHtml(order.id.slice(-8).toUpperCase())}</b></td><td><small>${dateText(order.createdAt)}</small></td><td>${order.items.map((item) => `<b>${escapeHtml(item.title)} × ${item.quantity}</b><br />`).join('')}</td><td>${currency(order.total)}</td><td><span class="badge">${escapeHtml(order.status)}</span></td></tr>`).join('')}</tbody></table></div>`;
}

function leaveDashboard() {
  $('.site-header').hidden = false;
  window.location.href = '/';
  $('#dashboard').hidden = true; $('#site-content').hidden = false; $('footer').hidden = false;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function savePainting(form) {
  const button = $('button[type="submit"]', form);
  button.disabled = true;
  try {
    const data = Object.fromEntries(new FormData(form));
    const files = [...$('[name="imageFile"]', form).files];
    if (files.length) {
      data.images = await Promise.all(files.slice(0, 8).map(readAsDataUrl));
      data.image = data.images[0];
    }
    delete data.imageFile;
    const existing = data.id;
    const painting = await api(existing ? `/api/admin/paintings/${existing}` : '/api/admin/paintings', { method: existing ? 'PATCH' : 'POST', body: JSON.stringify(data) });
    const index = state.paintings.findIndex((item) => item.id === painting.id);
    if (index > -1) state.paintings[index] = painting; else state.paintings.unshift(painting);
    renderProducts(); saveCart(); state.dashboardTab = 'paintings'; renderDashboard(); toast('Painting saved in the shop.');
  } catch (error) { toast(error.message, true); } finally { button.disabled = false; }
}

async function deletePainting(id) {
  const painting = state.paintings.find((item) => item.id === id);
  if (!painting || !confirm(`Remove “${painting.title}” from the shop?`)) return;
  try {
    await api(`/api/admin/paintings/${id}`, { method: 'DELETE' });
    state.paintings = state.paintings.filter((item) => item.id !== id); state.cart = state.cart.filter((item) => item.id !== id); renderProducts(); saveCart(); renderDashboard(); toast('Painting removed from the shop.');
  } catch (error) { toast(error.message, true); }
}

async function toggleSoldOut(id) {
  const painting = state.paintings.find((item) => item.id === id);
  if (!painting) return;
  try {
    const updated = await api(`/api/admin/paintings/${id}`, { method: 'PATCH', body: JSON.stringify({ soldOut: !painting.soldOut }) });
    const index = state.paintings.findIndex((item) => item.id === id);
    if (index > -1) state.paintings[index] = updated;
    renderProducts(); saveCart(); state.dashboardTab = 'paintings'; renderDashboard();
    toast(updated.soldOut ? 'Painting marked sold out.' : 'Painting marked available.');
  } catch (error) { toast(error.message, true); }
}

async function editPainting(id) {
  let painting = state.paintings.find((item) => item.id === id);
  const form = $('#painting-form');
  if (!painting || !form) return;
  try {
    painting = await api(`/api/paintings/${encodeURIComponent(id)}`);
    const index = state.paintings.findIndex((item) => item.id === id);
    if (index > -1) state.paintings[index] = painting;
  } catch {}
  Object.entries(painting).forEach(([key, value]) => { const input = $(`[name="${key}"]`, form); if (input) input.value = value; });
  const imagesInput = $('[name="images"]', form);
  if (imagesInput) imagesInput.value = JSON.stringify(paintingImages(painting));
  form.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function approveArtist(id) {
  if (!confirm('Approve this artist application?')) return;
  try { await api(`/api/admin/artists/${id}/approve`, { method: 'POST' }); toast('Artist approved.'); renderDashboard(); } catch(e) { toast(e.message, true); }
}

async function rejectArtist(id) {
  if (!confirm('Reject this artist application?')) return;
  try { await api(`/api/admin/artists/${id}/reject`, { method: 'POST' }); toast('Artist rejected.'); renderDashboard(); } catch(e) { toast(e.message, true); }
}

async function refundOrder(id) {
  if (!confirm('Mark this order as refunded?')) return;
  try { await api(`/api/admin/orders/${id}/refund`, { method: 'PATCH' }); toast('Order marked as refunded.'); renderDashboard(); } catch(e) { toast(e.message, true); }
}

async function checkout() {
  if (!state.cart.length) { toast('Your cart is empty.'); return; }

  const items = cartItems();
  if (!items.length) { toast('Your cart is empty.'); return; }
  if (items.some(({ painting }) => painting.soldOut)) { toast('Remove sold-out paintings before ordering.', true); return; }

  // Build a detailed WhatsApp message
  const lines = [];
  lines.push('🎨 *Order from Rohane’s Art Center*');
  lines.push('');
  items.forEach(({ painting, quantity }) => {
    lines.push(`• *${painting.title}*`);
    if (painting.medium) lines.push(`  Medium: ${painting.medium}`);
    if (painting.size) lines.push(`  Size: ${painting.size}`);
    lines.push(`  Price: ${currency(painting.price)} × ${quantity} = ${currency(painting.price * quantity)}`);
  });
  const total = items.reduce((sum, { painting, quantity }) => sum + painting.price * quantity, 0);
  lines.push('');
  lines.push(`💰 *Total: ${currency(total)}*`);
  lines.push('');
  lines.push('Please confirm availability and share payment details. Thank you!');

  const waText = encodeURIComponent(lines.join('\n'));
  window.open(`https://wa.me/919619955782?text=${waText}`, '_blank', 'noreferrer');

  // Also record in Supabase if signed in
  if (state.user) {
    try {
      await api('/api/orders', { method: 'POST', body: JSON.stringify({ items: state.cart }) });
      state.cart = []; saveCart();
      $('.cart-bottom').style.display = 'none';
      $('.cart-success').style.display = 'block';
    } catch { /* order record failed silently — WhatsApp message already sent */ }
  }
}

function bindEvents() {
  document.addEventListener('click', async (event) => {
    const add = event.target.closest('[data-add-cart]');
    if (add) { addToCart(add.dataset.addCart); return; }
    const portfolioView = event.target.closest('[data-portfolio-view]');
    if (portfolioView) {
      const project = state.portfolioHighlights[Number(portfolioView.dataset.portfolioView)];
      if (project) openPortfolioViewer(project);
      return;
    }
    const openImage = event.target.closest('[data-open-image-viewer]');
    if (openImage) { openImageViewer(openImage.dataset.openImageViewer, openImage.dataset.imageIndex); return; }
    const viewerThumb = event.target.closest('[data-viewer-thumb]');
    if (viewerThumb) {
      if (state.portfolioViewer) {
        state.portfolioViewer.index = Number(viewerThumb.dataset.viewerThumb) || 0;
        renderPortfolioViewer();
      } else {
        state.viewer.index = Number(viewerThumb.dataset.viewerThumb) || 0;
        renderImageViewer();
      }
      return;
    }
    if (event.target.closest('[data-viewer-prev]')) { changeActiveViewer(-1); return; }
    if (event.target.closest('[data-viewer-next]')) { changeActiveViewer(1); return; }
    const portfolioFilter = event.target.closest('[data-portfolio-filter]');
    if (portfolioFilter) {
      $$('.portfolio-filter').forEach(button => {
        const active = button === portfolioFilter;
        button.classList.toggle('active', active);
        button.setAttribute('aria-pressed', String(active));
      });
      renderPortfolioHighlights(portfolioFilter.dataset.portfolioFilter);
      return;
    }
    const detail = event.target.closest('[data-product-detail]');
    if (detail) { openImageViewer(detail.dataset.productDetail, 0); return; }
    const remove = event.target.closest('[data-remove-cart]');
    if (remove) { removeFromCart(remove.dataset.removeCart); return; }
    const service = event.target.closest('[data-open-service]');
    if (service) { openService(service.dataset.openService); return; }
    if (event.target.closest('[data-open-gallery]')) { showGallery(); return; }
    if (event.target.closest('[data-open-cart]')) { openCart(); return; }
    if (event.target.closest('[data-close-cart]') || event.target.closest('[data-close-overlay]')) { closeCart(); return; }
    if (event.target.closest('[data-close-modal]')) { closeModals(); return; }
    const auth = event.target.closest('[data-open-auth]');
    if (auth) {
      if (state.user) {
        if (state.user.role === 'admin') window.location.href = '/admin';
        else window.location.href = '/account';
      } else {
        openAuth();
      }
      return;
    }
    const authSwitch = event.target.closest('[data-toggle-auth]');
    if (authSwitch) { openAuth(authSwitch.dataset.toggleAuth); return; }
    const oauth = event.target.closest('[data-oauth]');
    if (oauth) { startOAuth(oauth.dataset.oauth); return; }
    const tab = event.target.closest('[data-dashboard-tab]');
    if (tab) { state.dashboardTab = tab.dataset.dashboardTab; renderDashboard(); return; }
    const removePainting = event.target.closest('[data-delete-painting]');
    if (removePainting) { deletePainting(removePainting.dataset.deletePainting); return; }
    const edit = event.target.closest('[data-edit-painting]');
    if (edit) { editPainting(edit.dataset.editPainting); return; }
    const sold = event.target.closest('[data-toggle-sold]');
    if (sold) { toggleSoldOut(sold.dataset.toggleSold); return; }
    
    const approve = event.target.closest('[data-approve-artist]');
    if (approve) { approveArtist(approve.dataset.approveArtist); return; }
    const reject = event.target.closest('[data-reject-artist]');
    if (reject) { rejectArtist(reject.dataset.rejectArtist); return; }
    const refund = event.target.closest('[data-refund-order]');
    if (refund) { refundOrder(refund.dataset.refundOrder); return; }
    const statusEnquiry = event.target.closest('[data-status-enquiry]');
    if (statusEnquiry) {
      updateEnquiryStatus(statusEnquiry.dataset.type, statusEnquiry.dataset.statusEnquiry, statusEnquiry.dataset.status);
      return;
    }
    const applyRole = event.target.closest('[data-apply-role]');
    if (applyRole) { changeUserRole(applyRole.dataset.applyRole); return; }
    const applyStatus = event.target.closest('[data-apply-status]');
    if (applyStatus) { changeUserStatus(applyStatus.dataset.applyStatus); return; }

    if (event.target.closest('[data-account-action="signout"]')) { signOut(); return; }
    if (event.target.closest('.cart-checkout')) { checkout(); return; }
  });

  const filterSearch = $('#filter-search');
  const filterMedium = $('#filter-medium');
  const filterPrice = $('#filter-price');
  
  if (filterSearch) filterSearch.addEventListener('input', (e) => { state.filters.search = e.target.value; renderProducts(); });
  if (filterMedium) filterMedium.addEventListener('change', (e) => { state.filters.medium = e.target.value; renderProducts(); });
  if (filterPrice) filterPrice.addEventListener('change', (e) => { state.filters.price = e.target.value; renderProducts(); });

  document.addEventListener('submit', (event) => {
    if (event.target.matches('.auth-form')) { event.preventDefault(); submitAuth(event.target); }
    if (event.target.matches('.service-form')) { event.preventDefault(); submitService(event.target); }
    if (event.target.matches('[data-quick-enquiry]')) { event.preventDefault(); submitQuickEnquiry(event.target); }
    if (event.target.matches('#painting-form')) { event.preventDefault(); savePainting(event.target); }
  });

  $('[data-toggle-menu]').addEventListener('click', () => $('.primary-nav').classList.toggle('open'));
  $$('.primary-nav a').forEach((link) => link.addEventListener('click', () => $('.primary-nav').classList.remove('open')));
  window.addEventListener('scroll', () => $('.site-header').classList.toggle('scrolled', window.scrollY > 6), { passive: true });
  window.addEventListener('resize', () => {
    cancelAnimationFrame(state.portfolioLayoutFrame);
    state.portfolioLayoutFrame = requestAnimationFrame(layoutPortfolioMasonry);
  }, { passive: true });
  window.addEventListener('hashchange', () => { if (location.hash === '#dashboard' || location.hash === '#account' || location.hash.startsWith('#account-')) { if (location.hash === '#dashboard' || location.hash === '#account') renderDashboard(); } else if (!$('#dashboard').hidden) leaveDashboard(); });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') { closeModals(); closeCart(); return; }
    if (!$('.image-viewer-modal.show')) return;
    if (event.key === 'ArrowLeft') { event.preventDefault(); changeActiveViewer(-1); }
    if (event.key === 'ArrowRight') { event.preventDefault(); changeActiveViewer(1); }
  });
}

function initReveal() {
  // Animate .reveal elements only when they enter the viewport
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('revealed');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.08 }
  );
  $$('.reveal').forEach((el) => {
    el.classList.remove('revealed'); // reset in case of re-init
    observer.observe(el);
  });
}

function initShaderGradient() {
  const gradient = $('.shader-gradient-bg');
  if (!gradient) return;
  document.addEventListener('pointermove', (event) => {
    gradient.style.setProperty('--shader-x', `${Math.round((event.clientX / window.innerWidth) * 100)}%`);
    gradient.style.setProperty('--shader-y', `${Math.round((event.clientY / window.innerHeight) * 100)}%`);
  }, { passive: true });
}

function initScrollSpy() {
  const sections = $$('section[id], header[id]');
  const navLinks = $$('.primary-nav a[href^="#"]');
  if (!sections.length || !navLinks.length) return;

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const id = entry.target.id;
          navLinks.forEach((link) => {
            link.classList.toggle('active', link.getAttribute('href') === `#${id}`);
          });
        }
      });
    },
    { rootMargin: '-40% 0px -55% 0px' }
  );
  sections.forEach((s) => observer.observe(s));
}

async function init() {
  $('#year').textContent = new Date().getFullYear();
  renderPortfolioHighlights();
  await restoreOAuthSession();
  bindEvents();
  initReveal();
  initShaderGradient();
  initScrollSpy();
  const shopPromise = api('/api/paintings').then(paintings => { state.paintings = paintings; renderProducts(); saveCart(); }).catch(error => { $('#product-grid').innerHTML = '<p class="loader">The shop needs a moment. Please refresh the page.</p>'; toast(error.message, true); });
  await Promise.all([shopPromise, loadPortfolio()]);
  await loadUser();
  if (location.hash === '#dashboard' || location.hash.startsWith('#account') || location.pathname === '/account') renderDashboard();
}

init();
