const express = require('express');
const { rtdb } = require('../firebaseAdmin');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { notifyDiscord } = require('../utils/discord');

const router = express.Router();

const VALID_STATUSES = ['Menunggu Pembayaran', 'Menunggu Verifikasi', 'Sedang Diproses', 'Selesai'];
const ordersRef = () => rtdb.ref('orders');

function calcPrice(levelFrom, levelTo) {
  const totalLevels = levelTo - levelFrom;
  const raw = totalLevels * 40;
  const price = Math.ceil(raw / 500) * 500;
  return { totalLevels, price };
}

function generateOrderId() {
  return 'BF' + Date.now().toString(36).toUpperCase();
}

function snapshotToArray(snap) {
  const list = [];
  snap.forEach(child => { list.push(child.val()); });
  return list;
}

// POST /api/orders
router.post('/', requireAuth, async (req, res) => {
  try {
    const { roblox_username, roblox_password, level_from, level_to, payment_method, notes } = req.body || {};

    if (!roblox_username || !roblox_password) {
      return res.status(400).json({ error: 'Username dan password Roblox wajib diisi' });
    }

    const levelFrom = parseInt(level_from, 10);
    const levelTo = parseInt(level_to, 10);

    if (!Number.isInteger(levelFrom) || !Number.isInteger(levelTo)) {
      return res.status(400).json({ error: 'Level harus berupa angka' });
    }
    if (levelFrom < 1) {
      return res.status(400).json({ error: 'Level awal minimal 1' });
    }
    if (levelTo <= levelFrom) {
      return res.status(400).json({ error: 'Level target harus lebih besar dari level awal' });
    }
    if (levelTo > 2800) {
      return res.status(400).json({ error: 'Level target maksimal 2800' });
    }
    if ((levelTo - levelFrom) < 50) {
      return res.status(400).json({ error: 'Minimum order adalah 50 level' });
    }
    if (levelTo % 50 !== 0) {
      return res.status(400).json({ error: 'Level target harus kelipatan 50' });
    }

    const { totalLevels, price } = calcPrice(levelFrom, levelTo);
    const orderId = generateOrderId();
    const now = new Date().toISOString();

    const orderData = {
      order_id: orderId,
      user_id: req.user.uid,
      buyer_username: req.user.username,
      roblox_username,
      roblox_password,
      level_from: levelFrom,
      level_to: levelTo,
      total_levels: totalLevels,
      price,
      payment_method: payment_method || '',
      snap_token: '',
      midtrans_transaction_id: '',
      payment_status: 'pending',
      order_status: 'Menunggu Pembayaran',
      payment_proof: '',
      notes: notes || '',
      created_at: now,
      updated_at: now
    };

    // Pakai order_id sebagai key node biar gampang di-lookup langsung tanpa query.
    await ordersRef().child(orderId).set(orderData);

    notifyDiscord('new', orderData, req.user.username);

    res.json({ success: true, order: { order_id: orderId, total_levels: totalLevels, price } });
  } catch (err) {
    console.error('Create order error:', err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

// GET /api/orders
router.get('/', requireAuth, async (req, res) => {
  try {
    // RTDB nggak bisa filter by user_id SEKALIGUS order by created_at dalam satu query,
    // jadi kita filter dulu pakai index, lalu sort manual di kode.
    const snap = await ordersRef().orderByChild('user_id').equalTo(req.user.uid).once('value');
    const list = snapshotToArray(snap);
    list.sort((a, b) => (a.created_at < b.created_at ? 1 : -1)); // terbaru dulu
    res.json(list);
  } catch (err) {
    console.error('Get orders error:', err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

// GET /api/orders/all
router.get('/all', requireAdmin, async (req, res) => {
  try {
    const snap = await ordersRef().orderByChild('created_at').once('value');
    const list = snapshotToArray(snap).reverse(); // orderByChild RTDB selalu ascending
    res.json(list);
  } catch (err) {
    console.error('Get all orders error:', err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

// GET /api/orders/new?since=ISO_DATE
router.get('/new', requireAdmin, async (req, res) => {
  try {
    const since = req.query.since || '1970-01-01T00:00:00.000Z';
    const snap = await ordersRef().orderByChild('created_at').startAt(since).once('value');
    // startAt bersifat inklusif, jadi kurangi 1 kalau kebetulan ada order yang created_at-nya
    // PERSIS sama dengan "since" (kasus langka, dampaknya cuma notifikasi meleset 1 kali).
    let count = snap.numChildren();
    snap.forEach(child => {
      if (child.val().created_at === since) count -= 1;
    });
    res.json({ count: Math.max(0, count) });
  } catch (err) {
    console.error('Get new orders error:', err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

// GET /api/orders/:orderId/proof
router.get('/:orderId/proof', requireAdmin, async (req, res) => {
  try {
    const snap = await ordersRef().child(req.params.orderId).once('value');
    if (!snap.exists()) return res.status(404).json({ error: 'Order tidak ditemukan' });
    res.json({ proof: snap.val().payment_proof || '' });
  } catch (err) {
    console.error('Get proof error:', err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

// PATCH /api/orders/:orderId/status
router.patch('/:orderId/status', requireAdmin, async (req, res) => {
  try {
    const { order_status } = req.body || {};
    if (!VALID_STATUSES.includes(order_status)) {
      return res.status(400).json({ error: 'Status tidak valid' });
    }

    const ref = ordersRef().child(req.params.orderId);
    const snap = await ref.once('value');
    if (!snap.exists()) return res.status(404).json({ error: 'Order tidak ditemukan' });

    const now = new Date().toISOString();
    await ref.update({ order_status, updated_at: now });

    if (order_status === 'Selesai') {
      const updated = { ...snap.val(), order_status, updated_at: now };
      notifyDiscord('done', updated, updated.buyer_username);
    }

    res.json({ success: true });
  } catch (err) {
    console.error('Update status error:', err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

module.exports = router;
