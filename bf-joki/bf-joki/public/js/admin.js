// ===== Logic halaman admin.html =====

let allOrders = [];
let currentFilter = 'Semua';
let lastCheckTime = new Date().toISOString();
let newOrderCount = 0;
const originalTitle = document.title;

function formatRupiahAdmin(num) {
  return 'Rp ' + Number(num).toLocaleString('id-ID');
}

function statusBadgeClassAdmin(status) {
  switch (status) {
    case 'Menunggu Pembayaran': return 'badge-waiting-payment';
    case 'Menunggu Verifikasi': return 'badge-waiting-verify';
    case 'Sedang Diproses': return 'badge-processing';
    case 'Selesai': return 'badge-done';
    case 'Pembayaran Gagal': return 'badge-failed';
    default: return 'badge-waiting-payment';
  }
}

function formatTanggalAdmin(dateStr) {
  const d = new Date(dateStr.replace(' ', 'T'));
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

const STATUS_OPTIONS = ['Menunggu Pembayaran', 'Menunggu Verifikasi', 'Sedang Diproses', 'Selesai'];

function renderStats(orders) {
  document.getElementById('statTotal').textContent = orders.length;
  document.getElementById('statWaitingPayment').textContent = orders.filter(o => o.order_status === 'Menunggu Pembayaran').length;
  document.getElementById('statProcessing').textContent = orders.filter(o => o.order_status === 'Sedang Diproses').length;

  const revenue = orders.filter(o => o.payment_status === 'paid').reduce((sum, o) => sum + Number(o.price), 0);
  document.getElementById('statRevenue').textContent = formatRupiahAdmin(revenue);
}

function renderTable() {
  const tbody = document.getElementById('ordersTableBody');
  tbody.innerHTML = '';

  const filtered = currentFilter === 'Semua'
    ? allOrders
    : allOrders.filter(o => o.order_status === currentFilter);

  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="11" style="text-align:center; color:var(--muted); padding:30px;">Tidak ada pesanan</td></tr>`;
    return;
  }

  filtered.forEach(order => {
    const tr = document.createElement('tr');

    const statusOptionsHtml = STATUS_OPTIONS.map(s =>
      `<option value="${s}" ${s === order.order_status ? 'selected' : ''}>${s}</option>`
    ).join('');

    tr.innerHTML = `
      <td><span style="color:var(--cyan); font-weight:700;">${order.order_id}</span></td>
      <td>${order.buyer_username}</td>
      <td>${order.roblox_username}</td>
      <td>
        <button class="pw-toggle" data-pw="${encodeURIComponent(order.roblox_password)}">
          <span class="pw-text">••••••••</span>
        </button>
      </td>
      <td>${order.level_from} → ${order.level_to}</td>
      <td>${order.total_levels}</td>
      <td>${formatRupiahAdmin(order.price)}</td>
      <td>${order.payment_method || '-'}</td>
      <td><span class="badge-status ${statusBadgeClassAdmin(order.order_status)}">${order.order_status}</span></td>
      <td>${formatTanggalAdmin(order.created_at)}</td>
      <td>
        <div class="row-actions">
          <select class="status-select" data-id="${order.order_id}">${statusOptionsHtml}</select>
          <button class="btn btn-outline btn-sm update-status-btn" data-id="${order.order_id}">Update</button>
          ${order.payment_proof ? `<button class="btn btn-outline btn-sm view-proof-btn" data-id="${order.order_id}">Bukti</button>` : ''}
        </div>
      </td>
    `;
    tbody.appendChild(tr);
  });

  // Toggle password visibility
  document.querySelectorAll('.pw-toggle').forEach(btn => {
    btn.addEventListener('click', () => {
      const span = btn.querySelector('.pw-text');
      const pw = decodeURIComponent(btn.dataset.pw);
      if (span.textContent === '••••••••') {
        span.textContent = pw;
      } else {
        span.textContent = '••••••••';
      }
    });
  });

  // Update status
  document.querySelectorAll('.update-status-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.id;
      const select = document.querySelector(`.status-select[data-id="${id}"]`);
      const newStatus = select.value;

      btn.disabled = true;
      btn.textContent = '...';

      try {
        const res = await authFetch(`/api/orders/${id}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ order_status: newStatus })
        });
        const data = await res.json();

        if (!res.ok) {
          showToast(data.error || 'Gagal update status', 'error');
        } else {
          showToast('Status berhasil diupdate', 'success');
          await loadAllOrders();
        }
      } catch (err) {
        showToast('Terjadi kesalahan', 'error');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Update';
      }
    });
  });

  // View proof
  document.querySelectorAll('.view-proof-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      try {
        const res = await authFetch(`/api/orders/${btn.dataset.id}/proof`);
        const data = await res.json();
        if (data.proof) {
          document.getElementById('proofImage').src = data.proof;
          document.getElementById('proofModal').classList.add('show');
        } else {
          showToast('Belum ada bukti transfer', 'info');
        }
      } catch (err) {
        showToast('Gagal memuat bukti transfer', 'error');
      }
    });
  });
}

