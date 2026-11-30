import * as THREE from 'three'
import './style.css'

// ============================== ECHO EARTH — Phase 0 prototype ==============================
// Prototype city: Lekki District, Lagos, Nigeria (6.5244, 3.3792).
// REAL: live Lagos weather (Open-Meteo), real Lagos time/day-night, your saved life.
// SIMULATED (labelled in-game): neighbours are AI walkers — real multiplayer is Phase 1.

const SAVE_KEY = 'echo-earth-save-v1'
const CITY = { name: 'Lekki District', city: 'Lagos', country: 'Nigeria', lat: 6.5244, lon: 3.3792, tz: 'Africa/Lagos' }

type Stats = { hunger: number; energy: number; hygiene: number; mood: number; social: number }
type Save = {
  name: string; skin: string; hair: string; shirt: string; job: string
  coins: number; xp: number; level: number; day: number; createdAt: number
  home: 'starter' | 'studio' | 'apartment'; rentDue: number; rentPaid: boolean
  skills: { mixing: number; coding: number; design: number }
  certs: string[]
  inv: { food: number; coffee: number; water: number }
  stats: Stats; shiftsDone: number; lessonsDone: string[]; pos: { x: number; z: number }
}
const RENT: Record<Save['home'], { label: string; price: number }> = {
  starter: { label: 'Starter Room — shared house', price: 150 },
  studio: { label: 'Studio Apartment', price: 400 },
  apartment: { label: '2-Bed Apartment — Lekki Phase 1', price: 900 },
}
const HOME_UPGRADE: Record<string, { to: Save['home']; cost: number }> = {
  starter: { to: 'studio', cost: 800 }, studio: { to: 'apartment', cost: 2500 },
}
const FOOD = [
  { id: 'food', name: '🍛 Jollof Rice + Chicken', price: 35, hunger: 35 },
  { id: 'food', name: '🥘 Amala + Ewedu', price: 30, hunger: 30 },
  { id: 'food', name: '🥪 Shawarma', price: 40, hunger: 28 },
  { id: 'coffee', name: '☕ Coffee', price: 15, hunger: 5 },
  { id: 'water', name: '💧 Bottled Water', price: 10, hunger: 8 },
]

function defaultSave(): Save {
  return {
    name: '', skin: '#8d5524', hair: '#1a1a1a', shirt: '#0f766e', job: 'Café Worker',
    coins: 500, xp: 0, level: 1, day: 1, createdAt: Date.now(),
    home: 'starter', rentDue: Date.now() + 7 * 864e5, rentPaid: false,
    skills: { mixing: 0, coding: 0, design: 0 }, certs: [],
    inv: { food: 1, coffee: 1, water: 1 },
    stats: { hunger: 85, energy: 90, hygiene: 80, mood: 75, social: 70 },
    shiftsDone: 0, lessonsDone: [], pos: { x: 0, z: 6 },
  }
}
let S: Save = defaultSave()
try {
  const raw = localStorage.getItem(SAVE_KEY)
  if (raw) { const p = JSON.parse(raw); S = { ...defaultSave(), ...p, stats: { ...defaultSave().stats, ...(p.stats || {}) }, skills: { ...defaultSave().skills, ...(p.skills || {}) }, inv: { ...defaultSave().inv, ...(p.inv || {}) } } }
} catch { /* fresh save */ }
function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)) } catch { /* storage full/blocked */ } }
function addCoins(n: number, why: string) { S.coins = Math.max(0, Math.round(S.coins + n)); save(); toast(`${n >= 0 ? '+' : ''}${n} 🪙 — ${why}`); updateHUD() }
function addXP(n: number, skill?: keyof Save['skills']) {
  S.xp += n; if (skill) S.skills[skill] = Math.min(100, S.skills[skill] + n)
  const need = S.level * 100
  if (S.xp >= need) { S.level++; S.xp -= need; toast(`🎉 Level up! You are now Level ${S.level}`) }
  save(); updateHUD()
}

// ---------- DOM helpers ----------
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
let toastTimer: any = null
function toast(msg: string) {
  const t = $('toast'); t.textContent = msg; t.classList.remove('hidden')
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add('hidden'), 3200)
}
function el(html: string): HTMLElement { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstElementChild as HTMLElement }

// ---------- Lagos real time ----------
function lagosNow(): Date { return new Date(new Date().toLocaleString('en-US', { timeZone: CITY.tz })) }
function lagosHour(): number { return lagosNow().getHours() }
function lagosTimeStr(): string {
  return lagosNow().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: CITY.tz })
}

