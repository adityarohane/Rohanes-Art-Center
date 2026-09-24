const state = {
  paintings: [],
  cart: JSON.parse(localStorage.getItem('rac-cart') || '[]'),
  token: localStorage.getItem('rac-token') || '',
  user: null,
  authMode: 'login',
  selectedService: null,
  dashboardTab: 'overview'
};

const galleryItems = [
  { title: 'Everyday Colours', label: 'Still life · Soft pastel', image: '/assets/portfolio-students.jpeg', position: '26% 50%' },
  { title: 'Maratha Legacy', label: 'Historical & thematic · Watercolour', image: '/assets/portfolio-artwork.jpeg', position: '50% 96%' },
  { title: 'Golden Garden Vase', label: 'Decorative art · Acrylic', image: '/assets/portfolio-artwork.jpeg', position: '83% 25%' },
  { title: 'Young Artists at Work', label: 'Painting classes · Studio moments', image: '/assets/portfolio-students.jpeg', position: '85% 53%' },
  { title: 'Vase & Bananas', label: 'Still life · Watercolour', image: '/assets/portfolio-artwork.jpeg', position: '26% 24%' },
  { title: 'Learning by Making', label: 'Painting classes · Studio moments', image: '/assets/portfolio-students.jpeg', position: '83% 82%' }
];

const serviceProfiles = {
  'Painting classes': {
    intro: 'Tell us about the student — their age, level and what kind of class you are looking for.',
    fields: [
      ['ageGroup', 'Age of student', 'select', ['Under 7', '7–12 years', '13–18 years', 'Adult']],
      ['level', 'Level / batch type', 'select', ['Hobby', 'Elementary', 'Intermediate', 'Exam drawings (Scholarship / Board)']],
      ['subject', 'Subject / focus', 'select', ['Drawing', 'Painting', 'Drawing & Painting', 'Watercolour', 'Acrylic', 'Pastel', 'Not sure yet']],
      ['message', 'Anything else we should know?', 'textarea']
    ]
  },
  'Custom portrait': {
    intro: 'Tell us about the person or memory you would like to turn into a portrait.',
    fields: [
      ['preference', 'Size and style preference', 'text'],
      ['budget', 'Approximate budget', 'text'],
      ['referenceImage', 'Reference photo', 'file'],
      ['message', 'Tell us about the portrait', 'textarea']
    ]
  },
  'Wall mural': {
    intro: 'We’d love to hear about the wall and the story you want it to tell.',
    fields: [
      ['location', 'Location / address', 'text'],
      ['wallSize', 'Wall size or approximate area', 'text'],
      ['referenceImage', 'Wall photo (optional)', 'file'],
      ['message', 'What would you like painted?', 'textarea']
    ]
  },
  'Idol painting': {
    intro: 'Let us know the idol, its size, and when you need it ready.',
    fields: [
      ['idolType', 'Type of idol', 'text'],
      ['timeline', 'Required by date', 'date'],
      ['size', 'Idol size', 'text'],
      ['message', 'Notes or colour preferences', 'textarea']
    ]
  },

  'Custom painting': {
    intro: 'Share your theme, space, and inspiration. We will plan something original with you.',
    fields: [
      ['size', 'Preferred size', 'text'],
      ['budget', 'Budget range', 'text'],
      ['referenceImage', 'Reference image (optional)', 'file'],
      ['message', 'Theme, colours, or description', 'textarea']
    ]
  }
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const currency = (value) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value);
const dateText = (value) => new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(new Date(value));

