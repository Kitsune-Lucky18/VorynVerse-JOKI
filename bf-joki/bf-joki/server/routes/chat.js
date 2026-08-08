const express = require('express');

const router = express.Router();

const SYSTEM_PROMPT = "Kamu AI asisten BF Joki, jasa joki Blox Fruits Roblox. Jawab Bahasa Indonesia, singkat, ramah. Harga: Rp 40/level, dibulatkan ke Rp 500. Pilihan level: kelipatan 50 dari 50-2800. Minimum 50 level. Bayar pakai Midtrans Snap: Alfamart, Indomaret, QRIS, DANA, GoPay, ShopeePay, OVO, Bank. Owner: KitsuneeIsMe. Proses 1-10 hari tergantung jumlah level.";

// POST /api/chat
// Proxy ke Groq (endpoint OpenAI-compatible) dari server, supaya GROQ_API_KEY
// tidak pernah dikirim/terlihat di browser.
router.post('/', async (req, res) => {
  try {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      return res.status(503).json({
        error: 'Chat AI belum dikonfigurasi. Set GROQ_API_KEY di environment variables.'
      });
    }

    const { messages } = req.body || {};
    if (!Array.isArray(messages)) {
      return res.status(400).json({ error: 'messages wajib berupa array' });
    }

    const trimmedHistory = messages
      .slice(-10)
      .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string');

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          ...trimmedHistory
        ],
        max_tokens: 400,
        temperature: 0.7
      })
    });

    const data = await response.json();

    if (!response.ok) {
      console.error('Groq error:', data);
      return res.status(502).json({ error: 'AI sedang tidak bisa dihubungi, coba lagi nanti' });
    }

    const reply = data.choices && data.choices[0] && data.choices[0].message
      ? data.choices[0].message.content
      : 'Maaf, aku belum bisa jawab itu sekarang.';

    res.json({ reply });
  } catch (err) {
    console.error('Chat proxy error:', err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

module.exports = router;