async function loadAllOrders() {
  try {
    const res = await authFetch('/api/orders/all');
    allOrders = await res.json();
    renderStats(allOrders);
    renderTable();
  } catch (err) {
    showToast('Gagal memuat pesanan', 'error');
  }
}

function playBeep() {
  try {
    const audio = new Audio('data:audio/wav;base64,UklGRoQJAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YWAJAAAAAHkYtyWmISIOI/SV3+jZt+WX/ZEWMSW+IlkQdPbw4K7ZA+Qw+5MUhCSzI38Sz/hq4prZauLP+H8SsyOEJJMUMPsD5K7Z8OB09lkQviIxJZEWl/235ejZld8j9CIOpiG3JXkYAACH50naWt7e8d0LayAYJkkaaQJv6c/aQt2n74wJEB9SJv0b0ARt63zbTdyB7TEHlh1mJpYdMQeB7U3cfNtt69AE/RtSJhAfjAmn70Ldz9pv6WkCSRoYJmsg3Qve8VreSdqH5wAAeRi3JaYhIg4j9JXf6Nm35Zf9kRYxJb4iWRB09vDgrtkD5DD7kxSEJLMjfxLP+Grimtlq4s/4fxKzI4QkkxQw+wPkrtnw4HT2WRC+IjElkRaX/bfl6NmV3yP0Ig6mIbcleRgAAIfnSdpa3t7x3QtrIBgmSRppAm/pz9pC3afvjAkQH1Im/RvQBG3rfNtN3IHtMQeWHWYmlh0xB4HtTdx8223r0AT9G1ImEB+MCafvQt3P2m/paQJJGhgmayDdC97xWt5J2ofnAAB5GLclpiEiDiP0ld/o2bfll/2RFjElviJZEHT28OCu2QPkMPuTFIQksyN/Es/4auKa2Wriz/h/ErMjhCSTFDD7A+Su2fDgdPZZEL4iMSWRFpf9t+Xo2ZXfI/QiDqYhtyV5GAAAh+dJ2lre3vHdC2sgGCZJGmkCb+nP2kLdp++MCRAfUib9G9AEbet8203cge0xB5YdZiaWHTEHge1N3HzbbevQBP0bUiYQH4wJp+9C3c/ab+lpAkkaGCZrIN0L3vFa3knah+cAAHkYtyWmISIOI/SV3+jZt+WX/ZEWMSW+IlkQdPbw4K7ZA+Qw+5MUhCSzI38Sz/hq4prZauLP+H8SsyOEJJMUMPsD5K7Z8OB09lkQviIxJZEWl/235ejZld8j9CIOpiG3JXkYAACH50naWt7e8d0LayAYJkkaaQJv6c/aQt2n74wJEB9SJv0b0ARt63zbTdyB7TEHlh1mJpYdMQeB7U3cfNtt69AE/RtSJhAfjAmn70Ldz9pv6WkCSRoYJmsg3Qve8VreSdqH5wAAeRi3JaYhIg4j9JXf6Nm35Zf9kRYxJb4iWRB09vDgrtkD5DD7kxSEJLMjfxLP+Grimtlq4s/4fxKzI4QkkxQw+wPkrtnw4HT2WRC+IjElkRaX/bfl6NmV3yP0Ig6mIbcleRgAAIfnSdpa3t7x3QtrIBgmSRppAm/pz9pC3afvjAkQH1Im/RvQBG3rfNtN3IHtMQeWHWYmlh0xB4HtTdx8223r0AT9G1ImEB+MCafvQt3P2m/paQJJGhgmayDdC97xWt5J2ofnAAB5GLclpiEiDiP0ld/o2bfll/2RFjElviJZEHT28OCu2QPkMPuTFIQksyN/Es/4auKa2Wriz/h/ErMjhCSTFDD7A+Su2fDgdPZZEL4iMSWRFpf9t+Xo2ZXfI/QiDqYhtyV5GAAAh+dJ2lre3vHdC2sgGCZJGmkCb+nP2kLdp++MCRAfUib9G9AEbet8203cge0xB5YdZiaWHTEHge1N3HzbbevQBP0bUiYQH4wJp+9C3c/ab+lpAkkaGCZrIN0L3vFa3knah+cAAHkYtyWmISIOI/SV3+jZt+WX/ZEWMSW+IlkQdPbw4K7ZA+Qw+5MUhCSzI38Sz/hq4prZauLP+H8SsyOEJJMUMPsD5K7Z8OB09lkQviIxJZEWl/235ejZld8j9CIOpiG3JXkYAACH50naWt7e8d0LayAYJkkaaQJv6c/aQt2n74wJEB9SJv0b0ARt63zbTdyB7TEHlh1mJpYdMQeB7U3cfNtt69AE/RtSJhAfjAmn70Ldz9pv6WkCSRoYJmsg3Qve8VreSdqH5wAAeRi3JaYhIg4j9JXf6Nm35Zf9kRYxJb4iWRB09vDgrtkD5DD7kxSEJLMjfxLP+Grimtlq4s/4fxKzI4QkkxQw+wPkrtnw4HT2WRC+IjElkRaX/bfl6NmV3yP0Ig6mIbcleRgAAIfnSdpa3t7x3QtrIBgmSRppAm/pz9pC3afvjAkQH1Im/RvQBG3rfNtN3IHtMQeWHWYmlh0xB4HtTdx8223r0AT9G1ImEB+MCafvQt3P2m/paQJJGhgmayDdC97xWt5J2ofnAAB5GLclpiEiDiP0ld/o2bfll/2RFjElviJZEHT28OCu2QPkMPuTFIQksyN/Es/4auKa2Wriz/h/ErMjhCSTFDD7A+Su2fDgdPZZEL4iMSWRFpf9t+Xo2ZXfI/QiDqYhtyV5GAAAh+dJ2lre3vHdC2sgGCZJGmkCb+nP2kLdp++MCRAfUib9G9AEbet8203cge0xB5YdZiaWHTEHge1N3HzbbevQBP0bUiYQH4wJp+9C3c/ab+lpAkkaGCZrIN0L3vFa3knah+c=');
    audio.play().catch(() => {});
  } catch (err) {
    // ignore
  }
}

