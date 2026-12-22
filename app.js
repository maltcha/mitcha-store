const WA_NUMBER = '628881780693';
const CART_KEY = 'mitcha_cart';
const ORDER_KEY = 'mitcha_orders';

// ================================
// FORMAT & HELPER
// ================================

const money = n => new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0
}).format(Number(n) || 0);

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}[c]));

function read(key, fallback = []) {
  try {
    const v = JSON.parse(localStorage.getItem(key) || 'null');
    return Array.isArray(v) ? v : fallback;
  } catch {
    return fallback;
  }
}

function showToast(msg) {
  let el = document.getElementById('mitchaToast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'mitchaToast';
    el.className = 'toast';
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('show'), 2200);
}

function getCart() {
  return read(CART_KEY);
}

function getPackageName(x) {
  return x?.name || x?.duration || x?.period || x?.package || 'Paket';
}

function getPackagePlan(x) {
  return x?.plan || x?.type || 'Paket';
}

function getItemDuration(x) {
  return x?.duration || x?.package || x?.name || 'Paket';
}

function getItemPlan(x) {
  return x?.plan || 'Paket';
}

// ================================
// CART
// ================================

function saveCart(c) {
  localStorage.setItem(CART_KEY, JSON.stringify(c));
  updateCounts();
}

function updateCounts() {
  const n = getCart().reduce((s, x) => s + (Number(x.qty) || 1), 0);
  document.querySelectorAll('[data-cart-count]').forEach(e => {
    e.textContent = n;
  });
}

function addToCart(item) {
  const c = getCart();
  const duration = item.duration || item.package || 'Paket';
  const normalized = { ...item, duration, package: item.package || duration, qty: 1 };
  const key = [normalized.id, normalized.product, normalized.plan, normalized.duration].join('|');

  const old = c.find(x => [x.id, x.product, x.plan, x.duration || x.package].join('|') === key);
  if (old) {
    old.qty = (Number(old.qty) || 1) + 1;
    old.duration = old.duration || old.package || duration;
  } else {
    c.push(normalized);
  }

  saveCart(c);
  showToast('Produk ditambahkan ke keranjang ♡');
}

// ================================
// SUPABASE
// ================================

function getDb() {
  const url = window.SUPABASE_URL || window.CHANARRA_SUPABASE_URL;
  const key = window.SUPABASE_KEY || window.CHANARRA_SUPABASE_KEY;
  if (!window.supabase || !url || !key) return null;
  return window.supabase.createClient(url, key);
}

async function fetchProducts() {
  const db = getDb();
  if (!db) return [];

  const { data, error } = await db
    .from('products')
    .select('id,name,category,description,note,packages,active')
    .eq('active', true)
    .limit(100);

  if (error) {
    console.warn('Supabase error:', error);
    return [];
  }

  return (data || []).sort((a, b) =>
    String(a.name || '').localeCompare(String(b.name || ''), 'id', { sensitivity: 'base' })
  );
}

function packageList(p) {
  return Array.isArray(p.packages) ? p.packages : [];
}

function packagePrice(p) {
  const prices = packageList(p).map(x => Number(x.price) || 0).filter(Boolean);
  return prices.length ? Math.min(...prices) : 0;
}

// ================================
// PRODUCT CARD
// ================================

let productsCache = [];
let activeModalProductId = null;

function findProduct(id) {
  return productsCache.find(p => String(p.id ?? p.name) === String(id));
}

function productCard(p) {
  const min = packagePrice(p);
  const productId = String(p.id ?? p.name);

  return `
    <article class="product-card">
      <div class="product-top">
        <span class="product-icon">♡</span>
        <span class="tag">${esc(p.category || 'Other')}</span>
      </div>
      <h3>${esc(p.name)}</h3>
      <div class="muted">${esc(p.description || 'Digital product')}</div>
      <div class="price">${min ? `Mulai ${money(min)}` : 'Cek paket tersedia'}</div>
      <div class="card-actions">
        <button type="button" class="btn btn-soft" data-action="detail" data-id="${esc(productId)}">
          Lihat Detail
        </button>
        <button type="button" class="btn btn-primary" data-action="add" data-id="${esc(productId)}">
          ＋ Keranjang
        </button>
      </div>
    </article>
  `;
}

