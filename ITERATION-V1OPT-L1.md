# ITERATION-V1OPT-L1 — Kandidat Lever 1 saja

Basis: V1 (commit f83fe56e) + Lever 1 dari sesi V1 Optimization sebelumnya.
Lever 2 (staging depth rover mengemudi) DIHAPUS seluruhnya setelah verifikasi
parent 30 Nov 00:35: FAIL 3/3 (crate terlepas dari bucket setelah 18 langkah,
dx 80,02 px > batas farOut 80 px; progress 0 di semua run). Build saat ini
adalah kandidat Lever 1 saja — bukan lagi build L1+L2.

## Yang diubah pada sesi ini (revert Lever 2)

Satu-satunya file kode yang disentuh: `game/src/shots.js`.

- Blok staging `depth` Lever 2 dihapus seluruhnya: loop ≤480 langkah dengan
  `applyDrive` ditahan, jendela crate gx [350,550], cek `seated` (|crate−bucket|
  < 45 di kedua sumbu, crate.y < 490), deteksi gagal `farOut` (> 80 px),
  `g.driving = true`, `g.testSteps`, `g.progress = frac` / `= 0`.
- Fungsi staging `depth` dikembalikan PERSIS seperti V1 asli (commit f83fe56e):
  rover dirakit penuh di level rover1, `screen = 'build'`, `g.ghost = null`,
  `g.hotNode = { col: 5, row: 7 }`, `g.progress = 0`. Tidak ada machine yang
  dibangun, tidak ada fisika yang dijalankan — blueprint statis, sama seperti
  yang dipakai V1 dan yang meraih rank 178 di R1.
- Komentar header shot `depth` dikembalikan ke wording V1:
  "a DIFFERENT machine: the rover mid-gap, proving sandbox breadth".
- Satu baris README yang mendeskripsikan shot depth dikembalikan ke wording V1
  ("the rover vehicle on the gap-run level") — baris itu ditulis untuk Lever 2
  dan sudah tidak lagi menggambarkan shot yang sebenarnya. Badge README TIDAK
  disentuh. Trim Rover/Bridge dari sesi Lever 1 dipertahankan.

Tidak ada file lain yang disentuh sesi ini. Tidak ada gambar dibuat/diedit.
Tidak ada `rmSync` di mana pun.

## Yang dipertahankan (Lever 1 — utuh, sudah diverifikasi parent 00:35)

Lever 1 bekerja pada siege, satu-satunya mode yang benar-benar berfungsi:

- `game/src/main.js`
  - Field `banner` pada objek game (null saat load level).
  - Trigger di `stepTest`: saat siege frac ≥ 0.5 dan banner belum diset,
    `g.banner = 'FORT BREACHED!'`.
  - `finishTest` memanggil `recordRun(level.id, { stars, frac, parts })` dan
    menyimpan `records: recordsLine(best)` di `game.result`.
- `game/src/render.js`
  - `drawBanner()` — banner y72–136, digambar terakhir di `render()` sehingga
    tetap terlihat di atas overlay hasil.
  - Panel hasil 330 px (bukan 300 px V1); baris records emas di `cy + 138`.
- `game/src/shots.js` (di luar blok depth)
  - Staging `cover`: `if (g.progress >= 0.5) g.banner = 'FORT BREACHED!'`.
  - Staging `outcome`: banner yang sama + `recordRun` + `records` di
    `g.result`. Import `recordRun, recordsLine` dipertahankan.
- `game/src/records.js` (file baru, tidak berubah)
  - `loadBest` / `saveBest` / `recordRun` / `recordsLine`; semua akses
    localStorage dalam try/catch; key `fortfall-best-<levelId>`; best =
    bintang terbanyak → frac tertinggi → parts tersedikit; `attempts`
    menghitung setiap run yang selesai. BEST membaca storage persisten —
    diverifikasi parent lewat tes 2 run (attempts 1 → 2, storedBest benar).
- `README.md` — trim janji Rover/Bridge dari sesi Lever 1 dipertahankan.

## Yang TIDAK disentuh (scope locked)

Cover shot, badge README, logika bridge, rover gap-crossing, fisika siege,
`applyDrive` (tetap 0.3), wheelbase, gap, budget, `levels.js`, `main.ts`.
Semua file di atas identik dengan V1 kecuali perubahan Lever 1 yang tercantum.

## Status

- Depth shot: kembali ke blueprint statis V1 — SAMA dengan V1, bukan klaim
  kemampuan baru. Rover/bridge tetap TIDAK bekerja; README tidak lagi
  menjanjikan rover mengemudi.
- Lever 1: IMPLEMENTED + sudah lolos verifikasi fungsional parent (banner
  muncul di outcome saat frac 1.0; records membaca storage persisten; cover
  tidak berubah, frac 47%, banner null dengan benar).
- Kandidat ini BELUM terverifikasi sebagai satu kesatuan setelah revert —
  verifikasi parent (siege 3x, cover, outcome, depth = blueprint V1) masih
  harus dijalankan sebelum Blind Review, kit check, CCLS, dan proxy test
  head-to-head lawan V1. Status keseluruhan: IMPLEMENTED, bukan VERIFIED.
- Keputusan submit tetap mengikuti gate: GO hanya jika semua gate lolos
  sebelum 06:00 WITA dan kandidat terbukti mengalahkan V1 di proxy test.
  Kalau tidak, V1 tetap menjadi final.
