(() => {
  'use strict';
  const API = (document.querySelector('meta[name="api-base-url"]')?.content || 'http://localhost:3000').replace(/\/+$/, '');
  const LEGACY_TOKEN = 'edwingraphics_admin_token';
  let csrfToken = null;
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const state = { authenticated: false, products: [], productMeta: null, categories: [], orders: [], orderMeta: null, page: 1, ordersPage: 1, toastTimer: null, dashboard: null };
  const titles = { dashboard: ['Resumen', 'Resumen de la tienda'], products: ['Productos', 'Gestión de productos'], categories: ['Categorías', 'Gestión de categorías'], orders: ['Pedidos', 'Pedidos de clientes'], finance: ['Finanzas', 'Ventas y balance'] };
  const money = value => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(Number(value || 0));
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  const date = value => value ? new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—';
  const mediaUrl = value => !value ? '' : (/^https?:\/\//i.test(value) ? value : API + (value.startsWith('/') ? value : '/' + value));

  async function api(path, options = {}) {
    const headers = new Headers(options.headers || {});
    const method = String(options.method || 'GET').toUpperCase();
    if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
      if (!csrfToken) await fetchCsrfToken();
      headers.set('X-CSRF-Token', csrfToken);
    }
    if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
    let response;
    try { response = await fetch(API + path, { ...options, method, headers, credentials: 'include' }); }
    catch { throw new Error(`No se pudo conectar con el backend (${API}). Comprueba que esté iniciado y accesible.`); }
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || payload.success === false) {
      if ((response.status === 401 || response.status === 403) && path !== '/auth/login') clearLocalSession();
      throw new Error(payload.message || `La solicitud falló (${response.status}).`);
    }
    return payload.data;
  }
  async function fetchCsrfToken() {
    const response = await fetch(API + '/auth/csrf', { credentials: 'include', cache: 'no-store' });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || !payload.data?.token) throw new Error('No fue posible preparar la sesión segura. Recarga la página.');
    csrfToken = payload.data.token;
  }
  function toast(message, error = false) {
    const el = $('#toast'); el.textContent = message; el.classList.toggle('error', error); el.classList.add('show');
    clearTimeout(state.toastTimer); state.toastTimer = setTimeout(() => el.classList.remove('show'), 3600);
  }
  function showNotice(message) { const el = $('#globalNotice'); el.textContent = message; el.hidden = !message; }
  function setBusy(button, busy, label = 'Guardando…') { if (!button) return; if (busy) { button.dataset.label = button.textContent; button.textContent = label; } else button.textContent = button.dataset.label || button.textContent; button.disabled = busy; }
  function statusPill(status) { const value = String(status || 'sin estado'); const c = /pagado|entregado|aprobado/i.test(value) ? 'ok' : /pendiente|preparando|proceso/i.test(value) ? 'warn' : /fallido|cancelado|reembolsado|rechazado/i.test(value) ? 'bad' : ''; return `<span class="status-pill ${c}">${esc(value)}</span>`; }

  function showApp() { $('#loginView').hidden = true; $('#appView').hidden = false; }
  function clearLocalSession() { sessionStorage.removeItem(LEGACY_TOKEN); state.authenticated = false; $('#appView').hidden = true; $('#loginView').hidden = false; }
  async function logout(show = true) { try { await api('/auth/logout', { method: 'POST', body: '{}' }); } catch { /* The server session may already have expired. */ } clearLocalSession(); if (show) toast('Sesión cerrada.'); }
  async function login(event) {
    event.preventDefault(); const form = event.currentTarget; const button = $('button[type="submit"]', form); setBusy(button, true, 'Validando…'); $('#loginError').textContent = '';
    try { const data = await api('/auth/login', { method: 'POST', body: JSON.stringify({ correo: $('#email').value.trim(), password: $('#password').value }) }); if (!data?.admin) throw new Error('El servidor no confirmó la sesión administrativa.'); state.authenticated = true; form.reset(); showApp(); await refreshAll(); navigate('dashboard'); }
    catch (error) { $('#loginError').textContent = error.message; }
    finally { setBusy(button, false); }
  }
  function navigate(page) {
    if (!titles[page]) return; $$('.page-section').forEach(section => { section.hidden = section.id !== `page-${page}`; });
    $$('.nav-item[data-page]').forEach(button => button.classList.toggle('active', button.dataset.page === page));
    $('#crumb').textContent = titles[page][0].toUpperCase(); $('#pageTitle').textContent = titles[page][1]; $('#sidebar').classList.remove('open');
    if (page === 'products') loadProducts(); if (page === 'orders') loadOrders(); if (page === 'categories') loadCategories(); if (page === 'finance') loadFinance();
  }
  async function refreshAll() {
    showNotice('');
    const results = await Promise.allSettled([loadCategories(), loadProducts(), loadOrders(), loadFinance(), loadBestSellers(), loadDashboardMetrics()]);
    const errors = results.filter(result => result.status === 'rejected');
    if (errors.length) showNotice(errors.map(result => result.reason.message).join(' · '));
    renderDashboard();
  }
  async function loadCategories() { const data = await api('/categorias'); state.categories = Array.isArray(data) ? data : (data.categorias || []); renderCategorySelects(); renderCategories(); }
  function renderCategorySelects() {
    const options = state.categories.map(c => `<option value="${Number(c.id)}">${esc(c.parent_nombre ? `${c.parent_nombre} / ` : '')}${esc(c.nombre)}</option>`).join('');
    const filter = $('#productCategory'); if (filter) filter.innerHTML = '<option value="">Todas las categorías</option>' + options;
    const form = $('#productCategoryForm'); if (form) form.innerHTML = '<option value="">Selecciona una categoría</option>' + options;
    const parent = $('#categoryParent'); if (parent) parent.innerHTML = '<option value="">Sin categoría principal</option>' + state.categories.filter(c => !c.parent_id).map(c => `<option value="${Number(c.id)}">${esc(c.nombre)}</option>`).join('');
  }
  async function loadProducts() {
    const page = state.page; const query = new URLSearchParams({ page, limit: 100, sort: 'created_at', order: 'desc' });
    if ($('#productCategory')?.value) query.set('categoria_id', $('#productCategory').value);
    if ($('#productStatus')?.value !== '') query.set('estado', $('#productStatus').value);
    if ($('#productSearch')?.value.trim()) query.set('q', $('#productSearch').value.trim());
    $('#productTable').innerHTML = '<p class="empty-state">Cargando productos…</p>';
    const data = await api('/productos?' + query); state.products = data.productos || []; state.productMeta = data.meta || { page, total: state.products.length, totalPages: 1 };
    renderProducts(); renderDashboard();
  }
  function renderProducts() {
    const container = $('#productTable'); if (!container) return;
    if (!state.products.length) { container.innerHTML = '<p class="empty-state">No encontramos productos con estos filtros.</p>'; $('#productPagination').textContent = ''; return; }
    container.innerHTML = `<table class="data-table"><thead><tr><th>Producto</th><th>Precio</th><th>Stock</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>${state.products.map(p => `<tr><td><strong>${esc(p.nombre)}</strong><div class="muted-cell">${esc(p.compatibilidad_moto?.join(', ') || 'Sin compatibilidad registrada')}</div></td><td>${money(p.precio)}</td><td>${Number(p.stock)}</td><td>${statusPill(p.estado ? 'Activo' : 'Inactivo')}</td><td><div class="table-actions"><button class="small-button" data-edit-product="${Number(p.id)}">Editar</button><button class="small-button" data-images-product="${Number(p.id)}">Fotos</button><button class="small-button danger" data-toggle-product="${Number(p.id)}">${p.estado ? 'Desactivar' : 'Activar'}</button></div></td></tr>`).join('')}</tbody></table>`;
    const meta = state.productMeta; $('#productPagination').innerHTML = `<span>${Number(meta.total || 0)} productos · Página ${Number(meta.page || 1)} de ${Number(meta.totalPages || 1)}</span><span><button class="small-button" id="prevProducts" ${meta.page <= 1 ? 'disabled' : ''}>← Anterior</button> <button class="small-button" id="nextProducts" ${meta.page >= meta.totalPages ? 'disabled' : ''}>Siguiente →</button></span>`;
    $('#prevProducts')?.addEventListener('click', () => { state.page = Math.max(1, state.page - 1); loadProducts().catch(showError); }); $('#nextProducts')?.addEventListener('click', () => { state.page++; loadProducts().catch(showError); });
  }
  function renderDashboard() {
    if (state.dashboard) {
      $('#metricProducts').textContent = state.dashboard.active;
      $('#metricProductCount').textContent = `${state.dashboard.total} productos en catálogo`;
      $('#metricStock').textContent = state.dashboard.low;
    }
    if ($('#metricPending')) $('#metricPending').textContent = state.orders.filter(o => !['Entregado', 'Cancelado'].includes(o.estado)).length;
    const recent = $('#recentOrders'); if (recent) recent.innerHTML = ordersTable(state.orders.slice(0, 6), false);
  }
  async function loadDashboardMetrics() {
    let page = 1; let totalPages = 1; let active = 0; let low = 0; let total = 0;
    do {
      const data = await api(`/productos?estado=true&page=${page}&limit=100&sort=created_at&order=desc`);
      const rows = data.productos || []; const meta = data.meta || {};
      active += rows.filter(p => p.estado).length; low += rows.filter(p => Number(p.stock) <= 5).length;
      total = Number(meta.total ?? active); totalPages = Number(meta.totalPages || 1); page++;
    } while (page <= totalPages);
    state.dashboard = { active, low, total }; renderDashboard();
  }
  async function loadBestSellers() {
    const container = $('#topProducts'); if (!container) return;
    const data = await api('/productos/mas-vendidos?limit=5'); const rows = Array.isArray(data) ? data : [];
    container.innerHTML = rows.length ? rows.map((p, i) => `<div class="top-product"><div><strong>${i + 1}. ${esc(p.nombre)}</strong><small>${Number(p.unidades_vendidas)} unidades · ventas pagadas</small></div><b>${money(Number(p.precio) * Number(p.unidades_vendidas))}</b></div>`).join('') : '<p class="empty-state">Aún no hay ventas pagadas para calcular el ranking.</p>';
  }
  async function loadOrders() {
    const container = $('#ordersTable'); if (container) container.innerHTML = '<p class="empty-state">Cargando pedidos…</p>';
    const query = orderQuery(state.ordersPage);
    const data = await api('/pedidos?' + query); state.orders = data.pedidos || []; state.orderMeta = data.meta || { page: 1, total: state.orders.length, totalPages: 1 };
    renderDashboard(); renderOrders();
  }
  function orderQuery(page = 1) {
    const query = new URLSearchParams({ limit: 100, page });
    if ($('#orderStatus')?.value) query.set('estado', $('#orderStatus').value);
    if ($('#orderSearch')?.value.trim()) query.set('q', $('#orderSearch').value.trim());
    if ($('#ordersFrom')?.value) query.set('desde', $('#ordersFrom').value);
    if ($('#ordersTo')?.value) query.set('hasta', $('#ordersTo').value);
    return query;
  }
  function ordersTable(rows, actions = true) {
    if (!rows.length) return '<p class="empty-state">No hay pedidos para mostrar.</p>';
    return `<table class="data-table"><thead><tr><th>Pedido</th><th>Cliente</th><th>Fecha</th><th>Total</th><th>Estado</th><th>Pago</th>${actions ? '<th></th>' : ''}</tr></thead><tbody>${rows.map(o => `<tr><td><strong>#${Number(o.id)}</strong></td><td>${esc([o.cliente_nombre, o.cliente_apellido].filter(Boolean).join(' ') || `Cliente #${o.cliente_id}`)}<div class="muted-cell">${esc(o.cliente_correo || '')}</div></td><td>${esc(date(o.fecha))}</td><td>${money(o.total)}</td><td>${statusPill(o.estado)}</td><td>${statusPill(o.payment_status)}</td>${actions ? `<td><div class="table-actions"><button class="small-button" data-order-detail="${Number(o.id)}">Detalle</button>${orderOptions(o)}</div></td>` : ''}</tr>`).join('')}</tbody></table>`;
  }
  function orderOptions(order) {
    const next = order.payment_status === 'pagado' ? ({ Pagado: ['Preparando'], Preparando: ['Enviado'], Enviado: ['Entregado'] }[order.estado] || []) : [];
    if (!next.length) return '';
    return `<select class="select-compact" aria-label="Siguiente estado pedido ${Number(order.id)}" data-order-state="${Number(order.id)}"><option value="">Mover a…</option>${next.map(s => `<option>${s}</option>`).join('')}</select>`;
  }
  function renderOrders() {
    const q = ($('#orderSearch')?.value || '').trim().toLowerCase(); const payment = $('#orderPayment')?.value || '';
    const filtered = state.orders.filter(o => (!q || [o.id, o.estado, o.cliente_nombre, o.cliente_apellido, o.cliente_correo].some(v => String(v || '').toLowerCase().includes(q))) && (!payment || o.payment_status === payment));
    const container = $('#ordersTable'); if (container) container.innerHTML = ordersTable(filtered);
    const meta = state.orderMeta || { page: 1, total: 0, totalPages: 1 };
    $('#ordersPagination').innerHTML = `<span>${Number(meta.total || 0)} pedidos · Página ${Number(meta.page || 1)} de ${Number(meta.totalPages || 1)}</span><span><button class="small-button" id="prevOrders" ${meta.page <= 1 ? 'disabled' : ''}>← Anterior</button> <button class="small-button" id="nextOrders" ${meta.page >= meta.totalPages ? 'disabled' : ''}>Siguiente →</button></span>`;
    $('#prevOrders').addEventListener('click', () => { state.ordersPage = Math.max(1, state.ordersPage - 1); loadOrders().catch(showError); });
    $('#nextOrders').addEventListener('click', () => { state.ordersPage++; loadOrders().catch(showError); });
    const recent = $('#recentOrders'); if (recent) recent.innerHTML = ordersTable(filtered.slice(0, 6), false);
  }
  async function openOrder(id) {
    const box = $('#orderDetail'); box.innerHTML = '<p class="empty-state">Cargando detalle…</p>'; $('#orderDialog').showModal();
    try { const order = await api(`/pedidos/admin/${Number(id)}`); const lines = order.detalle || [];
      box.innerHTML = `<div class="dialog-heading"><div><p class="eyebrow">PEDIDO #${Number(order.id)}</p><h2>Detalle del pedido</h2></div></div><div class="order-detail-grid"><section class="detail-block"><h3>Resumen</h3><p>Fecha: ${esc(date(order.fecha))}<br>Estado: ${esc(order.estado)}<br>Pago: ${esc(order.payment_status)}<br>Referencia Wompi: ${esc(order.wompi_reference || '—')}<br>Método: ${esc(order.payment_method_type || 'Wompi')}</p></section><section class="detail-block"><h3>Totales</h3><p>Subtotal: ${money(order.subtotal)}<br>Envío: ${money(order.envio)}<br><strong>Total: ${money(order.total)}</strong></p></section><section class="detail-block"><h3>Cliente y envío</h3><p>${esc([order.cliente_nombre, order.cliente_apellido].filter(Boolean).join(' '))}<br>${esc(order.cliente_correo || '')}<br>${esc(order.cliente_telefono || '')}<br>${esc([order.direccion, order.ciudad, order.departamento].filter(Boolean).join(', '))}<br>Referencia: ${esc(order.referencia || '—')}<br>Observaciones: ${esc(order.observaciones || 'Sin observaciones')}</p></section></div><table class="order-lines"><tbody>${lines.map(line => `<tr><td>${esc(line.producto_nombre)}</td><td>${Number(line.cantidad)} × ${money(line.precio_unitario)}</td></tr>`).join('')}</tbody></table>`;
    } catch (error) { box.innerHTML = `<p class="empty-state">${esc(error.message)}</p>`; }
  }
  async function changeOrderState(select) {
    const id = Number(select.dataset.orderState); const estado = select.value; if (!estado) return;
    select.disabled = true;
    try { await api(`/pedidos/${id}/estado`, { method: 'PATCH', body: JSON.stringify({ estado }) }); toast('Estado logístico actualizado.'); await loadOrders(); }
    catch (error) { toast(error.message, true); await loadOrders().catch(() => {}); }
  }
  async function loadFinance() {
    $('#financeNote').textContent = 'Consultando balance…'; const q = new URLSearchParams(); if ($('#financeFrom').value) q.set('desde', $('#financeFrom').value); if ($('#financeTo').value) q.set('hasta', $('#financeTo').value);
    try { const b = await api('/pedidos/balance' + (q.size ? '?' + q : '')); $('#financeSales').textContent = money(b.ventasPagadas); $('#financePaidCount').textContent = `${b.pedidosPagados} pedidos pagados`; $('#financePending').textContent = money(b.pagosPendientes); $('#financePendingCount').textContent = `${b.pedidosPendientes} pagos pendientes`; $('#financeFees').textContent = money(b.comisionesEstimadas); $('#financeNet').textContent = money(b.netoEstimado); $('#financeNote').textContent = `${b.nota} Registrado por liquidar: ${money(b.porLiquidar)}.`; $('#metricSales').textContent = money(b.ventasPagadas); $('#metricPaidCount').textContent = `${b.pedidosPagados} pedidos pagados`;
      const payments = state.orders.filter(o => !q.size || (( !q.has('desde') || new Date(o.fecha) >= new Date(q.get('desde'))) && (!q.has('hasta') || new Date(o.fecha) < new Date(q.get('hasta') + 'T23:59:59')))); $('#financeOrders').innerHTML = ordersTable(payments.slice(0, 10), false);
    } catch (error) { $('#financeNote').textContent = `No se pudo cargar el balance: ${error.message}`; $('#metricSales').textContent = '—'; }
  }
  function renderCategories() {
    const list = $('#categoryList'); if (!list) return;
    list.innerHTML = state.categories.length ? state.categories.map(c => `<article class="category-card"><p class="eyebrow">${esc(c.parent_nombre || 'CATÁLOGO')}</p><h3>${esc(c.nombre)}</h3><p>${esc(c.descripcion || 'Sin descripción')}</p><footer><span class="muted-cell">ID ${Number(c.id)}</span><span class="table-actions"><button class="small-button" data-edit-category="${Number(c.id)}">Editar</button><button class="small-button danger" data-delete-category="${Number(c.id)}">Eliminar</button></span></footer></article>`).join('') : '<p class="empty-state">Todavía no hay categorías.</p>';
  }
  function editProduct(product = null) {
    $('#productForm').reset(); $('#productId').value = product?.id || ''; $('#productDialogTitle').textContent = product ? `Editar producto #${product.id}` : 'Nuevo producto';
    if (product) { $('#productName').value = product.nombre; $('#productPrice').value = product.precio; $('#productStock').value = product.stock; $('#productCategoryForm').value = product.categoria_id; $('#productActive').value = String(product.estado); $('#productDescription').value = product.descripcion || ''; $('#productMoto').value = (product.compatibilidad_moto || []).join(', '); $('#productVariants').value = JSON.stringify(product.variantes || [], null, 2); }
    $('#imagePreview').innerHTML = ''; $('#existingImages').innerHTML = ''; $('#productDialog').showModal(); if (product) loadImages(product.id).catch(showError);
  }
  function previewImages() {
    const input = $('#productImages'); const files = [...input.files]; const box = $('#imagePreview'); box.innerHTML = '';
    if (files.length > 10) { toast('Puedes subir máximo 10 imágenes en una carga.', true); input.value = ''; return; }
    for (const file of files) { if (!/^image\/(jpeg|png|webp|gif|avif|bmp)$/.test(file.type) || file.size > 5 * 1024 * 1024) { toast(`${file.name}: formato no admitido o supera 5 MB.`, true); input.value = ''; box.innerHTML = ''; return; } }
    files.forEach((file, i) => { const card = document.createElement('div'); card.className = 'preview-card'; const img = document.createElement('img'); img.src = URL.createObjectURL(file); img.onload = () => URL.revokeObjectURL(img.src); const inputName = document.createElement('input'); inputName.maxLength = 60; inputName.placeholder = 'Nombre del color'; inputName.value = `Color ${i + 1}`; inputName.dataset.colorName = ''; card.append(img, inputName); box.append(card); });
  }
  async function uploadImages(productId) {
    const files = [...$('#productImages').files]; if (!files.length) return;
    const data = new FormData(); files.forEach(file => data.append('imagenes', file)); data.append('nombres_colores', JSON.stringify($$('#imagePreview input').map(i => i.value.trim())));
    await api(`/productos/${productId}/imagenes`, { method: 'POST', body: data });
  }
  async function loadImages(id) {
    const images = await api(`/productos/${Number(id)}/imagenes`); const box = $('#existingImages');
    box.innerHTML = images.length ? `<p class="eyebrow">FOTOS DEL PRODUCTO · Usa las flechas para ordenar</p>${images.map((img, i) => `<article class="existing-image"><img src="${esc(mediaUrl(img.url_thumbnail || img.url_medium || img.url))}" alt="Imagen ${i + 1}"><input data-image-name="${Number(img.id)}" maxlength="60" value="${esc(img.color_nombre || `Color ${i + 1}`)}"><button class="small-button" data-save-image-name="${Number(img.id)}">Guardar nombre</button><div class="table-actions"><button class="small-button" data-move-image="${Number(img.id)}" data-direction="up" ${i === 0 ? 'disabled' : ''} aria-label="Mover foto arriba">↑</button><button class="small-button" data-move-image="${Number(img.id)}" data-direction="down" ${i === images.length - 1 ? 'disabled' : ''} aria-label="Mover foto abajo">↓</button>${img.es_principal ? '<span class="status-pill ok">Principal</span>' : `<button class="small-button" data-primary-image="${Number(img.id)}">Usar como principal</button>`}</div><button class="small-button danger" data-delete-image="${Number(img.id)}">Eliminar foto</button></article>`).join('')}` : '<p class="empty-state">Este producto no tiene imágenes aún.</p>';
  }
  async function saveProduct(event) {
    event.preventDefault(); const id = $('#productId').value; let variantes;
    try { variantes = JSON.parse($('#productVariants').value || '[]'); } catch { return toast('Las variantes deben ser un JSON válido.', true); }
    if (!Array.isArray(variantes) || variantes.length > 50) return toast('Las variantes deben ser una lista de máximo 50 elementos.', true);
    const data = { nombre: $('#productName').value.trim(), precio: Number($('#productPrice').value), stock: Number($('#productStock').value), categoria_id: Number($('#productCategoryForm').value), estado: $('#productActive').value === 'true', descripcion: $('#productDescription').value.trim(), compatibilidad_moto: $('#productMoto').value.split(',').map(v => v.trim()).filter(Boolean), variantes };
    if (!data.nombre || !data.categoria_id || !Number.isFinite(data.precio) || data.precio < 0 || !Number.isInteger(data.stock) || data.stock < 0) return toast('Revisa los datos del producto e inventario.', true);
    const button = $('button[type="submit"]', event.currentTarget); setBusy(button, true);
    try { const product = await api(id ? `/productos/${Number(id)}` : '/productos', { method: id ? 'PUT' : 'POST', body: JSON.stringify(data) }); const productId = Number(id || product.id); await uploadImages(productId); $('#productDialog').close(); toast(id ? 'Producto actualizado.' : 'Producto creado.'); await loadProducts(); }
    catch (error) { toast(error.message, true); } finally { setBusy(button, false); }
  }
  async function toggleProduct(id) { const p = state.products.find(item => Number(item.id) === id); if (!p) return; try { await api(`/productos/${id}`, { method: 'PUT', body: JSON.stringify({ estado: !p.estado }) }); toast(p.estado ? 'Producto desactivado.' : 'Producto activado.'); await loadProducts(); } catch (e) { showError(e); } }
  function editCategory(category = null) { $('#categoryForm').reset(); $('#categoryId').value = category?.id || ''; $('#categoryDialogTitle').textContent = category ? 'Editar categoría' : 'Nueva categoría'; if (category) { $('#categoryName').value = category.nombre; $('#categoryDescription').value = category.descripcion || ''; $('#categoryParent').value = category.parent_id || ''; } $('#categoryDialog').showModal(); }
  async function saveCategory(event) { event.preventDefault(); const id = $('#categoryId').value; const body = { nombre: $('#categoryName').value.trim(), descripcion: $('#categoryDescription').value.trim(), parent_id: $('#categoryParent').value ? Number($('#categoryParent').value) : null }; const button = $('button[type="submit"]', event.currentTarget); setBusy(button, true); try { await api(id ? `/categorias/${Number(id)}` : '/categorias', { method: id ? 'PUT' : 'POST', body: JSON.stringify(body) }); $('#categoryDialog').close(); toast('Categoría guardada.'); await loadCategories(); } catch (e) { showError(e); } finally { setBusy(button, false); } }
  async function deleteCategory(id) { const c = state.categories.find(item => Number(item.id) === id); if (!c || !confirm(`¿Eliminar “${c.nombre}”? El servidor impedirá eliminarla si tiene productos o subcategorías.`)) return; try { await api(`/categorias/${id}`, { method: 'DELETE' }); toast('Categoría eliminada.'); await loadCategories(); } catch (e) { showError(e); } }
  async function exportCsv() {
    if (!Number(state.orderMeta?.total || state.orders.length)) return toast('No hay pedidos cargados para exportar.', true);
    const rows = []; const totalPages = Number(state.orderMeta?.totalPages || 1);
    try { for (let page = 1; page <= totalPages; page++) { const data = await api('/pedidos?' + orderQuery(page)); rows.push(...(data.pedidos || [])); } }
    catch (error) { return toast(`No se pudo preparar la exportación: ${error.message}`, true); }
    const payment = $('#orderPayment').value; const exportRows = rows.filter(o => !payment || o.payment_status === payment);
    if (!exportRows.length) return toast('No hay pedidos para los filtros seleccionados.', true);
    const cols = [['Pedido','id'],['Fecha','fecha'],['Cliente','cliente_nombre'],['Apellido','cliente_apellido'],['Correo','cliente_correo'],['Teléfono','cliente_telefono'],['Estado','estado'],['Pago','payment_status'],['Referencia Wompi','wompi_reference'],['Total COP','total']]; const cell = v => `"${String(v ?? '').replace(/"/g,'""')}"`;
    const csv = '\uFEFF' + [cols.map(c => cell(c[0])).join(';'), ...exportRows.map(o => cols.map(c => cell(o[c[1]])).join(';'))].join('\r\n'); const url = URL.createObjectURL(new Blob([csv], { type:'text/csv;charset=utf-8' })); const a = document.createElement('a'); a.href = url; a.download = `edwingraphics-pedidos-${new Date().toISOString().slice(0,10)}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); toast(`${exportRows.length} pedidos exportados.`);
  }
  function showError(error) { toast(error?.message || 'Ocurrió un error inesperado.', true); }

  document.addEventListener('DOMContentLoaded', () => {
    $('#loginForm').addEventListener('submit', login); $('#logoutButton').addEventListener('click', () => logout());
    $$('.nav-item[data-page]').forEach(button => button.addEventListener('click', () => navigate(button.dataset.page)));
    $$('[data-go]').forEach(button => button.addEventListener('click', () => navigate(button.dataset.go)));
    $('#refreshButton').addEventListener('click', () => refreshAll().then(() => toast('Datos actualizados.')).catch(showError));
    $('#menuButton').addEventListener('click', () => $('#sidebar').classList.toggle('open'));
    $('#newProductButton').addEventListener('click', () => editProduct()); $('#newCategoryButton').addEventListener('click', () => editCategory());
    $('#productForm').addEventListener('submit', saveProduct); $('#categoryForm').addEventListener('submit', saveCategory); $('#productImages').addEventListener('change', previewImages);
    $('#productSearch').addEventListener('input', debounce(() => { state.page = 1; loadProducts().catch(showError); }, 250));
    ['productCategory','productStatus'].forEach(id => $('#' + id).addEventListener('change', () => { state.page = 1; loadProducts().catch(showError); }));
    $('#orderSearch').addEventListener('input', debounce(() => { state.ordersPage = 1; loadOrders().catch(showError); }, 250));
    $('#orderPayment').addEventListener('change', renderOrders);
    ['orderStatus','ordersFrom','ordersTo'].forEach(id => $('#' + id).addEventListener('change', () => { state.ordersPage = 1; loadOrders().catch(showError); }));
    $('#financeApply').addEventListener('click', () => loadFinance().catch(showError)); $('#exportButton').addEventListener('click', exportCsv);
    $$('[data-close]').forEach(button => button.addEventListener('click', () => $('#' + button.dataset.close).close()));
    document.addEventListener('click', event => {
      const t = event.target.closest('button,select'); if (!t) return;
      if (t.dataset.editProduct) editProduct(state.products.find(p => Number(p.id) === Number(t.dataset.editProduct)));
      if (t.dataset.imagesProduct) { const p = state.products.find(p => Number(p.id) === Number(t.dataset.imagesProduct)); if (p) editProduct(p); }
      if (t.dataset.toggleProduct) toggleProduct(Number(t.dataset.toggleProduct));
      if (t.dataset.editCategory) editCategory(state.categories.find(c => Number(c.id) === Number(t.dataset.editCategory)));
      if (t.dataset.deleteCategory) deleteCategory(Number(t.dataset.deleteCategory));
      if (t.dataset.orderDetail) openOrder(Number(t.dataset.orderDetail));
      if (t.dataset.orderState) changeOrderState(t);
      if (t.dataset.saveImageName) { const id = Number(t.dataset.saveImageName); api(`/productos/imagenes/${id}/color`, { method:'PUT', body:JSON.stringify({ color_nombre:$(`[data-image-name="${id}"]`).value.trim() }) }).then(() => toast('Nombre actualizado.')).catch(showError); }
      if (t.dataset.primaryImage) api(`/productos/imagenes/${Number(t.dataset.primaryImage)}/principal`, { method:'PUT', body:'{}' }).then(() => loadImages($('#productId').value)).then(() => toast('Imagen principal actualizada.')).catch(showError);
      if (t.dataset.moveImage) moveImage(Number(t.dataset.moveImage), t.dataset.direction);
      if (t.dataset.deleteImage) { const id = Number(t.dataset.deleteImage); if (confirm('¿Eliminar esta imagen?')) api(`/productos/imagenes/${id}`, { method:'DELETE' }).then(() => loadImages($('#productId').value)).then(() => toast('Imagen eliminada.')).catch(showError); }
    });
    sessionStorage.removeItem(LEGACY_TOKEN);
    api('/auth/session').then(() => { state.authenticated = true; showApp(); return refreshAll(); }).then(() => navigate('dashboard')).catch(() => { clearLocalSession(); });
  });
  async function moveImage(id, direction) {
    const productId = Number($('#productId').value); if (!productId) return;
    try {
      const images = await api(`/productos/${productId}/imagenes`); const ids = images.map(image => Number(image.id)); const from = ids.indexOf(id); const to = from + (direction === 'up' ? -1 : 1);
      if (from < 0 || to < 0 || to >= ids.length) return;
      [ids[from], ids[to]] = [ids[to], ids[from]];
      await api(`/productos/${productId}/imagenes/orden`, { method:'PUT', body:JSON.stringify({ ids }) });
      await loadImages(productId); toast('Orden de imágenes actualizado.');
    } catch (error) { showError(error); }
  }
  function debounce(fn, delay) { let timer; return (...args) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), delay); }; }
})();
