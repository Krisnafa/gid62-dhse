# Downhill — Mt. Slamet Edition

## Struktur Folder
```
Downhill Mt. Slamet Edition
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

## © Gamer ID 62 | Alma Fera Krisna
