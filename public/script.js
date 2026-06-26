// Mengambil elemen-elemen DOM penting dari HTML
const form = document.getElementById('chat-form');
const input = document.getElementById('user-input');
const chatBox = document.getElementById('chat-box');
const themeToggle = document.getElementById('theme-toggle');
const toggleIcon = themeToggle.querySelector('.toggle-icon');

// Array untuk menyimpan riwayat chat agar Gemini mengingat konteks percakapan sebelumnya
let conversationHistory = [];

/* ==========================================
   Manajemen Tema (Light / Dark Mode)
   ========================================== */

/**
 * Mengubah tema aplikasi ke Light Mode atau Dark Mode.
 * @param {boolean} isDark - True untuk Dark Mode, False untuk Light Mode
 */
function setTheme(isDark) {
  if (isDark) {
    document.body.classList.add('dark-theme');
    toggleIcon.textContent = '☀️'; // Tampilkan ikon matahari saat mode gelap aktif
  } else {
    document.body.classList.remove('dark-theme');
    toggleIcon.textContent = '🌙'; // Tampilkan ikon bulan saat mode terang aktif
  }
}

// Deteksi awal saat halaman pertama kali dimuat
const savedTheme = localStorage.getItem('theme');
if (savedTheme) {
  // Prioritaskan pilihan manual terakhir pengguna jika tersimpan di localStorage
  setTheme(savedTheme === 'dark');
} else {
  // Deteksi otomatis berdasarkan waktu setempat (Aktifkan Dark Mode jika jam 18:00 s.d 06:00)
  const localHour = new Date().getHours();
  const isNight = localHour >= 18 || localHour < 6;
  setTheme(isNight);
}

// Event listener klik tombol ganti tema manual
themeToggle.addEventListener('click', () => {
  const isDarkNow = document.body.classList.contains('dark-theme');
  const targetTheme = !isDarkNow;
  
  setTheme(targetTheme);
  // Simpan pilihan ke localStorage agar awet saat reload
  localStorage.setItem('theme', targetTheme ? 'dark' : 'light');
});


/* ==========================================
   Alur Utama Pengiriman Chat
   ========================================== */

form.addEventListener('submit', async function (e) {
  e.preventDefault(); // Mencegah form memicu reload halaman

  const userMessage = input.value.trim();
  if (!userMessage) return; // Hiraukan input jika kosong

  // 1. Tampilkan pesan user di chat box 🗣️
  appendMessage('user', userMessage);

  // 2. Masukkan ke riwayat percakapan
  conversationHistory.push({ role: 'user', text: userMessage });

  // 3. Kosongkan kembali input chat
  input.value = '';

  // 4. Munculkan pesan "Thinking..." bot 🤖💭
  const thinkingMessage = appendMessage('bot', 'Berpikir sejenak... 🤔💭');

  // 5. Kunci/Nonaktifkan tombol & input selama request API berjalan
  const submitButton = form.querySelector('button[type="submit"]');
  if (submitButton) submitButton.disabled = true;
  input.disabled = true;

  try {
    // 6. Hubungi endpoint backend /api/chat
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ conversation: conversationHistory })
    });

    if (!response.ok) {
      let errorMsg = `Server error: ${response.status}`;
      try {
        const errorData = await response.json();
        if (errorData && errorData.error) {
          errorMsg = errorData.error;
        }
      } catch (parseError) {
        // Abaikan jika respon bukan JSON
      }
      throw new Error(errorMsg);
    }

    const data = await response.json();

    // 7. Proses jawaban jika respons sukses
    if (data && data.result) {
      // Ganti pesan "Thinking..." dengan respons asli dari AI yang di-compile ke HTML ✨
      if (typeof marked !== 'undefined') {
        thinkingMessage.innerHTML = marked.parse(data.result);
      } else {
        thinkingMessage.textContent = data.result;
      }

      // Simpan jawaban bot ke dalam riwayat percakapan
      conversationHistory.push({ role: 'model', text: data.result });
    } else {
      // Kasus jika respons sukses tapi data kosong
      thinkingMessage.textContent = 'Aduh, tidak ada respon yang diterima... 🤷‍♂️💨';
    }
  } catch (error) {
    console.error('Chat error:', error);
    // 8. Tampilkan pesan error spesifik dari server/koneksi
    thinkingMessage.textContent = `Aduh, ada masalah: ${error.message} 😢❌`;
  } finally {
    // 9. Aktifkan kembali input & kembalikan fokus kursor
    if (submitButton) submitButton.disabled = false;
    input.disabled = false;
    input.focus();

    // Pastikan chat box selalu scroll ke paling bawah
    chatBox.scrollTop = chatBox.scrollHeight;
  }
});

/**
 * Fungsi untuk memformat pesan baru ke DOM.
 * @param {'user'|'bot'} sender - Pengirim pesan ('user' / 'bot')
 * @param {string} text - Isi pesan teks
 * @returns {HTMLDivElement} - Mengembalikan elemen pesan agar bisa dimanipulasi kemudian
 */
function appendMessage(sender, text) {
  // Wrapper div dengan display: flow-root dan clear: both agar float layout rapi
  const wrapper = document.createElement('div');
  wrapper.classList.add('message-wrapper');

  // Bubble chat utama
  const msg = document.createElement('div');
  msg.classList.add('message', sender);

  // Jika pengirim adalah bot, compile markdown menjadi HTML. Jika user, gunakan textContent aman.
  if (sender === 'bot' && typeof marked !== 'undefined') {
    msg.innerHTML = marked.parse(text);
  } else {
    msg.textContent = text;
  }

  wrapper.appendChild(msg);
  chatBox.appendChild(wrapper);

  // Auto-scroll ke bawah saat ada pesan baru masuk
  chatBox.scrollTop = chatBox.scrollHeight;

  return msg;
}