// ================================
// PRODUCT NOTES & MODAL
// ================================

function formatProductNotes(note) {
  if (!note) return '';
  const notes = String(note)
    .split(/\r?\n|[;|]|\s+(?=#)/)
    .map(x => x.trim())
    .filter(Boolean);
  if (!notes.length) return '';

  return `
    <details class="notes-accordion" open>
      <summary>
        <span class="notes-acc-left">
          <span class="notes-star">♡</span>
          <span>Info &amp; S&amp;K Paket</span>
        </span>
        <span class="notes-acc-arrow">▾</span>
      </summary>
      <div class="notes-acc-body">
        ${notes.map(n => `<span class="note-tag">${esc(n)}</span>`).join('')}
      </div>
    </details>
  `;
}

function showProduct(id) {
  const p = findProduct(id);
  const box = document.getElementById('productModal');
  if (!p || !box) return;

  activeModalProductId = String(p.id ?? p.name);
  document.getElementById('modalProductName').textContent = p.name;
  document.getElementById('modalProductDesc').textContent = p.description || 'Pilih paket yang tersedia.';

  const notes = document.getElementById('modalProductNotes');
  if (notes) notes.innerHTML = formatProductNotes(p.note);

  const list = packageList(p);
  const options = document.getElementById('packageOptions');

  if (!list.length) {
    options.innerHTML = `<p class="muted">Belum ada paket yang ditampilkan. Silakan chat admin.</p>`;
    box.classList.add('open');
    return;
  }

  const grouped = {};
  list.forEach((x, i) => {
    const plan = getPackagePlan(x);
    if (!grouped[plan]) grouped[plan] = [];
    grouped[plan].push({ item: x, index: i });
  });

  options.innerHTML = Object.keys(grouped).map((plan, gIdx) => {
    const items = grouped[plan];
    return `
      <div class="plan-group ${gIdx === 0 ? 'open' : ''}">
        <button type="button" class="plan-group-header" data-toggle-plan>
          <span>
            <span class="plan-group-title">${esc(plan)}</span>
            <span class="plan-group-count">${items.length} pilihan durasi</span>
          </span>
          <span class="plan-chevron">▾</span>
        </button>
        <div class="plan-group-body">
          ${items.map(({ item, index }) => `
            <button type="button" class="plan-duration-row" data-choose-index="${index}">
              <span class="plan-duration-name">${esc(getPackageName(item))}</span>
              <span class="plan-duration-price">${money(item.price)}</span>
            </button>
          `).join('')}
        </div>
      </div>
    `;
  }).join('');

  box.classList.add('open');
}

function choosePackage(id, i) {
  const p = findProduct(id);
  const x = p && packageList(p)[i];
  if (!p || !x) return;

  const plan = getPackagePlan(x);
  const duration = getPackageName(x);

  addToCart({
    id: p.id ?? p.name,
    product: p.name,
    category: p.category || '',
    plan,
    package: duration,
    duration,
    price: Number(x.price) || 0
  });

  document.getElementById('productModal')?.classList.remove('open');
}

function quickAdd(id) {
  const p = findProduct(id);
  if (!p) return;
  const pk = packageList(p);
  if (pk.length === 1) choosePackage(id, 0);
  else showProduct(id);
}

// ================================
// RENDER PRODUCTS & FEATURED
// ================================

async function renderProducts() {
  const grid = document.getElementById('productsGrid');
  if (!grid) return;

  grid.innerHTML = `<div class="empty">Memuat produk Mitcha Store... ♡</div>`;
  productsCache = await fetchProducts();

  const wanted = new URLSearchParams(location.search).get('category');
  if (wanted) {
    const filter = document.getElementById('filterCategory');
    if (filter) filter.value = wanted;
  }

  if (!productsCache.length) {
    grid.innerHTML = `<div class="empty">Produk belum dapat dimuat. Periksa koneksi Supabase dan kebijakan akses tabel products.</div>`;
    return;
  }

  renderFiltered();
}

function renderFiltered() {
  const grid = document.getElementById('productsGrid');
  if (!grid) return;

  const q = (document.getElementById('searchProduct')?.value || '').toLowerCase();
  const cat = document.getElementById('filterCategory')?.value || '';

  const list = productsCache.filter(p =>
    (!cat || p.category === cat) &&
    (`${p.name} ${p.category} ${p.description || ''} ${p.note || ''}`).toLowerCase().includes(q)
  );

  grid.innerHTML = list.length
    ? list.map(productCard).join('')
    : `<div class="empty">Produk tidak ditemukan. Coba kata kunci lain yaa ♡</div>`;
}

async function renderFeatured() {
  const el = document.getElementById('featuredProducts');
  if (!el) return;

  if (!productsCache.length) productsCache = await fetchProducts();
  if (productsCache.length) {
    el.innerHTML = productsCache.slice(0, 4).map(productCard).join('');
  }
}

// ================================
// CART, CHECKOUT & ORDERS
// ================================

function renderCart() {
  const el = document.getElementById('cartItems');
  if (!el) return;

  const c = getCart();
  const totalEl = document.getElementById('cartTotal');

  if (!c.length) {
    el.innerHTML = `<div class="empty">Keranjangmu masih kosong ♡<br><a class="small-link" href="./produk.html">Yuk pilih produk dulu</a></div>`;
    if (totalEl) totalEl.textContent = money(0);
    return;
  }

  el.innerHTML = c.map((x, i) => {
    const qty = Number(x.qty) || 1;
    return `
      <div class="cart-row">
        <div>
          <h3>${esc(x.product || 'Produk')}</h3>
          <div class="muted">${esc(getItemPlan(x))} · ${esc(getItemDuration(x))}</div>
          <div class="price">${money(x.price)}</div>
          <div class="qty">
            <button type="button" onclick="changeQty(${i},-1)">−</button>
            <b>${qty}</b>
            <button type="button" onclick="changeQty(${i},1)">＋</button>
            <button type="button" class="cart-remove" onclick="removeItem(${i})">Hapus</button>
          </div>
        </div>
        <b>${money((Number(x.price) || 0) * qty)}</b>
      </div>
    `;
  }).join('');

  if (totalEl) {
    totalEl.textContent = money(c.reduce((s, x) => s + (Number(x.price) || 0) * (Number(x.qty) || 1), 0));
  }
}

function changeQty(i, d) {
  const c = getCart();
  if (!Number.isInteger(i) || !c[i]) return;
  c[i].qty = (Number(c[i].qty) || 1) + d;
  if (c[i].qty <= 0) c.splice(i, 1);
  saveCart(c);
  renderCart();
}

function removeItem(i) {
  const c = getCart();
  if (!Number.isInteger(i) || i < 0 || i >= c.length) return;
  c.splice(i, 1);
  saveCart(c);
  renderCart();
}

function checkout() {
  const c = getCart();
  if (!c.length) return showToast('Keranjang masih kosong yaa ♡');

  const name = document.getElementById('customerName')?.value.trim();
  const device = document.getElementById('customerDevice')?.value.trim();
  const city = document.getElementById('customerCity')?.value.trim();

  if (!name || !device || !city) {
    return showToast('Lengkapi nama, device login, dan kota dulu yaa.');
  }

  const total = c.reduce((s, x) => s + (Number(x.price) || 0) * (Number(x.qty) || 1), 0);
  const lines = c.map((x, i) => {
    const qty = Number(x.qty) || 1;
    return `${i + 1}. ${x.product}\n   Plan: ${getItemPlan(x)}\n   Durasi: ${getItemDuration(x)}\n   Jumlah: ${qty}\n   Subtotal: ${money((Number(x.price) || 0) * qty)}`;
  }).join('\n\n');

  const msg = `୨୧ FORM ORDER MITCHA STORE ୨୧\n\nNama: ${name}\n\n${lines}\n\nTotal katalog: ${money(total)}\nDevice Login: ${device}\nLokasi (Kota): ${city}\n\nhaloo, kak cha! ^^ aku mau order nihh >< boleh bantu cek stocknya dulu? kalau masih ready, kabarin aku buat lanjut payment-nya, yaa. makasih banyak, kak! ♡`;

  const orders = read(ORDER_KEY);
  orders.unshift({
    id: 'MS' + Date.now(),
    date: new Date().toISOString(),
    name,
    device,
    city,
    items: c,
    total,
    status: 'Menunggu konfirmasi admin'
  });
  localStorage.setItem(ORDER_KEY, JSON.stringify(orders));

  window.open(`https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
  localStorage.removeItem(CART_KEY);
  updateCounts();
  renderCart();
}

function renderOrders() {
  const el = document.getElementById('ordersList');
  if (!el) return;

  const orders = read(ORDER_KEY);
  el.innerHTML = orders.length
    ? orders.map(o => `
      <article class="panel" style="margin-bottom:12px">
        <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap">
          <b>${esc(o.id)}</b>
          <span class="tag">${esc(o.status || 'Menunggu konfirmasi admin')}</span>
        </div>
        <div class="muted">${new Date(o.date).toLocaleString('id-ID')}</div>
        <div style="margin:10px 0">
          ${(o.items || []).map(x => {
            const qty = Number(x.qty) || 1;
            return `<div class="sum-line"><span>${esc(x.product)} · ${esc(getItemPlan(x))} · ${esc(getItemDuration(x))} × ${qty}</span><b>${money((Number(x.price) || 0) * qty)}</b></div>`;
          }).join('')}
        </div>
        <div class="sum-line sum-total"><span>Total katalog</span><b>${money(o.total)}</b></div>
      </article>
    `).join('')
    : `<div class="empty">Belum ada riwayat order di perangkat ini ♡</div>`;
}

// ================================
// EVENTS & INIT
// ================================

function setupRegulations() {
  const modal = document.getElementById('regulationsModal');
  document.getElementById('openRegulations')?.addEventListener('click', () => modal?.classList.add('open'));
  document.querySelectorAll('[data-close-regulations]').forEach(b =>
    b.addEventListener('click', () => modal?.classList.remove('open'))
  );
  modal?.addEventListener('click', e => {
    if (e.target === modal) modal.classList.remove('open');
  });
}

document.addEventListener('DOMContentLoaded', () => {
  updateCounts();
  renderFeatured();
  renderProducts();
  renderCart();
  renderOrders();
  setupRegulations();

  document.getElementById('searchProduct')?.addEventListener('input', renderFiltered);
  document.getElementById('filterCategory')?.addEventListener('change', renderFiltered);
  document.getElementById('checkoutBtn')?.addEventListener('click', checkout);

  document.addEventListener('click', e => {
    const actionBtn = e.target.closest('[data-action]');
    if (actionBtn) {
      const id = actionBtn.dataset.id;
      if (actionBtn.dataset.action === 'detail') showProduct(id);
      if (actionBtn.dataset.action === 'add') quickAdd(id);
      return;
    }

    const planHeader = e.target.closest('[data-toggle-plan]');
    if (planHeader) {
      planHeader.closest('.plan-group')?.classList.toggle('open');
      return;
    }

    const chooseBtn = e.target.closest('[data-choose-index]');
    if (chooseBtn && activeModalProductId != null) {
      choosePackage(activeModalProductId, Number(chooseBtn.dataset.chooseIndex));
      return;
    }

    if (e.target.closest('[data-close-modal]') || e.target.id === 'productModal') {
      document.getElementById('productModal')?.classList.remove('open');
    }
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      document.getElementById('regulationsModal')?.classList.remove('open');
      document.getElementById('productModal')?.classList.remove('open');
    }
  });

  window.addEventListener('storage', updateCounts);
});