// ---------- Live weather (Open-Meteo — real data) ----------
type Weather = { temp: number; code: number; label: string; emoji: string; rain: boolean; wind: number; live: boolean }
let W: Weather = { temp: 29, code: 0, label: 'Clear sky', emoji: '☀️', rain: false, wind: 12, live: false }
const WMO: Record<number, { label: string; emoji: string; rain: boolean }> = {
  0: { label: 'Clear sky', emoji: '☀️', rain: false }, 1: { label: 'Mainly clear', emoji: '🌤️', rain: false },
  2: { label: 'Partly cloudy', emoji: '⛅', rain: false }, 3: { label: 'Overcast', emoji: '☁️', rain: false },
  45: { label: 'Foggy', emoji: '🌫️', rain: false }, 48: { label: 'Foggy', emoji: '🌫️', rain: false },
  51: { label: 'Light drizzle', emoji: '🌦️', rain: true }, 53: { label: 'Drizzle', emoji: '🌦️', rain: true },
  61: { label: 'Light rain', emoji: '🌧️', rain: true }, 63: { label: 'Rain', emoji: '🌧️', rain: true },
  65: { label: 'Heavy rain', emoji: '⛈️', rain: true }, 71: { label: 'Light snow', emoji: '🌨️', rain: false },
  80: { label: 'Rain showers', emoji: '🌧️', rain: true }, 81: { label: 'Rain showers', emoji: '🌧️', rain: true },
  82: { label: 'Violent rain showers', emoji: '⛈️', rain: true }, 95: { label: 'Thunderstorm', emoji: '⛈️', rain: true },
  96: { label: 'Thunderstorm + hail', emoji: '⛈️', rain: true },
}
async function fetchWeather() {
  try {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${CITY.lat}&longitude=${CITY.lon}&current=temperature_2m,weather_code,wind_speed_10m&timezone=Africa%2FLagos`)
    const j = await r.json()
    const c = j.current
    const m = WMO[c.weather_code] || { label: 'Clear sky', emoji: '☀️', rain: false }
    W = { temp: Math.round(c.temperature_2m), code: c.weather_code, label: m.label, emoji: m.emoji, rain: m.rain, wind: Math.round(c.wind_speed_10m || 0), live: true }
  } catch { W.live = false }
  updateHUD(); applyWeatherToScene()
}
setInterval(fetchWeather, 600_000)

// ---------- HUD ----------
function updateHUD() {
  $('chip-time').textContent = `🕐 ${lagosTimeStr()} Lagos`
  $('chip-weather').textContent = `${W.emoji} ${W.temp}°C · ${W.label}${W.live ? ' · LIVE' : ' · offline fallback'}`
  $('chip-coins').textContent = `🪙 ${S.coins.toLocaleString()} Echo Coins`
  $('needs-day').textContent = `Day ${S.day}`
  const bars = $('needs-bars')
  const defs: [keyof Stats, string][] = [['hunger', '🍛 Hunger'], ['energy', '⚡ Energy'], ['hygiene', '🚿 Hygiene'], ['mood', '😊 Mood'], ['social', '💬 Social']]
  bars.innerHTML = defs.map(([k, label]) => {
    const v = Math.round(S.stats[k])
    const cls = v < 25 ? 'crit' : v < 50 ? 'low' : ''
    return `<div class="need"><label><span>${label}</span><span>${v}%</span></label><div class="bar"><i class="${cls}" style="width:${v}%"></i></div></div>`
  }).join('')
  const notes: string[] = []
  if (S.stats.hunger < 30) notes.push('You are hungry — eat something from the Market or Café.')
  if (S.stats.energy < 25) notes.push('You are exhausted — go home and sleep.')
  if (S.stats.hygiene < 30) notes.push('You need a shower — go home.')
  if (W.rain) notes.push('🌧️ It is raining in real Lagos — delivery pay is ×1.5, walking is slower, cafés are busy.')
  if (W.temp >= 33) notes.push('🥵 Real Lagos heat — drink water, outdoor work drains energy faster.')
  const h = lagosHour()
  if (h >= 22 || h < 5) notes.push('🌙 Night in Lagos — nightlife jobs are open, streets are quiet.')
  $('needs-note').textContent = notes[0] || 'Life is steady. Work a shift, eat well, see people.'
}
setInterval(() => { // needs decay (gentle, real-time paced)
  const h = lagosHour()
  S.stats.hunger = Math.max(0, S.stats.hunger - 0.045)
  S.stats.energy = Math.max(0, S.stats.energy - (h >= 22 || h < 5 ? 0.02 : 0.03) - (W.temp >= 33 ? 0.01 : 0))
  S.stats.hygiene = Math.max(0, S.stats.hygiene - 0.02)
  S.stats.social = Math.max(0, S.stats.social - 0.018)
  S.stats.mood = Math.max(0, Math.min(100, S.stats.mood + (S.stats.hunger > 50 && S.stats.energy > 50 ? 0.01 : -0.01)))
  if (S.stats.hunger <= 0) S.stats.energy = Math.max(0, S.stats.energy - 0.05)
  save(); updateHUD()
}, 1000)

// ============================== 3D WORLD ==============================
// Art direction (design doc v1.1): warm low-poly, golden-hour light, real
// streets with awnings + lit windows, expressive low-poly people.
// All geometry is procedural and shared (cached) — no downloaded textures,
// so it still runs on a phone browser.

const scene = new THREE.Scene()
scene.background = new THREE.Color(0x87ceeb)
scene.fog = new THREE.Fog(0x87ceeb, 90, 260)
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 600)
const renderer = new THREE.WebGLRenderer({ antialias: true })
renderer.setSize(innerWidth, innerHeight)
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFSoftShadowMap
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.08
$('scene').appendChild(renderer.domElement)
const hemi = new THREE.HemisphereLight(0xfff4e0, 0x4a6b4a, 0.95); scene.add(hemi)
const sun = new THREE.DirectionalLight(0xffe9b8, 1.7)
sun.position.set(40, 60, 20); sun.castShadow = true
sun.shadow.mapSize.set(1024, 1024)
sun.shadow.camera.left = -70; sun.shadow.camera.right = 70
sun.shadow.camera.top = 70; sun.shadow.camera.bottom = -70
sun.shadow.camera.far = 220; sun.shadow.bias = -0.0004
scene.add(sun)
const moon = new THREE.DirectionalLight(0x8fa8ff, 0.25); moon.position.set(-30, 50, -20); scene.add(moon)
const lampLights: THREE.PointLight[] = []

// ---------- Shared geometry / materials (keeps draw calls + memory low) ----------
const _geoCache = new Map<string, THREE.BufferGeometry>()
function boxGeo(w: number, h: number, d: number): THREE.BufferGeometry {
  const k = `b${w}|${h}|${d}`; let g = _geoCache.get(k)
  if (!g) { g = new THREE.BoxGeometry(w, h, d); _geoCache.set(k, g) }
  return g
}
function sphGeo(r: number, w = 10, h = 8): THREE.BufferGeometry {
  const k = `s${r}|${w}|${h}`; let g = _geoCache.get(k)
  if (!g) { g = new THREE.SphereGeometry(r, w, h); _geoCache.set(k, g) }
  return g
}
function cylGeo(rt: number, rb: number, h: number, seg = 10): THREE.BufferGeometry {
  const k = `c${rt}|${rb}|${h}|${seg}`; let g = _geoCache.get(k)
  if (!g) { g = new THREE.CylinderGeometry(rt, rb, h, seg); _geoCache.set(k, g) }
  return g
}
function icoGeo(r: number): THREE.BufferGeometry {
  const k = `i${r}`; let g = _geoCache.get(k)
  if (!g) { g = new THREE.IcosahedronGeometry(r, 0); _geoCache.set(k, g) }
  return g
}
const _matCache = new Map<number, THREE.MeshLambertMaterial>()
function mat(color: number, rough = 0.9) {
  let m = _matCache.get(color)
  if (!m) { m = new THREE.MeshLambertMaterial({ color }); _matCache.set(color, m) }
  return m
}
function shade(hex: number, amt: number): number {
  const r = Math.max(0, Math.min(255, ((hex >> 16) & 255) + amt))
  const g = Math.max(0, Math.min(255, ((hex >> 8) & 255) + amt))
  const b = Math.max(0, Math.min(255, (hex & 255) + amt))
  return (r << 16) | (g << 8) | b
}
function box(w: number, h: number, d: number, color: number, x: number, y: number, z: number, parent: THREE.Object3D = scene): THREE.Mesh {
  const m = new THREE.Mesh(boxGeo(w, h, d), mat(color))
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m
}
function signTexture(text: string, bg: string): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64
  const g = c.getContext('2d')!; g.fillStyle = bg; g.fillRect(0, 0, 256, 64)
  g.fillStyle = '#fff'; g.font = 'bold 26px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 34)
  return new THREE.CanvasTexture(c)
}
function stripedTexture(base: string): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64
  const g = c.getContext('2d')!
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#fdf6e3' : base; g.fillRect(i * 16, 0, 16, 64) }
  return new THREE.CanvasTexture(c)
}
function roadTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 512; c.height = 64
  const g = c.getContext('2d')!
  g.fillStyle = '#3a3f4a'; g.fillRect(0, 0, 512, 64)
  g.fillStyle = '#f5d76e'; for (let x = 0; x < 512; x += 64) g.fillRect(x, 30, 34, 4)
  g.fillStyle = 'rgba(255,255,255,0.28)'; g.fillRect(0, 4, 512, 3); g.fillRect(0, 57, 512, 3)
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.repeat.set(5, 1); return t
}
function zebraTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 128; c.height = 96
  const g = c.getContext('2d')!
  g.fillStyle = '#3a3f4a'; g.fillRect(0, 0, 128, 96)
  g.fillStyle = '#f8fafc'; for (let x = 6; x < 128; x += 22) g.fillRect(x, 6, 12, 84)
  return new THREE.CanvasTexture(c)
}
// One shared warm window-glass material — its glow is raised at night for the whole street at once.
const windowGlass = new THREE.MeshBasicMaterial({ color: 0xf5e6b8 })
const lampBulbMat = new THREE.MeshBasicMaterial({ color: 0xffe9a8 })

// ---------- Ground, lagoon, beach, roads, pavements ----------
const groundMat = new THREE.MeshLambertMaterial({ color: 0x8fb573 })
const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 150), groundMat)
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground)
const lagoon = new THREE.Mesh(new THREE.PlaneGeometry(200, 26), new THREE.MeshLambertMaterial({ color: 0x2f7fb8 }))
lagoon.rotation.x = -Math.PI / 2; lagoon.position.set(0, 0.04, 62); scene.add(lagoon)
const beach = new THREE.Mesh(new THREE.PlaneGeometry(200, 10), mat(0xe8d8a0))
beach.rotation.x = -Math.PI / 2; beach.position.set(0, 0.05, 44); scene.add(beach)
const ROAD_TEX = roadTexture()
function roadH(z: number) {
  const r = new THREE.Mesh(new THREE.PlaneGeometry(150, 7), new THREE.MeshLambertMaterial({ map: ROAD_TEX }))
  r.rotation.x = -Math.PI / 2; r.position.set(0, 0.08, z); r.receiveShadow = true; scene.add(r)
  box(150, 0.14, 2.6, 0xd8d2c4, 0, 0.07, z - 4.8).castShadow = false
  box(150, 0.14, 2.6, 0xd8d2c4, 0, 0.07, z + 4.8).castShadow = false
}
function roadV(x: number) {
  const r = new THREE.Mesh(new THREE.PlaneGeometry(7, 110), new THREE.MeshLambertMaterial({ map: ROAD_TEX }))
  r.rotation.x = -Math.PI / 2; r.rotation.z = Math.PI / 2; r.position.set(x, 0.08, 0); r.receiveShadow = true; scene.add(r)
  box(2.6, 0.14, 110, 0xd8d2c4, x - 4.8, 0.07, 0).castShadow = false
  box(2.6, 0.14, 110, 0xd8d2c4, x + 4.8, 0.07, 0).castShadow = false
}
for (const z of [-28, -8, 12, 32]) roadH(z)
for (const x of [-52, -28, -4, 20, 44]) roadV(x)
// Zebra crossings near the plaza
for (const [x, z] of [[-4, -8], [20, 12]] as const) {
  const zb = new THREE.Mesh(new THREE.PlaneGeometry(5, 7), new THREE.MeshLambertMaterial({ map: zebraTexture() }))
  zb.rotation.x = -Math.PI / 2; zb.position.set(x, 0.1, z); scene.add(zb)
}
// Centre plaza — warm paving circle
const plaza = new THREE.Mesh(new THREE.CircleGeometry(10, 28), mat(0xd9c49a))
plaza.rotation.x = -Math.PI / 2; plaza.position.set(0, 0.09, 2); plaza.receiveShadow = true; scene.add(plaza)

type POI = { id: string; name: string; x: number; z: number; color: number; sign: string; signBg: string; h: number }
const POIS: POI[] = [
  { id: 'home', name: 'Your Home', x: -40, z: 22, color: 0xe67e22, sign: '🏠 HOME', signBg: '#e67e22', h: 7 },
  { id: 'cafe', name: 'Amala Shitta Café', x: 32, z: -18, color: 0xc0392b, sign: '☕ CAFÉ', signBg: '#c0392b', h: 6 },
  { id: 'market', name: 'Lekki Market', x: -40, z: -18, color: 0x27ae60, sign: '🧺 MARKET', signBg: '#27ae60', h: 5 },
  { id: 'academy', name: 'Skill Academy', x: -40, z: 2, color: 0x8e44ad, sign: '🎓 ACADEMY', signBg: '#8e44ad', h: 9 },
  { id: 'clinic', name: 'Community Clinic', x: 32, z: 2, color: 0x2980b9, sign: '🏥 CLINIC', signBg: '#2980b9', h: 7 },
  { id: 'shop', name: 'Everyday Shop', x: 8, z: -38, color: 0xd35400, sign: '🛒 SHOP', signBg: '#d35400', h: 6 },
  { id: 'park', name: 'Freedom Park', x: 32, z: 22, color: 0x229954, sign: '🌳 PARK', signBg: '#229954', h: 2 },
  { id: 'bus', name: 'Bus Stop — Lekki', x: 0, z: -4, color: 0xf1c40f, sign: '🚌 BUS STOP', signBg: '#b7950b', h: 3 },
]
const colliders: { x: number; z: number; hw: number; hd: number }[] = []
const beacons = new Map<string, THREE.Mesh>()

function windowRow(g: THREE.Group, y: number, skipCentre: boolean) {
  for (const wx of [-3.6, 0, 3.6]) {
    if (skipCentre && wx === 0) continue
    const frame = box(2.1, 1.5, 0.18, 0x2c3e50, wx, y, 5.02, g); frame.castShadow = false
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.25), windowGlass)
    glass.position.set(wx, y, 5.13); g.add(glass)
  }
}
function buildPOI(p: POI) {
  if (p.id === 'park' || p.id === 'bus') return
  const g = new THREE.Group(); g.position.set(p.x, 0, p.z); scene.add(g)
  box(12, p.h, 10, p.color, 0, p.h / 2, 0, g)
  // Upper storey, set back — gives the 2-storey street look from the doc
  if (p.h >= 6) {
    box(10, 2.4, 8, shade(p.color, -22), 0, p.h + 1.2, -0.5, g)
    box(10.6, 0.35, 8.6, 0x2c3e50, 0, p.h + 2.55, -0.5, g)
    windowRow(g, p.h + 1.2, false)
  } else {
    box(12.5, 0.35, 10.5, 0x2c3e50, 0, p.h + 0.15, 0, g)
  }
  // Ground floor: door + steps + shopfront glass
  box(1.8, 2.8, 0.25, 0x2c3e50, 0, 1.4, 5.05, g).castShadow = false
  box(2.6, 0.25, 1.2, 0xd8d2c4, 0, 0.12, 5.6, g).castShadow = false
  for (const sx of [-4.4, 4.4]) {
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.2), windowGlass)
    glass.position.set(sx, 1.6, 5.06); g.add(glass)
    box(3.5, 0.18, 0.18, 0x2c3e50, sx, 2.8, 5.05, g).castShadow = false
  }
  // Windows on the floors above the shopfront
  const floors = Math.max(1, Math.floor((p.h - 1) / 3))
  for (let f = 1; f < floors; f++) windowRow(g, 2.2 + f * 3, false)
  // Side windows
  for (const s of [-1, 1]) for (const wy of [2.4, 5.2]) {
    if (wy > p.h - 0.8) continue
    const frame = box(0.18, 1.5, 2.1, 0x2c3e50, s * 6.02, wy, 0, g); frame.castShadow = false
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.25), windowGlass)
    glass.position.set(s * 6.13, wy, 0); glass.rotation.y = s * Math.PI / 2; g.add(glass)
  }
  // Striped awning over the shopfront, like the doc's street
  const awn = new THREE.Mesh(boxGeo(11, 0.18, 2.6), new THREE.MeshLambertMaterial({ map: stripedTexture('#' + p.color.toString(16).padStart(6, '0')) }))
  awn.position.set(0, 3.5, 6.1); awn.rotation.x = -0.28; awn.castShadow = true; g.add(awn)
  // Balcony on taller buildings
  if (p.h >= 7) {
    box(7, 0.25, 1.8, 0xd8d2c4, 0, 4.4, 5.9, g).castShadow = false
    for (let i = -3; i <= 3; i++) box(0.12, 1, 0.12, 0x2c3e50, i, 5, 6.7, g).castShadow = false
    box(7, 0.12, 0.12, 0x2c3e50, 0, 5.5, 6.7, g).castShadow = false
  }
  const signY = p.h >= 6 ? p.h + 4 : p.h + 1.4
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.2), new THREE.MeshBasicMaterial({ map: signTexture(p.sign, p.signBg) }))
  sign.position.set(0, signY, 5.1); g.add(sign)
  colliders.push({ x: p.x, z: p.z, hw: 6.5, hd: 5.5 })
}
for (const p of POIS) {
  buildPOI(p)
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.2, 3, 24), new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }))
  ring.rotation.x = -Math.PI / 2; ring.position.set(p.x, 0.12, p.z + (p.id === 'park' || p.id === 'bus' ? 0 : 8)); scene.add(ring)
  beacons.set(p.id, ring)
}
// Extra decorative buildings — same 2-storey treatment, varied colours
const DECOR: [number, number, number][] = [[-16, -38, 0x2e86c1], [32, -38, 0x1abc9c], [-16, 22, 0xa569bd], [8, 22, 0x5d6d7e], [56, 2, 0xca6f1e], [-64, -38, 0x48c9b0], [56, -38, 0xaf7ac5], [-64, 22, 0x5499c7]]
for (const [x, z, c] of DECOR) {
  const h = 5 + Math.random() * 4
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g)
  box(11, h, 9, c, 0, h / 2, 0, g)
  box(9, 2.2, 7.5, shade(c, -22), 0, h + 1.1, -0.4, g)
  box(9.6, 0.3, 8.1, 0x2c3e50, 0, h + 2.35, -0.4, g)
  for (const wy of [2.2, 5.0]) {
    if (wy > h - 0.6) continue
    for (const wx of [-3.4, 0, 3.4]) {
      box(2, 1.4, 0.18, 0x2c3e50, wx, wy, 4.55, g).castShadow = false
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.15), windowGlass)
      glass.position.set(wx, wy, 4.66); g.add(glass)
    }
  }
  box(1.8, 2.6, 0.25, 0x2c3e50, 0, 1.3, 4.55, g).castShadow = false
  colliders.push({ x, z, hw: 6, hd: 5 })
}

// ---------- Trees, lamps, benches, planters, cars ----------
const TREE_GREENS = [0x2e8b57, 0x27ae60, 0x1e8449, 0x58a05c]
function tree(x: number, z: number, s = 1) {
  const t = new THREE.Group()
  const trunk = new THREE.Mesh(cylGeo(0.22, 0.34, 2.4), mat(0x6e4b2a)); trunk.position.y = 1.2; trunk.castShadow = true; t.add(trunk)
  const c1 = TREE_GREENS[Math.floor(Math.random() * TREE_GREENS.length)]
  const c2 = TREE_GREENS[Math.floor(Math.random() * TREE_GREENS.length)]
  const top1 = new THREE.Mesh(icoGeo(1.9), mat(c1)); top1.position.y = 3.6; top1.castShadow = true; t.add(top1)
  const top2 = new THREE.Mesh(icoGeo(1.3), mat(c2)); top2.position.set(1.1, 2.9, 0.4); top2.castShadow = true; t.add(top2)
  const top3 = new THREE.Mesh(icoGeo(1.1), mat(c1)); top3.position.set(-1, 3.1, -0.5); top3.castShadow = true; t.add(top3)
  t.position.set(x, 0, z); t.scale.setScalar(s); scene.add(t)
}
function palm(x: number, z: number) {
  const t = new THREE.Group()
  const trunk = new THREE.Mesh(cylGeo(0.22, 0.32, 4.5), mat(0x8a6d3b)); trunk.position.y = 2.25; trunk.rotation.z = 0.12; trunk.castShadow = true; t.add(trunk)
  for (let i = 0; i < 5; i++) {
    const frond = new THREE.Mesh(sphGeo(1.5, 8, 6), mat(0x27ae60))
    frond.scale.set(1.4, 0.28, 0.55); frond.position.y = 4.6
    frond.rotation.y = (i / 5) * Math.PI * 2; frond.position.x = Math.cos((i / 5) * Math.PI * 2) * 0.9; frond.position.z = Math.sin((i / 5) * Math.PI * 2) * 0.9
    frond.castShadow = true; t.add(frond)
  }
  t.position.set(x, 0, z); scene.add(t)
}
for (const [x, z] of [[-10, -14], [10, -14], [-10, 18], [10, 18], [26, 18], [38, 18], [-46, 30], [26, 30], [40, -24], [-46, -24], [52, 22], [-58, 2], [-58, -14], [52, -24], [-20, 36], [20, 36]] as const) tree(x, z, 0.9 + Math.random() * 0.4)
for (const [x, z] of [[-30, 41], [-10, 42], [12, 41], [34, 42], [52, 41]] as const) palm(x, z)
function bench(x: number, z: number, rot = 0) {
  const g = new THREE.Group()
  box(2.2, 0.14, 0.6, 0x8a6d3b, 0, 0.55, 0, g)
  box(2.2, 0.7, 0.12, 0x8a6d3b, 0, 0.95, -0.28, g)
  box(0.12, 0.55, 0.5, 0x2c3e50, -0.9, 0.28, 0, g)
  box(0.12, 0.55, 0.5, 0x2c3e50, 0.9, 0.28, 0, g)
  g.position.set(x, 0, z); g.rotation.y = rot; scene.add(g)
}
bench(28, 18, 0.2); bench(36, 26, -0.4); bench(-6, 6, 0); bench(6, -2, Math.PI)
function planter(x: number, z: number) {
  box(1.3, 0.6, 1.3, 0xc0392b, x, 0.3, z)
  const bush = new THREE.Mesh(icoGeo(0.75), mat(0x27ae60)); bush.position.set(x, 0.95, z); bush.castShadow = true; scene.add(bush)
  const fl = new THREE.Mesh(sphGeo(0.22, 8, 6), mat(0xe74c3c)); fl.position.set(x + 0.3, 1.35, z + 0.2); scene.add(fl)
}
for (const [x, z] of [[-8, -12], [14, -12], [-8, 16], [14, 16], [-34, 8], [26, 8]] as const) planter(x, z)
// Street lamps — warm bulbs that actually light the street at night
for (const [x, z] of [[-8, -24], [16, -24], [-8, 8], [16, 8], [-8, 28], [16, 28]] as const) {
  const pole = new THREE.Mesh(cylGeo(0.12, 0.12, 5), mat(0x2c3e50)); pole.position.set(x, 2.5, z); scene.add(pole)
  const arm = new THREE.Mesh(cylGeo(0.08, 0.08, 1.2), mat(0x2c3e50)); arm.rotation.z = Math.PI / 2; arm.position.set(x + 0.5, 4.9, z); scene.add(arm)
  const bulb = new THREE.Mesh(sphGeo(0.38, 10, 8), lampBulbMat); bulb.position.set(x + 1, 4.8, z); scene.add(bulb)
  const pl = new THREE.PointLight(0xffd97a, 0, 20); pl.position.set(x + 1, 4.8, z); scene.add(pl); lampLights.push(pl)
}
// Market stalls with striped canopies
for (let i = 0; i < 4; i++) {
  const sx = -46 + i * 4.5
  const canopy = new THREE.Mesh(boxGeo(3.4, 0.25, 2.6), new THREE.MeshLambertMaterial({ map: stripedTexture(i % 2 ? '#27ae60' : '#e74c3c') }))
  canopy.position.set(sx, 2.4, -14); canopy.rotation.x = 0.12; canopy.castShadow = true; scene.add(canopy)
  box(3, 0.9, 2, 0x8a6d3b, sx, 0.45, -14)
  box(0.15, 2.4, 0.15, 0x7f8c8d, sx - 1.5, 1.2, -15.1)
  box(0.15, 2.4, 0.15, 0x7f8c8d, sx + 1.5, 1.2, -15.1)
  // colourful produce on the counter
  for (let j = 0; j < 3; j++) {
    const fruit = new THREE.Mesh(sphGeo(0.22, 8, 6), mat([0xe74c3c, 0xf39c12, 0x27ae60][j]))
    fruit.position.set(sx - 0.8 + j * 0.8, 1.05, -14); scene.add(fruit)
  }
}
// Cars + danfo — shaped bodies, cabins, wheels, headlights (not boxes on their own)
function makeCar(color: number, x: number, z: number, rot = 0, danfo = false) {
  const g = new THREE.Group()
  box(4.4, danfo ? 1.1 : 0.75, 2.0, color, 0, 0.75, 0, g)
  if (danfo) {
    box(4.0, 0.9, 1.85, 0xf1c40f, 0, 1.7, 0, g)
    box(4.45, 0.28, 2.02, 0x2e86c1, 0, 1.05, 0, g)
    for (const s of [-1, 1]) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.6), new THREE.MeshStandardMaterial({ color: 0x1a2a3a, roughness: 0.2, metalness: 0.4 }))
      win.position.set(0, 1.75, s * 0.94); if (s < 0) win.rotation.y = Math.PI; g.add(win)
    }
  } else {
    box(2.4, 0.65, 1.8, shade(color, -30), -0.2, 1.35, 0, g)
    const win = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.5), new THREE.MeshStandardMaterial({ color: 0x1a2a3a, roughness: 0.2, metalness: 0.4 }))
    win.position.set(-0.2, 1.4, 0.92); g.add(win)
  }
  for (const [wx, wz] of [[-1.4, 0.95], [1.4, 0.95], [-1.4, -0.95], [1.4, -0.95]] as const) {
    const wheel = new THREE.Mesh(cylGeo(0.42, 0.42, 0.3, 12), mat(0x1a1a1a))
    wheel.rotation.x = Math.PI / 2; wheel.position.set(wx, 0.42, wz); wheel.castShadow = true; g.add(wheel)
    const hub = new THREE.Mesh(cylGeo(0.2, 0.2, 0.32, 8), mat(0xbdc3c7))
    hub.rotation.x = Math.PI / 2; hub.position.set(wx, 0.42, wz); g.add(hub)
  }
  for (const s of [-1, 1]) {
    const light = new THREE.Mesh(sphGeo(0.16, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff6c9 }))
    light.position.set(2.22, 0.75, s * 0.6); g.add(light)
  }
  g.position.set(x, 0, z); g.rotation.y = rot; scene.add(g)
  colliders.push({ x, z, hw: 2.6, hd: 1.4 })
  return g
}
makeCar(0xf1c40f, 6, -4, 0, true) // the danfo at the bus stop
makeCar(0x2e86c1, -20, -11.5, 0.05)
makeCar(0xe74c3c, 28, 8.5, -0.04)
makeCar(0xecf0f1, -12, 28.5, 0.02)
makeCar(0x27ae60, 44, -11.5, 0)
// Bus stop shelter
box(4.5, 0.25, 2, 0x2c3e50, 0, 2.6, -6.5)
for (const px of [-2, 2]) box(0.15, 2.6, 0.15, 0x2c3e50, px, 1.3, -6.5)
bench(0, -6.2, 0)
// Freedom Park — flower beds + benches
for (const [x, z] of [[26, 26], [38, 26], [26, 16], [38, 16]] as const) {
  box(2.4, 0.5, 1.2, 0x8a6d3b, x, 0.25, z)
  for (let j = 0; j < 4; j++) {
    const fl = new THREE.Mesh(sphGeo(0.2, 8, 6), mat([0xe74c3c, 0xf39c12, 0x9b59b6, 0xecf0f1][j]))
    fl.position.set(x - 0.8 + j * 0.55, 0.65, z); scene.add(fl)
  }
}

// ---------- Rain, puddles, clouds, stars ----------
const RAIN_N = 900
const rainGeo = new THREE.BufferGeometry()
const rainPos = new Float32Array(RAIN_N * 3)
for (let i = 0; i < RAIN_N; i++) { rainPos[i * 3] = (Math.random() - 0.5) * 120; rainPos[i * 3 + 1] = Math.random() * 40; rainPos[i * 3 + 2] = (Math.random() - 0.5) * 100 }
rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3))
const rain = new THREE.Points(rainGeo, new THREE.PointsMaterial({ color: 0x9fc5e8, size: 0.35, transparent: true, opacity: 0.8 }))
rain.visible = false; scene.add(rain)
// Puddles appear when it rains — wet-street feel from the doc's rain panel
const puddles: THREE.Mesh[] = []
for (const [x, z, r] of [[-20, -8, 2.2], [8, 12, 1.8], [30, -8, 2.5], [-40, 12, 1.6], [0, 32, 2], [20, -28, 1.7]] as const) {
  const p = new THREE.Mesh(new THREE.CircleGeometry(r, 20), new THREE.MeshStandardMaterial({ color: 0x7fb3d5, transparent: true, opacity: 0.55, roughness: 0.05, metalness: 0.5 }))
  p.rotation.x = -Math.PI / 2; p.position.set(x, 0.12, z); p.visible = false; scene.add(p); puddles.push(p)
}
// Drifting low-poly clouds
const clouds: THREE.Group[] = []
for (let i = 0; i < 5; i++) {
  const cl = new THREE.Group()
  const cm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 })
  for (let j = 0; j < 3; j++) {
    const s = new THREE.Mesh(sphGeo(3 + Math.random() * 2, 8, 6), cm)
    s.scale.y = 0.45; s.position.set(j * 3.5 - 3.5, Math.random(), Math.random() * 2); cl.add(s)
  }
  cl.position.set((Math.random() - 0.5) * 140, 36 + Math.random() * 10, (Math.random() - 0.5) * 100)
  scene.add(cl); clouds.push(cl)
}
// Stars — only visible at night
const starGeo = new THREE.BufferGeometry()
const starPos = new Float32Array(350 * 3)
for (let i = 0; i < 350; i++) {
  const a = Math.random() * Math.PI * 2, e = Math.random() * Math.PI * 0.45 + 0.08
  starPos[i * 3] = Math.cos(a) * Math.cos(e) * 220
  starPos[i * 3 + 1] = Math.sin(e) * 220
  starPos[i * 3 + 2] = Math.sin(a) * Math.cos(e) * 220
}
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3))
const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.9 }))
stars.visible = false; scene.add(stars)
// Delivery / task beacons
const taskBeacons: THREE.Mesh[] = []
function spawnTaskBeacon(x: number, z: number, color = 0x10b981): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 3.2, 16, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, side: THREE.DoubleSide }))
  m.position.set(x, 1.6, z); scene.add(m); taskBeacons.push(m); return m
}
function clearTaskBeacons() { for (const m of taskBeacons) scene.remove(m); taskBeacons.length = 0 }

// ---------- Avatars — properly proportioned low-poly people, not boxes ----------
// Height ~1.8m: legs 0.85, torso 0.65, head ~0.42. Limbs pivot at hip/shoulder
// so walking swings them; the torso breathes when idle.
type HairStyle = 'short' | 'bun' | 'dreads' | 'afro' | 'cap'
function makePerson(skin: string, hair: string, shirt: string, pants = '#1f2937', hairStyle: HairStyle = 'short'): THREE.Group {
  const g = new THREE.Group()
  const sk = mat(new THREE.Color(skin).getHex()), hr = mat(new THREE.Color(hair).getHex())
  const sh = mat(new THREE.Color(shirt).getHex()), pa = mat(new THREE.Color(pants).getHex())
  const dark = mat(0x1a1a1a)
  // Legs — pivoted groups at the hip
  const mkLeg = (sx: number) => {
    const hip = new THREE.Group(); hip.position.set(sx * 0.11, 0.85, 0)
    const leg = new THREE.Mesh(cylGeo(0.085, 0.065, 0.78, 8), pa); leg.position.y = -0.4; leg.castShadow = true; hip.add(leg)
    const shoe = new THREE.Mesh(boxGeo(0.17, 0.09, 0.3), dark); shoe.position.set(0, -0.8, 0.05); shoe.castShadow = true; hip.add(shoe)
    g.add(hip); return hip
  }
  const legL = mkLeg(-1), legR = mkLeg(1)
  // Torso — tapered, shirt-coloured, with a collar
  const torso = new THREE.Group(); torso.position.y = 0.85; g.add(torso)
  const chest = new THREE.Mesh(cylGeo(0.19, 0.24, 0.62, 10), sh); chest.position.y = 0.33; chest.castShadow = true; torso.add(chest)
  const collar = new THREE.Mesh(cylGeo(0.13, 0.15, 0.1, 10), sh); collar.position.y = 0.66; torso.add(collar)
  // Arms — pivoted groups at the shoulder
  const mkArm = (sx: number) => {
    const sh2 = new THREE.Group(); sh2.position.set(sx * 0.27, 1.42, 0)
    const arm = new THREE.Mesh(cylGeo(0.055, 0.05, 0.6, 8), sh); arm.position.y = -0.3; arm.castShadow = true; sh2.add(arm)
    const hand = new THREE.Mesh(sphGeo(0.07, 8, 6), sk); hand.position.y = -0.63; sh2.add(hand)
    g.add(sh2); return sh2
  }
  const armL = mkArm(-1), armR = mkArm(1)
  // Neck + head with a face
  const neck = new THREE.Mesh(cylGeo(0.07, 0.08, 0.12, 8), sk); neck.position.y = 1.52; g.add(neck)
  const headG = new THREE.Group(); headG.position.y = 1.68; g.add(headG)
  const head = new THREE.Mesh(sphGeo(0.21, 14, 12), sk); head.scale.set(1, 1.08, 0.95); head.castShadow = true; headG.add(head)
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(sphGeo(0.028, 8, 6), dark); eye.position.set(s * 0.07, 0.02, 0.19); headG.add(eye)
    const brow = new THREE.Mesh(boxGeo(0.07, 0.015, 0.02), hr); brow.position.set(s * 0.07, 0.09, 0.195); headG.add(brow)
    const ear = new THREE.Mesh(sphGeo(0.045, 8, 6), sk); ear.position.set(s * 0.2, 0, 0); headG.add(ear)
  }
  const nose = new THREE.Mesh(boxGeo(0.04, 0.07, 0.05), sk); nose.position.set(0, -0.04, 0.2); headG.add(nose)
  const mouth = new THREE.Mesh(boxGeo(0.08, 0.014, 0.015), dark); mouth.position.set(0, -0.11, 0.195); headG.add(mouth)
  // Hair — style changes the silhouette
  const hairMat = hr
  if (hairStyle === 'afro') {
    const afro = new THREE.Mesh(sphGeo(0.26, 12, 10), hairMat); afro.position.y = 0.08; afro.scale.y = 0.9; afro.castShadow = true; headG.add(afro)
  } else if (hairStyle === 'dreads') {
    const cap = new THREE.Mesh(sphGeo(0.22, 12, 8, 0, Math.PI * 2, 0, 1.5), hairMat); cap.position.y = 0.02; headG.add(cap)
    for (let i = 0; i < 5; i++) {
      const d = new THREE.Mesh(cylGeo(0.035, 0.03, 0.3, 6), hairMat)
      const a = (i / 5) * Math.PI * 2
      d.position.set(Math.cos(a) * 0.17, -0.08, Math.sin(a) * 0.15 - 0.05); d.rotation.z = Math.cos(a) * 0.25; headG.add(d)
    }
  } else if (hairStyle === 'bun') {
    const cap = new THREE.Mesh(sphGeo(0.22, 12, 8, 0, Math.PI * 2, 0, 1.5), hairMat); cap.position.y = 0.02; headG.add(cap)
    const bun = new THREE.Mesh(sphGeo(0.09, 10, 8), hairMat); bun.position.set(0, 0.22, -0.14); headG.add(bun)
  } else if (hairStyle === 'cap') {
    const cap = new THREE.Mesh(sphGeo(0.22, 12, 8, 0, Math.PI * 2, 0, 1.2), hairMat); cap.position.y = 0.03; headG.add(cap)
    const brim = new THREE.Mesh(boxGeo(0.3, 0.03, 0.2), hairMat); brim.position.set(0, 0.06, 0.26); headG.add(brim)
  } else {
    const cap = new THREE.Mesh(sphGeo(0.22, 12, 8, 0, Math.PI * 2, 0, 1.45), hairMat); cap.position.y = 0.02; headG.add(cap)
  }
  // Umbrella — only shown when it is actually raining
  const umbrella = new THREE.Group()
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.72, 0.35, 10), mat(0xf59e0b)); canopy.position.y = 2.35; umbrella.add(canopy)
  const stick = new THREE.Mesh(cylGeo(0.02, 0.02, 0.9, 6), mat(0x2c3e50)); stick.position.y = 1.95; umbrella.add(stick)
  umbrella.visible = false; g.add(umbrella)
  g.traverse(o => { if (o instanceof THREE.Mesh) o.castShadow = true })
  g.userData = { legL, legR, armL, armR, torso, head: headG, umbrella }
  return g
}
let player = makePerson(S.skin, S.hair, S.shirt)
player.position.set(S.pos.x, 0, S.pos.z)
scene.add(player)
// Name sprite above player
function nameSprite(text: string): THREE.Sprite {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64
  const g = c.getContext('2d')!; g.fillStyle = 'rgba(2,10,20,0.7)'; g.beginPath(); g.roundRect(28, 8, 200, 40, 18); g.fill()
  g.fillStyle = '#fff'; g.font = 'bold 24px system-ui'; g.textAlign = 'center'; g.fillText(text, 128, 36)
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true }))
  s.scale.set(3.2, 0.8, 1); return s
}
const playerTag = nameSprite(S.name || 'You'); playerTag.position.y = 2.35; player.add(playerTag)

// ---------- Simulated neighbours (labelled — NOT real players) ----------
type Neighbour = { name: string; job: string; group: THREE.Group; x: number; z: number; tx: number; tz: number; speed: number; pause: number; line: string }
const NEIGHBOUR_LINES: Record<string, string> = {
  Adaeze: 'Morning! The rain in real Lagos today is serious — I took the bus instead of walking.',
  Tunde: 'I just finished a delivery shift. Rain pay is sweet, but the roads are slow.',
  Chidi: 'I am learning sound mixing at the Academy. Come and hear my mix later!',
  Amara: 'My café shift starts soon. If you are hungry, Amala Shitta is the place.',
  Ibrahim: 'I drive the danfo route. Same faces every morning — that is Lekki life.',
  Ngozi: 'Market prices move with the weather. Buy your tomatoes before the rain.',
  Femi: 'I am saving for a studio apartment. Rent here is fair if you pay on time.',
  Blessing: 'I teach the coding class on Saturdays. Bring your laptop — I mean, your phone.',
}
const neighbours: Neighbour[] = []
const NB_DEFS: [string, string, string, string, string, HairStyle][] = [
  ['Adaeze', 'Café Worker', '#e74c3c', '#2c3e50', '#f39c12', 'bun'],
  ['Tunde', 'Delivery Rider', '#3498db', '#1a1a1a', '#f1c40f', 'short'],
  ['Chidi', 'Music Student', '#9b59b6', '#1a1a1a', '#2ecc71', 'dreads'],
  ['Amara', 'Market Trader', '#e67e22', '#4a235a', '#ecf0f1', 'afro'],
  ['Ibrahim', 'Bus Driver', '#16a085', '#1a1a1a', '#f1c40f', 'cap'],
  ['Ngozi', 'Shop Assistant', '#d63384', '#1a1a1a', '#ffffff', 'bun'],
  ['Femi', 'Cleaner', '#5d6d7e', '#1a1a1a', '#3498db', 'short'],
  ['Blessing', 'Coding Teacher', '#0f766e', '#1a1a1a', '#f39c12', 'afro'],
]
for (const [name, job, shirt, hair, skin, style] of NB_DEFS) {
  const g = makePerson(skin, hair, shirt, '#1f2937', style)
  const x = (Math.random() - 0.5) * 80, z = (Math.random() - 0.5) * 60
  g.position.set(x, 0, z)
  const tag = nameSprite(name); tag.position.y = 2.35; g.add(tag)
  scene.add(g)
  neighbours.push({ name, job, group: g, x, z, tx: x, tz: z, speed: 1.2 + Math.random(), pause: 0, line: NEIGHBOUR_LINES[name] || 'Hello, neighbour!' })
}

// ---------- Weather / day-night on scene ----------
let sceneHour = lagosHour()
let debugHour: number | null = null
function applyWeatherToScene() {
  rain.visible = W.rain
  for (const p of puddles) p.visible = W.rain
  for (const n of neighbours) (n.group.userData.umbrella as THREE.Group).visible = W.rain
  player.userData.umbrella.visible = W.rain
  groundMat.color.setHex(W.rain ? 0x6f9a5e : 0x8fb573)
  scene.fog = new THREE.Fog(W.rain ? 0x8fa3b0 : 0x87ceeb, W.rain ? 55 : 90, W.rain ? 150 : 260)
  if (W.rain) toast(`🌧️ Live weather: it is raining in Lagos right now — delivery pay ×1.5`)
}
function applyTimeOfDay() {
  const h = sceneHour
  const day = h >= 6 && h < 18
  const golden = (h >= 5 && h < 8) || (h >= 17 && h < 19)
  // Sky + light follow the real hour — golden hour at dawn/dusk, deep blue at night
  const sky = !day ? 0x0b1e3a : golden ? 0xf7b267 : 0x87ceeb
  scene.background = new THREE.Color(sky)
  scene.fog = new THREE.Fog(sky, W.rain ? 55 : 90, W.rain ? 150 : 260)
  sun.color.setHex(!day ? 0x8fa8ff : golden ? 0xffb36b : 0xfff3d6)
  sun.intensity = !day ? 0.05 : golden ? 1.1 : 1.7
  moon.intensity = day ? 0 : 0.6
  hemi.intensity = !day ? 0.3 : golden ? 0.75 : 0.95
  hemi.color.setHex(!day ? 0x8fa8ff : golden ? 0xffe0b3 : 0xfff4e0)
  for (const l of lampLights) l.intensity = day ? 0 : 16
  windowGlass.color.setHex(!day ? 0xff9d3c : golden ? 0xffc861 : 0xf5e6b8)
  stars.visible = !day
  const t = ((h - 6) / 12) * Math.PI
  sun.position.set(Math.cos(t) * 60, Math.max(8, Math.sin(t) * 60), 25)
}
applyTimeOfDay()

// ---------- Skill Academy interior (3D) ----------
// A warm studio room, like the doc's Academy image: mixing desk, speakers,
// laptops, plants, big windows. It lives far north of the district so the
// street fog hides it until you walk in.
const interiorGroup = new THREE.Group()
interiorGroup.position.set(0, 0, -120)
interiorGroup.visible = false
scene.add(interiorGroup)
{
  const R = interiorGroup
  box(16, 0.2, 10, 0xb08968, 0, 0.1, 0, R) // wooden floor
  box(16, 5, 0.3, 0xf3e5c8, 0, 2.5, -5, R) // back wall
  box(0.3, 5, 10, 0xf3e5c8, -8, 2.5, 0, R)
  box(0.3, 5, 10, 0xf3e5c8, 8, 2.5, 0, R)
  box(16, 1.1, 0.3, 0xf3e5c8, 0, 0.55, 5, R) // low front wall
  for (const px of [-5.4, 0, 5.4]) box(0.35, 3.9, 0.35, 0xf3e5c8, px, 3, 5, R)
  box(16, 0.35, 0.4, 0x8a6d3b, 0, 4.9, 5, R)
  // Big windows with a golden street glow behind them
  for (const wx of [-2.7, 2.7]) {
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3.6), new THREE.MeshBasicMaterial({ color: 0xf7b267 }))
    glow.position.set(wx, 3, 5.05); glow.rotation.y = Math.PI; R.add(glow)
  }
  const rug = new THREE.Mesh(new THREE.CircleGeometry(2.4, 24), mat(0x0f766e))
  rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.22, 0.5); R.add(rug)
  // Mixing desk with faders, knobs and a glowing screen
  box(5.5, 0.9, 1.7, 0x1f2937, 0, 0.45, -2.5, R)
  box(5.5, 0.15, 1.7, 0x374151, 0, 0.95, -2.5, R)
  for (let i = 0; i < 8; i++) {
    box(0.12, 0.3, 0.5, 0xf59e0b, -2.2 + i * 0.62, 1.1, -2.5, R).castShadow = false
    const knob = new THREE.Mesh(cylGeo(0.09, 0.09, 0.12, 8), mat(0xecf0f1)); knob.position.set(-2.2 + i * 0.62, 1.08, -3.1); R.add(knob)
  }
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.9), new THREE.MeshBasicMaterial({ color: 0x14b8a6 }))
  screen.position.set(0, 1.7, -3.2); screen.rotation.x = -0.25; R.add(screen)
  // Studio speakers
  for (const sx of [-4.2, 4.2]) {
    box(1, 1.5, 0.9, 0x1f2937, sx, 0.75, -3.8, R)
    const cone = new THREE.Mesh(new THREE.CircleGeometry(0.32, 16), mat(0x111827)); cone.position.set(sx, 0.7, -3.34); R.add(cone)
    const cone2 = new THREE.Mesh(new THREE.CircleGeometry(0.16, 16), mat(0x374151)); cone2.position.set(sx, 1.25, -3.34); R.add(cone2)
  }
  // Laptop tables
  for (const tx of [-5.5, 5.5]) {
    box(2.6, 0.12, 1.4, 0x8a6d3b, tx, 0.75, 1.5, R)
    for (const lx of [-0.6, 0.6]) box(0.12, 0.75, 0.12, 0x2c3e50, tx + lx, 0.38, 1.5, R)
    const lap = new THREE.Mesh(boxGeo(0.9, 0.06, 0.6), mat(0x1f2937)); lap.position.set(tx, 0.85, 1.5); R.add(lap)
    const lapScr = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.55), new THREE.MeshBasicMaterial({ color: tx < 0 ? 0x0ea5e9 : 0xf59e0b }))
    lapScr.position.set(tx, 1.15, 1.32); lapScr.rotation.x = -0.3; R.add(lapScr)
  }
  // Sofa with teal cushions, plants, whiteboard, pendant lamps
  box(3.4, 0.5, 1.2, 0x8e44ad, 5.2, 0.45, 3.2, R)
  box(3.4, 0.9, 0.3, 0x8e44ad, 5.2, 0.9, 3.7, R)
  box(1.4, 0.25, 1, 0x14b8a6, 4.6, 0.8, 3.2, R)
  box(1.4, 0.25, 1, 0xf59e0b, 5.9, 0.8, 3.2, R)
  for (const [px, pz] of [[-6.5, 3.5], [6.8, -4], [-7, -3.5]] as const) {
    const pot = new THREE.Mesh(cylGeo(0.35, 0.28, 0.6, 10), mat(0xc0392b)); pot.position.set(px, 0.5, pz); R.add(pot)
    const bush = new THREE.Mesh(icoGeo(0.8), mat(0x27ae60)); bush.position.set(px, 1.2, pz); bush.castShadow = true; R.add(bush)
  }
  const board = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.8), new THREE.MeshBasicMaterial({ color: 0xffffff }))
  board.position.set(-4.5, 2.6, -4.82); R.add(board)
  for (let i = 0; i < 3; i++) box(0.9, 0.2, 0.05, [0x0ea5e9, 0xf59e0b, 0x0f766e][i], -5.4 + i * 1.1, 2.9 - i * 0.4, -4.78, R).castShadow = false
  const roomLight = new THREE.PointLight(0xffd9a0, 22, 22); roomLight.position.set(0, 4.2, 0); R.add(roomLight)
  for (const lx of [-3, 3]) {
    const shadeM = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.5, 10), mat(0xf59e0b)); shadeM.position.set(lx, 4.1, 0); R.add(shadeM)
    const bulb = new THREE.Mesh(sphGeo(0.16, 8, 6), lampBulbMat); bulb.position.set(lx, 3.8, 0); R.add(bulb)
  }
  // People in the room — a teacher standing, students seated at the desk
  const teacher = makePerson('#8d5524', '#1a1a1a', '#f59e0b', '#1f2937', 'short')
  teacher.position.set(-3.2, 0, -1.2); teacher.rotation.y = 0.6; R.add(teacher)
  const seat = (x: number, z: number, rot: number, skin: string, hair: string, shirt: string, style: HairStyle) => {
    const p = makePerson(skin, hair, shirt, '#1f2937', style)
    p.userData.legL.rotation.x = -1.45; p.userData.legR.rotation.x = -1.45
    p.userData.armL.rotation.x = -0.7; p.userData.armR.rotation.x = -0.7
    p.position.set(x, 0.42, z); p.rotation.y = rot; R.add(p)
    box(0.9, 0.12, 0.9, 0x2c3e50, x, 0.36, z + 0.45, R)
    return p
  }
  seat(-1.2, -1.4, Math.PI, '#c68642', '#1a1a1a', '#0f766e', 'dreads')
  seat(1.4, -1.4, Math.PI, '#5c3a21', '#1a1a1a', '#e74c3c', 'bun')
  seat(5.5, 0.6, Math.PI, '#e8b88a', '#6b4226', '#2980b9', 'afro')
}
let interiorView = false
function enterAcademyInterior() {
  interiorView = true
  interiorGroup.visible = true
  player.visible = false
  for (const n of neighbours) n.group.visible = false
  $('panel').classList.add('hidden')
  let b = document.getElementById('interior-exit')
  if (!b) {
    b = document.createElement('button'); b.id = 'interior-exit'; b.className = 'btn'; b.textContent = '← Back to the street'
    b.style.cssText = 'position:fixed;top:70px;left:50%;transform:translateX(-50%);z-index:30'
    b.onclick = exitAcademyInterior; document.body.appendChild(b)
  }
  b.classList.remove('hidden')
  toast('🎓 You are inside the Skill Academy studio — look around, then head back to the street.')
}
function exitAcademyInterior() {
  interiorView = false
  interiorGroup.visible = false
  player.visible = true
  for (const n of neighbours) n.group.visible = true
  document.getElementById('interior-exit')?.classList.add('hidden')
  openTab('academy')
}

// ============================== MOVEMENT & LOOP ==============================
const keys = new Set<string>()
addEventListener('keydown', e => { keys.add(e.key.toLowerCase()); if (e.key.toLowerCase() === 'e') interact() })
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()))
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight) })
const joy = { x: 0, y: 0, active: false }
const joyEl = $('joystick'), stickEl = $('stick')
function joyStart(e: PointerEvent) { joy.active = true; joyEl.setPointerCapture(e.pointerId); joyMove(e) }
function joyMove(e: PointerEvent) {
  if (!joy.active) return
  const r = joyEl.getBoundingClientRect()
  let dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2), dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2)
  const len = Math.hypot(dx, dy); if (len > 1) { dx /= len; dy /= len }
  joy.x = dx; joy.y = dy; stickEl.style.left = `${35 + dx * 30}px`; stickEl.style.top = `${35 + dy * 30}px`
}
function joyEnd() { joy.active = false; joy.x = 0; joy.y = 0; stickEl.style.left = '35px'; stickEl.style.top = '35px' }
joyEl.addEventListener('pointerdown', joyStart); joyEl.addEventListener('pointermove', joyMove); joyEl.addEventListener('pointerup', joyEnd); joyEl.addEventListener('pointercancel', joyEnd)
if ('ontouchstart' in window) joyEl.classList.remove('hidden')

let nearPOI: POI | null = null
let moving = false
let lastPosSave = 0
function collide(x: number, z: number): { x: number; z: number } {
  x = Math.max(-72, Math.min(72, x)); z = Math.max(-48, Math.min(48, z))
  for (const c of colliders) {
    if (Math.abs(x - c.x) < c.hw + 0.6 && Math.abs(z - c.z) < c.hd + 0.6) {
      const dx = x - c.x, dz = z - c.z
      if (Math.abs(dx) / c.hw > Math.abs(dz) / c.hd) x = c.x + Math.sign(dx) * (c.hw + 0.6)
      else z = c.z + Math.sign(dz) * (c.hd + 0.6)
    }
  }
  return { x, z }
}
const clock = new THREE.Clock()
let walkPhase = 0
function animate() {
  requestAnimationFrame(animate)
  const dt = Math.min(clock.getDelta(), 0.25)
  const t = clock.elapsedTime
  if (interiorView) {
    camera.position.set(4.5, 3.1, -113.2); camera.lookAt(-1, 1.0, -122.5)
    renderer.render(scene, camera)
    return
  }
  for (const cl of clouds) { cl.position.x += dt * 0.7; if (cl.position.x > 95) cl.position.x = -95 }
  // movement
  let mx = 0, mz = 0
  if (keys.has('w') || keys.has('arrowup')) mz -= 1
  if (keys.has('s') || keys.has('arrowdown')) mz += 1
  if (keys.has('a') || keys.has('arrowleft')) mx -= 1
  if (keys.has('d') || keys.has('arrowright')) mx += 1
  mx += joy.x; mz += joy.y
  const len = Math.hypot(mx, mz)
  moving = len > 0.1
  if (moving) {
    mx /= Math.max(1, len); mz /= Math.max(1, len)
    const speed = (W.rain ? 5 : 6) * (S.stats.energy < 20 ? 0.7 : 1)
    const p = collide(player.position.x + mx * speed * dt, player.position.z + mz * speed * dt)
    player.position.x = p.x; player.position.z = p.z
    player.rotation.y = Math.atan2(mx, mz)
    walkPhase += dt * 10
    const s = Math.sin(walkPhase) * 0.45
    player.userData.legL.rotation.x = s; player.userData.legR.rotation.x = -s
    player.userData.armL.rotation.x = -s; player.userData.armR.rotation.x = s
    S.pos = { x: player.position.x, z: player.position.z }
    if (t - lastPosSave > 1) { save(); lastPosSave = t }
  } else {
    player.userData.legL.rotation.x *= 0.8; player.userData.legR.rotation.x *= 0.8
    player.userData.armL.rotation.x *= 0.8; player.userData.armR.rotation.x *= 0.8
    player.userData.torso.scale.y = 1 + Math.sin(t * 2) * 0.015
  }
  // neighbours wander (simulated)
  for (const n of neighbours) {
    if (n.pause > 0) { n.pause -= dt; continue }
    const dx = n.tx - n.x, dz = n.tz - n.z, d = Math.hypot(dx, dz)
    if (d < 0.5) {
      if (Math.random() < 0.01) { n.tx = (Math.random() - 0.5) * 80; n.tz = (Math.random() - 0.5) * 55 }
      else if (Math.random() < 0.005) n.pause = 2 + Math.random() * 4
      continue
    }
    n.x += (dx / d) * n.speed * dt; n.z += (dz / d) * n.speed * dt
    n.group.position.x = n.x; n.group.position.z = n.z
    n.group.rotation.y = Math.atan2(dx, dz)
    const s = Math.sin(t * 6 + n.x) * 0.3
    n.group.userData.legL.rotation.x = s; n.group.userData.legR.rotation.x = -s
    n.group.userData.torso.scale.y = 1 + Math.sin(t * 2 + n.x) * 0.015
  }
  // rain fall
  if (rain.visible) {
    const pos = rainGeo.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < RAIN_N; i++) { let y = pos.getY(i) - dt * 28; if (y < 0) y = 40; pos.setY(i, y) }
    pos.needsUpdate = true
  }
  // beacons pulse
  for (const b of beacons.values()) { const s = 1 + Math.sin(t * 3) * 0.08; b.scale.set(s, s, 1) }
  for (const b of taskBeacons) b.rotation.y += dt
  // day/night refresh each minute of play
  const h = debugHour ?? lagosHour()
  if (h !== sceneHour) { sceneHour = h; applyTimeOfDay(); updateHUD() }
  // camera follow
  camera.position.set(player.position.x, 12, player.position.z + 17)
  camera.lookAt(player.position.x, 1.5, player.position.z - 5)
  updateProximity()
  renderer.render(scene, camera)
}
function updateProximity() {
  let best: POI | null = null, bd = 1e9
  for (const p of POIS) {
    const d = Math.hypot(player.position.x - p.x, player.position.z - (p.z + (p.id === 'park' || p.id === 'bus' ? 0 : 8)))
    if (d < 7 && d < bd) { bd = d; best = p }
  }
  if (best !== nearPOI) { nearPOI = best; renderActionBar() }
}
setInterval(updateProximity, 400)
function renderActionBar() {
  const bar = $('action-bar')
  if (!nearPOI) { bar.classList.add('hidden'); return }
  bar.classList.remove('hidden')
  $('action-title').textContent = `📍 ${nearPOI.name}`
  const btns = $('action-buttons'); btns.innerHTML = ''
  const add = (label: string, fn: () => void, cls = 'btn') => { const b = document.createElement('button'); b.className = cls; b.textContent = label; b.onclick = fn; btns.appendChild(b) }
  switch (nearPOI.id) {
    case 'home': add('😴 Sleep', sleepAtHome); add('🚿 Shower', () => { S.stats.hygiene = 100; save(); toast('🚿 Fresh and clean. Hygiene 100%.'); updateHUD() }); add('🏠 My Home', () => openTab('life')); break
    case 'cafe': add('💼 Work — Café Shift', () => startJob('cafe')); add('🍛 Eat here (₦35)', () => buyFood(0)); break
    case 'market': add('💼 Work — Market Trader', () => startJob('market')); add('🛒 Buy food', () => openTab('life')); break
    case 'academy': add('🎓 Enter the Academy', () => openTab('academy')); break
    case 'clinic': add('💼 Work — Clinic Assistant', () => startJob('clinic')); add('🩺 Check-up (₦50)', () => { if (S.coins < 50) return toast('Not enough Echo Coins.'); addCoins(-50, 'Clinic check-up'); S.stats.hygiene = 100; S.stats.mood = Math.min(100, S.stats.mood + 10); save(); toast('🩺 You feel healthy again.'); updateHUD() }); break
    case 'shop': add('💼 Work — Shop Assistant', () => startJob('shop')); add('🛒 Buy food & water', () => openTab('life')); break
    case 'park': add('💼 Work — Cleaner', () => startJob('cleaner')); add('🌳 Rest here', () => { S.stats.mood = Math.min(100, S.stats.mood + 8); S.stats.energy = Math.min(100, S.stats.energy + 5); save(); toast('🌳 A quiet moment in the park. Mood up.'); updateHUD() }); break
    case 'bus': add('💼 Work — Delivery Rider', () => startJob('delivery')); add('🚌 Ride the danfo (₦20)', () => { if (S.coins < 20) return toast('Not enough Echo Coins.'); addCoins(-20, 'Danfo ride'); player.position.set(0, 0, -4); toast('🚌 The danfo drops you at the plaza.'); }); break
  }
}
function interact() { if (nearPOI) { const b = $('action-buttons').querySelector('button') as HTMLButtonElement | null; b?.click() } }
function sleepAtHome() {
  const f = $('fade'); f.classList.remove('hidden')
  setTimeout(() => {
    S.stats.energy = 100; S.stats.hunger = Math.max(10, S.stats.hunger - 15); S.stats.mood = Math.min(100, S.stats.mood + 10)
    S.day += 1; save(); updateHUD(); f.classList.add('hidden')
    toast(`😴 You slept well. Day ${S.day} in Echo Earth. Energy restored.`)
  }, 1400)
}
function buyFood(i: number) {
  const f = FOOD[i]
  if (S.coins < f.price) return toast('Not enough Echo Coins — work a shift first.')
  addCoins(-f.price, f.name)
  if (f.id === 'coffee') { S.stats.energy = Math.min(100, S.stats.energy + 15); S.stats.hunger = Math.min(100, S.stats.hunger + f.hunger) }
  else if (f.id === 'water') { S.stats.hunger = Math.min(100, S.stats.hunger + f.hunger); S.stats.mood = Math.min(100, S.stats.mood + 3) }
  else { S.inv.food += 1; S.stats.hunger = Math.min(100, S.stats.hunger + f.hunger) }
  save(); toast(`${f.name} — hunger up.`)
  updateHUD()
}

// ============================== PANELS & MODAL ==============================
function openModal(title: string, body: HTMLElement | string) {
  $('modal-title').textContent = title
  const b = $('modal-body'); b.innerHTML = ''
  if (typeof body === 'string') b.innerHTML = body; else b.appendChild(body)
  $('modal').classList.remove('hidden')
}
function closeModal() { $('modal').classList.add('hidden'); clearTaskBeacons() }
$('modal-close').onclick = closeModal
$('modal').addEventListener('click', e => { if (e.target === $('modal')) closeModal() })
$('panel-close').onclick = () => $('panel').classList.add('hidden')

let currentTab = 'life'
function openTab(tab: string) {
  currentTab = tab
  document.querySelectorAll('#bottomnav button').forEach(b => b.classList.toggle('active', (b as HTMLElement).dataset.tab === tab))
  const p = $('panel'); p.classList.remove('hidden')
  const body = $('panel-body')
  if (tab === 'life') {
    $('panel-title').textContent = '🏠 My Life'
    const up = HOME_UPGRADE[S.home]
    const rentLeft = Math.max(0, Math.ceil((S.rentDue - Date.now()) / 864e5))
    body.innerHTML = `
      <div class="card"><b>${S.name || 'Resident'}</b> · Level ${S.level} · ${S.job}<br>
      <span class="pill">${RENT[S.home].label}</span> <span class="pill">Day ${S.day} in Echo Earth</span></div>
      <h3>🏠 Home & Rent</h3>
      <div class="row"><span>Current home</span><b>${RENT[S.home].label}</b></div>
      <div class="row"><span>Weekly rent</span><b>🪙 ${RENT[S.home].price}</b></div>
      <div class="row"><span>Rent due in</span><b>${rentLeft} day${rentLeft === 1 ? '' : 's'}</b></div>
      <p>Rent is charged on a real weekly cycle. Missed rent: reminder → 3-day grace → mediation → smaller housing. Never instant homelessness.</p>
      <button class="btn" id="pay-rent">Pay this week's rent — 🪙 ${RENT[S.home].price}</button>
      ${up ? `<button class="btn ghost" id="upgrade-home" style="margin-top:8px">⬆️ Upgrade to ${RENT[up.to].label} — 🪙 ${up.cost}</button>` : `<p>🏆 You live in the best home in this district.</p>`}
      <h3>🎒 Inventory</h3>
      <div class="row"><span>🍛 Food</span><b>${S.inv.food}</b></div>
      <div class="row"><span>☕ Coffee</span><b>${S.inv.coffee}</b></div>
      <div class="row"><span>💧 Water</span><b>${S.inv.water}</b></div>
      <button class="btn ghost" id="eat-food">🍛 Eat food from bag</button>
      <h3>🛒 Buy food & drink</h3>
      <div id="food-list"></div>`
    $('pay-rent')!.onclick = () => {
      if (S.coins < RENT[S.home].price) return toast('Not enough Echo Coins for rent — work a shift first.')
      addCoins(-RENT[S.home].price, 'Weekly rent paid'); S.rentDue = Date.now() + 7 * 864e5; S.rentPaid = true; save(); openTab('life')
      toast('🏠 Rent paid. Your home is safe for another week.')
    }
    if (up) $('upgrade-home')!.onclick = () => {
      if (S.coins < up.cost) return toast('Not enough Echo Coins to upgrade yet.')
      addCoins(-up.cost, `Moved to ${RENT[up.to].label}`); S.home = up.to; S.rentDue = Date.now() + 7 * 864e5; save(); openTab('life')
      toast(`🏠 Welcome to your new home: ${RENT[up.to].label}`)
    }
    $('eat-food')!.onclick = () => {
      if (S.inv.food <= 0) return toast('No food in your bag — buy some at the Market.')
      S.inv.food -= 1; S.stats.hunger = Math.min(100, S.stats.hunger + 30); save(); updateHUD(); openTab('life'); toast('🍛 You ate. Hunger up.')
    }
    const fl = $('food-list')!
    FOOD.forEach((f, i) => {
      const r = el(`<div class="row"><span>${f.name}</span><button class="btn small">Buy 🪙 ${f.price}</button></div>`)
      r.querySelector('button')!.onclick = () => buyFood(i); fl.appendChild(r)
    })
  }
  if (tab === 'jobs') {
    $('panel-title').textContent = '💼 Jobs Board'
    body.innerHTML = `<p>Walk to a workplace in the world, or start a shift here. A shift is active play — typically a few real minutes. Pay = base + tips. <b>Rain in real Lagos pays delivery ×1.5.</b></p><div id="job-list"></div>
    <p style="margin-top:10px">Shifts completed: <b>${S.shiftsDone}</b> · Current job: <b>${S.job}</b></p>`
    const jl = $('job-list')!
    for (const j of JOBS) {
      const r = el(`<div class="card"><b>${j.emoji} ${j.title}</b> — 🪙 ${j.pay} base<br><span style="font-size:13px;color:#475569">${j.desc}</span><br><button class="btn small" style="margin-top:8px">Start shift</button></div>`)
      r.querySelector('button')!.onclick = () => startJob(j.id); jl.appendChild(r)
    }
  }
  if (tab === 'map') {
    $('panel-title').textContent = '🗺️ Lekki District — Live Map'
    body.innerHTML = `<canvas id="minimap" width="380" height="280"></canvas>
      <p>🟢 You · 🔵 Simulated neighbours (labelled — real multiplayer is Phase 1) · 🟡 Places</p>
      <div id="poi-list"></div>`
    drawMinimap()
    const pl = $('poi-list')!
    for (const p of POIS) {
      const r = el(`<div class="row"><span>📍 ${p.name}</span><button class="btn small ghost">Walk here</button></div>`)
      r.querySelector('button')!.onclick = () => { player.position.set(p.x, 0, p.z + 8); $('panel').classList.add('hidden'); toast(`🚶 Walking to ${p.name}…`) }
      pl.appendChild(r)
    }
  }
  if (tab === 'academy') openAcademy()
  if (tab === 'me') {
    $('panel-title').textContent = '👤 My Life Profile'
    body.innerHTML = `
      <div class="card"><b>${S.name || 'Resident'}</b><br>Level ${S.level} · ${S.xp} XP · Day ${S.day}<br>${S.job} · ${RENT[S.home].label}</div>
      <h3>🎓 Skills</h3>
      ${(['mixing', 'coding', 'design'] as const).map(k => `<div class="row"><span>${k === 'mixing' ? '🎚️ Sound Mixing' : k === 'coding' ? '💻 Coding' : '🎨 Design'}</span><b>${S.skills[k]} / 100</b></div>`).join('')}
      <h3>🏅 Certificates</h3>
      <p>${S.certs.length ? S.certs.map(c => `<span class="pill">${c}</span>`).join(' ') : 'No certificates yet — visit the Academy.'}</p>
      <h3>👥 Neighbours <span class="pill sim">SIMULATED</span></h3>
      <p>These are AI neighbours who keep the prototype world alive. They are <b>not</b> real players — real multiplayer arrives in Phase 1.</p>
      <div id="nb-list"></div>
      <button class="btn warn" id="reset-life" style="margin-top:12px">Reset my life (start again)</button>`
    const nl = $('nb-list')!
    for (const n of neighbours) {
      const r = el(`<div class="row"><span><b>${n.name}</b> — ${n.job}</span><button class="btn small ghost">Talk</button></div>`)
      r.querySelector('button')!.onclick = () => { S.stats.social = Math.min(100, S.stats.social + 6); save(); updateHUD(); toast(`💬 ${n.name}: “${n.line}”`) }
      nl.appendChild(r)
    }
    $('reset-life')!.onclick = () => { if (confirm('Start a brand-new life? This erases your save.')) { localStorage.removeItem(SAVE_KEY); location.reload() } }
  }
}
document.querySelectorAll('#bottomnav button').forEach(b => (b as HTMLElement).onclick = () => openTab((b as HTMLElement).dataset.tab!))
$('btn-about').onclick = () => openModal('About this build — what is real, what is simulated', `
  <p><b>Echo Earth — Phase 0 prototype.</b> Prototype city: <b>Lekki District, Lagos, Nigeria</b>.</p>
  <p><span class="pill live">REAL</span> Live Lagos weather from Open-Meteo, real Lagos time and day/night, your saved life (localStorage), the Sound Mixing Studio (real WebAudio mixing + WAV export), and the coding/design lessons.</p>
  <p><span class="pill sim">SIMULATED</span> The neighbours walking around are AI — clearly labelled in the Me tab. They are not real people. Real multiplayer, real chat and a server economy arrive in Phase 1.</p>
  <p>Echo Coins have <b>no real-money value and cannot be cashed out</b>. No AI model is used in this prototype — that is a Phase 1 upgrade for tutors and smart NPCs.</p>
  <p>Map data: OpenStreetMap-inspired street layout (stylised, not a 1:1 copy). Weather: Open-Meteo.</p>`)

function drawMinimap() {
  const c = document.getElementById('minimap') as HTMLCanvasElement | null
  if (!c) return
  const g = c.getContext('2d')!
  g.fillStyle = '#86b364'; g.fillRect(0, 0, 380, 280)
  g.fillStyle = '#2e86c1'; g.fillRect(0, 250, 380, 30) // lagoon
  g.fillStyle = '#3a3f4a'
  for (const z of [-28, -8, 12, 32]) g.fillRect(0, 140 + z * 2, 380, 8)
  for (const x of [-52, -28, -4, 20, 44]) g.fillRect(190 + x * 2.4, 0, 8, 280)
  const px = (x: number) => 190 + x * 2.4, pz = (z: number) => 140 + z * 2
  for (const p of POIS) { g.fillStyle = '#f59e0b'; g.beginPath(); g.arc(px(p.x), pz(p.z), 6, 0, 7); g.fill(); g.fillStyle = '#0f172a'; g.font = '9px system-ui'; g.fillText(p.name.split(' ')[0], px(p.x) + 8, pz(p.z) + 3) }
  for (const n of neighbours) { g.fillStyle = '#2563eb'; g.beginPath(); g.arc(px(n.x), pz(n.z), 3.5, 0, 7); g.fill() }
  g.fillStyle = '#16a34a'; g.beginPath(); g.arc(px(player.position.x), pz(player.position.z), 6, 0, 7); g.fill()
  g.strokeStyle = '#16a34a'; g.lineWidth = 2; g.beginPath(); g.arc(px(player.position.x), pz(player.position.z), 9, 0, 7); g.stroke()
}
setInterval(() => { if (currentTab === 'map') drawMinimap() }, 1500)

// ============================== JOBS ==============================
type Job = { id: string; title: string; emoji: string; pay: number; desc: string }
const JOBS: Job[] = [
  { id: 'cafe', title: 'Café Worker', emoji: '☕', pay: 150, desc: 'Serve customers at Amala Shitta Café. Fast hands, happy customers, good tips.' },
  { id: 'market', title: 'Market Trader', emoji: '🧺', pay: 180, desc: 'Buy low, sell high at Lekki Market. Prices move — watch them.' },
  { id: 'delivery', title: 'Delivery Rider', emoji: '🛵', pay: 200, desc: 'Deliver parcels across the district. Rain in real Lagos pays ×1.5.' },
  { id: 'cleaner', title: 'Cleaner', emoji: '🧹', pay: 110, desc: 'Keep Freedom Park spotless. Click the litter to clear it.' },
  { id: 'shop', title: 'Shop Assistant', emoji: '🛒', pay: 130, desc: 'Stock the shelves at Everyday Shop — right item, right shelf.' },
  { id: 'clinic', title: 'Clinic Assistant', emoji: '🏥', pay: 140, desc: 'Triage patients at the Community Clinic. Right care, right patient.' },
]
function jobStartCost() { S.stats.energy = Math.max(0, S.stats.energy - 12); S.stats.hunger = Math.max(0, S.stats.hunger - 8); save(); updateHUD() }
function jobDone(pay: number, title: string) {
  S.shiftsDone += 1; S.job = title
  addCoins(pay, `${title} shift complete`); addXP(12); jobStartCost(); closeModal(); openTab('jobs')
  toast(`✅ Shift complete! You earned 🪙 ${pay} as a ${title}.`)
}
function startJob(id: string) {
  if (S.stats.energy < 15) { toast('😴 Too tired to work — go home and sleep first.'); return }
  if (id === 'cafe') {
    const menu = ['🍛 Jollof Rice', '🥘 Amala + Ewedu', '🍲 Pepper Soup', '🥤 Chapman', '☕ Coffee', '🥪 Shawarma']
    let served = 0, tips = 0
    const wrap = el('<div></div>')
    const render = () => {
      if (served >= 5) return jobDone(150 + tips, 'Café Worker')
      const order = [menu[Math.floor(Math.random() * menu.length)], menu[Math.floor(Math.random() * menu.length)]]
      wrap.innerHTML = `<p>🧑‍🍳 <b>Customer ${served + 1} of 5</b> orders:</p><h3 style="color:#0f766e">${order.join(' + ')}</h3>
        <p>Tap the two dishes they asked for. Wrong dish: no tip.</p><div class="progress"><i style="width:${served / 5 * 100}%"></i></div><div id="dish-btns"></div>`
      const db = wrap.querySelector('#dish-btns')!
      const shuffled = [...menu].sort(() => Math.random() - 0.5)
      for (const d of shuffled) {
        const b = el(`<button class="taskbtn">${d}</button>`)
        b.onclick = () => {
          if (order.includes(d)) { (b as HTMLButtonElement).classList.add('correct'); tips += 8; order.splice(order.indexOf(d), 1); if (order.length === 0) { served++; setTimeout(render, 350) } else toast(`✅ ${d} — one more…`) }
          else { (b as HTMLButtonElement).classList.add('wrong'); toast('❌ Wrong dish — no tip for this one.') }
        }
        db.appendChild(b)
      }
    }
    render(); openModal('☕ Café Worker — Amala Shitta Café', wrap)
  }
  if (id === 'market') {
    let cash = 100, stock = 0, price = 42, t = 45
    const wrap = el('<div></div>')
    const render = () => {
      wrap.innerHTML = `<p>🧺 You start with 🪙 100 trading cash. Ankara fabric is <b>🪙 ${price}</b> per roll. Buy low, sell high before time runs out!</p>
        <div class="row"><span>Cash</span><b>🪙 ${cash}</b></div><div class="row"><span>Stock</span><b>${stock} rolls</b></div>
        <div class="row"><span>Time left</span><b>${t}s</b></div><div class="progress"><i style="width:${t / 45 * 100}%"></i></div>
        <button class="btn" id="m-buy">Buy 1 roll (🪙 ${price})</button> <button class="btn ghost" id="m-sell">Sell 1 roll (🪙 ${price})</button>`
      wrap.querySelector('#m-buy')!.onclick = () => { if (cash >= price) { cash -= price; stock++ } else toast('Not enough trading cash.'); render() }
      wrap.querySelector('#m-sell')!.onclick = () => { if (stock > 0) { cash += price; stock-- } else toast('Nothing to sell.'); render() }
    }
    render(); openModal('🧺 Market Trader — Lekki Market', wrap)
    const iv = setInterval(() => {
      t--; price = Math.max(18, Math.min(85, price + Math.round((Math.random() - 0.48) * 12)))
      if (t <= 0 || $('modal').classList.contains('hidden')) {
        clearInterval(iv)
        if (t <= 0) { const total = cash + stock * price; const profit = Math.max(0, total - 100); jobDone(120 + profit, 'Market Trader') }
        return
      }
      if ($('modal-title').textContent?.includes('Market Trader')) render()
    }, 1000)
  }
  if (id === 'delivery') {
    const spots = [POIS[1], POIS[2], POIS[4], POIS[5], POIS[6]].sort(() => Math.random() - 0.5).slice(0, 3)
    let idx = 0, left = 150
    const wrap = el('<div></div>')
    const render = () => {
      wrap.innerHTML = `<p>🛵 Deliver the parcel to <b>${spots[idx].name}</b> — follow the green beacon in the world. Walk there (close the panel with ✕ and walk, or use Map → Walk here).</p>
        <div class="row"><span>Deliveries</span><b>${idx} / 3</b></div><div class="row"><span>Time left</span><b>${left}s</b></div>
        <div class="progress"><i style="width:${idx / 3 * 100}%"></i></div><p>Close this panel and walk to the beacon. When you arrive, the delivery completes automatically.</p>`
    }
    clearTaskBeacons(); spawnTaskBeacon(spots[0].x, spots[0].z + 8)
    render(); openModal('🛵 Delivery Rider', wrap)
    const iv = setInterval(() => {
      left--
      if ($('modal').classList.contains('hidden') && idx >= 3) { clearInterval(iv); return }
      if (left <= 0) { clearInterval(iv); clearTaskBeacons(); closeModal(); toast('⏰ Delivery shift timed out. You kept the parcels you delivered.'); return }
      const s = spots[idx]
      if (s && Math.hypot(player.position.x - s.x, player.position.z - (s.z + 8)) < 5) {
        idx++; clearTaskBeacons()
        if (idx >= 3) { clearInterval(iv); const pay = Math.round(200 * (W.rain ? 1.5 : 1)); jobDone(pay, 'Delivery Rider'); if (W.rain) toast('🌧️ Rain bonus applied: delivery pay ×1.5!') }
        else { spawnTaskBeacon(spots[idx].x, spots[idx].z + 8); toast(`📦 Delivered! Next: ${spots[idx].name}`); render() }
      } else if ($('modal-title').textContent?.includes('Delivery Rider')) render()
    }, 1000)
  }
  if (id === 'cleaner') {
    let left = 6
    const wrap = el('<div></div>')
    const render = () => {
      wrap.innerHTML = `<p>🧹 Freedom Park has <b>${left} pieces of litter</b> left. Walk to the glowing beacons in the park and press <b>Clean</b> when you are close — or tap a beacon here.</p>
      <div class="progress"><i style="width:${(6 - left) / 6 * 100}%"></i></div><div id="lit-list"></div>`
      const ll = wrap.querySelector('#lit-list')!
      document.querySelectorAll('.litter-btn').forEach(b => b.remove())
      for (let i = 0; i < left; i++) {
        const b = el(`<button class="taskbtn litter-btn">🗑️ Clean litter pile #${i + 1} (walk to the park beacon)</button>`)
        b.onclick = () => { left--; if (left <= 0) jobDone(110, 'Cleaner'); else { toast('🧹 Cleaned! Keep going.'); render() } }
        ll.appendChild(b)
      }
    }
    clearTaskBeacons()
    for (let i = 0; i < 6; i++) spawnTaskBeacon(24 + Math.random() * 16, 16 + Math.random() * 12, 0xf59e0b)
    render(); openModal('🧹 Cleaner — Freedom Park', wrap)
  }
  if (id === 'shop') {
    const items = ['🥛 Milk', '🍞 Bread', '🧴 Soap', '🥚 Eggs', '🍚 Rice', '🧃 Juice', '🍪 Biscuits', '🧻 Tissue']
    const need = [...items].sort(() => Math.random() - 0.5).slice(0, 4)
    let done = 0
    const wrap = el('<div></div>')
    const render = () => {
      wrap.innerHTML = `<p>🛒 Stock these <b>4 items</b> on the right shelf. Tap each one:</p><h3 style="color:#0f766e">${need.join(' · ')}</h3>
        <div class="progress"><i style="width:${done / 4 * 100}%"></i></div><div id="shelf"></div>`
      const sh = wrap.querySelector('#shelf')!
      for (const it of [...items].sort(() => Math.random() - 0.5)) {
        const b = el(`<button class="taskbtn">${it}</button>`)
        b.onclick = () => {
          if (need.includes(it)) { (b as HTMLButtonElement).classList.add('correct'); need.splice(need.indexOf(it), 1); done++; if (done >= 4) return jobDone(130, 'Shop Assistant'); setTimeout(render, 300) }
          else { (b as HTMLButtonElement).classList.add('wrong'); toast('❌ That shelf is for something else.') }
        }
        sh.appendChild(b)
      }
    }
    render(); openModal('🛒 Shop Assistant — Everyday Shop', wrap)
  }
  if (id === 'clinic') {
    const cases = [
      { s: '🤒 Fever + headache', opts: ['Paracetamol + rest', 'Antibiotics at once', 'Send home, no care'], ok: 0 },
      { s: '🤕 Cut on the arm', opts: ['Clean + bandage it', 'Ignore it', 'Give cough syrup'], ok: 0 },
      { s: '😮‍💨 Cough for 2 weeks', opts: ['Refer to the doctor', 'Give sweets', 'Tell them to run'], ok: 0 },
    ]
    let i = 0, correct = 0
    const wrap = el('<div></div>')
    const render = () => {
      if (i >= cases.length) return jobDone(110 + correct * 15, 'Clinic Assistant')
      const c = cases[i]
      wrap.innerHTML = `<p>🏥 <b>Patient ${i + 1} of 3</b> — ${c.s}</p><p>What is the right care?</p><div class="progress"><i style="width:${i / 3 * 100}%"></i></div><div id="cx"></div>`
      const cx = wrap.querySelector('#cx')!
      c.opts.forEach((o, oi) => {
        const b = el(`<button class="taskbtn">${o}</button>`)
        b.onclick = () => { if (oi === c.ok) { correct++; toast('✅ Correct care.') } else toast('❌ Not the right care — the nurse corrects you.'); i++; setTimeout(render, 350) }
        cx.appendChild(b)
      })
    }
    render(); openModal('🏥 Clinic Assistant — Community Clinic', wrap)
  }
}