async function api(path, options = {}) {
  const headers = { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(options.headers || {}) };
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  const response = await fetch(path, { ...options, headers });
  let data = {};
  try { data = await response.json(); } catch { /* response has no JSON */ }
  if (!response.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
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
  $$('.cart-count').forEach((el) => { el.textContent = count; });
  renderCart();
}

function cartItems() {
  return state.cart.map((entry) => ({ ...entry, painting: state.paintings.find((item) => item.id === entry.id) })).filter((entry) => entry.painting);
}

function renderCart() {
  const items = cartItems();
  const list = $('.cart-items');
  const total = items.reduce((sum, item) => sum + item.painting.price * item.quantity, 0);
  $('.cart-total b').textContent = currency(total);
  if (!items.length) {
    list.innerHTML = '<p class="empty-cart">Your art collection is waiting.<br />Find a piece you love.</p>';
    return;
  }
  list.innerHTML = items.map(({ painting, quantity }) => `
    <article class="cart-item">
      <img src="${escapeAttribute(painting.image)}" ${imageStyle(painting.position)} alt="${escapeAttribute(painting.title)}" />
      <div><h4>${escapeHtml(painting.title)}</h4><p>${escapeHtml(painting.medium)}</p><p>Quantity: ${quantity}</p><button class="remove-item" data-remove-cart="${escapeAttribute(painting.id)}">Remove</button></div>
      <b>${currency(painting.price * quantity)}</b>
    </article>`).join('');
}

function addToCart(id) {
  const painting = state.paintings.find((item) => item.id === id);
  if (!painting) return;
  const existing = state.cart.find((item) => item.id === id);
  if (existing) existing.quantity += 1;
  else state.cart.push({ id, quantity: 1 });
  saveCart();
  openCart();
  toast(`${painting.title} added to your cart.`);
}

function renderProducts() {
  const grid = $('#product-grid');
  if (!state.paintings.length) {
    grid.innerHTML = '<p class="loader">New original work is on its way. Please check back soon.</p>';
    return;
  }
  grid.innerHTML = state.paintings.map((painting) => `
    <article class="product-card">
      <button class="product-image" data-product-detail="${escapeAttribute(painting.id)}" aria-label="View ${escapeAttribute(painting.title)}">
        <img src="${escapeAttribute(painting.image)}" ${imageStyle(painting.position)} alt="${escapeAttribute(painting.title)}" />
        <span class="product-category">${escapeHtml(painting.category)}</span>
      </button>
      <div class="product-info"><h3>${escapeHtml(painting.title)}</h3><b>${currency(painting.price)}</b><p>${escapeHtml(painting.size)} · ${escapeHtml(painting.medium)}</p><button class="product-add" data-add-cart="${escapeAttribute(painting.id)}">Add to cart +</button></div>
    </article>`).join('');
}

function showProduct(id) {
  const painting = state.paintings.find((item) => item.id === id);
  if (!painting) return;
  const whatsappText = encodeURIComponent(`Hi, I'm interested in ${painting.title} priced at ${currency(painting.price)}.`);
  $('.product-detail').innerHTML = `
    <div class="product-detail-image"><img src="${escapeAttribute(painting.image)}" ${imageStyle(painting.position)} alt="${escapeAttribute(painting.title)}" /></div>
    <div class="product-detail-copy"><p class="eyebrow"><span class="brush-dot"></span> Original ${escapeHtml(painting.category)}</p><h3>${escapeHtml(painting.title)}</h3><p>${escapeHtml(painting.description)}</p><div class="product-meta"><div><span>Medium</span><b>${escapeHtml(painting.medium)}</b></div><div><span>Size</span><b>${escapeHtml(painting.size)}</b></div></div><p class="product-price">${currency(painting.price)}</p><button class="button button-dark" data-add-cart="${escapeAttribute(painting.id)}">Add to collection <span>↗</span></button><a class="whatsapp-link" href="https://wa.me/919619955782?text=${whatsappText}" target="_blank" rel="noreferrer">Prefer to chat before you buy? WhatsApp us.</a></div>`;
  openModal('product-modal');
}

function showGallery() {
  $('.full-gallery').innerHTML = galleryItems.map((item) => `
    <article class="gallery-card"><img src="${item.image}" ${imageStyle(item.position)} alt="${escapeAttribute(item.title)}" /><p>${escapeHtml(item.title)}<br /><small>${escapeHtml(item.label)}</small></p></article>`).join('');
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

function userLabel() {
  const button = $('.account-button');
  if (!button) return;
  if (!state.user) { button.textContent = 'Sign in'; return; }
  button.textContent = state.user.role === 'admin' ? 'Studio dashboard' : 'My account';
}

async function loadSiteConfig() {
  try {
    const config = await api('/api/config');
    const portfolioLink = $('#creator-portfolio');
    if (!portfolioLink) return;
    if (config.portfolioUrl) {
      portfolioLink.href = config.portfolioUrl;
      portfolioLink.hidden = false;
    }
  } catch {
    // The credit remains useful even if the optional site configuration is unavailable.
  }
}

async function loadUser() {
  if (!state.token) return;
  try {
    const data = await api('/api/auth/me');
    state.user = data.user;
    userLabel();
  } catch {
    state.token = ''; state.user = null; localStorage.removeItem('rac-token'); userLabel();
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
  $('.service-form-title').textContent = service;
  $('.service-form-intro').textContent = profile.intro;
  $('.service-form').innerHTML = `
    <label>Name<input name="name" required autocomplete="name" /></label>
    <label>Phone number<input name="phone" required type="tel" autocomplete="tel" /></label>
    <label class="full">Email address<input name="email" type="email" autocomplete="email" /></label>
    ${profile.fields.map(fieldMarkup).join('')}
    <p class="form-disclaimer">We use these details only to reply to this enquiry. Our studio will contact you personally.</p>
    <button class="button button-dark" type="submit">Send enquiry <span>↗</span></button>`;
  openModal('service-modal');
}

function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!file) { resolve(''); return; }
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('We could not read that image. Please try another image.'));
    reader.readAsDataURL(file);
  });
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
    if (state.authMode === 'signup') payload.name = formData.get('name');
    const data = await api(`/api/auth/${state.authMode === 'signup' ? 'signup' : 'login'}`, { method: 'POST', body: JSON.stringify(payload) });
    state.token = data.token; state.user = data.user; localStorage.setItem('rac-token', data.token); userLabel(); closeModals();
    toast(state.user.role === 'admin' ? 'Welcome back. Your studio dashboard is ready.' : 'Welcome to Rohane’s Art Center.');
    if (location.hash === '#dashboard') renderDashboard();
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
  site.hidden = true; $('footer').hidden = true; dashboard.hidden = false;
  $('.dashboard-welcome').textContent = `Hello, ${state.user.name.split(' ')[0]}`;
  const main = $('.dashboard-main');
  if (state.user.role === 'admin') {
    let enquiries = [], orders = [];
    try { [enquiries, orders] = await Promise.all([api('/api/admin/enquiries'), api('/api/admin/orders')]); } catch (error) { toast(error.message, true); }
    main.innerHTML = adminDashboardMarkup(enquiries, orders);
  } else {
    let enquiries = [], orders = [];
    try { [enquiries, orders] = await Promise.all([api('/api/enquiries/mine'), api('/api/orders/mine')]); } catch (error) { toast(error.message, true); }
    main.innerHTML = customerDashboardMarkup(enquiries, orders);
  }
}

