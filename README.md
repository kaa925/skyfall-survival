# SKYFALL SURVIVAL — prototype multiplayer 3D

Prototype browser 3D survival arena untuk PC dan HP.

## Fitur saat ini
- Arena 3D dengan pepohonan, bangunan sederhana, dan zona aman.
- Multiplayer online melalui WebSocket (pemain yang membuka alamat server yang sama akan bertemu).
- Gerak WASD / tombol panah di PC dan joystick di layar sentuh.
- Zona energi menyusut; pemain di luar zona kehilangan energi.
- Tampilan jumlah pemain dan energi.

## Menjalankan di komputer
1. Install Node.js versi LTS.
2. Ekstrak ZIP ini.
3. Buka terminal di folder hasil ekstrak.
4. Jalankan `npm install`.
5. Jalankan `npm start`.
6. Buka `http://localhost:3000`.

## Main online dengan teman
`localhost` hanya bisa diakses dari komputer sendiri. Untuk online lintas internet, deploy folder ini ke hosting yang mendukung Node.js dan WebSocket (misalnya VPS atau layanan app hosting yang mendukung koneksi WebSocket). Bagikan URL HTTPS dari hosting tersebut. Jangan membagikan alamat localhost.

## Catatan prototype
Ini adalah fondasi yang bisa dimainkan, belum game battle royale produksi. Belum ada matchmaking, akun, database, anti-cheat, sistem room, maupun optimasi skala besar. Pergerakan pemain saat ini masih prototype dan perlu validasi server lebih ketat sebelum dipublikasikan.

## Update v2
- Karakter humanoid 3D original dari bentuk Three.js.
- Animasi tangan/kaki saat bergerak.
- Lompat dengan tombol Space.
- Kamera third-person mengikuti dari belakang karakter.
\n## Update v3 — pilihan karakter\n- Tiga karakter original: Scout, Ranger, dan Tech.\n- Pilih karakter sebelum masuk arena.\n- Setiap karakter memiliki warna dan aksesori visual berbeda.\n

## Update v4
- Perbaikan arah kontrol (kamera tidak lagi berputar).
- Kristal energi: +25 energi, +1 skor.
- Layar tersingkir dan tombol Main Lagi.
- Zona aman reset untuk ronde baru.
- Pemain lain tampil sesuai karakter pilihannya.

## Update v5
- AWM (orb energi biru) dan SG (tembakan menyebar).
- Target latihan.
- Tombol 1/2 ganti senjata, klik kiri atau F menembak, tombol TEMBAK di HP.

## Update v6 — lebih realistis
- Langit, cahaya sore, bayangan lembut, tekstur tanah, rumput, batu, pohon dan rumah baru.
- Gerak lebih halus, recoil, kilatan moncong, dan suara tembakan.

## Update v7
- Isi peluru (AWM 5, SG 8), tombol R / ISI ULANG, otomatis saat peluru habis lalu menembak, dengan animasi.

## Update v8
- Menu utama dan menu dalam game (ESC / tombol MENU), 5 misi dengan progres tersimpan, pengaturan suara.

## Update v9
- Kamera bisa diputar, dinaik-turunkan, dan di-zoom; arah gerak mengikuti kamera.

## Update v10
- Bisa dipasang sebagai aplikasi (ikon dan manifest).
