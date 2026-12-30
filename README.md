# CHESS MASTER

## Cara menjalankan
- **XAMPP:** salin folder `chess-master` ke `C:\xampp\htdocs\`, jalankan Apache, buka `http://localhost/chess-master/`.
- **Live Server:** buka folder di VS Code, klik kanan `index.html` > Open with Live Server.
- Klik ganda `index.html` juga bisa, tetapi Stockfish biasanya diblokir sehingga Hard memakai AI cadangan.

## Cara menguji (pakai mode Player vs Player, kecuali poin AI)
1. Gerakan: klik bidak; titik gelap menunjukkan langkah legal.
2. Skakmat: f3, e5, g4, Qh4.
3. Rokade: e4 e5, Nf3 Nc6, Bc4 Bc5, lalu klik raja e1 ke g1.
4. En passant: e4 a6, e5 d5, lalu pion e5 ke d6.
5. Promosi: Console (F12) `chessMaster.load('8/P6k/8/8/8/8/7K/8 w - - 0 1')`, lalu a7 ke a8.
6. Seri: `chessMaster.load('7k/8/5K2/6Q1/8/8/8/8 w - - 0 1')`, lalu Qg5 ke g6 (stalemate).
7. AI: pilih Player vs Computer, coba Easy, Medium, Hard.
8. Tombol: Undo, Restart, Flip Board. Timer mulai setelah langkah pertama.

## Fungsi file
- `index.html`: struktur halaman.
- `style.css`: tampilan, papan hijau-krem, responsif.
- `script.js`: permainan, timer, skor, AI.
- `assets/js/chess.js`: Chess.js 0.10.3 (aturan catur, lisensi BSD).
- `assets/js/stockfish.js`: Stockfish.js 10.0.2 (mesin AI, lisensi GPL).
- `assets/images/pieces`: bidak SVG set cburnett karya Colin M.L. Burnett (lisensi CC BY-SA 3.0).

Skor tersimpan selama halaman belum dimuat ulang.