function adminDashboardMarkup(enquiries, orders) {
  const grouped = Object.fromEntries(Object.keys(serviceProfiles).map((service) => [service, enquiries.filter((item) => item.service === service)]));
  const tab = state.dashboardTab;
  const tabs = [['overview', 'Overview'], ['paintings', 'Canvas paintings'], ['enquiries', 'All enquiries'], ...Object.keys(grouped).map((service) => [`service:${service}`, service]), ['orders', 'Orders']];
  let panel = '';
  if (tab === 'paintings') panel = adminPaintingsMarkup();
  else if (tab === 'orders') panel = ordersTableMarkup(orders);
  else if (tab === 'enquiries') panel = enquiriesTableMarkup(enquiries);
  else if (tab.startsWith('service:')) panel = enquiriesTableMarkup(grouped[tab.slice(8)] || []);
  else panel = `<div class="dashboard-panel"><div class="dashboard-panel-heading"><h2>At a glance</h2></div><div class="summary-grid"><div class="summary-card"><span>New enquiries</span><b>${enquiries.length}</b><small>Across every service</small></div><div class="summary-card"><span>Canvas pieces</span><b>${state.paintings.length}</b><small>Available in the shop</small></div><div class="summary-card"><span>Mock orders</span><b>${orders.length}</b><small>Ready to follow up</small></div></div><p class="dashboard-note">Use the tabs to manage original paintings and follow up on requests. Your customer data stays behind the protected admin API.</p></div>`;
  return `<p class="eyebrow"><span class="brush-dot"></span> Studio administration</p><h1>Good to see you,<br /><i>artist.</i></h1><p>Manage the collection, enquiries and demo orders from one place.</p><nav class="dashboard-tabs">${tabs.map(([value, label]) => `<button data-dashboard-tab="${escapeAttribute(value)}" class="${tab === value ? 'active' : ''}">${escapeHtml(label)}${value.startsWith('service:') ? ` (${grouped[value.slice(8)].length})` : ''}</button>`).join('')}</nav>${panel}`;
}

