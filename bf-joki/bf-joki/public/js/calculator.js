// ===== Kalkulator harga joki =====

function hitungHarga(levelFrom, levelTo) {
  const totalLevels = levelTo - levelFrom;
  const rawPrice = totalLevels * 40;
  const price = Math.ceil(rawPrice / 500) * 500;

  let estimasi;
  if (totalLevels <= 100) estimasi = '1 hari';
  else if (totalLevels <= 300) estimasi = '1-2 hari';
  else if (totalLevels <= 500) estimasi = '2-3 hari';
  else if (totalLevels <= 1000) estimasi = '3-5 hari';
  else if (totalLevels <= 2000) estimasi = '5-7 hari';
  else estimasi = '7-10 hari';

  return { totalLevels, price, estimasi };
}

function formatRupiah(num) {
  return 'Rp ' + Number(num).toLocaleString('id-ID');
}

// Populate select level target dengan opsi kelipatan 50 dari 50 sampai 2800
function populateLevelTargetSelect(selectEl, selected) {
  selectEl.innerHTML = '';
  for (let lvl = 50; lvl <= 2800; lvl += 50) {
    const opt = document.createElement('option');
    opt.value = lvl;
    opt.textContent = lvl;
    if (lvl === (selected || 500)) opt.selected = true;
    selectEl.appendChild(opt);
  }
}

// Dipasang di halaman index.html untuk kalkulator hero
function initHeroCalculator() {
  const fromInput = document.getElementById('calcFrom');
  const toSelect = document.getElementById('calcTo');
  if (!fromInput || !toSelect) return;

  populateLevelTargetSelect(toSelect, 500);

  function update() {
    let from = parseInt(fromInput.value, 10);
    if (isNaN(from) || from < 1) from = 1;
    if (from > 2749) from = 2749;
    fromInput.value = from;

    let to = parseInt(toSelect.value, 10);
    if (to <= from) {
      // pilih opsi kelipatan 50 pertama yang lebih besar dari "from"
      for (let i = 0; i < toSelect.options.length; i++) {
        if (parseInt(toSelect.options[i].value, 10) > from) {
          toSelect.selectedIndex = i;
          to = parseInt(toSelect.value, 10);
          break;
        }
      }
    }

    const result = hitungHarga(from, to);
    document.getElementById('calcTotalLevel').textContent = result.totalLevels;
    document.getElementById('calcEstimasi').textContent = result.estimasi;
    document.getElementById('calcHarga').textContent = formatRupiah(result.price);

    const orderBtn = document.getElementById('calcOrderBtn');
    if (orderBtn) {
      orderBtn.dataset.from = from;
      orderBtn.dataset.to = to;
    }
  }

  fromInput.addEventListener('input', update);
  toSelect.addEventListener('change', update);
  update();

  const orderBtn = document.getElementById('calcOrderBtn');
  if (orderBtn) {
    orderBtn.addEventListener('click', async () => {
      const from = orderBtn.dataset.from;
      const to = orderBtn.dataset.to;
      const authData = await checkAuth();
      if (authData.logged) {
        window.location.href = `order.html?from=${from}&to=${to}`;
      } else {
        window.location.href = `login.html?next=order&from=${from}&to=${to}`;
      }
    });
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initHeroCalculator);
} else {
  initHeroCalculator();
}
