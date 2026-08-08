const express = require('express');
const { rtdb, auth } = require('../firebaseAdmin');
const { getUserFromReq } = require('../middleware/auth');

const router = express.Router();

// Firebase Auth sendiri sudah handle password hashing & login/logout di sisi client
// (lihat public/js/firebase-init.js dan public/js/auth.js).
// Route di sini cuma buat: (1) simpan profil tambahan (username, whatsapp, role) di Realtime DB
// setelah akun Firebase Auth dibuat, dan (2) resolve username -> email supaya user bisa login
// pakai username seperti sebelumnya (Firebase Auth aslinya cuma bisa login pakai email).
//
// Username dibatasi huruf/angka/underscore karena dipakai langsung sebagai KEY di Realtime
// Database, dan RTDB melarang key mengandung karakter ". # $ [ ]" atau spasi/kontrol.
const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,20}$/;
const USERNAME_ERROR = 'Username 3-20 karakter, cuma huruf, angka, dan underscore';

function usernameKey(username) {
  return String(username).trim().toLowerCase();
}

// GET /api/auth/check-username/:username
// Dicek dari frontend SEBELUM createUserWithEmailAndPassword, supaya tidak numpuk akun
// Firebase Auth yang gagal dapat profil gara-gara username sudah dipakai.
router.get('/check-username/:username', async (req, res) => {
  try {
    const raw = req.params.username;
    if (!USERNAME_REGEX.test(raw)) {
      return res.json({ available: false, reason: USERNAME_ERROR });
    }
    const key = usernameKey(raw);
    const snap = await rtdb.ref(`usernames/${key}`).once('value');
    res.json({ available: !snap.exists() });
  } catch (err) {
    console.error('Check username error:', err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

// GET /api/auth/resolve-username/:username
// Dipakai halaman login: user ketik username, kita cari email-nya dulu,
// baru signInWithEmailAndPassword(email, password) dijalankan di client.
router.get('/resolve-username/:username', async (req, res) => {
  try {
    const key = usernameKey(req.params.username);
    const snap = await rtdb.ref(`usernames/${key}`).once('value');
    if (!snap.exists()) {
      return res.status(404).json({ error: 'Username tidak ditemukan' });
    }
    res.json({ email: snap.val().email });
  } catch (err) {
    console.error('Resolve username error:', err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

// POST /api/auth/register
// Dipanggil SETELAH firebase.auth().createUserWithEmailAndPassword() (atau Google Sign-In)
// sukses di client. Header Authorization: Bearer <idToken> wajib ada.
router.post('/register', async (req, res) => {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) {
      return res.status(401).json({ error: 'Token tidak ditemukan, silakan login ulang' });
    }

    const decoded = await auth.verifyIdToken(token);

    const { username, whatsapp } = req.body || {};
    if (!username || !USERNAME_REGEX.test(username)) {
      return res.status(400).json({ error: USERNAME_ERROR });
    }

    const key = usernameKey(username);
    const usernameSnap = await rtdb.ref(`usernames/${key}`).once('value');
    if (usernameSnap.exists() && usernameSnap.val().uid !== decoded.uid) {
      return res.status(400).json({ error: 'Username sudah dipakai' });
    }

    const role = username === process.env.ADMIN_USERNAME ? 'admin' : 'user';

    const profile = {
      username,
      email: decoded.email || '',
      whatsapp: whatsapp || '',
      role,
      created_at: new Date().toISOString()
    };

    await rtdb.ref(`users/${decoded.uid}`).update(profile);
    await rtdb.ref(`usernames/${key}`).set({ uid: decoded.uid, email: decoded.email || '' });

    res.json({ success: true, user: { username, role } });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

// GET /api/auth/me
router.get('/me', async (req, res) => {
  const user = await getUserFromReq(req);
  if (user) {
    return res.json({ logged: true, user });
  }
  res.json({ logged: false });
});

module.exports = router;