async function checkNewOrders() {
  try {
    const res = await authFetch(`/api/orders/new?since=${encodeURIComponent(lastCheckTime)}`);
    const data = await res.json();

    if (data.count > 0) {
      newOrderCount += data.count;
      playBeep();

      if (Notification.permission === 'granted') {
        new Notification(`Order baru! (${data.count})`, { body: 'Ada pesanan baru masuk di BF Joki' });
      }

      document.title = `BF Joki Admin (${newOrderCount} baru)`;
      await loadAllOrders();
    }

    lastCheckTime = new Date().toISOString();
  } catch (err) {
    // silent fail, keep polling
  }
}

(async function () {
  const user = await protectAdmin();
  if (!user) return;

  document.getElementById('navUsername').textContent = user.username;
  document.getElementById('navLogoutBtn').addEventListener('click', (e) => { e.preventDefault(); logout(); });

  document.getElementById('closeProofModal').addEventListener('click', () => {
    document.getElementById('proofModal').classList.remove('show');
  });
  document.getElementById('proofModal').addEventListener('click', (e) => {
    if (e.target.id === 'proofModal') document.getElementById('proofModal').classList.remove('show');
  });

  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentFilter = btn.dataset.filter;
      renderTable();
    });
  });

  if (window.Notification && Notification.permission === 'default') {
    Notification.requestPermission();
  }

  document.addEventListener('click', () => {
    newOrderCount = 0;
    document.title = originalTitle;
  }, { once: false });

  await loadAllOrders();
  setInterval(checkNewOrders, 10000);
})();
