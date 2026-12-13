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

function getCart() {
  return read(CART_KEY);
}

// Nama paket di Supabase adalah durasi,
// misalnya: 1 Hari, 1 Bulan, 3 Bulan.
function getPackageName(x) {
  return x?.name || x?.duration || x?.period ||
    x?.package || 'Paket';
}

// Jenis akun, misalnya Sharing atau Private.
function getPackagePlan(x) {
  return x?.plan || x?.type || 'Paket';
}

// Helper untuk data yang sudah masuk keranjang.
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
  const n = getCart().reduce(
    (s, x) => s + (Number(x.qty) || 1), 0
  );

  document.querySelectorAll('[data-cart-count]').forEach(e => {
    e.textContent = n;
  });
}

function addToCart(item) {
  const c = getCart();

  const duration = item.duration || item.package || 'Paket';

  const normalized = {
    ...item,
    duration,
    package: item.package || duration,
    qty: 1
  };

  const key = [
    normalized.id,
    normalized.product,
    normalized.plan,
    normalized.duration
  ].join('|');

  const old = c.find(x => [
    x.id,
    x.product,
    x.plan,
    x.duration || x.package
  ].join('|') === key);

  if (old) {
    old.qty = (Number(old.qty) || 1) + 1;
    old.duration = old.duration || old.package || duration;
  } else {
    c.push(normalized);
  }

  saveCart(c);
  alert('Produk ditambahkan ke keranjang ♡');
}

// ================================
// SUPABASE
// ================================

function getDb() {
  if (
    !window.supabase ||
    !window.CHANARRA_SUPABASE_URL ||
    !window.CHANARRA_SUPABASE_KEY
  ) {
    return null;
  }

  return window.supabase.createClient(
    window.CHANARRA_SUPABASE_URL,
    window.CHANARRA_SUPABASE_KEY
  );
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

  // Urutkan produk A-Z.
  return (data || []).sort((a, b) =>
    String(a.name || '').localeCompare(
      String(b.name || ''),
      'id',
      { sensitivity: 'base' }
    )
  );
}

function packageList(p) {
  return Array.isArray(p.packages) ? p.packages : [];
}

function packagePrice(p) {
  const prices = packageList(p)
    .map(x => Number(x.price) || 0)
    .filter(Boolean);

  return prices.length ? Math.min(...prices) : 0;
}

