# Changelog

## 2026-11-18
- Files: `src/types/game.ts`, `src/sensors/kinect/KinectSensor.ts`, `src/sensors/detection/RunningDetector.ts`, `src/app/App.tsx`, `kinect-bridge/KinectBridge/Program.cs`, README and Kinect documentation.
- Summary: Added local Kinect WebSocket transport, frame validation, 2-second calibration, alternating-knee cycle detection, UI status, and 2% charge integration; retained existing webcam modules and controls.
- Reason: Make Kinect V1 the primary running-in-place gameplay input.
- Verification: `npm run build` PASS sebelum pemilih mode terakhir; build setelah edit terakhir tidak dijalankan sesuai permintaan. Bridge compilation/runtime dan integrasi fisik NOT HARDWARE VERIFIED.

## 2026-11-20
- Files: kinect-bridge/KinectBridge/Program.cs, src/types/game.ts, src/app/SkeletonPreview.tsx, src/app/App.tsx, src/styles.css.
- Summary: Added real-time Skeleton Preview Visualizer Canvas inside the Kinect Link card, rendering bones, joints, knee lift centimeters (+UP/DOWN indicators), body distance in meters, and calibration status. Extended C# Kinect Bridge to include head, spine, shoulders, and feet while preserving existing JSON contract compatibility.
- Reason: User requested a visual preview to observe skeleton movement and verify detection responsiveness in real-time.
- Verification: C# build succeeded (MSBuild.exe 0 warnings, 0 errors). Frontend TypeScript typecheck passed (	sc --noEmit 0 errors).
## 2026-11-26
- Files: docs/GAMEPLAY_MECHANICS.md (file baru).
- Summary: Dibuat dokumentasi lengkap mekanik gameplay Battery Rush mencakup konsep Linear Flat Charge, nilai konfigurasi aktif, syarat charge bertambah, perhitungan siklus ke persentase ke langkah kaki, sistem state machine 4 tahap, confidence score, kondisi game selesai, sistem skor akhir (Score Curve) dengan interpolasi linear, alur sistem lengkap, dan panduan update dokumen.
- Reason: Menyediakan referensi dokumentasi gameplay yang wajib diperbarui setiap kali konsep atau nilai konfigurasi berubah.
- Verification: File dibuat dan isi dikonfirmasi sesuai dengan nilai kode aktif di src/app/App.tsx dan src/sensors/detection/RunningDetector.ts.
## 2026-11-26 (2)
- Files: src/app/App.tsx, src/styles.css.
- Summary: Memisahkan tampilan game dan setting menjadi dua view ('game' dan 'setting'). Tampilan awal hanya menampilkan stage (Live Challenge + baterai) dan launch card (START GAME). Tombol ◄ SETTING ditambahkan di topbar sebelah kanan; saat diklik bergeser menjadi SETTING ► dan menampilkan panel setting (Kinect, Camera, Input Mode, HOW TO PLAY). Tombol setting dinonaktifkan saat game berlangsung. Launch card dipindahkan ke bawah stage sebagai launch-row dengan layout horizontal.
- Reason: Permintaan pengguna agar tampilan awal bersih hanya menampilkan Live Challenge, dan setting hanya muncul saat dibutuhkan.
- Verification: TypeScript typecheck passed (	sc -p tsconfig.app.json --noEmit dan 	sc -p tsconfig.node.json --noEmit keduanya 0 errors).
## 2026-11-26 (3)
- Files: src/app/App.tsx, src/styles.css.
- Summary: Mengatasi bug canvas baterai Phaser hilang setelah berpindah view setting. Penyebab: conditional rendering {view === 'game' && ...} menyebabkan DOM baterai unmount dan instance Phaser di-destroy, namun tidak re-init karena useEffect Phaser hanya ber-dependency []. Solusi: Elemen DOM stage dipertahankan tetap mount di DOM dan hanya disembunyikan menggunakan style display: view === 'game' ? 'contents' : 'none'.
- Reason: Menjaga stabilitas engine Phaser 3 agar scene canvas baterai tetap hidup saat pengguna bolak-balik antara view Game dan Setting.
- Verification: TypeScript typecheck passed (	sc -p tsconfig.app.json --noEmit 0 errors).
## 2026-11-26 (4)
- Files: src/app/SettingsView.tsx (baru), src/app/App.tsx, src/app/SettingsDrawer.tsx (dihapus).
- Summary: Refactoring panel setting menjadi komponen terpisah SettingsView.tsx. Memperbaiki masalah sensor tangan (webcam) yang berhenti ketika kembali ke tampilan Game: container setting kini menggunakan style={{ display: view === 'setting' ? 'block' : 'none' }} sehingga elemen <video> dan <canvas> webcam tetap hidup di background DOM dan MediaPipe hand tracking terus berjalan normal. File yatim SettingsDrawer.tsx dibersihkan.
- Reason: Modularisasi kode UI agar mudah dikembangkan dan memastikan sensor kamera tetap aktif tanpa kehilangan stream video saat berpindah view.
- Verification: TypeScript typecheck passed (	sc -p tsconfig.app.json --noEmit dan 	sconfig.node.json --noEmit keduanya 0 errors).
## 2026-11-26 (5)
- Files: docs/HAND_WAVE_DETECTOR.md (baru), docs/GAMEPLAY_MECHANICS.md.
- Summary: Membuat dokumentasi komprehensif sistem sensor tangan (Webcam Wave Mode) yang mencakup arsitektur MediaPipe WASM lokal, pelacakan landmark wrist (Landmark 0), algoritma deteksi arah bolak-balik (Direction Flip + Travel Distance), filter getaran mikro (delta < 0.008), mekanisme cooldown anti-spam (450 ms), slider sensitivitas (6%–24%), serta tabel progresi pengisian baterai 10% per wave (10 wave = 100% full). Memperbarui GAMEPLAY_MECHANICS.md dengan ringkasan perhitungan mode sensor tangan.
- Reason: Menyediakan dokumentasi teknis dan referensi konsep matematika untuk pengembang mengenai deteksi sensor tangan di Battery Rush.
- Verification: File docs/HAND_WAVE_DETECTOR.md dan pembaruan docs/GAMEPLAY_MECHANICS.md berhasil ditulis dan diverifikasi.
## 2026-11-27
- Files: kinect-bridge/KinectBridge/app.ico (baru), kinect-bridge/KinectBridge/KinectBridge.csproj, docs/KINECT_BRIDGE.md.
- Summary: Menambahkan file icon dummy pp.ico bertema Battery Rush dan mendaftarkannya ke dalam konfigurasi <ApplicationIcon> pada KinectBridge.csproj. Hasil build KinectBridge.exe sekarang otomatis menyertakan icon aplikasi pada Windows Explorer dan taskbar.
- Reason: Permintaan pengguna untuk menambahkan icon aplikasi ke KinectBridge sehingga executable memiliki logo saat dijalankan.
- Verification: MSBuild berhasil mengompilasi KinectBridge.csproj dengan switch /win32icon:app.ico (0 Warning, 0 Error). File pp.ico disalin ke folder output in\Debug\app.ico.
## 2026-11-27 (2)
- Files: docs/KIOSK_DEPLOYMENT.md (baru), dist/Start-Kiosk.bat (baru), kinect-bridge/KinectBridge/bin/Release/KinectBridge.exe.
- Summary: Dibuat panduan lengkap deployment dan instalasi untuk menjalankan game Battery Rush di perangkat/PC kiosk lain (docs/KIOSK_DEPLOYMENT.md). Menyertakan script launcher sekali klik dist/Start-Kiosk.bat untuk menjalankan KinectBridge dan membuka browser dalam mode fullscreen kiosk secara otomatis. Dilakukan build Release untuk KinectBridge.exe dengan icon aplikasi.
- Reason: Permintaan pengguna untuk mendokumentasikan daftar file wajib dan prosedur instalasi di perangkat lain tanpa perlu mode developer.
- Verification: Build Release C# berhasil tanpa error. File panduan docs/KIOSK_DEPLOYMENT.md dan script launcher dist/Start-Kiosk.bat berhasil dibuat.
## 2026-11-27 (3)
- Files: docs/KIOSK_DEPLOYMENT.md, docs/KINECT_SETUP.md.
- Summary: Menambahkan dokumentasi troubleshooting dan panduan wajib Windows 11 mengenai penonaktifan **Memory Integrity (Core Isolation)**. Menjelaskan akar masalah error driver kamera Code 39 (Windows cannot load the device driver for this hardware) pada Kinect for Windows Camera yang menyebabkan KinectBridge.exe gagal mendeteksi sensor, serta langkah-langkah solusinya (Core Isolation -> Memory Integrity OFF -> Restart PC).
- Reason: Dokumentasi verifikasi langsung dari pengujian hardware di Windows 11.
- Verification: File docs/KIOSK_DEPLOYMENT.md dan docs/KINECT_SETUP.md berhasil diperbarui.
## 2026-11-30
- Files: src/styles/theme-neon-green.css (baru), src/styles/theme-juicy.css (baru), src/app/soundFX.ts (baru), src/app/SettingsView.tsx, src/app/App.tsx, src/styles.css.
- Summary: 
  1. Memisahkan konfigurasi CSS tema ke dalam file terpisah: src/styles/theme-neon-green.css (tema default arcade) dan src/styles/theme-juicy.css (placeholder kosong sesuai permintaan untuk kemudahan pengembangan tema baru ke depan).
  2. Menambahkan fitur pilihan Tema di Setting (THEME: NEON GREEN / JUICY) dengan penyimpanan persisten di localStorage.
  3. Menambahkan fitur Pengaturan Suara di Setting (SOUND: ON / OFF) dengan generator audio Web Audio API (soundFX.ts) untuk efek suara countdown, charging, dan kemenangan tanpa file audio eksternal.
  4. Menambahkan tampilan **WAKTU TEMPUH** dan **REKOR TERBAIK** (Best Record) di tampilan awal (game stats bar) dengan penyimpanan otomatis ke localStorage saat pemain mencetak rekor waktu tercepat.
