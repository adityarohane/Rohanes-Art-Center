const state = {
  token: localStorage.getItem('rac-admin-token') || '',
  user: null,
  paintings: [],
  enquiries: [],
  orders: [],
  tab: 'overview'
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const currency = (value) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(value) || 0);
const dateText = (value) => new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));

function escapeHtml(value = '') {
  return String(value).replace(/[&<>'"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#039;', '"': '&quot;' })[char]);
}

async function api(path, options = {}) {
  const headers = { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(options.headers || {}) };
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  const response = await fetch(path, { ...options, headers });
  let data = {};
  try { data = await response.json(); } catch { /* no JSON response */ }
  if (!response.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
  return data;
}

function toast(message, error = false) {
  const el = $('#toast');
  el.textContent = message;
  el.classList.toggle('error', error);
  el.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove('show'), 3500);
}

function showLogin(message = '') {
  $('#login-screen').hidden = false;
  $('#admin-app').hidden = true;
  const error = $('#login-error');
  error.textContent = message;
  error.hidden = !message;
}

function showApp() {
  $('#login-screen').hidden = true;
  $('#admin-app').hidden = false;
  $('#admin-name').textContent = state.user?.name || 'Studio admin';
  $('#admin-email').textContent = state.user?.email || '';
  $('#admin-avatar').textContent = (state.user?.name || 'A').charAt(0).toUpperCase();
  $('#topbar-greeting').textContent = `Good ${new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 18 ? 'afternoon' : 'evening'} 👋`;
}

function parseDetails(value) {
  if (value && typeof value === 'object') return value;
  try { return JSON.parse(value || '{}'); } catch { return {}; }
}

function detailsMarkup(details) {
  const entries = Object.entries(parseDetails(details)).filter(([, value]) => value);
  return entries.length ? entries.map(([key, value]) => `<small><b>${escapeHtml(key.replace(/([A-Z])/g, ' $1'))}:</b> ${escapeHtml(value)}</small>`).join('<br>') : '<small>No extra details</small>';
}

function enquiryRows(records, limit = 0) {
  const rows = limit ? records.slice(0, limit) : records;
  if (!rows.length) return '<p class="empty-state">No enquiries yet. New messages will appear here.</p>';
  return `<div class="data-table-wrap"><table class="data-table"><thead><tr><th>When</th><th>Service</th><th>Person</th><th>Request</th><th>Status</th></tr></thead><tbody>${rows.map((item) => `<tr><td><small>${dateText(item.createdAt)}</small></td><td><b>${escapeHtml(item.service)}</b></td><td><b>${escapeHtml(item.name)}</b><small>${escapeHtml(item.phone)}<br>${escapeHtml(item.email || '')}</small></td><td>${detailsMarkup(item.details)}${item.referenceImage ? '<br><small>Reference image attached</small>' : ''}</td><td><span class="badge">${escapeHtml(item.status)}</span></td></tr>`).join('')}</tbody></table></div>`;
}

function orderRows(records, limit = 0) {
  const rows = limit ? records.slice(0, limit) : records;
  if (!rows.length) return '<p class="empty-state">No mock checkout orders yet.</p>';
  return `<div class="data-table-wrap"><table class="data-table"><thead><tr><th>Order</th><th>When</th><th>Paintings</th><th>Total</th><th>Status</th></tr></thead><tbody>${rows.map((order) => `<tr><td><b>${escapeHtml(order.id.slice(-8).toUpperCase())}</b></td><td><small>${dateText(order.createdAt)}</small></td><td>${(order.items || []).map((item) => `<b>${escapeHtml(item.title)} × ${item.quantity}</b>`).join('')}</td><td><b>${currency(order.total)}</b></td><td><span class="badge">${escapeHtml(order.status)}</span></td></tr>`).join('')}</tbody></table></div>`;
}

function renderOverview() {
  const newCount = state.enquiries.filter((item) => item.status === 'New').length;
  $('#stat-enquiries').textContent = state.enquiries.length;
  $('#stat-paintings').textContent = state.paintings.length;
  $('#stat-orders').textContent = state.orders.length;
  $('#stat-new').textContent = newCount;
  $('#badge-paintings').textContent = state.paintings.length;
  $('#badge-enquiries').textContent = state.enquiries.length;
  $('#badge-orders').textContent = state.orders.length;
  $('#overview-enquiries-table').innerHTML = enquiryRows(state.enquiries, 5);
  $('#overview-orders-table').innerHTML = orderRows(state.orders, 5);
}

function renderPaintings() {
  $('#paintings-count').textContent = state.paintings.length;
  const target = $('#paintings-table');
  if (!state.paintings.length) { target.innerHTML = '<p class="empty-state">Your shop is ready for its first painting.</p>'; return; }
  target.innerHTML = `<div class="data-table-wrap"><table class="data-table"><thead><tr><th>Painting</th><th>Details</th><th>Price</th><th>Actions</th></tr></thead><tbody>${state.paintings.map((painting) => `<tr><td><b>${escapeHtml(painting.title)}</b><small>${escapeHtml(painting.category)}</small></td><td><b>${escapeHtml(painting.size)}</b><small>${escapeHtml(painting.medium)}</small></td><td><b>${currency(painting.price)}</b></td><td><div class="row-actions"><button class="btn-danger" data-edit="${escapeHtml(painting.id)}">Edit</button><button class="btn-danger" data-delete="${escapeHtml(painting.id)}">Delete</button></div></td></tr>`).join('')}</tbody></table></div>`;
}

