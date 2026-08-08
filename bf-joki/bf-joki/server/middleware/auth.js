const { auth, rtdb } = require('../firebaseAdmin');

// Ambil user dari Firebase ID token yang dikirim frontend lewat header
// Authorization: Bearer <idToken>. Profil tambahan (username, whatsapp, role)
// disimpan terpisah di Realtime Database path "users/{uid}" (bukan bawaan Firebase Auth).
async function getUserFromReq(req) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return null;

  try {
    const decoded = await auth.verifyIdToken(token);
    const snap = await rtdb.ref(`users/${decoded.uid}`).once('value');
    const profile = snap.exists() ? snap.val() : {};

    return {
      uid: decoded.uid,
      email: decoded.email || profile.email || '',
      username: profile.username || '',
      whatsapp: profile.whatsapp || '',
      role: profile.role || 'user'
    };
  } catch (err) {
    return null;
  }
}

async function requireAuth(req, res, next) {
  const user = await getUserFromReq(req);
  if (!user) return res.status(401).json({ error: 'Kamu harus login dulu' });
  req.user = user;
  next();
}

async function requireAdmin(req, res, next) {
  const user = await getUserFromReq(req);
  if (!user || user.role !== 'admin') return res.status(403).json({ error: 'Akses ditolak, khusus admin' });
  req.user = user;
  next();
}

module.exports = { requireAuth, requireAdmin, getUserFromReq };
