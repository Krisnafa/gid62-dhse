# Slamet Downhill 3D — Modular Three.js Edition

Proyek ini adalah hasil pemecahan file standalone `index.html` menjadi struktur modul ES yang rapi berbasis **Three.js r128** (perilaku, aset, audio, fisika, basecamp, dan visual dipertahankan penuh).

## Struktur Folder

```text
slamet-downhill-modular/
├── index.html                    # Kerangka DOM, HUD, modal & entry point module
├── package.json                  # Konfigurasi dev server (Vite / serve)
├── assets/                       # Tekstur panorama langit Gunung Slamet
│   ├── sky_slamet_cerah.webp
│   ├── sky_slamet_golden.webp
│   ├── sky_slamet_kabut.webp
│   └── sky_slamet_senja.webp
└── src/
    ├── main.js                   # Entry point: wiring hook, inisialisasi & start loop
    ├── styles/
    │   └── main.css              # Seluruh styling UI, HUD & modal
    ├── core/
    │   ├── config.js             # Konstanta lintasan, state game, keys & runtime flags
    │   ├── scene.js              # WebGLRenderer, Scene, Camera & pencahayaan
    │   ├── audio.js              # Procedural Web Audio engine (freehub, angin, burung)
    │   └── viewport.js           # Kalkulasi Horizontal FOV & resize responsif
    ├── world/
    │   ├── textures.js           # Procedural PBR textures (tanah, pakis, rumput, kayu, ban)
    │   ├── trackMath.js          # Matematika kontur jalur lereng Gunung Slamet
    │   ├── skyDome.js            # Sky dome 360°, preset langit & sinkronisasi kabut
    │   ├── terrain.js            # Sistem chunk terrain endless & vertex coloring
    │   ├── vegetation.js         # Pohon cemara, rumput, pakis, patok, ramp & pembatas
    │   ├── basecamp.js           # Zona Basecamp 0–1000m & animasi bendera
    │   └── smoke.js              # Sprite kabut/asap volumetrik
    ├── entities/
    │   ├── bikeRig.js            # Rig sepeda MTB downhill, tangan rider & detached crash bike
    │   └── hikers.js             # Rig pendaki/pejalan kaki sebagai rintangan
    └── systems/
        ├── uiHooks.js            # Registry hook untuk memutus circular dependency
        ├── controlsAndUI.js      # Gesture touch/mouse/keyboard, HUD, modal, reset & crash
        └── gameLoop.js           # Fisika, kolisi & loop animasi 60 FPS
```

## Cara Menjalankan

Karena memakai **ES Modules** (`type="module"`), jalankan lewat local server (jangan dibuka langsung via `file://`):

### Opsi 1 — Tanpa install apa pun (Python)
```bash
python3 -m http.server 8080
```
Lalu buka `http://localhost:8080` di browser.

### Opsi 2 — Menggunakan Node / Vite
```bash
npm install
npm run dev
```

## Catatan Teknis

- **Versi Three.js**: Di-pin ke **r128** karena kode menggunakan API r128 seperti `THREE.sRGBEncoding` dan `renderer.outputEncoding`. Jika nanti ingin upgrade ke Three.js r152+, sesuaikan properti warna ke `THREE.SRGBColorSpace` dan `renderer.outputColorSpace`.
- **Anti-Circular Dependency**: `src/systems/uiHooks.js` dipakai agar `skyDome.js` dan `vegetation.js` bisa memanggil sinkronisasi UI/reset tanpa saling impor melingkar dengan `controlsAndUI.js`.

## Upgrade yang Sudah Diterapkan

- **Aset WebP**: Empat tekstur langit dikompresi dari JPG ke WebP (**3,5 MB → 1,86 MB**, hemat ~47%).
- **Persistensi `localStorage`**: Menyimpan jarak terbaik (`bestDistance`) dan preferensi pemain (preset langit, FOV, fog, ketajaman, tier grafis) lewat `src/core/storage.js`.
- **Tier Grafis (`applyGraphicsQuality`)**: Mendukung mode `'low'` (`BasicShadowMap`, `pixelRatio <= 1.5`) dan `'high'` (`PCFSoftShadowMap`, `shadowMap 2048px`, `pixelRatio <= 2.0`).
- **Pemisahan `worldReset.js`**: Logika reset dunia dan crash dipisah dari `controlsAndUI.js` agar lebih fokus dan mudah dirawat.