// ============================== SKILL ACADEMY ==============================
type Lesson = { id: string; title: string; qs: { q: string; opts: string[]; ok: number }[] }
const CODING: Lesson[] = [
  { id: 'code1', title: 'Lesson 1 — The Web', qs: [
    { q: 'What does HTML do?', opts: ['Styles a page', 'Gives a page its structure', 'Runs the server'], ok: 1 },
    { q: 'Which tag makes a heading?', opts: ['<p>', '<h1>', '<div>'], ok: 1 },
    { q: 'What does CSS do?', opts: ['Adds style & layout', 'Stores data', 'Sends emails'], ok: 0 } ] },
  { id: 'code2', title: 'Lesson 2 — JavaScript', qs: [
    { q: 'Fix it: which line adds 2 + 3?', opts: ['let total = 2 + 3;', 'let total = "2" + "3";', 'total = 2 - 3;'], ok: 0 },
    { q: 'What does console.log() do?', opts: ['Prints a message for the developer', 'Deletes the page', 'Sends money'], ok: 0 },
    { q: 'A function is…', opts: ['A reusable block of code', 'A type of image', 'A database'], ok: 0 } ] },
  { id: 'code3', title: 'Lesson 3 — Build a Page', qs: [
    { q: 'First tag inside <html>?', opts: ['<head>', '<footer>', '<button>'], ok: 0 },
    { q: 'To link a stylesheet you use…', opts: ['<link rel="stylesheet">', '<img>', '<video>'], ok: 0 },
    { q: 'Your page needs a button that says “Hire me”. Which is right?', opts: ['<button>Hire me</button>', '<button>Hire me>', '<btn>Hire me</btn>'], ok: 0 } ] },
]
const DESIGN: Lesson[] = [
  { id: 'design1', title: 'Lesson 1 — Colour', qs: [
    { q: 'Which pair has the best contrast for reading?', opts: ['Light grey on white', 'Dark navy on white', 'Yellow on white'], ok: 1 },
    { q: 'Warm colours are…', opts: ['Reds, oranges, yellows', 'Blues and greens', 'Black and white only'], ok: 0 },
    { q: 'A brand should use…', opts: ['Every colour at once', 'A small, consistent palette', 'Only black'], ok: 1 } ] },
  { id: 'design2', title: 'Lesson 2 — Layout', qs: [
    { q: 'The most important thing on a poster should be…', opts: ['The biggest and first thing seen', 'Hidden at the bottom', 'The smallest text'], ok: 0 },
    { q: 'White space is…', opts: ['Wasted space', 'Breathing room that guides the eye', 'A mistake'], ok: 1 },
    { q: 'On a phone, buttons should be…', opts: ['Tiny, to fit more', 'Big enough for a thumb', 'Only text, no button'], ok: 1 } ] },
  { id: 'design3', title: 'Lesson 3 — Type', qs: [
    { q: 'How many fonts should a clean design use?', opts: ['One or two', 'Seven', 'As many as possible'], ok: 0 },
    { q: 'Headings should be…', opts: ['Smaller than body text', 'Larger and bolder than body text', 'Invisible'], ok: 1 },
    { q: 'Good typography helps people…', opts: ['Read faster and understand', 'Get confused', 'Leave the page'], ok: 0 } ] },
]
const MIXING_QS: Lesson = { id: 'mix1', title: 'Sound Mixing — Foundations', qs: [
  { q: 'What does a fader do?', opts: ['Changes the volume of one track', 'Changes the song key', 'Deletes the track'], ok: 0 },
  { q: 'EQ lets you…', opts: ['Boost or cut bass, mids and treble', 'Add new instruments', 'Change the tempo'], ok: 0 },
  { q: 'Why mix in a quiet room with good headphones?', opts: ['So you hear the real balance', 'It looks professional', 'It makes the song longer'], ok: 0 },
] }

