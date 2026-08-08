const admin = require('firebase-admin');

// Kredensial ini WAJIB diisi lewat environment variable Netlify (Site settings > Environment variables),
// JANGAN pernah ditulis langsung di kode / commit ke git.
// Service account: Firebase Console > Project Settings > Service accounts > Generate new private key.
// Database URL: Firebase Console > Realtime Database > (lihat di atas tabel data, formatnya
// https://NAMA-PROJECT-default-rtdb.REGION.firebasedatabase.app)
if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      // Netlify menyimpan newline sebagai literal "\n" di env var, jadi perlu di-convert balik.
      privateKey: (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n')
    }),
    databaseURL: process.env.FIREBASE_DATABASE_URL
  });
}

const rtdb = admin.database();
const auth = admin.auth();

module.exports = { admin, rtdb, auth };