// ================================
// PRODUCT CARD
// ================================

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

      <div class="muted">
        ${esc(p.description || 'Digital product')}
      </div>

      <div class="price">
        ${min ? `Mulai ${money(min)}` : 'Cek paket tersedia'}
      </div>

      <div class="card-actions">
        <button
          class="btn btn-soft"
          onclick="showProduct('${esc(productId)}')"
        >
          Lihat Detail
        </button>

        <button
          class="btn btn-primary"
          onclick="quickAdd('${esc(productId)}')"
        >
          ＋ Keranjang
        </button>
      </div>
    </article>
  `;
}

let productsCache = [];

function findProduct(id) {
  return productsCache.find(
    p => String(p.id ?? p.name) === String(id)
  );
}

// ================================
// PRODUCT NOTES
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

// ================================
// TOGGLE ACCORDION PLAN
// ================================

function togglePlanGroup(btn) {
  btn.closest('.plan-group')?.classList.toggle('open');
}

// ================================
// PRODUCT DETAIL
// ================================

function showProduct(id) {
  const p = findProduct(id);
  if (!p) return;

  const box = document.getElementById('productModal');
  if (!box) return;

  document.getElementById('modalProductName').textContent = p.name;

  document.getElementById('modalProductDesc').textContent =
    p.description || 'Pilih paket yang tersedia.';

  const notes = document.getElementById('modalProductNotes');
  if (notes) {
    notes.innerHTML = formatProductNotes(p.note);
  }

  const list = packageList(p);
  const options = document.getElementById('packageOptions');
  const productId = esc(String(p.id ?? p.name));

  if (!list.length) {
    options.innerHTML = `
      <p class="muted">
        Belum ada paket yang ditampilkan. Silakan chat admin.
      </p>
    `;
    box.classList.add('open');
    return;
  }

  const grouped = {};
  list.forEach((x, i) => {
    const plan = getPackagePlan(x);
    if (!grouped[plan]) grouped[plan] = [];
    grouped[plan].push({ item: x, index: i });
  });

  const planNames = Object.keys(grouped);

  options.innerHTML = planNames.map((plan, gIdx) => {
    const items = grouped[plan];
    const isOpen = gIdx === 0 ? 'open' : '';

    return `
      <div class="plan-group ${isOpen}">
        <button
          type="button"
          class="plan-group-header"
          onclick="togglePlanGroup(this)"
        >
          <span>
            <span class="plan-group-title">${esc(plan)}</span>
            <span class="plan-group-count">${items.length} pilihan durasi</span>
          </span>
          <span class="plan-chevron">▾</span>
        </button>

        <div class="plan-group-body">
          ${items.map(({ item, index }) => `
            <button
              type="button"
              class="plan-duration-row"
              onclick="choosePackage('${productId}', ${index})"
            >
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

// ================================
// CHOOSE PACKAGE
// ================================

function choosePackage(id, i) {
  const p = findProduct(id);
  if (!p) return;

  const x = packageList(p)[i];
  if (!x) return;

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

  document
    .getElementById('productModal')
    ?.classList.remove('open');
}

function quickAdd(id) {
  const p = findProduct(id);
  if (!p) return;

  const pk = packageList(p);

  if (pk.length === 1) {
    choosePackage(id, 0);
  } else {
    showProduct(id);
  }
}

// ================================
// RENDER PRODUCTS
// ================================

async function renderProducts() {
  const grid = document.getElementById('productsGrid');
  if (!grid) return;

  grid.innerHTML = `
    <div class="empty">
      Memuat produk Mitcha Store... ♡
    </div>
  `;

  productsCache = await fetchProducts();

  const wanted = new URLSearchParams(location.search)
    .get('category');

  if (wanted) {
    const filter = document.getElementById('filterCategory');
    if (filter) filter.value = wanted;
  }

  if (!productsCache.length) {
    grid.innerHTML = `
      <div class="empty">
        Produk belum dapat dimuat.
        Periksa koneksi Supabase dan kebijakan akses tabel products.
      </div>
    `;
    return;
  }

  renderFiltered();
}

function renderFiltered() {
  const grid = document.getElementById('productsGrid');
  if (!grid) return;

  const q = (
    document.getElementById('searchProduct')?.value || ''
  ).toLowerCase();

  const cat = (
    document.getElementById('filterCategory')?.value || ''
  );

  const list = productsCache.filter(p =>
    (!cat || p.category === cat) &&
    (
      `${p.name} ${p.category} ${p.description || ''} ${p.note || ''}`
    ).toLowerCase().includes(q)
  );

  grid.innerHTML = list.length
    ? list.map(productCard).join('')
    : `
      <div class="empty">
        Produk tidak ditemukan. Coba kata kunci lain yaa ♡
      </div>
    `;
}

// ================================
// FEATURED PRODUCTS
// ================================

async function renderFeatured() {
  const el = document.getElementById('featuredProducts');
  if (!el) return;

  productsCache = await fetchProducts();

  if (productsCache.length) {
    el.innerHTML = productsCache
      .slice(0, 4)
      .map(productCard)
      .join('');
  }
}

// ================================
// CART PAGE
// ================================

function renderCart() {
  const el = document.getElementById('cartItems');
  if (!el) return;

  const c = getCart();

  if (!c.length) {
    el.innerHTML = `
      <div class="empty">
        Keranjangmu masih kosong ♡
        <br>
        <a class="small-link" href="./produk.html">
          Yuk pilih produk dulu
        </a>
      </div>
    `;

    const total = document.getElementById('cartTotal');

    if (total) total.textContent = money(0);

    return;
  }

  el.innerHTML = c.map((x, i) => {
    const plan = getItemPlan(x);
    const duration = getItemDuration(x);
    const qty = Number(x.qty) || 1;

    return `
      <div class="cart-row">
        <div>
          <h3>${esc(x.product || 'Produk')}</h3>

          <div class="muted">
            ${esc(plan)} · ${esc(duration)}
          </div>

          <div class="price">
            ${money(x.price)}
          </div>

          <div class="qty">
            <button
              type="button"
              onclick="changeQty(${i},-1)"
            >
              −
            </button>

            <b>${qty}</b>

            <button
              type="button"
              onclick="changeQty(${i},1)"
            >
              ＋
            </button>

            <button
              type="button"
              class="cart-remove"
              onclick="removeItem(${i})"
            >
              Hapus
            </button>
          </div>
        </div>

        <b>
          ${money((Number(x.price) || 0) * qty)}
        </b>
      </div>
    `;
  }).join('');

  const total = document.getElementById('cartTotal');

  if (total) {
    total.textContent = money(
      c.reduce(
        (s, x) =>
          s + (Number(x.price) || 0) * (Number(x.qty) || 1),
        0
      )
    );
  }
}

// ================================
// CHANGE QUANTITY
// ================================

function changeQty(i, d) {
  const c = getCart();

  if (!Number.isInteger(i) || !c[i]) return;

  c[i].qty = (Number(c[i].qty) || 1) + d;

  if (c[i].qty <= 0) {
    c.splice(i, 1);
  }

  saveCart(c);
  renderCart();
}

// ================================
// REMOVE ITEM
// ================================

function removeItem(i) {
  const c = getCart();

  if (!Number.isInteger(i) || i < 0 || i >= c.length) {
    return;
  }

  c.splice(i, 1);

  saveCart(c);
  renderCart();
}

// ================================
// CHECKOUT
// ================================

function checkout() {
  const c = getCart();

  if (!c.length) {
    alert('Keranjang masih kosong yaa ♡');
    return;
  }

  const name = document
    .getElementById('customerName')
    ?.value.trim();

  const device = document
    .getElementById('customerDevice')
    ?.value.trim();

  const city = document
    .getElementById('customerCity')
    ?.value.trim();

  if (!name || !device || !city) {
    alert(
      'Lengkapi nama, device login, dan lokasi kota dulu yaa.'
    );
    return;
  }

  const total = c.reduce(
    (s, x) =>
      s + (Number(x.price) || 0) * (Number(x.qty) || 1),
    0
  );

  const lines = c.map((x, i) => {
    const plan = getItemPlan(x);
    const duration = getItemDuration(x);
    const qty = Number(x.qty) || 1;

    return `${i + 1}. ${x.product}
   Plan: ${plan}
   Durasi: ${duration}
   Jumlah: ${qty}
   Harga katalog: ${money(x.price)}
   Subtotal: ${money((Number(x.price) || 0) * qty)}`;
  }).join('\n\n');

  const msg = `୨୧ FORM ORDER MITCHA STORE ୨୧

Nama: ${name}

${lines}

Total katalog: ${money(total)}
Device Login: ${device}
Lokasi (Kota): ${city}

haloo, kak cha! ^^ aku mau order nihh >< boleh bantu cek stocknya dulu? kalau masih ready, kabarin aku buat lanjut payment-nya, yaa. makasih banyak, kak! ♡`;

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

  localStorage.setItem(
    ORDER_KEY,
    JSON.stringify(orders)
  );

  window.open(
    `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(msg)}`,
    '_blank',
    'noopener'
  );

  localStorage.removeItem(CART_KEY);

  updateCounts();
  renderCart();
}

// ================================
// ORDER HISTORY
// ================================

function renderOrders() {
  const el = document.getElementById('ordersList');
  if (!el) return;

  const orders = read(ORDER_KEY);

  el.innerHTML = orders.length
    ? orders.map(o => `
      <article class="panel" style="margin-bottom:12px">

        <div style="
          display:flex;
          justify-content:space-between;
          gap:10px;
          flex-wrap:wrap;
        ">
          <b>${esc(o.id)}</b>

          <span class="tag">
            ${esc(o.status || 'Menunggu konfirmasi admin')}
          </span>
        </div>

        <div class="muted">
          ${new Date(o.date).toLocaleString('id-ID')}
        </div>

        <div style="margin:10px 0">
          ${(o.items || []).map(x => {
            const plan = getItemPlan(x);
            const duration = getItemDuration(x);
            const qty = Number(x.qty) || 1;

            return `
              <div class="sum-line">
                <span>
                  ${esc(x.product)}
                  · ${esc(plan)}
                  · ${esc(duration)}
                  × ${qty}
                </span>

                <b>
                  ${money((Number(x.price) || 0) * qty)}
                </b>
              </div>
            `;
          }).join('')}
        </div>

        <div class="sum-line sum-total">
          <span>Total katalog</span>
          <b>${money(o.total)}</b>
        </div>

        <div class="hint">
          Status ini tersimpan di perangkat ini
          dan belum diperbarui otomatis oleh admin.
        </div>

      </article>
    `).join('')
    : `
      <div class="empty">
        Belum ada riwayat order di perangkat ini ♡
      </div>
    `;
}

// ================================
// MODAL REGULATIONS
// ================================

function setupRegulations() {
  document.getElementById('openRegulations')
    ?.addEventListener('click', () => {
      document
        .getElementById('regulationsModal')
        ?.classList.add('open');
    });

  document.querySelectorAll('[data-close-regulations]')
    .forEach(b => {
      b.addEventListener('click', () => {
        document
          .getElementById('regulationsModal')
          ?.classList.remove('open');
      });
    });

  document.getElementById('regulationsModal')
    ?.addEventListener('click', e => {
      if (e.target.id === 'regulationsModal') {
        e.currentTarget.classList.remove('open');
      }
    });
}

// ================================
// INITIALIZATION
// ================================

document.addEventListener('DOMContentLoaded', () => {
  updateCounts();

  renderFeatured();
  renderProducts();
  renderCart();
  renderOrders();

  document.getElementById('searchProduct')
    ?.addEventListener('input', renderFiltered);

  document.getElementById('filterCategory')
    ?.addEventListener('change', renderFiltered);

  document.getElementById('checkoutBtn')
    ?.addEventListener('click', checkout);

  document.querySelectorAll('[data-close-modal]')
    .forEach(b => {
      b.addEventListener('click', () => {
        document
          .getElementById('productModal')
          ?.classList.remove('open');
      });
    });

  setupRegulations();

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      document
        .getElementById('regulationsModal')
        ?.classList.remove('open');

      document
        .getElementById('productModal')
        ?.classList.remove('open');
    }
  });

  window.addEventListener('storage', updateCounts);
});