function customerDashboardMarkup(enquiries, orders) {
  return `<p class="eyebrow"><span class="brush-dot"></span> Your art circle</p><h1>Hello, <i>${escapeHtml(state.user.name.split(' ')[0])}.</i></h1><p>Here are your recent enquiries and mock canvas orders.</p><div class="dashboard-tabs"><button class="active">My activity</button></div><div class="dashboard-panel"><div class="dashboard-panel-heading"><h2>Your enquiries</h2><button class="button button-line" data-open-service="Custom painting">New enquiry</button></div>${enquiriesTableMarkup(enquiries)}<div class="dashboard-panel-heading orders-heading"><h2>Your canvas orders</h2></div>${ordersTableMarkup(orders)}</div>`;
}

function adminPaintingsMarkup() {
  return `<div class="dashboard-panel"><div class="dashboard-panel-heading"><h2>Canvas paintings</h2><span class="badge">${state.paintings.length} in shop</span></div><form class="admin-form" id="painting-form"><input type="hidden" name="id" /><label>Painting title<input name="title" required /></label><label>Price (₹)<input name="price" required type="number" min="0" /></label><label>Size<input name="size" required placeholder="e.g. 18 × 24 in" /></label><label>Medium<input name="medium" required placeholder="e.g. Acrylic on canvas" /></label><label>Category<input name="category" required placeholder="e.g. Still life" /></label><label>Image crop position<input name="position" placeholder="e.g. 50% 50%" /></label><label class="full">Description<textarea name="description" required></textarea></label><label class="full">Painting image<input name="imageFile" type="file" accept="image/*" /><input name="image" type="hidden" /></label><button class="button button-dark" type="submit">Save painting <span>↗</span></button></form><div class="dashboard-table-wrap"><table class="dashboard-table"><thead><tr><th>Painting</th><th>Details</th><th>Price</th><th></th></tr></thead><tbody>${state.paintings.map((painting) => `<tr><td><b>${escapeHtml(painting.title)}</b><small>${escapeHtml(painting.category)}</small></td><td>${escapeHtml(painting.size)}<br /><small>${escapeHtml(painting.medium)}</small></td><td>${currency(painting.price)}</td><td><div class="dashboard-actions"><button class="small-button" data-edit-painting="${escapeAttribute(painting.id)}">Edit</button><button class="small-button" data-delete-painting="${escapeAttribute(painting.id)}">Delete</button></div></td></tr>`).join('')}</tbody></table></div></div>`;
}

function enquiriesTableMarkup(enquiries) {
  if (!enquiries.length) return '<p class="dashboard-empty">No enquiries yet. New messages will appear here.</p>';
  return `<div class="dashboard-table-wrap"><table class="dashboard-table"><thead><tr><th>When</th><th>Service</th><th>Person</th><th>Request</th><th>Status</th></tr></thead><tbody>${enquiries.map((item) => `<tr><td><small>${dateText(item.createdAt)}</small></td><td><b>${escapeHtml(item.service)}</b></td><td><b>${escapeHtml(item.name)}</b><small>${escapeHtml(item.phone)}<br />${escapeHtml(item.email)}</small></td><td>${detailList(item.details)}${item.referenceImage ? '<br /><small>Reference image attached</small>' : ''}</td><td><span class="badge">${escapeHtml(item.status)}</span></td></tr>`).join('')}</tbody></table></div>`;
}

function ordersTableMarkup(orders) {
  if (!orders.length) return '<p class="dashboard-empty">No mock checkout orders yet.</p>';
  return `<div class="dashboard-table-wrap"><table class="dashboard-table"><thead><tr><th>Order</th><th>When</th><th>Paintings</th><th>Total</th><th>Status</th></tr></thead><tbody>${orders.map((order) => `<tr><td><b>${escapeHtml(order.id.slice(-8).toUpperCase())}</b></td><td><small>${dateText(order.createdAt)}</small></td><td>${order.items.map((item) => `<b>${escapeHtml(item.title)} × ${item.quantity}</b>`).join('')}</td><td>${currency(order.total)}</td><td><span class="badge">${escapeHtml(order.status)}</span></td></tr>`).join('')}</tbody></table></div>`;
}