function runLesson(lesson: Lesson, skill: keyof Save['skills'], certName: string) {
  let i = 0, correct = 0
  const wrap = el('<div></div>')
  const render = () => {
    if (i >= lesson.qs.length) {
      const passed = correct >= 2
      if (passed) {
        S.lessonsDone.push(lesson.id); addXP(20, skill)
        if (skill === 'coding' && CODING.every(l => S.lessonsDone.includes(l.id)) && !S.certs.includes('Coding Foundations')) S.certs.push('Coding Foundations')
        if (skill === 'design' && DESIGN.every(l => S.lessonsDone.includes(l.id)) && !S.certs.includes('Design Foundations')) S.certs.push('Design Foundations')
        if (skill === 'mixing' && !S.certs.includes('Sound Mixing Foundations')) S.certs.push('Sound Mixing Foundations')
        save()
      }
      wrap.innerHTML = `<p>${passed ? `✅ <b>${lesson.title} complete!</b> You got ${correct}/${lesson.qs.length}. +20 skill XP.` : `You got ${correct}/${lesson.qs.length} — you need 2 to pass. Try again!`}</p>
        ${passed && S.certs.length ? `<p>🏅 Certificates: ${S.certs.join(', ')}</p>` : ''}<button class="btn" id="lesson-back">Back to Academy</button>`
      wrap.querySelector('#lesson-back')!.onclick = () => { closeModal(); openTab('academy') }
      return
    }
    const q = lesson.qs[i]
    wrap.innerHTML = `<p><b>${lesson.title}</b> — Question ${i + 1} of ${lesson.qs.length}</p><h3 style="color:#0f766e">${q.q}</h3><div id="opts"></div>`
    const ox = wrap.querySelector('#opts')!
    q.opts.forEach((o, oi) => {
      const b = el(`<button class="taskbtn">${o}</button>`)
      b.onclick = () => { if (oi === q.ok) { correct++; toast('✅ Correct!') } else toast('❌ Not quite — the right answer was: ' + q.opts[q.ok]); i++; setTimeout(render, 400) }
      ox.appendChild(b)
    })
  }
  render(); openModal(`🎓 ${lesson.title}`, wrap)
}

