# Echo Earth 🌍

**A persistent virtual Earth where real people live their lives in 3D.**

You do not visit Echo Earth. You **live** in it. Wake up in your home, check the real weather outside your real city, go to work, earn, eat, pay rent, meet neighbours — and log off while the world keeps living without you.

> **Live:** https://echo-earth.pages.dev
> **Status:** Phase 0 prototype — one district, single-player with simulated neighbours. Real multiplayer arrives in Phase 1.

## Prototype city

**Lekki District, Lagos, Nigeria** — the first district, built deeply: real streets, real weather, a full daily rhythm.

## What is real vs simulated

| Feature | Status |
|---|---|
| Live Lagos weather (Open-Meteo) | ✅ REAL — temperature, rain, wind, pulled live |
| Real Lagos time, sunrise/sunset, day & night | ✅ REAL |
| Your saved life (localStorage) | ✅ REAL — progress persists on your device |
| Sound Mixing Studio (WebAudio mixer + WAV/webm export) | ✅ REAL — a working mixer |
| Coding & Design lessons (hands-on tasks, certificates) | ✅ REAL |
| Neighbours walking the streets | ⚠️ SIMULATED — clearly labelled AI neighbours. They are **not** real players. Real multiplayer, chat and a server economy arrive in Phase 1. |
| Player counts / live chat from real people | ❌ NOT in this build — nothing is faked. No fake counts. |

Echo Coins have **no real-money value and cannot be cashed out**. No AI model is used in this prototype — AI tutors and smart NPCs are a Phase 1 upgrade.

## What you can do in the prototype

- **Create your person** — name, skin tone, hair, shirt, starter job, 500 Echo Coins starter grant
- **Walk a low-poly 3D Lekki district** — WASD/arrows on desktop, touch joystick on phone; cafés, market, academy, clinic, shop, park, bus stop, beach/lagoon
- **Live the daily loop** — hunger, energy, hygiene, mood, social needs; eat, sleep, shower, rest
- **Work 6 jobs** — Café Worker, Market Trader, Delivery Rider, Cleaner, Shop Assistant, Clinic Assistant — each a playable shift that pays Echo Coins
- **Homes & rent** — starter room → studio → apartment, weekly rent on a real 7-day cycle
- **Skill Academy** — Sound Mixing Studio (4-track WebAudio mixer: faders, EQ, echo, record & export your mix), plus hands-on Coding and Design courses with certificates
- **Social** — talk to simulated neighbours (labelled), build your Life Profile, level up
- **Live Mirror** — rain in real Lagos slows walking, boosts delivery pay ×1.5 and fills the cafés; heat drains energy faster; night opens nightlife

## Tech

- Vite + TypeScript + Three.js (WebGL low-poly 3D), plain CSS, no backend
- Weather: [Open-Meteo](https://open-meteo.com) (free, no key) — `latitude 6.5244, longitude 3.3792`, timezone `Africa/Lagos`
- Map layout: OpenStreetMap-inspired street layout, stylised — not a 1:1 copy
- Save: `localStorage` (`echo-earth-save-v1`)

## Run locally

```bash
npm install
npm run dev     # http://localhost:5173
npm run build   # static output in dist/
```

## Deploy (Cloudflare Pages)

Direct upload of the static build:

```bash
npm run build
npx wrangler pages deploy dist --project-name echo-earth
```

## Roadmap

- **Phase 0 (this build)** — 1 district, single-player, avatar, needs, 6 jobs, starter room, live weather + day/night, Skill Academy
- **Phase 1 — MVP** — 1 full city, real multiplayer, chat, 10 jobs, homes & rent, shops, phone, economy ledger; Academy with live teachers
- **Phase 2 — Beta** — 5–10 cities, businesses & landlords, households, events, cross-city travel
- **Phase 3 — Launch** — global rollout, native mobile apps, creator tools

Design document: `echo-earth-design-doc.pdf` (v1.1, 17 pages).