function leaveDashboard() {
  location.hash = '#home';
  $('#dashboard').hidden = true; $('#site-content').hidden = false; $('footer').hidden = false;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function savePainting(form) {
  const button = $('button[type="submit"]', form);
  button.disabled = true;
  try {
    const data = Object.fromEntries(new FormData(form));
    const file = $('[name="imageFile"]', form).files[0];
    if (file) data.image = await readAsDataUrl(file);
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

function editPainting(id) {
  const painting = state.paintings.find((item) => item.id === id);
  const form = $('#painting-form');
  if (!painting || !form) return;
  Object.entries(painting).forEach(([key, value]) => { const input = $(`[name="${key}"]`, form); if (input) input.value = value; });
  form.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function checkout() {
  if (!state.cart.length) { toast('Your cart is empty.'); return; }
  if (!state.user) { closeCart(); toast('Please sign in before the mock checkout.'); openAuth(); return; }
  const button = $('.cart-checkout'); button.disabled = true; button.textContent = 'Checking out…';
  try {
    // Replace this mock order call with the Razorpay order + payment-verification flow when the studio payment account is ready.
    const order = await api('/api/orders', { method: 'POST', body: JSON.stringify({ items: state.cart }) });
    state.cart = []; saveCart(); closeCart(); toast(`Mock order ${order.order.id.slice(-8).toUpperCase()} placed. We’ll contact you soon!`);
  } catch (error) { toast(error.message, true); } finally { button.disabled = false; button.innerHTML = 'Mock checkout <span>↗</span>'; }
}

function bindEvents() {
  document.addEventListener('click', async (event) => {
    const add = event.target.closest('[data-add-cart]');
    if (add) { addToCart(add.dataset.addCart); return; }
    const detail = event.target.closest('[data-product-detail]');
    if (detail) { showProduct(detail.dataset.productDetail); return; }
    const remove = event.target.closest('[data-remove-cart]');
    if (remove) { state.cart = state.cart.filter((item) => item.id !== remove.dataset.removeCart); saveCart(); return; }
    const service = event.target.closest('[data-open-service]');
    if (service) { openService(service.dataset.openService); return; }
    if (event.target.closest('[data-open-gallery]')) { showGallery(); return; }
    if (event.target.closest('[data-open-cart]')) { openCart(); return; }
    if (event.target.closest('[data-close-cart]') || event.target.closest('[data-close-overlay]')) { closeCart(); return; }
    if (event.target.closest('[data-close-modal]')) { closeModals(); return; }
    const auth = event.target.closest('[data-open-auth]');
    if (auth) { state.user ? (location.hash = '#dashboard') : openAuth(); return; }
    const authSwitch = event.target.closest('[data-toggle-auth]');
    if (authSwitch) { openAuth(authSwitch.dataset.toggleAuth); return; }
    const tab = event.target.closest('[data-dashboard-tab]');
    if (tab) { state.dashboardTab = tab.dataset.dashboardTab; renderDashboard(); return; }
    const removePainting = event.target.closest('[data-delete-painting]');
    if (removePainting) { deletePainting(removePainting.dataset.deletePainting); return; }
    const edit = event.target.closest('[data-edit-painting]');
    if (edit) { editPainting(edit.dataset.editPainting); return; }
    if (event.target.closest('.dashboard-exit')) { leaveDashboard(); return; }
    if (event.target.closest('.cart-checkout')) { checkout(); return; }
  });

  document.addEventListener('submit', (event) => {
    if (event.target.matches('.auth-form')) { event.preventDefault(); submitAuth(event.target); }
    if (event.target.matches('.service-form')) { event.preventDefault(); submitService(event.target); }
    if (event.target.matches('[data-quick-enquiry]')) { event.preventDefault(); submitQuickEnquiry(event.target); }
    if (event.target.matches('#painting-form')) { event.preventDefault(); savePainting(event.target); }
  });

  $('[data-toggle-menu]').addEventListener('click', () => $('.primary-nav').classList.toggle('open'));
  $$('.primary-nav a').forEach((link) => link.addEventListener('click', () => $('.primary-nav').classList.remove('open')));
  window.addEventListener('scroll', () => $('.site-header').classList.toggle('scrolled', window.scrollY > 6), { passive: true });
  window.addEventListener('hashchange', () => { if (location.hash === '#dashboard') renderDashboard(); else if (!$('#dashboard').hidden) leaveDashboard(); });
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape') { closeModals(); closeCart(); } });
}

async function init() {
  $('#year').textContent = new Date().getFullYear();
  bindEvents();
  await loadSiteConfig();
  try { state.paintings = await api('/api/paintings'); renderProducts(); saveCart(); } catch (error) { $('#product-grid').innerHTML = '<p class="loader">The shop needs a moment. Please refresh the page.</p>'; toast(error.message, true); }
  await loadUser();
  if (location.hash === '#dashboard') renderDashboard();
}

init();
