// ===== Logic halaman orders.html =====

(async function () {
  const user = await protectPage();
  if (!user) return;

  document.getElementById('navUsername').textContent = user.username;
  document.getElementById('navLogoutBtn').addEventListener('click', (e) => { e.preventDefault(); logout(); });

  async function loadOrders() {
    try {
      const res = await authFetch('/api/orders');
      const orders = await res.json();
      renderOrders(orders);
    } catch (err) {
      showToast('Gagal memuat pesanan', 'error');
    }
  }

  function statusNote(status) {
    switch (status) {
      case 'Menunggu Verifikasi': return 'Menunggu admin verifikasi pembayaran kamu...';
      case 'Sedang Diproses': return 'Joki sedang berjalan, ditunggu ya!';
      case 'Selesai': return 'Pesanan selesai! Terima kasih!';
      case 'Pembayaran Gagal': return 'Pembayaran gagal atau kadaluarsa.';
      default: return '';
    }
  }

  function renderOrders(orders) {
    const container = document.getElementById('ordersContainer');
    container.innerHTML = '';

    if (!orders.length) {
      container.innerHTML = `
        <div class="empty-state" style="grid-column:1/-1;">
          <div class="icon">📦</div>
          <p>Belum ada pesanan. Yuk buat pesanan pertama kamu!</p>
          <a href="order.html" class="btn btn-primary mt-16" style="display:inline-flex;">Buat Pesanan</a>
        </div>`;
      return;
    }

    orders.forEach((order, i) => {
      const card = document.createElement('div');
      card.className = 'card card-hover fade-up';
      card.style.animationDelay = (i * 0.05) + 's';

      let actionHtml = '';
      if (order.order_status === 'Menunggu Pembayaran') {
        actionHtml = `<button class="btn btn-primary btn-sm btn-block pay-btn" data-order-id="${order.order_id}">Bayar Sekarang</button>`;
      } else {
        actionHtml = `<p class="order-status-note">${statusNote(order.order_status)}</p>`;
      }

      card.innerHTML = `
        <div class="order-card-head">
          <span class="order-id-tag">#${order.order_id}</span>
          <span class="badge-status ${statusBadgeClass(order.order_status)}">${order.order_status}</span>
        </div>
        <div class="order-card-body">
          <p>Level: <b>${order.level_from} → ${order.level_to}</b> (${order.total_levels} level)</p>
          <p>Roblox: <b>${order.roblox_username}</b></p>
          <p>Bayar: <b>${order.payment_method || '-'}</b> — <b>${formatRupiah(order.price)}</b></p>
          <p>Tanggal: ${formatTanggalIndo(order.created_at)}</p>
          ${order.notes ? `<p>Catatan: ${order.notes}</p>` : ''}
        </div>
        <div class="order-card-footer">${actionHtml}</div>
      `;

      container.appendChild(card);
    });

    document.querySelectorAll('.pay-btn').forEach(btn => {
      btn.addEventListener('click', () => payOrder(btn.dataset.orderId, btn));
    });
  }

  async function payOrder(orderId, btn) {
    btn.disabled = true;
    btn.innerHTML = '<span class="loader-spin"></span>';

    try {
      const res = await authFetch('/api/payment/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ order_id: orderId })
      });
      const data = await res.json();

      if (!res.ok) {
        showToast(data.error || 'Gagal membuat transaksi pembayaran', 'error');
        btn.disabled = false;
        btn.textContent = 'Bayar Sekarang';
        return;
      }

      window.snap.pay(data.snap_token, {
        onSuccess: function () {
          showToast('Pembayaran berhasil!', 'success');
          loadOrders();
        },
        onPending: function () {
          showToast('Menunggu pembayaran kamu', 'info');
          loadOrders();
        },
        onError: function () {
          showToast('Pembayaran gagal, coba lagi', 'error');
          btn.disabled = false;
          btn.textContent = 'Bayar Sekarang';
        },
        onClose: function () {
          btn.disabled = false;
          btn.textContent = 'Bayar Sekarang';
        }
      });
    } catch (err) {
      showToast('Terjadi kesalahan, coba lagi', 'error');
      btn.disabled = false;
      btn.textContent = 'Bayar Sekarang';
    }
  }

  loadOrders();
  setInterval(loadOrders, 30000);
})();
