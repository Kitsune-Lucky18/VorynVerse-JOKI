// ===== Logic halaman order.html =====

(async function () {
  const user = await protectPage();
  if (!user) return;

  document.getElementById('navUsername').textContent = user.username;
  document.getElementById('navLogoutBtn').addEventListener('click', (e) => { e.preventDefault(); logout(); });

  const params = new URLSearchParams(window.location.search);
  const fromParam = parseInt(params.get('from'), 10);
  const toParam = parseInt(params.get('to'), 10);

  const levelFromInput = document.getElementById('levelFrom');
  const levelToSelect = document.getElementById('levelTo');

  levelFromInput.value = (!isNaN(fromParam) && fromParam >= 1) ? fromParam : 1;
  populateLevelTargetSelect(levelToSelect, (!isNaN(toParam) && toParam >= 50) ? toParam : 500);

  document.getElementById('whatsapp').value = user.whatsapp || '';

  function updatePreview() {
    let from = parseInt(levelFromInput.value, 10);
    if (isNaN(from) || from < 1) from = 1;
    let to = parseInt(levelToSelect.value, 10);
    if (to <= from) to = from + 50;

    const result = hitungHarga(from, to);

    document.getElementById('previewTotal').textContent = result.totalLevels + ' level';
    document.getElementById('previewEstimasi').textContent = result.estimasi;
    document.getElementById('previewHarga').textContent = formatRupiah(result.price);

    document.getElementById('sumLevel').textContent = `${from} → ${to}`;
    document.getElementById('sumTotal').textContent = result.totalLevels + ' level';
    document.getElementById('sumEstimasi').textContent = result.estimasi;
    document.getElementById('sumHarga').textContent = formatRupiah(result.price);
  }

  levelFromInput.addEventListener('input', updatePreview);
  levelToSelect.addEventListener('change', updatePreview);
  updatePreview();

  // Toggle show/hide password Roblox
  document.getElementById('togglePw').addEventListener('click', () => {
    const pw = document.getElementById('robloxPassword');
    const btn = document.getElementById('togglePw');
    if (pw.type === 'password') {
      pw.type = 'text';
      btn.textContent = 'Sembunyikan';
    } else {
      pw.type = 'password';
      btn.textContent = 'Lihat';
    }
  });

  document.getElementById('orderForm').addEventListener('submit', async (e) => {
    e.preventDefault();

    const from = parseInt(levelFromInput.value, 10);
    const to = parseInt(levelToSelect.value, 10);
    const robloxUsername = document.getElementById('robloxUsername').value.trim();
    const robloxPassword = document.getElementById('robloxPassword').value;
    const whatsapp = document.getElementById('whatsapp').value.trim();
    const notes = document.getElementById('notes').value.trim();

    if (!robloxUsername || !robloxPassword) {
      showToast('Username dan password Roblox wajib diisi', 'error');
      return;
    }

    const btn = document.getElementById('btnBayar');
    btn.disabled = true;
    btn.innerHTML = '<span class="loader-spin"></span> Memproses...';

    try {
      // 1. Buat order
      const orderRes = await authFetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roblox_username: robloxUsername,
          roblox_password: robloxPassword,
          level_from: from,
          level_to: to,
          payment_method: '',
          notes
        })
      });
      const orderData = await orderRes.json();

      if (!orderRes.ok) {
        showToast(orderData.error || 'Gagal membuat pesanan', 'error');
        btn.disabled = false;
        btn.textContent = 'Bayar dengan Midtrans Snap';
        return;
      }

      const orderId = orderData.order.order_id;

      // Tampilkan section sukses
      document.getElementById('orderFormSection').style.display = 'none';
      document.getElementById('successBox').classList.add('show');
      document.getElementById('successOrderId').textContent = orderId;

      // 2. Buat transaksi pembayaran
      const payRes = await authFetch('/api/payment/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ order_id: orderId })
      });
      const payData = await payRes.json();

      if (!payRes.ok) {
        showToast(payData.error || 'Gagal membuat transaksi pembayaran', 'error');
        document.getElementById('successMessage').textContent = 'Pesanan sudah dibuat. Kamu bisa bayar nanti dari halaman Pesanan Saya.';
        return;
      }

      // 3. Jalankan Midtrans Snap
      window.snap.pay(payData.snap_token, {
        onSuccess: function (result) {
          showToast('Pembayaran berhasil!', 'success');
          document.getElementById('successMessage').textContent = 'Pembayaran berhasil! Mengalihkan ke halaman pesanan...';
          setTimeout(() => { window.location.href = 'orders.html'; }, 2000);
        },
        onPending: function (result) {
          showToast('Menunggu pembayaran kamu', 'info');
          document.getElementById('successMessage').textContent = 'Menunggu pembayaran kamu. Mengalihkan ke halaman pesanan...';
          setTimeout(() => { window.location.href = 'orders.html'; }, 2000);
        },
        onError: function (result) {
          showToast('Pembayaran gagal, coba lagi', 'error');
          document.getElementById('successMessage').textContent = 'Pembayaran gagal. Kamu bisa coba lagi dari halaman Pesanan Saya.';
        },
        onClose: function () {
          document.getElementById('successMessage').textContent = 'Pembayaran dibatalkan, tapi pesanan sudah dibuat. Kamu bisa bayar nanti dari halaman Pesanan Saya.';
          setTimeout(() => { window.location.href = 'orders.html'; }, 2000);
        }
      });
    } catch (err) {
      showToast('Terjadi kesalahan, coba lagi', 'error');
      btn.disabled = false;
      btn.textContent = 'Bayar dengan Midtrans Snap';
    }
  });
})();