- Reason: Permintaan pengguna untuk memperkaya informasi permainan di layar utama, menyediakan modul suara yang dapat dinyalakan/dimatikan, serta modularisasi CSS tema.
- Verification: TypeScript typecheck passed (	sc -p tsconfig.app.json --noEmit 0 errors, 	sc -p tsconfig.node.json --noEmit 0 errors).
## 2026-11-30 (2)
- Files: src/styles/theme-juicy.css, src/app/App.tsx, src/styles.css, docs/CHANGELOG.md.
- Summary: Mengimplementasikan tema **Juicy (Ceria & Cerah Neo-Brutalism)** secara presisi mengacu pada prototipe ui-cerah/ tanpa mengubah atau merusak sistem game, sensor Kinect/Webcam, maupun Phaser engine:
  1. **Visual Atmosphere & Background:** Menambahkan background gradasi pastel cerah (linear-gradient(135deg, #FFF9C4 0%, #E0F7FA 50%, #FCE4EC 100%)) dan elemen 4 bola cahaya mengambang dinamis (.bg-decor .bg-bubble).
  2. **Top Bar Neo-Brutalism:** Header putih bersih dengan border tebal 3.5px, shadow 0 8px 0, logo Volt ⚡ bouncy, judul dengan teks gradasi BATTERY RUSH!, badge tagline 🏃 Gerak Ceria • Isi Energi, badge mode ⏱️ Time Attack, dan tombol pengaturan ceria.
  3. **Showcase Baterai Ceria (Volt-kun):** Kapsul kaca baterai dengan efek refleksi kilau (.glass-gloss), terminal cap dengan petir melompat ⚡, cairan fluida dengan gelombang ombak kanvas dinamis & gelembung naik, serta wajah maskot Volt-kun yang bereaksi terhadap level baterai (Drowsy + tetesan keringat 💧 saat <30%, Senyum ceria saat 30-69%, Hyped saat 70-94%, dan Super Kacamata Hitam 🕶️ saat 95-100%). Menampilkan angka persentase besar dan pill voltase & mAh (3.20V - 4.20V • 0 / 2400 mAh).
  4. **Action Arena & Maskot Volt Runner:** HUD ribbon (Waktu Pengisian, Rekor Terbaik, Siklus Gerak), lintasan lari dengan conveyor belt treadmill bergerak, garis angin kecepatan (.speed-lines), dan maskot pelari vektor SVG animasi lengkap (baju bernomor 100, headband zap, sneakers) yang aktif berlari saat status game playing.
  5. **Tombol Mulai & Kontrol:** Tombol Neo-Brutalist oranye tebal (⚡ MULAI ⚡ / ⚡ MAIN LAGI! ⚡) dengan hint interaktif dan tombol sekunder 🔄 Kuras & Ulang.
  6. **Modal Kemenangan 100%:** Dialog perayaan kemenangan dengan mahkota emas 👑, bintang rating 3x ⭐⭐⭐, statistik waktu & status energi 100% FULL, dan tombol ⚡ MAIN LAGI! ⚡.
  7. **Preservasi Engine & Tema Neon Green:** Kontainer Phaser baterai tetap terpasang di memori sehingga pergantian tema dan setting tidak menyebabkan re-mount Phaser. Tema Neon Green tetap 100% mempertahankan tampilan scifi dark arcade aslinya.
- Reason: Permintaan pengguna untuk menerapkan konsep tampilan, tombol, teks, dan animasi dari prototipe ui-cerah pada tema Juicy.
- Verification: TypeScript typecheck 
px tsc -p tsconfig.app.json --noEmit lolos 0 errors, build production 
px vite build sukses 0 errors.

## 2026-12-01
- Files: `src/app/App.tsx`, `src/styles/theme-juicy.css`, `docs/GAMEPLAY_MECHANICS.md`, `docs/CHANGELOG.md`.
- Summary: Menghubungkan animasi tema Juicy ke state game yang ada: canvas gelombang cairan responsif, pulse visual per siklus lari Kinect valid, serta reset pulse saat sesi baru. Animasi tetap berada di bawah `.theme-juicy`; alur kemenangan 100% yang sudah ada tetap digunakan.
- Reason: Membuat visual Juicy terasa merespons pengisian sensor tanpa mengubah layout, nilai charge, detektor, atau tema Neon Green.
- Verification: `tsc -p tsconfig.app.json --noEmit` dan `vite build` berhasil. `npm run build` terhenti pada prebuild saat menyalin aset MediaPipe (`EIO: Access is denied`); build Vite dijalankan terpisah. Belum diuji langsung pada hardware Kinect.

## 2026-12-01 (2)
- Files: `src/app/App.tsx`, `src/styles/theme-juicy.css`, `docs/GAMEPLAY_MECHANICS.md`, `docs/CHANGELOG.md`.
- Summary: Menambahkan tombol Stop pada kontrol tema Juicy. Stop mengakhiri countdown/permainan, mempertahankan progres saat ini, menghentikan timer dan animasi, serta membiarkan koneksi sensor tetap aktif.
- Reason: Memberi pemain kendali untuk mengakhiri sesi tanpa kehilangan progres yang terlihat.
- Verification: `tsc -p tsconfig.app.json --noEmit` dan `vite build` berhasil; tidak diuji pada hardware Kinect.

## 2026-12-01 (3)
- Files: `src/styles.css`, `docs/CHANGELOG.md`.
- Summary: Menghapus tinggi tetap panel stats Neon Green landscape agar tiga baris statistik muat; divider horizontal kini selebar panel sehingga tidak meluber ke area launch-row.
- Reason: Mencegah stats divider tertimpa atau bertumpuk dengan kontrol game.
- Verification: TypeScript typecheck dan build Vite dijalankan setelah perubahan.
## 2026-12-01 (4)
- Files: `src/styles.css`, `docs/CHANGELOG.md`.
- Summary: Merapikan kontrol Reset dan Stop pada kartu Neon Green landscape menjadi dua tombol sejajar dengan ukuran dan alignment konsisten.
- Reason: Memastikan ikon dan label tidak terpotong serta kelompok kontrol lebih seimbang.
- Verification: TypeScript typecheck dan build Vite dijalankan setelah perubahan.
## 2026-12-01 (5)
- Files: `src/styles/theme-juicy.css`, `docs/CHANGELOG.md`.
- Summary: Membuat panel pengaturan tema Juicy pada mode portrait mengisi lebar konten shell, sejajar dengan header.
- Reason: Menghilangkan batas lebar 540px yang membuat panel tampak lebih sempit pada layar portrait lebar.
- Verification: TypeScript typecheck dan build Vite dijalankan setelah perubahan.
## 2026-12-01 (6)
- Files: `src/app/App.tsx`, `docs/CHANGELOG.md`.
- Summary: Menghapus teks persentase dari render Phaser; angka React menjadi satu-satunya readout Neon Green, sementara Phaser tetap merender dan memperbarui isi baterai.
- Reason: Mencegah angka persentase ganda yang saling bertumpuk.
- Verification: TypeScript typecheck dan build Vite dijalankan setelah perubahan.