// ---- Sound Mixing Studio (real WebAudio) ----
let AC: AudioContext | null = null
let mixer: { master: GainNode; tracks: { name: string; input: GainNode; eqL: BiquadFilterNode; eqM: BiquadFilterNode; eqH: BiquadFilterNode; gain: GainNode; mute: boolean; solo: boolean }[]; playing: boolean; timer: any; step: number; nextTime: number } | null = null
let noiseBuf: AudioBuffer | null = null
function ensureAudio(): AudioContext {
  if (!AC) {
    AC = new (window.AudioContext || (window as any).webkitAudioContext)()
    noiseBuf = AC.createBuffer(1, AC.sampleRate * 0.5, AC.sampleRate)
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  if (AC.state === 'suspended') AC.resume()
  return AC
}
function buildMixer() {
  const ac = ensureAudio()
  const master = ac.createGain(); master.gain.value = 0.8
  const delay = ac.createDelay(1); delay.delayTime.value = 0.28
  const fb = ac.createGain(); fb.gain.value = 0.3
  const wet = ac.createGain(); wet.gain.value = 0.25
  master.connect(ac.destination); master.connect(delay); delay.connect(fb); fb.connect(delay); delay.connect(wet); wet.connect(ac.destination)
  const defs = ['🥁 Drums', '🎸 Bass', '🎹 Keys', '🎤 Lead']
  const tracks = defs.map(name => {
    const input = ac.createGain()
    const eqL = ac.createBiquadFilter(); eqL.type = 'lowshelf'; eqL.frequency.value = 200
    const eqM = ac.createBiquadFilter(); eqM.type = 'peaking'; eqM.frequency.value = 1000; eqM.Q.value = 1
    const eqH = ac.createBiquadFilter(); eqH.type = 'highshelf'; eqH.frequency.value = 4000
    const gain = ac.createGain(); gain.gain.value = 0.7
    input.connect(eqL); eqL.connect(eqM); eqM.connect(eqH); eqH.connect(gain); gain.connect(master)
    return { name, input, eqL, eqM, eqH, gain, mute: false, solo: false }
  })
  mixer = { master, tracks, playing: false, timer: null, step: 0, nextTime: 0 }
  return mixer
}
const BPM = 100, STEP = 60 / BPM / 4
const BASS_NOTES = [55, 55, 65.41, 49] // A1 A1 C2 G1 per bar
const LEAD_SEQ = [220, 0, 261.63, 0, 329.63, 0, 261.63, 0, 220, 0, 196, 0, 164.81, 0, 196, 0]
function scheduleStep(m: NonNullable<typeof mixer>, step: number, t: number) {
  const ac = AC!
  const bar = Math.floor(step / 16) % 4, s16 = step % 16
  const play = (tr: number) => !m.tracks[tr].mute && (!m.tracks.some(x => x.solo) || m.tracks[tr].solo)
  if (play(0)) {
    if (s16 % 4 === 0) { // kick
      const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12)
      g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(0.01, t + 0.14); o.connect(g); g.connect(m.tracks[0].input); o.start(t); o.stop(t + 0.15)
    }
    if (s16 % 4 === 2) { // snare (noise burst)
      const src = ac.createBufferSource(); src.buffer = noiseBuf; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800
      const g = ac.createGain(); g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.01, t + 0.12)
      src.connect(f); f.connect(g); g.connect(m.tracks[0].input); src.start(t); src.stop(t + 0.13)
    }
    if (s16 % 2 === 0) { // hat
      const src = ac.createBufferSource(); src.buffer = noiseBuf; const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000
      const g = ac.createGain(); g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.01, t + 0.05)
      src.connect(f); f.connect(g); g.connect(m.tracks[0].input); src.start(t); src.stop(t + 0.06)
    }
  }
  if (play(1) && s16 % 2 === 0) {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = BASS_NOTES[bar]
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500
    g.gain.setValueAtTime(0.4, t); g.gain.exponentialRampToValueAtTime(0.01, t + STEP * 1.8)
    o.connect(f); f.connect(g); g.connect(m.tracks[1].input); o.start(t); o.stop(t + STEP * 2)
  }
  if (play(2) && (s16 === 0 || s16 === 8)) {
    const chords = [[220, 261.63, 329.63], [174.61, 220, 261.63], [130.81, 164.81, 196], [196, 246.94, 293.66]]
    for (const fr of chords[bar]) {
      const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = fr
      g.gain.setValueAtTime(0.12, t); g.gain.setValueAtTime(0.12, t + STEP * 6); g.gain.exponentialRampToValueAtTime(0.01, t + STEP * 8)
      o.connect(g); g.connect(m.tracks[2].input); o.start(t); o.stop(t + STEP * 8)
    }
  }
  if (play(3)) {
    const fr = LEAD_SEQ[s16]
    if (fr) {
      const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = fr
      g.gain.setValueAtTime(0.22, t); g.gain.exponentialRampToValueAtTime(0.01, t + STEP * 1.5)
      o.connect(g); g.connect(m.tracks[3].input); o.start(t); o.stop(t + STEP * 1.6)
    }
  }
}
function mixerTick() {
  const m = mixer!; if (!m.playing) return
  while (m.nextTime < AC!.currentTime + 0.12) { scheduleStep(m, m.step, m.nextTime); m.nextTime += STEP; m.step = (m.step + 1) % 64 }
}
function openStudio() {
  const m = mixer || buildMixer()
  const wrap = el('<div></div>')
  wrap.innerHTML = `<p>🎚️ A real working mixer. Four tracks, live EQ, echo — press <b>Play</b>, move the faders, and hear your mix change in real time. Record 8 seconds and download your mix as an audio file.</p>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0">
      <button class="btn" id="mx-play">▶️ Play mix</button>
      <button class="btn ghost" id="mx-rec">⏺️ Record 8s &amp; Export mix</button>
      <button class="btn ghost" id="mx-lesson">🎓 Mixing foundations lesson</button>
    </div>
    <div class="mixer" id="mx-tracks"></div>
    <p style="font-size:12px;color:#64748b">Tip: try the Drums fader down, Bass up, and a little echo — then record it. Your exported mix is a real audio file you keep outside the game.</p>`
  const grid = wrap.querySelector('#mx-tracks')!
  m.tracks.forEach((tr, i) => {
    const card = el(`<div class="track"><h4>${tr.name}</h4>
      <input type="range" class="fader" min="0" max="100" value="70" orient="vertical" />
      <div style="font-size:11px">Volume</div>
      <div class="eq">
        <label>LOW<input type="range" class="eqL" min="-12" max="12" value="0" /></label>
        <label>MID<input type="range" class="eqM" min="-12" max="12" value="0" /></label>
        <label>HIGH<input type="range" class="eqH" min="-12" max="12" value="0" /></label>
      </div>
      <button class="btn small ghost" data-act="mute" style="margin-top:6px">Mute</button>
      <button class="btn small ghost" data-act="solo">Solo</button></div>`)
    const fader = card.querySelector('.fader') as HTMLInputElement
    fader.oninput = () => { tr.gain.gain.value = +fader.value / 100 }
    const eqL = card.querySelector('.eqL') as HTMLInputElement; eqL.oninput = () => { tr.eqL.gain.value = +eqL.value }
    const eqM = card.querySelector('.eqM') as HTMLInputElement; eqM.oninput = () => { tr.eqM.gain.value = +eqM.value }
    const eqH = card.querySelector('.eqH') as HTMLInputElement; eqH.oninput = () => { tr.eqH.gain.value = +eqH.value }
    card.querySelector('[data-act="mute"]')!.addEventListener('click', ev => {
      tr.mute = !tr.mute; (ev.target as HTMLElement).textContent = tr.mute ? 'Unmute' : 'Mute'
    })
    card.querySelector('[data-act="solo"]')!.addEventListener('click', ev => {
      tr.solo = !tr.solo; (ev.target as HTMLElement).textContent = tr.solo ? 'Unsolo' : 'Solo'
    })
    grid.appendChild(card)
  })
  wrap.querySelector('#mx-play')!.addEventListener('click', ev => {
    ensureAudio()
    if (!m.playing) { m.playing = true; m.step = 0; m.nextTime = AC!.currentTime + 0.05; m.timer = setInterval(mixerTick, 30); (ev.target as HTMLElement).textContent = '⏸️ Stop mix' }
    else { m.playing = false; clearInterval(m.timer); (ev.target as HTMLElement).textContent = '▶️ Play mix' }
  })
  wrap.querySelector('#mx-rec')!.addEventListener('click', () => {
    ensureAudio()
    if (!m.playing) { toast('▶️ Press Play first, then record.'); return }
    const dest = AC!.createMediaStreamDestination(); m.master.connect(dest)
    const rec = new MediaRecorder(dest.stream); const chunks: Blob[] = []
    rec.ondataavailable = e => chunks.push(e.data)
    rec.onstop = () => {
      m.master.disconnect(dest)
      const blob = new Blob(chunks, { type: 'audio/webm' })
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'echo-earth-my-mix.webm'; a.click()
      addXP(15, 'mixing'); toast('🎵 Mix exported! Check your downloads — echo-earth-my-mix.webm')
    }
    rec.start(); toast('⏺️ Recording your mix for 8 seconds… keep playing!')
    setTimeout(() => rec.stop(), 8000)
  })
  wrap.querySelector('#mx-lesson')!.addEventListener('click', () => runLesson(MIXING_QS, 'mixing', 'Sound Mixing Foundations'))
  openModal('🎚️ Sound Mixing Studio — Skill Academy', wrap)
}
function openAcademy() {
  $('panel-title').textContent = '🎓 Skill Academy'
  const body = $('panel-body')
  body.innerHTML = `<p>Learn <b>real</b> skills by doing them — in a real studio, with real tools. Finish a course, earn a certificate on your Life Profile, and use the skill outside the game too.</p>
    <div class="card"><b>🎚️ Sound Mixing Studio</b><br><span style="font-size:13px;color:#475569">A working mixer: faders, EQ, echo. Mix a real track and export it.</span><br>
    <button class="btn" id="ac-studio" style="margin-top:8px">Enter the Studio</button></div>
    <h3>💻 Coding — hands-on courses</h3><div id="code-lessons"></div>
    <h3>🎨 Design — hands-on courses</h3><div id="design-lessons"></div>
    <p style="font-size:12px;color:#64748b">Honest boundary: hand-tool trades (plumbing, welding, carpentry, electrical) are theory-only here and never certified — they need real supervised practice.</p>`
  $('ac-studio')!.onclick = openStudio
  const viewBtn = el(`<button class="btn ghost" id="ac-view3d" style="margin-top:8px">👀 View the Academy studio in 3D</button>`)
  $('ac-studio')!.parentElement!.appendChild(viewBtn)
  viewBtn.onclick = enterAcademyInterior
  const cl = $('code-lessons')!
  for (const l of CODING) {
    const done = S.lessonsDone.includes(l.id)
    const r = el(`<div class="row"><span>${done ? '✅' : '📘'} ${l.title}</span><button class="btn small">${done ? 'Redo' : 'Start'}</button></div>`)
    r.querySelector('button')!.onclick = () => runLesson(l, 'coding', 'Coding Foundations'); cl.appendChild(r)
  }
  const dl = $('design-lessons')!
  for (const l of DESIGN) {
    const done = S.lessonsDone.includes(l.id)
    const r = el(`<div class="row"><span>${done ? '✅' : '🎨'} ${l.title}</span><button class="btn small">${done ? 'Redo' : 'Start'}</button></div>`)
    r.querySelector('button')!.onclick = () => runLesson(l, 'design', 'Design Foundations'); dl.appendChild(r)
  }
}

