// ===== Konfigurasi Firebase (WEB CONFIG - ini AMAN untuk publik/frontend) =====
// Ambil dari: Firebase Console > Project Settings (ikon gerigi) > General
// > scroll ke "Your apps" > pilih app web (</>) > SDK setup and configuration.
// Beda dengan "Service Account Key" yang dipakai backend (firebaseAdmin.js) --
// itu WAJIB rahasia, config di bawah ini sengaja publik/aman ditaruh di frontend.

const firebaseConfig = {
  apiKey: "AIzaSyBvmvDDnf4VChaRiVZQbuAk7UnyNby5bZI",
  authDomain: "joki-blox-fruits.firebaseapp.com",
  projectId: "joki-blox-fruits",
  storageBucket: "joki-blox-fruits.firebasestorage.app",
  messagingSenderId: "90492602898",
  appId: "1:90492602898:web:59f8f51a318656edb8a6cb"
};

firebase.initializeApp(firebaseConfig);