function renderEnquiries() {
  const service = $('#enquiry-filter').value;
  const filtered = service ? state.enquiries.filter((item) => item.service === service) : state.enquiries;
  $('#enquiries-table').innerHTML = enquiryRows(filtered);
}

function renderOrders() { $('#orders-table').innerHTML = orderRows(state.orders); }

function renderActiveTab() {
  renderOverview();
  renderPaintings();
  renderEnquiries();
  renderOrders();
}

function showTab(tab) {
  state.tab = tab;
  $$('.nav-item').forEach((button) => button.classList.toggle('active', button.dataset.tab === tab));
  $$('.tab-content').forEach((panel) => panel.classList.toggle('hidden', panel.id !== `tab-${tab}`));
  $('#topbar-title').textContent = tab.charAt(0).toUpperCase() + tab.slice(1);
  if (window.innerWidth <= 760) $('#sidebar').classList.remove('open');
}

function resetPaintingForm() {
  const form = $('#painting-form');
  form.reset();
  form.elements.id.value = '';
  form.elements.image.value = '';
  $('#painting-form-title').textContent = 'Add New Painting';
}

function editPainting(id) {
  const painting = state.paintings.find((item) => item.id === id);
  if (!painting) return;
  const form = $('#painting-form');
  Object.entries(painting).forEach(([key, value]) => { if (form.elements[key]) form.elements[key].value = value; });
  $('#painting-form-title').textContent = 'Edit Painting';
  form.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!file) return resolve('');
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('We could not read that image. Please try another file.'));
    reader.readAsDataURL(file);
  });
}

async function savePainting(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    const data = Object.fromEntries(new FormData(form));
    const file = form.elements.imageFile.files[0];
    if (file) data.image = await readAsDataUrl(file);
    delete data.imageFile;
    const id = data.id;
    const painting = await api(id ? `/api/admin/paintings/${encodeURIComponent(id)}` : '/api/admin/paintings', { method: id ? 'PATCH' : 'POST', body: JSON.stringify(data) });
    const index = state.paintings.findIndex((item) => item.id === painting.id);
    if (index === -1) state.paintings.unshift(painting); else state.paintings[index] = painting;
    resetPaintingForm();
    renderActiveTab();
    toast('Painting saved in the shop.');
  } catch (error) { toast(error.message, true); } finally { button.disabled = false; }
}

async function deletePainting(id) {
  const painting = state.paintings.find((item) => item.id === id);
  if (!painting || !window.confirm(`Remove “${painting.title}” from the shop?`)) return;
  try {
    await api(`/api/admin/paintings/${encodeURIComponent(id)}`, { method: 'DELETE' });
    state.paintings = state.paintings.filter((item) => item.id !== id);
    renderActiveTab();
    toast('Painting removed from the shop.');
  } catch (error) { toast(error.message, true); }
}

async function loadData() {
  const [paintings, enquiries, orders] = await Promise.all([api('/api/paintings'), api('/api/admin/enquiries'), api('/api/admin/orders')]);
  state.paintings = paintings;
  state.enquiries = enquiries;
  state.orders = orders;
  renderActiveTab();
}

async function login(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const button = $('#login-btn');
  button.disabled = true;
  $('#login-error').hidden = true;
  try {
    const data = await api('/api/admin/auth/login', { method: 'POST', body: JSON.stringify({ email: form.elements.email.value, password: form.elements.password.value }) });
    state.token = data.token;
    state.user = data.user;
    localStorage.setItem('rac-admin-token', state.token);
    showApp();
    await loadData();
  } catch (error) { showLogin(error.message); } finally { button.disabled = false; }
}

async function logout() {
  try { await api('/api/auth/logout', { method: 'POST' }); } catch { /* clear the local session even if the network is unavailable */ }
  state.token = ''; state.user = null;
  localStorage.removeItem('rac-admin-token');
  showLogin('');
}

async function init() {
  $('#login-form').addEventListener('submit', login);
  $('#painting-form').addEventListener('submit', savePainting);
  $('#reset-painting-form').addEventListener('click', resetPaintingForm);
  $('#toggle-pw').addEventListener('click', () => { const input = $('#login-password'); input.type = input.type === 'password' ? 'text' : 'password'; });
  $('#logout-btn').addEventListener('click', logout);
  $('#menu-toggle').addEventListener('click', () => $('#sidebar').classList.toggle('open'));
  $('#enquiry-filter').addEventListener('change', renderEnquiries);
  $$('.nav-item').forEach((button) => button.addEventListener('click', () => showTab(button.dataset.tab)));
  $$('[data-tab-goto]').forEach((button) => button.addEventListener('click', () => showTab(button.dataset.tabGoto)));
  $('#paintings-table').addEventListener('click', (event) => { const edit = event.target.closest('[data-edit]'); const remove = event.target.closest('[data-delete]'); if (edit) editPainting(edit.dataset.edit); if (remove) deletePainting(remove.dataset.delete); });

  if (!state.token) return showLogin();
  try {
    const data = await api('/api/auth/me');
    if (data.user.role !== 'admin') throw new Error('This account does not have studio administrator access.');
    state.user = data.user;
    showApp();
    await loadData();
  } catch (error) {
    state.token = '';
    localStorage.removeItem('rac-admin-token');
    showLogin(error.message === 'This account does not have studio administrator access.' ? error.message : 'Your admin session has expired. Please sign in again.');
  }
}

init();
