require('dotenv').config();

const serverless = require('serverless-http');
const express = require('express');
const cors = require('cors');

const authRoutes = require('../../server/routes/auth');
const orderRoutes = require('../../server/routes/orders');
const paymentRoutes = require('../../server/routes/payment');
const chatRoutes = require('../../server/routes/chat');

const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));

// Semua route DIDAFTARKAN tanpa prefix "/api" -- prefix itu sudah "dipotong" di bawah
// sebelum request masuk ke express (lihat exports.handler).
app.use('/auth', authRoutes);
app.use('/orders', orderRoutes);
app.use('/payment', paymentRoutes);
app.use('/chat', chatRoutes);

app.use((req, res) => {
  res.status(404).json({ error: 'Endpoint tidak ditemukan' });
});

const serverlessHandler = serverless(app);

// netlify.toml me-redirect /api/* -> /.netlify/functions/api/:splat
// Fungsi ini jalan dengan event.path masih berisi prefix "/.netlify/functions/api",
// jadi kita buang dulu prefix itu supaya express di atas bisa match rute "/auth", "/orders", dst.
exports.handler = async (event, context) => {
  event.path = (event.path || '').replace('/.netlify/functions/api', '') || '/';
  return serverlessHandler(event, context);
};