// ============================== AVATAR CREATION & INIT ==============================
const SKINS = ['#f5d0a9', '#e8b88a', '#c68642', '#8d5524', '#5c3a21']
const HAIRS = ['#1a1a1a', '#3b2f2f', '#6b4226', '#b5651d', '#d4a017']
const SHIRTS = ['#0f766e', '#c0392b', '#2980b9', '#f59e0b', '#8e44ad', '#16a34a']
function swatches(elId: string, colors: string[], current: string, onPick: (c: string) => void) {
  const host = $(elId); host.innerHTML = ''
  for (const c of colors) {
    const s = document.createElement('span'); s.className = 'sw' + (c === current ? ' sel' : ''); s.style.background = c
    s.onclick = () => { host.querySelectorAll('.sw').forEach(x => x.classList.remove('sel')); s.classList.add('sel'); onPick(c) }
    host.appendChild(s)
  }
}
function rebuildPlayer() {
  const old = player
  const np = makePerson(S.skin, S.hair, S.shirt)
  np.position.copy(old.position)
  const tag = nameSprite(S.name || 'You'); tag.position.y = 2.35; np.add(tag)
  scene.remove(old)
  player = np
  scene.add(player)
}
function showCreate() {
  const c = $('create'); c.classList.remove('hidden')
  let skin = S.skin, hair = S.hair, shirt = S.shirt
  swatches('cr-skin', SKINS, skin, v => skin = v)
  swatches('cr-hair', HAIRS, hair, v => hair = v)
  swatches('cr-shirt', SHIRTS, shirt, v => shirt = v)
  $('cr-start').onclick = () => {
    const name = ($('cr-name') as HTMLInputElement).value.trim() || 'Adaeze'
    S.name = name; S.skin = skin; S.hair = hair; S.shirt = shirt
    S.job = ($('cr-job') as HTMLSelectElement).value
    save(); c.classList.add('hidden')
    rebuildPlayer(); updateHUD()
    toast(`🌍 Welcome to Echo Earth, ${name}! Your life in Lekki starts now.`)
    openTab('life')
  }
}
(window as any).__echoDebug = { setHour: (h: number) => { debugHour = h; sceneHour = h; applyTimeOfDay(); updateHUD() }, setRain: (b: boolean) => { W.rain = b; applyWeatherToScene(); updateHUD() } }
function init() {
  const needsEl = $('needs')
  const needsTitle = needsEl.querySelector('.needs-title') as HTMLElement
  if (needsTitle) { needsTitle.style.cursor = 'pointer'; needsTitle.title = 'Tap to show / hide your life'; needsTitle.onclick = () => needsEl.classList.toggle('collapsed') }
  if (innerWidth <= 640) needsEl.classList.add('collapsed')
  fetchWeather()
  updateHUD()
  animate()
  setInterval(save, 10000)
  if (!S.name) showCreate()
  else setTimeout(() => toast(`🌍 Welcome back, ${S.name}! Day ${S.day} in Lekki, Lagos. ${W.live ? `Live weather: ${W.temp}°C, ${W.label}.` : ''}`), 600)
}
init()
