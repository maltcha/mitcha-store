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
    <details class="notes-accordion">
      <summary>
        <span class="notes-acc-left">
          <span class="notes-star">★</span>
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
