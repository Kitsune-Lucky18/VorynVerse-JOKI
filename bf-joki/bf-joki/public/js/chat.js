// ===== BF Joki AI Chat Widget =====
// Widget ini dipasang di semua halaman. Semua request AI dikirim ke backend
// kita sendiri (/api/chat), backend yang menyimpan API key dan memanggil OpenAI.
// Ini supaya API key tidak pernah terlihat di kode frontend / browser.

(function () {
  let chatHistory = [];
  let chatOpen = false;

  function buildWidget() {
    const fab = document.createElement('button');
    fab.className = 'chat-fab';
    fab.id = 'chatFab';
    fab.setAttribute('aria-label', 'Buka chat BF Joki AI');
    fab.textContent = '🤖';

    const popup = document.createElement('div');
    popup.className = 'chat-popup';
    popup.id = 'chatPopup';
    popup.innerHTML = `
      <div class="chat-header">
        <div class="title">BF JOKI AI</div>
        <div class="status"><span class="dot-blink" style="width:6px;height:6px;"></span> Online</div>
      </div>
      <div class="chat-messages" id="chatMessages"></div>
      <div class="chat-input-bar">
        <input type="text" id="chatInput" placeholder="Tanya sesuatu..." autocomplete="off" />
        <button class="chat-send-btn" id="chatSendBtn">➤</button>
      </div>
    `;

    document.body.appendChild(fab);
    document.body.appendChild(popup);

    fab.addEventListener('click', toggleChat);
    document.getElementById('chatSendBtn').addEventListener('click', sendMessage);
    document.getElementById('chatInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') sendMessage();
    });

    addBotMessage('Halo! Saya AI BF Joki. Tanya apa aja soal harga, cara order, atau Blox Fruits!');
  }

  function toggleChat() {
    chatOpen = !chatOpen;
    document.getElementById('chatPopup').classList.toggle('show', chatOpen);
    if (chatOpen) document.getElementById('chatInput').focus();
  }

  function addBotMessage(text) {
    const box = document.getElementById('chatMessages');
    const el = document.createElement('div');
    el.className = 'chat-msg bot';
    el.textContent = text;
    box.appendChild(el);
    box.scrollTop = box.scrollHeight;
    chatHistory.push({ role: 'assistant', content: text });
  }

  function addUserMessage(text) {
    const box = document.getElementById('chatMessages');
    const el = document.createElement('div');
    el.className = 'chat-msg user';
    el.textContent = text;
    box.appendChild(el);
    box.scrollTop = box.scrollHeight;
    chatHistory.push({ role: 'user', content: text });
  }

  function showTyping() {
    const box = document.getElementById('chatMessages');
    const el = document.createElement('div');
    el.className = 'chat-typing';
    el.id = 'chatTyping';
    el.innerHTML = '<span></span><span></span><span></span>';
    box.appendChild(el);
    box.scrollTop = box.scrollHeight;
  }

  function hideTyping() {
    const el = document.getElementById('chatTyping');
    if (el) el.remove();
  }

  async function sendMessage() {
    const input = document.getElementById('chatInput');
    const text = input.value.trim();
    if (!text) return;

    addUserMessage(text);
    input.value = '';
    showTyping();

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: chatHistory })
      });
      const data = await res.json();
      hideTyping();

      if (!res.ok) {
        addBotMessage(data.error || 'Maaf, AI sedang tidak bisa dihubungi.');
        return;
      }
      addBotMessage(data.reply || 'Maaf, aku belum bisa jawab itu sekarang.');
    } catch (err) {
      hideTyping();
      addBotMessage('Koneksi bermasalah, coba lagi ya.');
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', buildWidget);
  } else {
    buildWidget();
  }
})();
