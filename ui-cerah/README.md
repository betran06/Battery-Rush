# ⚡ Battery Rush - UI Ceria & Cerah (Kiosk Edition)

Tampilan interaktif bertema **Playful Neo-Brutalism (Arcade Ceria & Cerah)** untuk game **Battery Rush** menggunakan **HTML, CSS murni, dan JavaScript modern** (100% mandiri / *offline-ready* tanpa dependensi eksternal).

---

## 🌟 Fitur & Perubahan Terbaru (Revisi)

1. **⚡ Tombol "MULAI" (Sistem Pengisian Otomatis)**:
   - Tombol utama telah diubah menjadi **"MULAI"**.
   - Cukup tekan satu kali, sistem akan menjalankan **pengisian energi secara otomatis** sehingga seluruh animasi gerak (pelari, gelombang baterai, kilat energi, dan ekspresi wajah) dapat dilihat secara langsung dan halus.
   - Saat sedang berjalan, tombol dapat ditekan lagi untuk **JEDA / BERHENTI**, atau klik **Kuras & Ulang** untuk mengulang dari 0%.

2. **📊 HUD Lebih Bersih (Tanpa Klik/Detik)**:
   - Panel HUD kini hanya menampilkan **Waktu Pengisian** (*Stopwatch*) dan **Rekor Terbaik** (*Best Record*), tanpa metrik klik/detik yang membingungkan.
   - Modal kemenangan menampilkan waktu tempuh dan status pengisian 100% Full beserta rating bintang ⭐⭐⭐.

3. **⚙️ Kontrol Suara Terintegrasi di Menu Pengaturan**:
   - Tombol on/off suara telah dipindahkan ke dalam modal **⚙️ Pengaturan**, menjaga tampilan bilah atas (*top bar*) tetap rapi dan ringkas.
   - Di dalam menu Pengaturan, pengguna juga bisa memilih kecepatan pengisian:
     - ⚡ Cepat (~7 detik)
     - 🏃 Normal (~14 detik)
     - ☕ Santai (~22 detik)

4. **🔋 Volt-kun (Maskot Baterai Karakter Ceria)**:
   - Animasi riak gelombang cairan (*wave liquid*) dan gelembung udara naik (*bubbles*).
   - Perubahan ekspresi wajah dinamis:
     - `0% - 29%`: Wajah mengantuk/lemas dengan tetesan keringat (*sweat drop*).
     - `30% - 69%`: Wajah tersenyum ramah dan pipi merona.
     - `70% - 94%`: Wajah sangat bersemangat (*hyped face*).
     - `95% - 100%`: Otomatis memakai kacamata hitam keren (*cool sunglasses*) dan mahkota juara.

5. **🏃 Volt Runner (Maskot Pelari di Atas Treadmill)**:
   - Karakter pelari SVG yang mengayunkan kaki dan tangan secara berirama saat baterai sedang mengisi.
   - Lintasan treadmill neon berputar di bawah kaki pelari.
   - Garis hembusan angin (*speed lines*) muncul otomatis saat pengisian mencapai level tinggi.

6. **🎉 Kemenangan Penuh 100%**:
   - Semburan hujan konfeti warna-warni (*Confetti Rain*).
   - Efek suara jingle kemenangan ceria (*Web Audio API* sintetis tanpa file eksternal).
   - Modal hasil dengan opsi *Main Lagi*.

---

## 🚀 Cara Menjalankan

1. **Lewat Browser Langsung**:
   Buka File Explorer, masuk ke folder:
   `C:\laragon\www\Game-kiosk\ui-cerah\`, lalu klik ganda file **`index.html`**.

2. **Lewat Web Server Laragon**:
   Nyalakan Laragon dan buka:
   `http://localhost/Game-kiosk/ui-cerah/`
