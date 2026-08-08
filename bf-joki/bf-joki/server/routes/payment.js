const express = require('express');
const midtransClient = require('midtrans-client');
const { rtdb } = require('../firebaseAdmin');
const { requireAuth } = require('../middleware/auth');
const { notifyDiscord } = require('../utils/discord');

const router = express.Router();
const ordersRef = () => rtdb.ref('orders');

function getSnap() {
  return new midtransClient.Snap({
    isProduction: process.env.MIDTRANS_IS_PRODUCTION === 'true',
    serverKey: process.env.MIDTRANS_SERVER_KEY,
    clientKey: process.env.MIDTRANS_CLIENT_KEY
  });
}

// POST /api/payment/create
router.post('/create', requireAuth, async (req, res) => {
  try {
    const { order_id } = req.body || {};
    if (!order_id) {
      return res.status(400).json({ error: 'order_id wajib diisi' });
    }

    const ref = ordersRef().child(order_id);
    const snap = await ref.once('value');
    if (!snap.exists()) {
      return res.status(404).json({ error: 'Order tidak ditemukan' });
    }
    const order = snap.val();

    if (order.user_id !== req.user.uid) {
      return res.status(403).json({ error: 'Order ini bukan milik kamu' });
    }
    if (order.order_status !== 'Menunggu Pembayaran') {
      return res.status(400).json({ error: 'Order ini sudah tidak bisa dibayar' });
    }

    const midtransSnap = getSnap();

    const parameter = {
      transaction_details: {
        order_id: order.order_id,
        gross_amount: order.price
      },
      customer_details: {
        first_name: req.user.username,
        email: req.user.email,
        phone: req.user.whatsapp || ''
      },
      callbacks: {
        finish: '/orders.html'
      }
    };

    const transaction = await midtransSnap.createTransaction(parameter);

    await ref.update({ snap_token: transaction.token });

    res.json({ success: true, snap_token: transaction.token, redirect_url: transaction.redirect_url });
  } catch (err) {
    console.error('Payment create error:', err);
    res.status(500).json({ error: 'Gagal membuat transaksi pembayaran' });
  }
});

// POST /api/payment/callback (dipanggil oleh Midtrans, tidak butuh login)
// Endpoint ini melayani transaksi dari WEBSITE ("orders") maupun dari BOT DISCORD
// ("discord_orders") sekaligus -- soalnya Midtrans cuma bisa didaftarin SATU alamat
// notifikasi global per akun. Datanya sendiri tetap kepisah, cuma "pintu masuk"-nya
// yang digabung di sini.
router.post('/callback', async (req, res) => {
  try {
    const { order_id, transaction_status, transaction_id } = req.body || {};
    if (!order_id) {
      return res.status(400).json({ error: 'order_id wajib diisi' });
    }

    // TODO: verifikasi signature dari Midtrans (signature_key) sebelum memproses notifikasi ini

    let ref = ordersRef().child(order_id);
    let snap = await ref.once('value');
    let isDiscordOrder = false;

    if (!snap.exists()) {
      ref = rtdb.ref('discord_orders').child(order_id);
      snap = await ref.once('value');
      isDiscordOrder = true;
    }

    if (!snap.exists()) {
      return res.status(404).json({ error: 'Order tidak ditemukan' });
    }
    const order = snap.val();
    const now = new Date().toISOString();

    if (transaction_status === 'capture' || transaction_status === 'settlement') {
      await ref.update({
        payment_status: 'paid',
        order_status: 'Sedang Diproses',
        midtrans_transaction_id: transaction_id || '',
        updated_at: now
      });
      // Notifikasi Discord webhook (kanal admin) cuma relevan buat order website --
      // order dari bot Discord sudah otomatis kelihatan langsung di ticket channel-nya sendiri
      // (bot Discord dengar perubahan "discord_orders" secara langsung, lihat discord-bot/index.js).
      if (!isDiscordOrder) {
        notifyDiscord('paid', { ...order, order_status: 'Sedang Diproses' }, order.buyer_username);
      }
    } else if (transaction_status === 'pending') {
      await ref.update({ payment_status: 'pending', updated_at: now });
    } else if (['deny', 'cancel', 'expire'].includes(transaction_status)) {
      await ref.update({ payment_status: 'failed', order_status: 'Pembayaran Gagal', updated_at: now });
    }

    res.json({ status: 'ok' });
  } catch (err) {
    console.error('Payment callback error:', err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

module.exports = router;
