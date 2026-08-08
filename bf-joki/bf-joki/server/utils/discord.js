async function notifyDiscord(type, order, buyerUsername) {
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
  if (!webhookUrl || webhookUrl === '') return;

  let title, color, statusText;
  if (type === 'new') {
    title = '🎮 Order Baru!';
    color = 0x00f0ff;
    statusText = 'Menunggu Pembayaran';
  } else if (type === 'paid') {
    title = '💰 Pembayaran Berhasil!';
    color = 0x22c55e;
    statusText = 'Sedang Diproses';
  } else if (type === 'done') {
    title = '✅ Pesanan Selesai!';
    color = 0xa855f7;
    statusText = 'Selesai';
  } else {
    title = '📢 Update Pesanan';
    color = 0x6b6b8a;
    statusText = order.order_status || '-';
  }

  const embed = {
    title: title,
    color: color,
    fields: [
      { name: '📋 Order ID', value: String(order.order_id), inline: true },
      { name: '👤 Buyer', value: String(buyerUsername || '-'), inline: true },
      { name: '🎮 Roblox', value: String(order.roblox_username), inline: true },
      { name: '⚔️ Level', value: `${order.level_from} → ${order.level_to}`, inline: true },
      { name: '📊 Total', value: `${order.total_levels} level`, inline: true },
      { name: '💵 Harga', value: `Rp ${Number(order.price).toLocaleString('id-ID')}`, inline: true },
      { name: '💳 Bayar', value: String(order.payment_method || '-'), inline: true },
      { name: '📝 Status', value: statusText, inline: true }
    ],
    footer: { text: 'BF Joki' },
    timestamp: new Date().toISOString()
  };

  try {
    // Node 18+ (runtime default Netlify Functions) sudah punya fetch bawaan, tidak perlu node-fetch.
    await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ embeds: [embed] })
    });
    console.log('Discord notif terkirim:', type);
  } catch (err) {
    console.log('Discord notif gagal:', err.message);
  }
}

module.exports = { notifyDiscord };
