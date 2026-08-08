// ===== Shared auth helpers (Firebase Auth) + toast =====
// File ini butuh firebase-init.js sudah dimuat sebelumnya (global `firebase` tersedia).

let cachedUser = null; // {uid, email, username, whatsapp, role} - hasil terakhir dari /api/auth/me

function getIdToken() {
  const fbUser = firebase.auth().currentUser;
  if (!fbUser) return Promise.resolve(null);
  return fbUser.getIdToken();
}

// Fetch wrapper yang otomatis nempelin Authorization: Bearer <idToken>
// buat endpoint yang butuh login (orders, payment, admin, dll).
async function authFetch(url, options = {}) {
  const token = await getIdToken();
  const headers = Object.assign({}, options.headers || {});
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return fetch(url, Object.assign({}, options, { headers }));
}

// Nunggu Firebase selesai cek status login (persisted session), lalu
// konfirmasi ke backend buat ambil profil (username, role, dll dari Realtime Database).
function checkAuth() {
  return new Promise((resolve) => {
    const unsub = firebase.auth().onAuthStateChanged(async (fbUser) => {
      unsub();
      if (!fbUser) {
        cachedUser = null;
        resolve({ logged: false });
        return;
      }
      try {
        const res = await authFetch('/api/auth/me');
        const data = await res.json();
        cachedUser = data.logged ? data.user : null;
        resolve(data);
      } catch (err) {
        cachedUser = null;
        resolve({ logged: false });
      }
    });
  });
}

async function logout() {
  try {
    await firebase.auth().signOut();
  } catch (err) {
    // ignore
  }
  window.location.href = 'index.html';
}

async function protectPage() {
  const data = await checkAuth();
  if (!data.logged) {
    window.location.href = 'login.html';
    return null;
  }
  return data.user;
}

async function protectAdmin() {
  const data = await checkAuth();
  if (!data.logged) {
    window.location.href = 'login.html';
    return null;
  }
  if (data.user.role !== 'admin') {
    window.location.href = 'dashboard.html';
    return null;
  }
  return data.user;
}

function showToast(message, type = 'info') {
  let container = document.getElementById('toastContainer');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    container.id = 'toastContainer';
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.transition = 'opacity 0.3s, transform 0.3s';
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(40px)';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

// ===== Navbar auth state (dipakai di index.html) =====
async function initNavbarAuth() {
  const guestArea = document.getElementById('navGuest');
  const userArea = document.getElementById('navUser');
  const usernameEl = document.getElementById('navUsername');

  if (!guestArea && !userArea) return;

  const data = await checkAuth();
  if (data.logged) {
    if (guestArea) guestArea.style.display = 'none';
    if (userArea) userArea.style.display = 'flex';
    if (usernameEl) usernameEl.textContent = data.user.username;
  } else {
    if (guestArea) guestArea.style.display = 'flex';
    if (userArea) userArea.style.display = 'none';
  }

  const logoutBtn = document.getElementById('navLogoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', (e) => {
      e.preventDefault();
      logout();
    });
  }
}

function formatTanggalIndo(dateStr) {
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('id-ID', {
    day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit'
  });
}

function statusBadgeClass(status) {
  switch (status) {
    case 'Menunggu Pembayaran': return 'badge-waiting-payment';
    case 'Menunggu Verifikasi': return 'badge-waiting-verify';
    case 'Sedang Diproses': return 'badge-processing';
    case 'Selesai': return 'badge-done';
    case 'Pembayaran Gagal': return 'badge-failed';
    default: return 'badge-waiting-payment';
  }
}
