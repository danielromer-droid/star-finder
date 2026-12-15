/**
 * Star Finder — 3D Space Travel Engine (Earth -> Solar System -> Milky Way -> Galaxy to Galaxy)
 * Pure high-DPI Canvas 2D + native WebGL 3D perspective engine, zero external dependencies, 100% offline-ready.
 *
 * Features:
 * - Real 3D NASA photographic globes for all 10 Solar System worlds (Sun, Mercury, Venus, Earth with
 *   Blue Marble day + Black Marble night city lights, Moon, Mars, Jupiter, ringed Saturn with Cassini
 *   Division + planetary ring shadow, Uranus, and Neptune) that rotate and zoom smoothly in 3D
 * - Continuous logarithmic 3D scale (logScale -0.12 -> 9.9) across Low Planetary Orbit, Solar System,
 *   Local Stars, Milky Way, Local Group, and Deep Intergalactic Space
 * - 12 unique 3D multi-particle volumetric galaxies (Milky Way, Andromeda, Whirlpool, Sombrero,
 *   Centaurus A, Cigar M82, Pinwheel, Bode's, Triangulum, LMC, Black Eye, Virgo A / M87)
 * - Smooth 3D Warp Flight trajectories with relativistic starlight streaks between ANY two targets
 * - Mouse drag, touch drag, pinch-to-zoom, wheel zoom, tap hit-testing, and NASA HUD reticles
 */

import {
  COSMIC_REALMS,
  SOLAR_BODIES,
  NEARBY_STARS_3D,
  GALAXIES,
  ALL_COSMIC_TARGETS,
  COSMIC_TARGET_MAP
} from './data/cosmos.js';
import { PlanetWebGLRenderer, PLANET_VISUALS } from './planet-webgl.js';
import { BODY_LANDMARKS, BODY_ORBITERS } from './data/landmarks.js';
import { propagateSatellite, computeSatelliteOrbitTrack } from './orbital-intel.js';

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;

// ============================================================================
// Seeded PRNG & Offscreen Additive Glow Sprite Cache
// ============================================================================

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeGlowSprite(r, g, b, coreWhite = 0.65) {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const cx = size / 2;
  const grad = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx);
  grad.addColorStop(0, `rgba(255, 255, 255, ${coreWhite})`);
  grad.addColorStop(0.22, `rgba(${r}, ${g}, ${b}, 0.85)`);
  grad.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, 0.24)`);
  grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function makeDarkDustSprite() {
  const size = 48;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const cx = size / 2;
  const grad = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx);
  grad.addColorStop(0, 'rgba(6, 8, 16, 0.78)');
  grad.addColorStop(0.55, 'rgba(12, 10, 14, 0.35)');
  grad.addColorStop(1, 'rgba(6, 8, 16, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

// ============================================================================
// Procedural 3D Galaxy Particle Generator (Unique Per Morphology)
// ============================================================================

function rotateLocal3D(x, y, z, rx, rz) {
  // Tilt around X then Z to match each galaxy's real 3D inclination
  const cX = Math.cos(rx), sX = Math.sin(rx);
  const y1 = y * cX - z * sX;
  const z1 = y * sX + z * cX;
  const cZ = Math.cos(rz), sZ = Math.sin(rz);
  return [
    x * cZ - y1 * sZ,
    x * sZ + y1 * cZ,
    z1
  ];
}

function buildGalaxyParticles(g, seedIndex) {
  const rand = mulberry32(42071 + seedIndex * 7919);
  const particles = [];
  const R = g.size;
  const count = g.id === 'milky-way' ? 1150 : 780;

  const pushPt = (lx, ly, lz, sprite, sz, alpha, isDark = false) => {
    const [x, y, z] = rotateLocal3D(lx, ly, lz, g.tiltX, g.tiltZ);
    particles.push({ x, y, z, sprite, sz, alpha, isDark });
  };

  if (g.morphology === 'barred-spiral' || g.morphology === 'grand-spiral' || g.morphology === 'whirlpool' || g.morphology === 'dust-ring') {
    const arms = g.arms || 2;
    const twist = g.morphology === 'barred-spiral' ? 3.9 : g.morphology === 'whirlpool' ? 4.4 : 3.5;

    // 1. Luminous warm central bulge / bar
    const coreCount = Math.round(count * 0.24);
    for (let i = 0; i < coreCount; i++) {
      const u = Math.pow(rand(), 1.85);
      const ang = rand() * TAU;
      let rx = u * R * 0.36;
      let rz = u * R * 0.36;
      if (g.morphology === 'barred-spiral') {
        rx = (rand() * 2 - 1) * R * 0.36 * Math.pow(rand(), 0.55);
        rz = (rand() * 2 - 1) * R * 0.11;
      } else {
        rx = Math.cos(ang) * rx;
        rz = Math.sin(ang) * rz;
      }
      const ry = (rand() - 0.5) * R * 0.14 * (1 - u * 0.6);
      pushPt(rx, ry, rz, rand() < 0.72 ? 'gold' : 'white', (0.7 + rand() * 1.4) * (1.2 - u * 0.5), 0.38 + (1 - u) * 0.45);
    }

    // 2. Logarithmic spiral arms + blue supergiants + rose H-II star-forming knots
    const armCount = count - coreCount;
    for (let i = 0; i < armCount; i++) {
      const arm = i % arms;
      const frac = Math.pow(rand(), 0.72);
      const rad = R * (0.14 + frac * 0.94);
      const baseAngle = (arm / arms) * TAU + g.spin * frac * twist;
      const scatter = (rand() - 0.5) * (0.28 + frac * 0.55) + (rand() - 0.5) * 0.25;
      const angle = baseAngle + scatter;
      const lx = Math.cos(angle) * rad;
      const lz = Math.sin(angle) * rad;
      const ly = (rand() - 0.5) * R * 0.065 * (1 - frac * 0.55);

      const pick = rand();
      let sprite = 'blue';
      let sz = 0.55 + rand() * 1.1;
      let alpha = (0.25 + (1 - frac) * 0.5) * (0.65 + rand() * 0.35);

      if (pick < 0.14 && frac > 0.2 && frac < 0.85) {
        sprite = 'rose';
        sz = 1.15 + rand() * 1.3;
        alpha *= 0.82;
      } else if (pick < 0.36) {
        sprite = 'white';
        sz = 0.5 + rand() * 0.85;
      } else if (pick < 0.52 && frac < 0.48) {
        sprite = 'gold';
        sz = 0.95 + rand() * 1.25;
        alpha *= 0.78;
      } else {
        sprite = rand() < 0.45 ? 'cyan' : 'blue';
      }

      // Dust clouds along arm spine
      if (i % 9 === 0) {
        sz *= 2.4;
        alpha *= 0.26;
      }
      pushPt(lx, ly, lz, sprite, sz, alpha);
    }

    // Whirlpool M51 companion galaxy NGC 5195 at tip of tidal arm
    if (g.morphology === 'whirlpool') {
      const cx = R * 1.18, cz = R * 0.38;
      for (let i = 0; i < 110; i++) {
        const u = Math.pow(rand(), 1.6);
        const a = rand() * TAU;
        pushPt(
          cx + Math.cos(a) * u * R * 0.34,
          (rand() - 0.5) * R * 0.12,
          cz + Math.sin(a) * u * R * 0.34,
          rand() < 0.78 ? 'gold' : 'white',
          0.7 + rand() * 1.3,
          0.35 + (1 - u) * 0.5
        );
      }
    }

    // Black Eye M64 absorbing inner dark dust crescent
    if (g.morphology === 'dust-ring') {
      for (let i = 0; i < 75; i++) {
        const a = -0.7 + rand() * 2.4;
        const rad = R * (0.22 + rand() * 0.16);
        pushPt(Math.cos(a) * rad, R * 0.04, Math.sin(a) * rad, 'dark', 1.9 + rand() * 1.1, 0.72, true);
      }
    }
  } else if (g.morphology === 'sombrero') {
    // Sombrero M104: giant luminous golden halo + bright outer disk + razor-sharp dark equatorial dust lane
    for (let i = 0; i < 360; i++) {
      const u = Math.pow(rand(), 1.9);
      const theta = rand() * TAU;
      const phi = Math.acos(2 * rand() - 1);
      const rx = u * R * 0.72 * Math.sin(phi) * Math.cos(theta);
      const ry = u * R * 0.42 * Math.cos(phi);
      const rz = u * R * 0.72 * Math.sin(phi) * Math.sin(theta);
      pushPt(rx, ry, rz, rand() < 0.78 ? 'gold' : 'white', 0.8 + rand() * 1.6, 0.24 + (1 - u) * 0.48);
    }
    for (let i = 0; i < 320; i++) {
      const a = rand() * TAU;
      const rad = R * (0.48 + rand() * 0.62);
      pushPt(Math.cos(a) * rad, (rand() - 0.5) * R * 0.04, Math.sin(a) * rad, rand() < 0.6 ? 'gold' : 'white', 0.6 + rand() * 1.1, 0.38);
    }
    for (let i = 0; i < 120; i++) {
      const a = rand() * TAU;
      const rad = R * (0.72 + rand() * 0.36);
      pushPt(Math.cos(a) * rad, 0, Math.sin(a) * rad, 'dark', 1.9 + rand() * 1.2, 0.82, true);
    }
  } else if (g.morphology === 'starburst') {
    // Cigar Galaxy M82: edge-on blue/white stellar disk + explosive vermilion bipolar H-alpha superwinds
    for (let i = 0; i < 420; i++) {
      const frac = Math.pow(rand(), 0.75);
      const a = rand() * TAU;
      const rad = frac * R * 1.05;
      pushPt(Math.cos(a) * rad, (rand() - 0.5) * R * 0.11, Math.sin(a) * rad, rand() < 0.55 ? 'blue' : 'white', 0.65 + rand() * 1.25, 0.42 + (1 - frac) * 0.4);
    }
    for (let i = 0; i < 290; i++) {
      const sign = i % 2 === 0 ? 1 : -1;
      const h = Math.pow(rand(), 0.8) * R * 0.82;
      const spread = (0.12 + h * 0.52) * R * 0.55;
      const a = rand() * TAU;
      pushPt(Math.cos(a) * spread * rand(), sign * h, Math.sin(a) * spread * rand(), 'red', 1.1 + rand() * 1.8, 0.28 + (1 - h / (R * 0.85)) * 0.45);
    }
  } else if (g.morphology === 'active-jet' || g.morphology === 'elliptical-jet') {
    // Centaurus A / Virgo A (M87): luminous triaxial elliptical body + twin/single relativistic plasma jet
    for (let i = 0; i < 520; i++) {
      const u = Math.pow(rand(), 2.0);
      const theta = rand() * TAU;
      const phi = Math.acos(2 * rand() - 1);
      const rx = u * R * 0.92 * Math.sin(phi) * Math.cos(theta);
      const ry = u * R * 0.72 * Math.cos(phi);
      const rz = u * R * 0.85 * Math.sin(phi) * Math.sin(theta);
      pushPt(rx, ry, rz, rand() < 0.76 ? 'gold' : 'white', 0.8 + rand() * 1.8, 0.22 + (1 - u) * 0.48);
    }
    if (g.morphology === 'active-jet') {
      // Dark equatorial merger dust band across Centaurus A
      for (let i = 0; i < 110; i++) {
        const a = rand() * TAU;
        const rad = R * (0.2 + rand() * 0.75);
        pushPt(Math.cos(a) * rad, Math.sin(a * 2) * R * 0.05, Math.sin(a) * rad, 'dark', 2.0 + rand() * 1.3, 0.8, true);
      }
    }
    // Relativistic plasma jet(s)
    const jetPts = 150;
    const bipolar = g.morphology === 'active-jet';
    for (let i = 0; i < jetPts; i++) {
      const sign = bipolar ? (i % 2 === 0 ? 1 : -1) : 1;
      const t = Math.pow(rand(), 0.78);
      const dist = t * R * 1.55;
      const cone = (0.02 + t * 0.11) * R;
      const a = rand() * TAU;
      pushPt(Math.cos(a) * cone * rand(), sign * dist, Math.sin(a) * cone * rand(), rand() < 0.7 ? 'cyan' : 'white', 0.85 + (1 - t) * 1.5, 0.35 + (1 - t) * 0.55);
    }
  } else {
    // Irregular Dwarf Galaxy (Large Magellanic Cloud): asymmetric stellar bar + blazing Tarantula Nebula
    for (let i = 0; i < 480; i++) {
      const a = rand() * TAU;
      const u = Math.pow(rand(), 0.9);
      const lx = (rand() - 0.5) * R * 1.35 + Math.cos(a) * u * R * 0.45;
      const lz = (rand() - 0.5) * R * 0.95 + Math.sin(a) * u * R * 0.35;
      const ly = (rand() - 0.5) * R * 0.22;
      const sp = rand() < 0.18 ? 'rose' : rand() < 0.65 ? 'blue' : 'white';
      pushPt(lx, ly, lz, sp, 0.75 + rand() * 1.45, 0.32 + rand() * 0.48);
    }
    // Tarantula Nebula starburst knot
    for (let i = 0; i < 65; i++) {
      const u = Math.pow(rand(), 1.5);
      const a = rand() * TAU;
      pushPt(R * 0.38 + Math.cos(a) * u * R * 0.24, (rand() - 0.5) * R * 0.1, -R * 0.15 + Math.sin(a) * u * R * 0.24, rand() < 0.65 ? 'rose' : 'cyan', 1.3 + rand() * 1.5, 0.55);
    }
  }

  return particles;
}

// ============================================================================
// SpaceTravelEngine Class
// ============================================================================

export class SpaceTravelEngine {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.callbacks = callbacks;

    this.width = 1;
    this.height = 1;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    // Camera orbit & continuous logarithmic cosmic scale:
    // 0.0 -> Low Earth Orbit, 0.55 -> Earth Globe, 3.15 -> Solar System,
    // 5.05 -> Nearby Stars, 6.7 -> Milky Way, 8.1 -> Local Group, 9.4 -> Virgo Supercluster
    this.yaw = -0.32;
    this.pitch = 0.28;
    this.logScale = 0.55;
    this.targetYaw = this.yaw;
    this.targetPitch = this.pitch;
    this.targetLogScale = this.logScale;

    // 3D Intergalactic focus position ([0,0,0] = Milky Way / Earth origin)
    this.focusPos = [0, 0, 0];
    this.targetFocusPos = [0, 0, 0];
    this.focusedId = 'earth';
    this.selectedId = null;

    // Active warp flight animation state
    this.flight = null;
    this.warpEnergy = 0; // 0..1 drives relativistic starlight streaks

    // Simulation toggles & Live GPS Ephemeris state
    this.autoOrbit = true;
    this.showLabels = true;
    this.timeRate = 1; // 1x, 15x, 120x (0 = paused)
    this.liveRealTime = true; // True = real UTC Earth day/night, Moon phase, and live planetary alignment right now!
    this.simDays = 0;
    this.earthRot = 1.02; // Initial longitude framing Americas daylight + Atlantic + Europe night lights
    this.userLocation = null; // { lat, lon, label, isGps }
    this.liveData = null;     // Real-time subsolar, lunar phase, heliocentric longitudes, and local sky visibility
    this.orbitalIntel = null; // Wired OrbitalIntelligence propagator (ISS, Tiangong, Hubble, Starlink, GPS/Galileo)
    this.layers = {
      stations: true,
      starlink: false,
      nav: false,
      landmarks: true
    };
    this.oledBlack = false;
    this._orbitTrackCache = { ts: 0, tleVersion: -1, tracks: new Map() };
    this.lastFrameMs = 0;

    // Hit-test cache updated each frame
    this.hitTargets = [];
    this.active = false;
    this.centerYOffset = 0;

    // Pre-build cached sprites, deep sky background stars, asteroid belt, 3D galaxy geometries, and WebGL planet renderer
    this.planetGL = new PlanetWebGLRenderer(1024);
    this._initAssets();
    this._bindInput();
    this.resize();
  }

  _initAssets() {
    this.sprites = {
      white: makeGlowSprite(235, 244, 255, 0.92),
      blue:  makeGlowSprite(104, 184, 255, 0.72),
      cyan:  makeGlowSprite(72, 212, 255, 0.78),
      gold:  makeGlowSprite(255, 218, 138, 0.78),
      rose:  makeGlowSprite(255, 114, 178, 0.65),
      red:   makeGlowSprite(252, 61, 33, 0.75),
      dark:  makeDarkDustSprite()
    };

    // Deep-space spherical starfield (fixed on infinite sky sphere)
    const rand = mulberry32(99123);
    this.bgStars = [];
    for (let i = 0; i < 650; i++) {
      const u = rand() * 2 - 1;
      const theta = rand() * TAU;
      const s = Math.sqrt(1 - u * u);
      const tint = rand();
      this.bgStars.push({
        dir: [s * Math.cos(theta), u, s * Math.sin(theta)],
        r: 0.55 + Math.pow(rand(), 2.2) * 1.55,
        a: 0.25 + rand() * 0.68,
        color: tint < 0.22 ? '#b8d8ff' : tint > 0.82 ? '#ffe1b5' : '#eef4ff',
        phase: rand() * TAU
      });
    }

    // Relativistic warp-streak particles (in camera space)
    this.warpStreaks = [];
    for (let i = 0; i < 120; i++) {
      this.warpStreaks.push({
        angle: rand() * TAU,
        radius: 0.14 + rand() * 0.95,
        z: rand(),
        speed: 0.7 + rand() * 1.4,
        tint: rand() < 0.35 ? '#7cc4ff' : rand() > 0.85 ? '#ff9f7f' : '#ffffff'
      });
    }

    // Asteroid belt ring particles between Mars (1.54) and Jupiter (2.35)
    this.asteroids = [];
    for (let i = 0; i < 240; i++) {
      const a = rand() * TAU;
      const r = 1.78 + rand() * 0.34;
      this.asteroids.push({
        a,
        r,
        y: (rand() - 0.5) * 0.08,
        sz: 0.7 + rand() * 1.1,
        alpha: 0.16 + rand() * 0.24
      });
    }

    // Local 3D neighborhood filler stars (around Sol)
    this.localStars = [];
    for (let i = 0; i < 190; i++) {
      const u = rand() * 2 - 1;
      const theta = rand() * TAU;
      const rad = 0.7 + Math.pow(rand(), 0.75) * 5.8;
      const s = Math.sqrt(1 - u * u);
      this.localStars.push({
        pos: [rad * s * Math.cos(theta), rad * u * 0.55, rad * s * Math.sin(theta)],
        sprite: rand() < 0.3 ? 'blue' : rand() > 0.72 ? 'gold' : 'white',
        sz: 0.8 + rand() * 1.6,
        alpha: 0.35 + rand() * 0.55
      });
    }

    // Precompute 3D volumetric particles for all 12 galaxies
    this.galaxyMeshes = new Map();
    GALAXIES.forEach((g, idx) => {
      this.galaxyMeshes.set(g.id, buildGalaxyParticles(g, idx));
    });
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(1, rect.width);
    this.height = Math.max(1, rect.height);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
  }

  // ==========================================================================
  // Pointer, Touch Drag, Pinch-to-Zoom & Tap Selection
  // ==========================================================================

  _bindInput() {
    const pointers = new Map();
    let downX = 0, downY = 0, moved = false;
    let lastPinchDist = null;

    this.canvas.addEventListener('pointerdown', e => {
      if (!this.active) return;
      this.canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) {
        downX = e.clientX;
        downY = e.clientY;
        moved = false;
        this.canvas.classList.add('dragging');
      } else if (pointers.size === 2) {
        const pts = [...pointers.values()];
        lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        moved = true;
      }
      // User manual drag cancels active warp arrival snap gently
      if (this.flight && pointers.size >= 1) {
        this.flight = null;
      }
    });

    this.canvas.addEventListener('pointermove', e => {
      if (!this.active) return;
      if (!pointers.has(e.pointerId)) {
        // Hover pointer cursor feedback on desktop
        const rect = this.canvas.getBoundingClientRect();
        const hit = this.hitTest(e.clientX - rect.left, e.clientY - rect.top);
        this.canvas.classList.toggle('pointing', Boolean(hit));
        return;
      }
      const prev = pointers.get(e.pointerId);
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (pointers.size === 1) {
        if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) moved = true;
        this.targetYaw -= dx * 0.0068;
        this.targetPitch = Math.max(-1.42, Math.min(1.42, this.targetPitch + dy * 0.0068));
      } else if (pointers.size === 2) {
        const pts = [...pointers.values()];
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (lastPinchDist && dist > 10) {
          const delta = (lastPinchDist - dist) * 0.0085;
          this.zoomBy(delta);
        }
        lastPinchDist = dist;
      }
    });

    const endPtr = e => {
      if (!pointers.has(e.pointerId)) return;
      const wasSingle = pointers.size === 1;
      pointers.delete(e.pointerId);
      if (pointers.size < 2) lastPinchDist = null;
      if (pointers.size === 0) this.canvas.classList.remove('dragging');

      if (wasSingle && !moved && this.active) {
        const rect = this.canvas.getBoundingClientRect();
        const hit = this.hitTest(e.clientX - rect.left, e.clientY - rect.top);
        if (hit) {
          this.selectTarget(hit.id, true);
        } else {
          this.selectedId = null;
          this.callbacks.onSelect?.(null);
        }
      }
    };

    this.canvas.addEventListener('pointerup', endPtr);
    this.canvas.addEventListener('pointercancel', endPtr);

    this.canvas.addEventListener('wheel', e => {
      if (!this.active) return;
      e.preventDefault();
      this.flight = null;
      const delta = Math.sign(e.deltaY) * Math.min(0.42, Math.abs(e.deltaY) * 0.0022);
      this.zoomBy(delta);
    }, { passive: false });
  }

  zoomBy(deltaLog) {
    this.targetLogScale = Math.max(-0.12, Math.min(9.9, this.targetLogScale + deltaLog));
    // If zooming back down below Milky Way scale while away from Milky Way, smoothly bring focus home
    if (this.targetLogScale < 6.1 && Math.hypot(...this.targetFocusPos) > 0.05) {
      this.targetFocusPos = [0, 0, 0];
      this.focusedId = this.targetLogScale < 1.6 ? 'earth' : 'sun';
    }
  }

  setLogScale(val) {
    this.flight = null;
    this.targetLogScale = Math.max(-0.12, Math.min(9.9, val));
    if (this.targetLogScale < 6.1 && Math.hypot(...this.targetFocusPos) > 0.05) {
      this.targetFocusPos = [0, 0, 0];
      this.focusedId = this.targetLogScale < 1.6 ? 'earth' : 'sun';
    }
  }

  /** Smooth cinematic 3D Warp Flight to any cosmic destination (Earth, Moon, Sun, Planet, Star, or Galaxy) */
  flyTo(targetId, openDossier = true, overrideScale = null) {
    const target = COSMIC_TARGET_MAP[targetId];
    if (!target) return;

    const endPos = target.kind === 'galaxy' ? [...target.pos3D] : [0, 0, 0];
    const endScale = overrideScale !== null ? overrideScale : (target.focusScale ?? 6.8);

    const startPos = [...this.focusPos];
    const startScale = this.logScale;
    const prevId = this.focusedId;
    const isPlanetHop =
      prevId !== target.id &&
      this._isSolarBody(prevId) &&
      this._isSolarBody(target.id) &&
      startScale < 1.75 &&
      endScale < 1.75;

    const dist3D = Math.hypot(
      endPos[0] - startPos[0],
      endPos[1] - startPos[1],
      endPos[2] - startPos[2]
    );
    const scaleSpan = Math.abs(endScale - startScale);

    // Mid-flight cinematic arc pulls out smoothly between distant galaxies OR between two close-up planets!
    const midScale = dist3D > 0.5
      ? Math.min(9.65, Math.max(startScale, endScale) + Math.min(1.15, 0.35 + dist3D * 0.045))
      : isPlanetHop
        ? 2.25
        : (startScale + endScale) * 0.5;

    const duration = Math.max(920, Math.min(2250, (isPlanetHop ? 1350 : 920) + dist3D * 58 + scaleSpan * 155));

    // Gently re-angle pitch for dramatic showcase (Saturn's rings, Earth, Sombrero, spirals)
    let endPitch = 0.34;
    if (target.id === 'earth') endPitch = 0.24;
    else if (target.id === 'saturn') endPitch = 0.32;
    else if (target.id === 'uranus') endPitch = 0.22;
    else if (target.id === 'sun' && endScale > 2.0) endPitch = 0.52;
    else if (this._isSolarBody(target.id)) endPitch = 0.20;
    else if (target.morphology === 'sombrero' || target.morphology === 'starburst') endPitch = 0.14;
    else if (target.kind === 'galaxy') endPitch = 0.42;

    this.flight = {
      startMs: performance.now(),
      duration,
      startPos,
      endPos,
      startScale,
      midScale,
      endScale,
      startPitch: this.pitch,
      endPitch,
      startYaw: this.yaw,
      endYaw: this.yaw + (dist3D > 0.5 ? 0.55 : 0.32),
      prevId,
      targetId: target.id,
      targetName: target.name,
      isPlanetHop,
      hasWarp: dist3D > 0.5 || scaleSpan > 2.0 || isPlanetHop
    };

    // During a planet-to-planet hop, hold prevId while pulling out and switch to targetId at the apex!
    if (!isPlanetHop) {
      this.focusedId = target.id;
    }
    this.targetFocusPos = endPos;
    this.targetLogScale = endScale;
    this.targetPitch = endPitch;
    this.targetYaw = this.flight.endYaw;

    if (openDossier) {
      this.selectedId = target.id;
      this.callbacks.onSelect?.(target);
    }
    this.callbacks.onFlightStart?.(target);
  }

  _isSolarBody(id) {
    const obj = COSMIC_TARGET_MAP[id];
    return Boolean(obj && (obj.kind === 'planet' || obj.kind === 'earth' || obj.kind === 'moon'));
  }

  selectTarget(targetId, flyOnClick = false) {
    if (typeof targetId === 'string' && targetId.startsWith('sat:')) {
      const satId = targetId.slice(4);
      this.selectedId = targetId;
      this.callbacks.onSelectSatellite?.(satId);
      return;
    }
    const target = COSMIC_TARGET_MAP[targetId];
    if (!target) return;
    this.selectedId = target.id;
    this.callbacks.onSelect?.(target);
    if (flyOnClick && (target.kind === 'galaxy' || this._isSolarBody(target.id))) {
      // If user is already orbiting close-up around this same body, preserve their custom zoom level
      if (this._isSolarBody(target.id) && this.focusedId === target.id && this.logScale < 1.35) {
        return;
      }
      this.flyTo(target.id, true);
    }
  }

  flyToNextGalaxy() {
    const idx = GALAXIES.findIndex(g => g.id === this.focusedId);
    const next = GALAXIES[(idx + 1) % GALAXIES.length];
    this.flyTo(next.id, true);
    return next;
  }

  returnToEarth() {
    this.flyTo('earth', false);
    this.selectedId = null;
    this.callbacks.onSelect?.(null);
  }

  /** Attach OrbitalIntelligence propagator for live ISS/Tiangong/Hubble & Starlink/GPS/Galileo shells */
  setOrbitalIntel(intel) {
    this.orbitalIntel = intel;
    this._orbitTrackCache.ts = 0;
    this._orbitTrackCache.tleVersion = -1;
  }

  /** Sync live observer GPS location, real-time subsolar terminator, Moon phase, and heliocentric planetary longitudes */
  setLiveEphemeris({ location, solarSystem = [], bodySky = {} }) {
    if (location) {
      this.userLocation = { ...location };
    }
    const helioLon = {};
    let subsolarLat = 0;
    let subsolarLon = -60;
    let moonPhaseAngle = 115;
    let moonIllum = 65;
    let moonPhaseName = 'Waxing Gibbous';
    let moonLonRad = 0.8;
    let moonDistKm = 384400;

    for (const b of solarSystem) {
      if (b.id === 'sun') {
        if (typeof b.subsolarLat === 'number') subsolarLat = b.subsolarLat;
        if (typeof b.subsolarLon === 'number') subsolarLon = b.subsolarLon;
        if (typeof b.earthHelioLonDeg === 'number') helioLon.earth = b.earthHelioLonDeg * DEG;
      } else if (b.id === 'moon') {
        if (typeof b.phaseAngle === 'number') moonPhaseAngle = b.phaseAngle;
        if (typeof b.illumination === 'number') moonIllum = b.illumination;
        if (b.phaseName) moonPhaseName = b.phaseName;
        if (typeof b.helioLonDeg === 'number') moonLonRad = b.helioLonDeg * DEG;
        if (typeof b.distKm === 'number') moonDistKm = b.distKm;
      } else if (typeof b.helioLonDeg === 'number') {
        helioLon[b.id] = b.helioLonDeg * DEG;
      }
    }

    this.liveData = {
      subsolarLat,
      subsolarLon,
      helioLon,
      moonPhaseAngle,
      moonIllum,
      moonPhaseName,
      moonLonRad,
      moonDistKm,
      bodySky
    };
  }

  /** Snap simulation clock back to exact live real-time right now */
  setLiveRealTime() {
    this.liveRealTime = true;
    this.simDays = 0;
    this.timeRate = 1;
  }

  /** Current WebGL spin angle for any Solar System body (shared identically by WebGL sphere, live solar vector, and surface markers) */
  _bodySpinAngle(id) {
    const cfg = PLANET_VISUALS[id];
    const spinBase = id === 'earth' ? -0.35 : id === 'mars' ? 0.6 : id === 'jupiter' ? 1.85 : id === 'moon' ? 0.15 : 0.4;
    const spinSpeed = cfg?.spinSpeed ?? 0.08;
    return spinBase + this.earthRot * (spinSpeed / 0.075);
  }

  /** Convert geographic/selenographic/areographic (latDeg, lonDeg) on any body into its rotated/tilted world-space vector */
  _latLonToBodyWorld(bodyId, latDeg, lonDeg, radiusScale = 1.0) {
    const lat = latDeg * DEG;
    const lon = lonDeg * DEG;
    const lx = Math.cos(lat) * Math.sin(lon) * radiusScale;
    const ly = Math.sin(lat) * radiusScale;
    const lz = Math.cos(lat) * Math.cos(lon) * radiusScale;

    // Match PlanetWebGLRenderer.renderBody identically: modelMat = RotZ(-tiltRad * 0.65) * RotY(spinAngle)
    const spin = this._bodySpinAngle(bodyId);
    const cS = Math.cos(spin);
    const sS = Math.sin(spin);
    const sx = cS * lx + sS * lz;
    const sy = ly;
    const sz = -sS * lx + cS * lz;

    const tilt = -((PLANET_VISUALS[bodyId]?.tiltDeg ?? 0) * DEG) * 0.65;
    const cT = Math.cos(tilt);
    const sT = Math.sin(tilt);
    return [
      cT * sx - sT * sy,
      sT * sx + cT * sy,
      sz
    ];
  }

  _latLonToEarthWorld(latDeg, lonDeg, radiusScale = 1.0) {
    return this._latLonToBodyWorld('earth', latDeg, lonDeg, radiusScale);
  }

  /** Sub-pixel perspective projection of a world point onto any rendered 3D WebGL planetary sphere */
  _projectOnBodyGlobe(bodyId, wx, wy, wz, cx, cy, R, basis, checkHorizon = true) {
    const hasRings = Boolean(PLANET_VISUALS[bodyId]?.hasRings);
    const camDistGL = hasRings ? 12.6 : 6.15;
    const halfTan = Math.tan(12 * DEG);
    const f = 1.0 / halfTan;
    const sphereFrac = 1.0 / (Math.sqrt(camDistGL * camDistGL - 1.0) * halfTan);
    const drawHalf = R / sphereFrac;

    const dotBack = wx * basis.back[0] + wy * basis.back[1] + wz * basis.back[2];
    const xc = wx * basis.right[0] + wy * basis.right[1] + wz * basis.right[2];
    const yc = wx * basis.up[0] + wy * basis.up[1] + wz * basis.up[2];
    const depth = camDistGL - dotBack;
    if (depth <= 0.25) return { visible: false, x: cx, y: cy, dotBack, behindSphere: true };

    const x = cx + ((xc * f) / depth) * drawHalf;
    const y = cy - ((yc * f) / depth) * drawHalf;
    const screenDist = Math.hypot(x - cx, y - cy);
    const behindSphere = dotBack < 0 && screenDist < R * 0.99;

    if (checkHorizon) {
      const horizonDot = 1.0 / camDistGL;
      if (dotBack <= horizonDot + 0.025) {
        return { visible: false, x, y, dotBack, behindSphere: true };
      }
    }
    return { visible: !behindSphere, x, y, dotBack, behindSphere };
  }

  _projectOnEarthGlobe(wx, wy, wz, cx, cy, R, basis) {
    return this._projectOnBodyGlobe('earth', wx, wy, wz, cx, cy, R, basis, true);
  }

  /** Smoothly rotate 3D Earth (and fly back to Earth if needed) so the observer's live GPS location faces dead-center */
  focusOnLocation(latDeg, lonDeg, { flyIfAway = true, pauseOrbit = true, openEarthDossier = false } = {}) {
    const [wx, wy, wz] = this._latLonToEarthWorld(latDeg, lonDeg);
    const rawPitch = Math.asin(Math.max(-0.92, Math.min(0.92, wy)));
    const rawYaw = Math.atan2(wx, wz);
    const deltaYaw = ((rawYaw - this.yaw + Math.PI * 3) % TAU) - Math.PI;
    const destYaw = this.yaw + deltaYaw;

    if (pauseOrbit) {
      this.autoOrbit = false;
      this.callbacks.onAutoOrbitChange?.(false);
    }

    const awayFromEarth =
      this.focusedId !== 'earth' ||
      this.logScale > 1.35 ||
      Math.hypot(...this.focusPos) > 0.1;

    if (flyIfAway && awayFromEarth) {
      this.flyTo('earth', openEarthDossier, 0.50);
      if (this.flight) {
        this.flight.endYaw = destYaw;
        this.flight.endPitch = rawPitch;
        this.targetYaw = destYaw;
        this.targetPitch = rawPitch;
      }
    } else {
      this.flight = null;
      this.focusedId = 'earth';
      this.targetFocusPos = [0, 0, 0];
      this.targetYaw = destYaw;
      this.targetPitch = rawPitch;
      this.targetLogScale = Math.min(this.targetLogScale, 0.50);
      if (openEarthDossier) {
        this.selectedId = 'earth';
        this.callbacks.onSelect?.(COSMIC_TARGET_MAP.earth);
      }
    }
  }

  /** Fly to 3D Earth and lock camera onto a live Earth-orbiting satellite (ISS, Tiangong, or Hubble) */
  focusOnSatellite(satId) {
    const sat = this.orbitalIntel?.getStation(satId);
    if (!sat) return;
    this.layers.stations = true;
    const st = propagateSatellite(sat, new Date());
    this.focusOnLocation(st.lat, st.lon, { flyIfAway: true, pauseOrbit: true, openEarthDossier: false });
    this.selectedId = `sat:${satId}`;
    this.callbacks.onSelectSatellite?.(satId);
  }

  _drawUserLocationBeacon(ctx, cx, cy, R, basis, sunWorld, weight, t) {
    if (!this.userLocation || R < 38) return;
    const { lat, lon, label, isGps } = this.userLocation;
    const [wx, wy, wz] = this._latLonToEarthWorld(lat, lon);
    const pt = this._projectOnEarthGlobe(wx, wy, wz, cx, cy, R, basis);
    if (!pt.visible) return;

    // Determine live local day/night right at the observer's coordinates
    const sunDot = wx * sunWorld[0] + wy * sunWorld[1] + wz * sunWorld[2];
    const phaseTag = sunDot > 0.08 ? 'DAY' : sunDot > -0.10 ? 'TWILIGHT' : 'NIGHT';
    const shortLoc = (label || 'YOU')
      .replace(/\s*\(GPS\)/gi, '')
      .replace(/\s*\(Default\)/gi, '')
      .replace(/^GPS\s+/i, '')
      .trim();
    const displayLoc = shortLoc.length > 18 ? `${shortLoc.slice(0, 17)}…` : shortLoc;

    ctx.save();
    ctx.globalAlpha = weight * Math.min(1, (pt.dotBack - 0.17) * 4.5);

    // Animated expanding NASA radar pulse ring
    const pulsePhase = (t * 0.85) % 1;
    const pulseR = 5 + pulsePhase * 18;
    ctx.strokeStyle = isGps ? `rgba(56, 232, 168, ${(1 - pulsePhase) * 0.85})` : `rgba(252, 61, 33, ${(1 - pulsePhase) * 0.85})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pulseR, 0, TAU);
    ctx.stroke();

    // Inner glowing reticle ring
    ctx.strokeStyle = isGps ? '#38e8a8' : '#fc3d21';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 6.2, 0, TAU);
    ctx.stroke();

    // Crisp bright core dot
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 2.7, 0, TAU);
    ctx.fill();

    // Leader pill tag showing observer city/GPS + live DAY/NIGHT
    if (this.showLabels) {
      const tagText = `${isGps ? 'GPS' : 'LOC'} · ${displayLoc.toUpperCase()} · ${phaseTag}`;
      ctx.font = '600 9.5px "IBM Plex Mono", ui-monospace, monospace';
      const tw = ctx.measureText(tagText).width;
      const padX = 7;
      const boxH = 19;
      const bx = pt.x + 12;
      const by = pt.y - boxH * 0.5;

      ctx.fillStyle = 'rgba(6, 13, 28, 0.84)';
      ctx.strokeStyle = isGps ? 'rgba(56, 232, 168, 0.72)' : 'rgba(252, 61, 33, 0.72)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(bx, by, tw + padX * 2, boxH, 999);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f4f7fc';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(tagText, bx + padX, pt.y + 0.5);
    }

    ctx.restore();
  }

  /** Render live Earth-orbiting Space Stations (ISS, Tiangong, Hubble) + Starlink LEO + GPS/Galileo MEO */
  _drawEarthSatellites(ctx, cx, cy, R, basis, weight, t, pass) {
    if (!this.orbitalIntel || R < 28) return;
    const now = new Date(Date.now() + (this.liveRealTime ? 0 : this.simDays * 86400000));
    const isBack = pass === 'back';

    ctx.save();
    ctx.globalAlpha = weight;

    // 1. Space Stations & Observatories (ISS, Tiangong, Hubble) with 3D inclined orbital tracks
    if (this.layers.stations) {
      // Refresh orbital track polyline cache every 12 seconds or immediately when live TLEs update
      const tleVer = this.orbitalIntel.tleVersion || 0;
      if (Date.now() - this._orbitTrackCache.ts > 12000 || this._orbitTrackCache.tleVersion !== tleVer || !this.liveRealTime) {
        this._orbitTrackCache.tracks.clear();
        for (const sat of this.orbitalIntel.stations) {
          this._orbitTrackCache.tracks.set(sat.id, computeSatelliteOrbitTrack(sat, now, 128));
        }
        this._orbitTrackCache.ts = Date.now();
        this._orbitTrackCache.tleVersion = tleVer;
      }

      for (const sat of this.orbitalIntel.stations) {
        const altScale = sat.id === 'hubble' ? 1.135 : sat.id === 'iss' ? 1.105 : 1.092;
        const isSelected = this.selectedId === `sat:${sat.id}`;
        const track = this._orbitTrackCache.tracks.get(sat.id) || [];

        // Draw orbital path ring (split cleanly into back half behind Earth & front half in front)
        ctx.strokeStyle = isSelected
          ? (isBack ? 'rgba(252, 61, 33, 0.35)' : sat.color)
          : sat.id === 'iss'
            ? (isBack ? 'rgba(80, 174, 255, 0.34)' : 'rgba(80, 174, 255, 0.72)')
            : sat.id === 'tiangong'
              ? (isBack ? 'rgba(255, 173, 66, 0.24)' : 'rgba(255, 173, 66, 0.58)')
              : (isBack ? 'rgba(120, 196, 255, 0.20)' : 'rgba(120, 196, 255, 0.48)');
        ctx.lineWidth = isSelected ? 2.0 : sat.id === 'iss' ? 1.35 : 1.0;
        ctx.beginPath();
        let started = false;
        let prevX = 0, prevY = 0;
        for (let i = 0; i < track.length; i++) {
          const tp = track[i];
          const [wx, wy, wz] = this._latLonToEarthWorld(tp.lat, tp.lon, altScale);
          const p = this._projectOnBodyGlobe('earth', wx, wy, wz, cx, cy, R, basis, false);
          const ptIsBack = p.dotBack < 0;
          if (ptIsBack === isBack && (!isBack || !p.behindSphere)) {
            if (!started || Math.hypot(p.x - prevX, p.y - prevY) > R * 0.45) {
              ctx.moveTo(p.x, p.y);
              started = true;
            } else {
              ctx.lineTo(p.x, p.y);
            }
            prevX = p.x;
            prevY = p.y;
          } else {
            started = false;
          }
        }
        ctx.stroke();

        // Draw live spacecraft marker & clickable target
        const st = propagateSatellite(sat, now);
        const [wx, wy, wz] = this._latLonToEarthWorld(st.lat, st.lon, altScale);
        const p = this._projectOnBodyGlobe('earth', wx, wy, wz, cx, cy, R, basis, false);
        const satIsBack = p.dotBack < 0;
        if (satIsBack === isBack && !p.behindSphere) {
          ctx.fillStyle = sat.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, isSelected ? 4.4 : 3.4, 0, TAU);
          ctx.fill();

          ctx.strokeStyle = sat.color;
          ctx.globalAlpha = weight * (isSelected ? 0.85 : 0.55);
          ctx.lineWidth = isSelected ? 1.6 : 1.2;
          ctx.beginPath();
          ctx.arc(p.x, p.y, (isSelected ? 9.5 : 7) + Math.sin(t * 4.2 + sat.norad) * 1.5, 0, TAU);
          ctx.stroke();
          ctx.globalAlpha = weight;

          if (this.showLabels && R > 52) {
            ctx.font = '600 9.5px "IBM Plex Mono", ui-monospace, monospace';
            ctx.fillStyle = isSelected ? '#ffffff' : 'rgba(244, 247, 252, 0.92)';
            const placeLeft = p.x > cx + R * 0.65;
            ctx.textAlign = placeLeft ? 'right' : 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText(`${sat.shortName.toUpperCase()} · ${Math.round(st.altKm)} KM`, placeLeft ? p.x - 11 : p.x + 11, p.y);
          }

          this.hitTargets.push({
            id: `sat:${sat.id}`,
            x: p.x,
            y: p.y,
            radius: 22,
            priority: 8
          });
        }
      }
    }

    // 2. Starlink Multi-Plane LEO Constellation Shell
    if (this.layers.starlink && this.orbitalIntel.shells?.starlink) {
      for (const sat of this.orbitalIntel.shells.starlink) {
        const st = propagateSatellite(sat, now);
        const [wx, wy, wz] = this._latLonToEarthWorld(st.lat, st.lon, 1.145);
        const p = this._projectOnBodyGlobe('earth', wx, wy, wz, cx, cy, R, basis, false);
        const ptIsBack = p.dotBack < 0;
        if (ptIsBack !== isBack || p.behindSphere) continue;
        ctx.fillStyle = isBack ? 'rgba(136, 212, 255, 0.5)' : 'rgba(170, 232, 255, 0.92)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, isBack ? 1.5 : 2.1, 0, TAU);
        ctx.fill();
      }
    }

    // 3. GPS (Gold) & Galileo (Azure) MEO Navigation Constellations
    if (this.layers.nav && this.orbitalIntel.shells?.nav) {
      for (const sat of this.orbitalIntel.shells.nav) {
        const st = propagateSatellite(sat, now);
        const rScale = sat.constellation === 'Galileo' ? 1.62 : 1.52;
        const [wx, wy, wz] = this._latLonToEarthWorld(st.lat, st.lon, rScale);
        const p = this._projectOnBodyGlobe('earth', wx, wy, wz, cx, cy, R, basis, false);
        const ptIsBack = p.dotBack < 0;
        if (ptIsBack !== isBack || p.behindSphere) continue;
        ctx.fillStyle = sat.color;
        ctx.globalAlpha = weight * (isBack ? 0.52 : 0.92);
        ctx.beginPath();
        ctx.arc(p.x, p.y, isBack ? 1.9 : 2.6, 0, TAU);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  /** Render 3D planetary surface landmarks (Apollo/Artemis/Craters on Moon, Rovers/Olympus Mons on Mars) */
  _drawBodyLandmarks(ctx, bodyId, cx, cy, R, basis, weight, t) {
    if (!this.layers.landmarks || R < 55) return;
    const list = BODY_LANDMARKS[bodyId];
    if (!list || list.length === 0) return;

    ctx.save();
    for (const lm of list) {
      const [wx, wy, wz] = this._latLonToBodyWorld(bodyId, lm.lat, lm.lon, 1.0);
      const pt = this._projectOnBodyGlobe(bodyId, wx, wy, wz, cx, cy, R, basis, true);
      if (!pt.visible) continue;

      const edgeAlpha = Math.max(0, Math.min(1, (pt.dotBack - 0.19) * 4.2));
      if (edgeAlpha < 0.08) continue;

      ctx.globalAlpha = weight * edgeAlpha;

      // Active rovers & Artemis site get a live subtle radar pulse
      if (lm.kind === 'active') {
        const pulse = (t * 0.75 + lm.lat) % 1;
        ctx.strokeStyle = lm.color;
        ctx.globalAlpha = weight * edgeAlpha * (1 - pulse) * 0.8;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 4 + pulse * 12, 0, TAU);
        ctx.stroke();
        ctx.globalAlpha = weight * edgeAlpha;
      }

      // Pin ring + core
      ctx.strokeStyle = lm.color;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, lm.kind === 'feature' ? 3.8 : 4.8, 0, TAU);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 1.9, 0, TAU);
      ctx.fill();

      if (this.showLabels) {
        ctx.font = '600 9px "IBM Plex Mono", ui-monospace, monospace';
        const tw = ctx.measureText(lm.name).width;
        const bx = pt.x + 9;
        const by = pt.y - 8;
        ctx.fillStyle = 'rgba(5, 11, 24, 0.76)';
        ctx.strokeStyle = lm.color;
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.roundRect(bx, by, tw + 10, 16, 999);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#f2f6ff';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(lm.name, bx + 5, pt.y);
      }
    }
    ctx.restore();
  }

  /** Render live deep-space orbiters around Moon (LRO/CAPSTONE), Mars (MRO/MAVEN), and Sun (Parker/Solar Orbiter) */
  _drawBodyOrbiters(ctx, bodyId, cx, cy, R, camDist, focal, basis, weight, t, pass) {
    if (!this.layers.landmarks || R < 38) return;
    const list = BODY_ORBITERS[bodyId];
    if (!list || list.length === 0) return;

    const isBack = pass === 'back';
    ctx.save();
    ctx.globalAlpha = weight;

    for (const orb of list) {
      const inc = orb.incDeg * DEG;
      const a = orb.phase + t * orb.speed * (this.timeRate === 0 ? 0 : 1);
      const ox = Math.cos(a) * orb.r;
      const oy = Math.sin(a) * orb.r * Math.sin(inc);
      const oz = Math.sin(a) * orb.r * Math.cos(inc);
      const pt = this._projectPoint(ox, oy, oz, camDist, focal, basis);
      if (!pt.visible) continue;

      const orbIsBack = pt.z > camDist;
      if (orbIsBack !== isBack) continue;
      if (orbIsBack && Math.hypot(pt.x - cx, pt.y - cy) < R * 0.98) continue;

      ctx.fillStyle = orb.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 2.8, 0, TAU);
      ctx.fill();

      ctx.strokeStyle = orb.color;
      ctx.globalAlpha = weight * 0.45;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 6.2, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = weight;

      if (this.showLabels && R > 52) {
        ctx.font = '600 9px "IBM Plex Mono", ui-monospace, monospace';
        ctx.fillStyle = 'rgba(232, 242, 255, 0.92)';
        const placeLeft = pt.x > cx + R * 0.55;
        ctx.textAlign = placeLeft ? 'right' : 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(orb.name, placeLeft ? pt.x - 9 : pt.x + 9, pt.y);
      }
    }
    ctx.restore();
  }

  hitTest(px, py) {
    let best = null;
    let bestScore = Infinity;
    for (const h of this.hitTargets) {
      const d = Math.hypot(h.x - px, h.y - py);
      if (d <= h.radius) {
        const score = d - (h.priority || 0);
        if (score < bestScore) {
          bestScore = score;
          best = h;
        }
      }
    }
    return best;
  }

  // ==========================================================================
  // 3D Camera Basis & Projection Math
  // ==========================================================================

  _getCameraBasis() {
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    // Forward looks from camera toward origin; right & up form orthonormal screen axes
    const back = [cp * sy, sp, cp * cy];
    const right = [cy, 0, -sy];
    const up = [
      back[1] * right[2] - back[2] * right[1],
      back[2] * right[0] - back[0] * right[2],
      back[0] * right[1] - back[1] * right[0]
    ];
    return { right, up, back };
  }

  _projectPoint(wx, wy, wz, camDist, focal, basis) {
    // Camera sits at basis.back * camDist looking at [0,0,0]
    const rx = wx - basis.back[0] * camDist;
    const ry = wy - basis.back[1] * camDist;
    const rz = wz - basis.back[2] * camDist;

    const xc = rx * basis.right[0] + ry * basis.right[1] + rz * basis.right[2];
    const yc = rx * basis.up[0] + ry * basis.up[1] + rz * basis.up[2];
    const zc = -(rx * basis.back[0] + ry * basis.back[1] + rz * basis.back[2]); // positive in front of camera

    if (zc <= 0.08) return { visible: false, x: 0, y: 0, z: zc, scale: 0 };
    const scale = focal / zc;
    const x = this.width * 0.5 + xc * scale;
    const y = this.height * 0.5 + this.centerYOffset - yc * scale;
    const pad = 180;
    const visible = x > -pad && x < this.width + pad && y > -pad && y < this.height + pad;
    return { visible, x, y, z: zc, scale };
  }

  // Compute current live telemetry readout for NASA bottom HUD
  getTelemetry() {
    const s = this.logScale;
    const focused = COSMIC_TARGET_MAP[this.focusedId];
    let realm = 'Earth Orbit';
    let realmId = 'earth';
    let scaleText = '12,742 km';

    if (focused && focused.kind === 'galaxy' && focused.id !== 'milky-way') {
      const isLocal = focused.distMly < 4.0;
      realm = isLocal ? 'Local Group' : 'Deep Universe';
      realmId = isLocal ? 'local-group' : 'deep-space';
      scaleText = focused.distanceLabel;
    } else if (s < 1.65) {
      const bodyId = this._isSolarBody(this.focusedId) ? this.focusedId : 'earth';
      const bodyName = bodyId === 'moon' ? 'Lunar Orbit'
        : bodyId === 'sun' ? 'Solar Corona'
          : `${(COSMIC_TARGET_MAP[bodyId]?.name || 'Earth').replace(/^The /, '')} Orbit`;
      realm = bodyName;
      realmId = bodyId === 'earth' || bodyId === 'moon' ? 'earth' : 'solar';
      const baseKm = bodyId === 'sun' ? 42000 : bodyId === 'jupiter' || bodyId === 'saturn' ? 8500 : bodyId === 'moon' ? 140 : 320;
      const altKm = Math.round(baseKm * Math.pow(10, Math.max(0, s + 0.12) * 1.42));
      scaleText = altKm < 10000 ? `${altKm.toLocaleString()} km ALT` : `${(altKm / 1000).toFixed(1)}k km`;
    } else if (s < 4.35) {
      realm = 'Solar System';
      realmId = 'solar';
      const au = (0.04 * Math.pow(10, (s - 1.65) * 1.15));
      scaleText = au < 10 ? `${au.toFixed(2)} AU` : `${au.toFixed(1)} AU`;
    } else if (s < 5.95) {
      realm = 'Local Stars';
      realmId = 'stars';
      const ly = Math.round(1.5 * Math.pow(10, (s - 4.35) * 2.05));
      scaleText = `${ly.toLocaleString()} ly`;
    } else if (s < 7.35) {
      realm = 'Milky Way';
      realmId = 'milky-way';
      const kly = (4.5 * Math.pow(10, (s - 5.95) * 1.12));
      scaleText = kly < 1000 ? `${kly.toFixed(1)} kly` : `${(kly / 1000).toFixed(2)} Mly`;
    } else if (s < 8.55) {
      realm = 'Local Group';
      realmId = 'local-group';
      const mly = (0.35 * Math.pow(10, (s - 7.35) * 1.2));
      scaleText = `${mly.toFixed(2)} Mly`;
    } else {
      realm = 'Deep Universe';
      realmId = 'deep-space';
      const mly = (9.5 * Math.pow(10, (s - 8.55) * 0.72));
      scaleText = `${mly.toFixed(1)} Mly`;
    }

    return {
      realm,
      realmId,
      scaleText,
      logScale: s,
      focusedName: focused ? focused.name : 'Deep Space',
      focusedId: this.focusedId,
      isWarping: Boolean(this.flight && this.flight.hasWarp),
      warpTarget: this.flight ? this.flight.targetName : null,
      warpEnergy: this.warpEnergy
    };
  }

  // ==========================================================================
  // Main 60 FPS Render Loop
  // ==========================================================================

  render(nowMs) {
    const dt = this.lastFrameMs ? Math.min(0.05, (nowMs - this.lastFrameMs) * 0.001) : 0.016;
    this.lastFrameMs = nowMs;
    const t = nowMs * 0.001;

    // 1. Advance time simulation (locked to live real-time UTC when liveRealTime is active)
    if (!this.liveRealTime) {
      this.earthRot += dt * 0.075 * (this.timeRate === 0 ? 0 : Math.min(18, Math.pow(this.timeRate, 0.42)));
      this.simDays += dt * 2.4 * this.timeRate;
    }

    // 2. Advance active warp flight OR smooth orbital damping
    if (this.flight) {
      const f = this.flight;
      const raw = Math.min(1, (nowMs - f.startMs) / f.duration);
      const ease = raw < 0.5 ? 4 * raw * raw * raw : 1 - Math.pow(-2 * raw + 2, 3) / 2;

      if (f.isPlanetHop && raw >= 0.48 && this.focusedId !== f.targetId) {
        this.focusedId = f.targetId;
      }

      for (let i = 0; i < 3; i++) {
        this.focusPos[i] = f.startPos[i] + (f.endPos[i] - f.startPos[i]) * ease;
      }
      const inv = 1 - ease;
      this.logScale = inv * inv * f.startScale + 2 * inv * ease * f.midScale + ease * ease * f.endScale;
      this.pitch = f.startPitch + (f.endPitch - f.startPitch) * ease;
      this.yaw = f.startYaw + (f.endYaw - f.startYaw) * ease;

      this.targetFocusPos = [...this.focusPos];
      this.targetLogScale = this.logScale;
      this.targetPitch = this.pitch;
      this.targetYaw = this.yaw;

      this.warpEnergy = f.hasWarp ? Math.sin(raw * Math.PI) : 0;

      if (raw >= 1) {
        this.focusedId = f.targetId;
        this.focusPos = [...f.endPos];
        this.targetFocusPos = [...f.endPos];
        this.logScale = f.endScale;
        this.targetLogScale = f.endScale;
        this.flight = null;
        this.warpEnergy = 0;
        this.callbacks.onFlightEnd?.(COSMIC_TARGET_MAP[f.targetId]);
      }
    } else {
      if (this.autoOrbit) {
        this.targetYaw += dt * 0.085;
      }
      const lerp = 1 - Math.exp(-8.5 * dt);
      this.yaw += (this.targetYaw - this.yaw) * lerp;
      this.pitch += (this.targetPitch - this.pitch) * lerp;
      this.logScale += (this.targetLogScale - this.logScale) * lerp;
      for (let i = 0; i < 3; i++) {
        this.focusPos[i] += (this.targetFocusPos[i] - this.focusPos[i]) * lerp;
      }
      this.warpEnergy = Math.max(0, this.warpEnergy - dt * 3.0);
    }

    // 3. Begin frame
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const isMobileDossierOpen =
      w < 760 && this.selectedId && !document.body.classList.contains('fs-cinema');
    const targetOffsetY = isMobileDossierOpen ? -h * 0.215 : 0;
    this.centerYOffset += (targetOffsetY - this.centerYOffset) * (1 - Math.exp(-9 * dt));
    const basis = this._getCameraBasis();
    const focal = Math.min(w, h) * 1.08;

    this.hitTargets = [];

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Deep cosmos backdrop (pure #000000 in OLED dark-sky mode)
    if (this.oledBlack) {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, w, h);
    } else {
      const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.85);
      bgGrad.addColorStop(0, '#071124');
      bgGrad.addColorStop(0.55, '#040813');
      bgGrad.addColorStop(1, '#02040a');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);
    }

    // Layer 0: Infinite deep-space starfield
    this._drawDeepStarfield(ctx, w, h, basis, t);

    // Compute realm blend weights from continuous logScale (smooth cross-fades!)
    const s = this.logScale;
    const atHomeGalaxy = Math.hypot(...this.focusPos) < 1.8;

    const closeUpWeight = atHomeGalaxy ? Math.max(0, Math.min(1, 1 - (s - 1.35) / 0.85)) : 0;
    const solarWeight = atHomeGalaxy ? this._bandWeight(s, 1.45, 2.25, 4.15, 4.95) : 0;
    const localWeight = atHomeGalaxy ? this._bandWeight(s, 4.15, 4.85, 5.85, 6.55) : 0;
    const galaxyWeight = Math.max(0, Math.min(1, (s - 5.55) / 0.95));

    // Layer 1: Intergalactic Universe & 12 3D Galaxies (Realm 4)
    if (galaxyWeight > 0.01) {
      this._drawGalaxiesRealm(ctx, w, h, basis, focal, galaxyWeight, t);
    }

    // Layer 2: Local Stellar Neighborhood (Realm 3)
    if (localWeight > 0.01) {
      this._drawLocalStarsRealm(ctx, w, h, basis, focal, localWeight, t);
    }

    // Layer 3: 3D Solar System (Realm 2)
    if (solarWeight > 0.01) {
      this._drawSolarSystemRealm(ctx, w, h, basis, focal, solarWeight, t);
    }

    // Layer 4: Close-Up Real 3D Photographic World Inspection (Earth, Moon, Sun, Mercury..Neptune)
    if (closeUpWeight > 0.01) {
      this._drawCloseUpBodyRealm(ctx, w, h, basis, focal, closeUpWeight, t);
    }

    // Layer 5: Relativistic Warp-Flight Light Streaks
    if (this.warpEnergy > 0.02) {
      this._drawWarpStreaks(ctx, w, h, dt);
    }

    ctx.restore();
  }

  _bandWeight(s, fadeIn0, fadeIn1, fadeOut0, fadeOut1) {
    if (s <= fadeIn0 || s >= fadeOut1) return 0;
    const a = s < fadeIn1 ? (s - fadeIn0) / (fadeIn1 - fadeIn0) : 1;
    const b = s > fadeOut0 ? (fadeOut1 - s) / (fadeOut1 - fadeOut0) : 1;
    return Math.max(0, Math.min(1, a * b));
  }

  // ==========================================================================
  // Layer 0: Deep Space Background Starfield
  // ==========================================================================

  _drawDeepStarfield(ctx, w, h, basis, t) {
    const focal = Math.min(w, h) * 0.95;
    ctx.save();
    for (let i = 0; i < this.bgStars.length; i++) {
      const st = this.bgStars[i];
      const [dx, dy, dz] = st.dir;
      const zc = -(dx * basis.back[0] + dy * basis.back[1] + dz * basis.back[2]);
      if (zc <= 0.08) continue;
      const xc = dx * basis.right[0] + dy * basis.right[1] + dz * basis.right[2];
      const yc = dx * basis.up[0] + dy * basis.up[1] + dz * basis.up[2];
      const x = w * 0.5 + (xc / zc) * focal;
      const y = h * 0.5 - (yc / zc) * focal;
      if (x < -4 || x > w + 4 || y < -4 || y > h + 4) continue;

      const tw = 0.78 + 0.22 * Math.sin(t * 1.8 + st.phase);
      ctx.globalAlpha = st.a * tw;
      ctx.fillStyle = st.color;
      ctx.beginPath();
      ctx.arc(x, y, st.r, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  // ==========================================================================
  // Helper: Draw Any Solar System World via Real 3D WebGL NASA Texture
  // ==========================================================================

  _drawTexturedBody(ctx, id, cx, cy, R, basis, sunWorld, t) {
    if (!this.planetGL || !this.planetGL.hasBody(id) || R < 2.2) return false;
    const cfg = PLANET_VISUALS[id];
    const spinBase = id === 'earth' ? -0.35 : id === 'mars' ? 0.6 : id === 'jupiter' ? 1.85 : id === 'moon' ? 0.15 : 0.4;
    const spinSpeed = cfg?.spinSpeed ?? 0.08;
    const spinAngle = spinBase + this.earthRot * (spinSpeed / 0.075);
    const targetPx = Math.ceil(R * (cfg?.hasRings ? 5.6 : 2.8) * this.dpr);

    const res = this.planetGL.renderBody({
      id,
      basis,
      spinAngle,
      sunWorld,
      time: t,
      targetPx
    });
    if (!res) return false;

    const drawHalf = R / res.sphereFrac;
    ctx.drawImage(
      res.canvas,
      0,
      0,
      res.renderSize,
      res.renderSize,
      cx - drawHalf,
      cy - drawHalf,
      drawHalf * 2,
      drawHalf * 2
    );
    return true;
  }

  // ==========================================================================
  // Layer 4: Close-Up Real 3D Photorealistic World Inspection (All 10 Worlds!)
  // ==========================================================================

  _drawCloseUpBodyRealm(ctx, w, h, basis, focal, weight, t) {
    const bodyId = this._isSolarBody(this.focusedId) ? this.focusedId : 'earth';
    const body = COSMIC_TARGET_MAP[bodyId] || COSMIC_TARGET_MAP.earth;

    // Smooth continuous zoom: logScale 0.05 -> ultra-close low planetary orbit, 0.56 -> hero globe, 2.1 -> shrinks onto orbit
    const camDist = 1.65 * Math.pow(3.45, this.logScale);
    const R = Math.min(w, h) * 1.15 / camDist;
    if (R < 3) return;

    const cx = w * 0.5;
    const cy = h * 0.5 + this.centerYOffset;

    // Determine lighting vector:
    // - Earth: TRUE real-time solar terminator right now (subsolarLat, subsolarLon) so day/night matches your GPS clock!
    // - Moon:  TRUE live lunar phase tonight (hemisphere-accurate waxing/waning illumination!)
    // - Other planets: heroic NASA spacecraft 3/4 illumination so every surface stays vividly inspectable
    let sunWorld;
    let sunCamX;
    let sunCamY;

    if (bodyId === 'earth' && this.liveData) {
      sunWorld = this._latLonToEarthWorld(this.liveData.subsolarLat, this.liveData.subsolarLon);
      sunCamX = sunWorld[0] * basis.right[0] + sunWorld[1] * basis.right[1] + sunWorld[2] * basis.right[2];
      sunCamY = -(sunWorld[0] * basis.up[0] + sunWorld[1] * basis.up[1] + sunWorld[2] * basis.up[2]);
    } else if (bodyId === 'moon' && this.liveData) {
      const phaseRad = this.liveData.moonPhaseAngle * DEG;
      const hemiSign = this.userLocation && this.userLocation.lat < 0 ? -1 : 1;
      const sunR = hemiSign * Math.sin(phaseRad);
      const sunU = 0.14;
      const sunB = -Math.cos(phaseRad);
      sunWorld = [
        basis.right[0] * sunR + basis.up[0] * sunU + basis.back[0] * sunB,
        basis.right[1] * sunR + basis.up[1] * sunU + basis.back[1] * sunB,
        basis.right[2] * sunR + basis.up[2] * sunU + basis.back[2] * sunB
      ];
      sunCamX = sunR;
      sunCamY = -sunU;
    } else {
      const sunR = bodyId === 'earth' ? -0.78 : -0.58;
      const sunU = bodyId === 'earth' ? 0.24 : 0.30;
      const sunB = bodyId === 'earth' ? 0.58 : 0.76;
      sunWorld = [
        basis.right[0] * sunR + basis.up[0] * sunU + basis.back[0] * sunB,
        basis.right[1] * sunR + basis.up[1] * sunU + basis.back[1] * sunB,
        basis.right[2] * sunR + basis.up[2] * sunU + basis.back[2] * sunB
      ];
      sunCamX = sunR;
      sunCamY = -sunU;
    }

    ctx.save();
    ctx.globalAlpha = weight;

    // --- Body-specific background companions (behind central world) ---
    let moonP = null, earthriseP = null;
    const moonDist = 3.25;

    if (bodyId === 'earth') {
      const moonAngle = (this.liveData?.moonLonRad ?? 0.8) + this.simDays * 0.045;
      moonP = this._projectPoint(
        Math.cos(moonAngle) * moonDist,
        Math.sin(moonAngle) * moonDist * 0.16,
        Math.sin(moonAngle) * moonDist,
        camDist,
        focal,
        basis
      );
      this._drawEarthOrbitRing(ctx, moonDist, 9 * DEG, camDist, focal, basis, 'rgba(180, 206, 240, 0.18)', 1.0, true);
      this._drawEarthSatellites(ctx, cx, cy, R, basis, weight, t, 'back');
      if (moonP.visible && moonP.z > camDist) {
        this._drawCompanionWorld(ctx, 'moon', 'MOON', moonP, Math.max(6, Math.min(34, R * 0.25)), basis, sunWorld, weight, t);
      }
    } else if (bodyId === 'moon') {
      // Dramatic Earthrise hanging in the lunar sky + back-side lunar orbiters!
      const ea = 2.55 + this.simDays * 0.015;
      earthriseP = this._projectPoint(Math.cos(ea) * 3.6, 0.72, Math.sin(ea) * 3.6, camDist, focal, basis);
      if (earthriseP.visible && earthriseP.z > camDist) {
        this._drawCompanionWorld(ctx, 'earth', 'EARTH · 384k KM', earthriseP, Math.max(12, Math.min(48, R * 0.34)), basis, sunWorld, weight, t);
      }
      this._drawBodyOrbiters(ctx, 'moon', cx, cy, R, camDist, focal, basis, weight, t, 'back');
    } else if (bodyId === 'mars' || bodyId === 'sun') {
      this._drawBodyOrbiters(ctx, bodyId, cx, cy, R, camDist, focal, basis, weight, t, 'back');
    }

    // Subtle outer atmospheric or solar corona glow behind the 3D WebGL sphere
    if (bodyId === 'sun') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const c1 = R * 2.45;
      ctx.globalAlpha = weight * 0.72;
      ctx.drawImage(this.sprites.gold, cx - c1, cy - c1, c1 * 2, c1 * 2);
      const c2 = R * 1.55;
      ctx.globalAlpha = weight * 0.45;
      ctx.drawImage(this.sprites.red, cx - c2, cy - c2, c2 * 2, c2 * 2);
      ctx.restore();
    } else if (bodyId === 'earth' || bodyId === 'mars' || bodyId === 'venus' || bodyId === 'neptune' || bodyId === 'uranus') {
      const glowCols = {
        earth: ['rgba(72, 174, 255, 0.42)', 'rgba(32, 126, 255, 0.16)'],
        mars: ['rgba(255, 134, 82, 0.30)', 'rgba(210, 82, 42, 0.10)'],
        venus: ['rgba(255, 214, 134, 0.36)', 'rgba(230, 174, 82, 0.12)'],
        neptune: ['rgba(74, 140, 255, 0.40)', 'rgba(36, 86, 230, 0.14)'],
        uranus: ['rgba(136, 224, 242, 0.34)', 'rgba(72, 184, 214, 0.12)']
      }[bodyId];
      const atmoGrad = ctx.createRadialGradient(
        cx + sunCamX * R * 0.22,
        cy + sunCamY * R * 0.22,
        R * 0.88,
        cx,
        cy,
        R * 1.24
      );
      atmoGrad.addColorStop(0, glowCols[0]);
      atmoGrad.addColorStop(0.5, glowCols[1]);
      atmoGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = atmoGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.24, 0, TAU);
      ctx.fill();
    }

    // --- Render the REAL 3D NASA WebGL Textured Sphere (with seamless Canvas fallback!) ---
    const renderedGL = this._drawTexturedBody(ctx, bodyId, cx, cy, R, basis, sunWorld, t);
    if (!renderedGL) {
      this._drawFallbackPlanetSphere(ctx, body, cx, cy, R, sunCamX, sunCamY);
    }

    // --- Body-specific surface landmarks & foreground orbital companions (in front of central world) ---
    if (bodyId === 'earth') {
      // Pin the user's live GPS / observer location directly onto the 3D Earth surface!
      this._drawUserLocationBeacon(ctx, cx, cy, R, basis, sunWorld, weight, t);
      this._drawEarthOrbitRing(ctx, moonDist, 9 * DEG, camDist, focal, basis, 'rgba(196, 220, 248, 0.28)', 1.0, false);
      this._drawEarthSatellites(ctx, cx, cy, R, basis, weight, t, 'front');
      if (moonP && moonP.visible && moonP.z <= camDist) {
        this._drawCompanionWorld(ctx, 'moon', 'MOON', moonP, Math.max(6, Math.min(34, R * 0.25)), basis, sunWorld, weight, t);
      }
    } else if (bodyId === 'moon') {
      this._drawBodyLandmarks(ctx, 'moon', cx, cy, R, basis, weight, t);
      this._drawBodyOrbiters(ctx, 'moon', cx, cy, R, camDist, focal, basis, weight, t, 'front');
      if (earthriseP && earthriseP.visible && earthriseP.z <= camDist) {
        this._drawCompanionWorld(ctx, 'earth', 'EARTH · 384k KM', earthriseP, Math.max(12, Math.min(48, R * 0.34)), basis, sunWorld, weight, t);
      }
    } else if (bodyId === 'sun') {
      this._drawBodyOrbiters(ctx, 'sun', cx, cy, R, camDist, focal, basis, weight, t, 'front');
    } else if (bodyId === 'jupiter') {
      // Orbiting Galilean moons (Io, Europa, Ganymede, Callisto)
      const moons = [
        { name: 'IO', r: 1.55, speed: 0.45, col: '#f5d27a', ph: 0.4 },
        { name: 'EUROPA', r: 1.92, speed: 0.30, col: '#dce8f5', ph: 2.2 },
        { name: 'GANYMEDE', r: 2.38, speed: 0.20, col: '#c7c2b8', ph: 4.1 },
        { name: 'CALLISTO', r: 2.90, speed: 0.12, col: '#9e978e', ph: 5.5 }
      ];
      for (const m of moons) {
        const a = m.ph + t * m.speed * (this.timeRate === 0 ? 0 : 1);
        const mp = this._projectPoint(Math.cos(a) * m.r, 0, Math.sin(a) * m.r, camDist, focal, basis);
        if (!mp.visible) continue;
        if (mp.z > camDist && Math.hypot(mp.x - cx, mp.y - cy) < R * 0.98) continue;
        ctx.fillStyle = m.col;
        ctx.beginPath();
        ctx.arc(mp.x, mp.y, 3.2, 0, TAU);
        ctx.fill();
        if (this.showLabels && R > 50) {
          ctx.font = '500 9.5px "IBM Plex Mono", ui-monospace, monospace';
          ctx.fillStyle = 'rgba(218, 232, 250, 0.85)';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(m.name, mp.x + 7, mp.y);
        }
      }
    } else if (bodyId === 'saturn') {
      // Orbiting Titan moon beyond the A ring
      const ta = 0.7 + t * 0.16 * (this.timeRate === 0 ? 0 : 1);
      const tp = this._projectPoint(Math.cos(ta) * 2.95, 0.18, Math.sin(ta) * 2.95, camDist, focal, basis);
      if (tp.visible && (tp.z < camDist || Math.hypot(tp.x - cx, tp.y - cy) > R * 1.1)) {
        ctx.fillStyle = '#e8ba72';
        ctx.beginPath();
        ctx.arc(tp.x, tp.y, 4.2, 0, TAU);
        ctx.fill();
        if (this.showLabels && R > 40) {
          ctx.font = '500 9.5px "IBM Plex Mono", ui-monospace, monospace';
          ctx.fillStyle = 'rgba(244, 224, 184, 0.88)';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText('TITAN', tp.x + 8, tp.y);
        }
      }
    } else if (bodyId === 'mars') {
      this._drawBodyLandmarks(ctx, 'mars', cx, cy, R, basis, weight, t);
      this._drawBodyOrbiters(ctx, 'mars', cx, cy, R, camDist, focal, basis, weight, t, 'front');
      const pa = 1.2 + t * 0.42 * (this.timeRate === 0 ? 0 : 1);
      const pp = this._projectPoint(Math.cos(pa) * 1.48, Math.sin(pa) * 0.12, Math.sin(pa) * 1.48, camDist, focal, basis);
      if (pp.visible && (pp.z < camDist || Math.hypot(pp.x - cx, pp.y - cy) > R * 0.98)) {
        ctx.fillStyle = '#cfc2b8';
        ctx.beginPath();
        ctx.arc(pp.x, pp.y, 2.8, 0, TAU);
        ctx.fill();
        if (this.showLabels && R > 55) {
          ctx.font = '500 9.5px "IBM Plex Mono", ui-monospace, monospace';
          ctx.fillStyle = 'rgba(218, 232, 250, 0.85)';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText('PHOBOS', pp.x + 7, pp.y);
        }
      }
    }

    // Crisp NASA-style world title below globe with live observer sky status
    if (this.showLabels && weight > 0.35 && R > 20) {
      const labelY = cy + (bodyId === 'saturn' ? R * 1.38 : R) + 18;
      ctx.font = '700 11.5px "Orbitron", system-ui, sans-serif';
      ctx.fillStyle = 'rgba(244, 247, 252, 0.94)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';

      const sky = this.liveData?.bodySky?.[bodyId];
      let titleText;
      if (bodyId === 'earth') {
        const locName = (this.userLocation?.label || 'LAUNCH ORIGIN').replace(/\s*\(Default\)/i, '').toUpperCase();
        titleText = `EARTH · LIVE · ${locName}`;
      } else if (bodyId === 'moon' && this.liveData) {
        const skyPart = sky
          ? (sky.visible ? `+${Math.round(sky.alt)}° ${sky.compass} NOW` : 'BELOW HORIZON')
          : `${this.liveData.moonDistKm.toLocaleString()} KM`;
        titleText = `THE MOON · ${this.liveData.moonPhaseName.toUpperCase()} ${this.liveData.moonIllum}% · ${skyPart}`;
      } else if (sky) {
        const skyPart = sky.visible
          ? `VISIBLE +${Math.round(sky.alt)}° ${sky.compass}`
          : 'BELOW HORIZON';
        titleText = `${body.name.toUpperCase()} · ${sky.dist.toUpperCase()} · ${skyPart}`;
      } else {
        titleText = `${body.name.toUpperCase()} · ${body.distanceLabel.toUpperCase()}`;
      }
      ctx.fillText(titleText, cx, Math.min(h - 92, labelY));
    }

    this.hitTargets.push({
      id: bodyId,
      x: cx,
      y: cy,
      radius: Math.max(28, Math.min(R, 155)),
      priority: 1
    });

    ctx.restore();
  }

  _drawFallbackPlanetSphere(ctx, body, cx, cy, R, sunCamX, sunCamY) {
    const grad = ctx.createRadialGradient(
      cx + sunCamX * R * 0.4,
      cy + sunCamY * R * 0.4,
      R * 0.08,
      cx,
      cy,
      R
    );
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.26, body.color);
    grad.addColorStop(1, '#091124');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, TAU);
    ctx.fill();
  }

  _drawCompanionWorld(ctx, id, label, pt, r, basis, sunWorld, weight, t) {
    ctx.save();
    ctx.globalAlpha = weight;
    const ok = this._drawTexturedBody(ctx, id, pt.x, pt.y, r, basis, sunWorld, t);
    if (!ok) {
      const grad = ctx.createRadialGradient(pt.x + r * 0.35, pt.y - r * 0.25, r * 0.1, pt.x, pt.y, r);
      grad.addColorStop(0, '#f3f6fb');
      grad.addColorStop(0.55, '#aeb8c9');
      grad.addColorStop(1, '#262f42');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r, 0, TAU);
      ctx.fill();
    }
    if (this.showLabels) {
      ctx.font = '600 10px "IBM Plex Mono", ui-monospace, monospace';
      ctx.fillStyle = 'rgba(222, 236, 255, 0.92)';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, pt.x + r + 8, pt.y);
    }
    this.hitTargets.push({
      id,
      x: pt.x,
      y: pt.y,
      radius: Math.max(24, r + 14),
      priority: 5
    });
    ctx.restore();
  }

  _drawEarthOrbitRing(ctx, radius, incRad, camDist, focal, basis, color, lineWidth, backOnly) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    let started = false;
    const steps = 72;
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * TAU;
      const wx = Math.cos(a) * radius;
      const wy = Math.sin(a) * radius * Math.sin(incRad);
      const wz = Math.sin(a) * radius * Math.cos(incRad);
      const p = this._projectPoint(wx, wy, wz, camDist, focal, basis);
      const isBack = p.z > camDist;
      if (p.visible && isBack === backOnly) {
        if (!started) {
          ctx.moveTo(p.x, p.y);
          started = true;
        } else {
          ctx.lineTo(p.x, p.y);
        }
      } else {
        started = false;
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  // ==========================================================================
  // Layer 3: 3D Solar System (Sun, 8 Planets, Saturn Rings, Asteroid Belt)
  // ==========================================================================

  _drawSolarSystemRealm(ctx, w, h, basis, focal, weight, t) {
    // Smooth logarithmic camera distance across logScale 1.45 -> 4.95
    const camDist = 0.65 * Math.pow(3.35, this.logScale - 1.4);

    // If user focused on a specific planet (e.g. Saturn or Mars), shift camera center smoothly onto it!
    let offset = [0, 0, 0];
    const focusObj = COSMIC_TARGET_MAP[this.focusedId];
    if (focusObj && (focusObj.kind === 'planet' || focusObj.kind === 'earth') && focusObj.orbitR > 0) {
      offset = this._getPlanetPos(focusObj);
    }

    ctx.save();
    ctx.globalAlpha = weight;

    // 1. Planetary 3D Orbital Rings
    for (const p of SOLAR_BODIES) {
      if (p.orbitR <= 0 || p.kind === 'moon') continue;
      const isEarth = p.id === 'earth';
      const isSelected = this.selectedId === p.id;
      ctx.strokeStyle = isSelected
        ? 'rgba(252, 61, 33, 0.65)'
        : isEarth
          ? 'rgba(56, 152, 255, 0.55)'
          : 'rgba(150, 186, 232, 0.19)';
      ctx.lineWidth = isEarth || isSelected ? 1.4 : 1;

      ctx.beginPath();
      let started = false;
      const inc = p.inclination * DEG;
      for (let i = 0; i <= 72; i++) {
        const a = (i / 72) * TAU;
        const wx = Math.cos(a) * p.orbitR - offset[0];
        const wy = Math.sin(a) * p.orbitR * Math.sin(inc) - offset[1];
        const wz = Math.sin(a) * p.orbitR * Math.cos(inc) - offset[2];
        const pt = this._projectPoint(wx, wy, wz, camDist, focal, basis);
        if (pt.visible) {
          if (!started) {
            ctx.moveTo(pt.x, pt.y);
            started = true;
          } else {
            ctx.lineTo(pt.x, pt.y);
          }
        } else {
          started = false;
        }
      }
      ctx.stroke();
    }

    // 2. Subtle Asteroid Belt Particles
    ctx.fillStyle = 'rgba(182, 202, 228, 0.5)';
    for (const ast of this.asteroids) {
      const a = ast.a + this.simDays * 0.00055;
      const pt = this._projectPoint(
        Math.cos(a) * ast.r - offset[0],
        ast.y - offset[1],
        Math.sin(a) * ast.r - offset[2],
        camDist,
        focal,
        basis
      );
      if (!pt.visible) continue;
      ctx.globalAlpha = weight * ast.alpha;
      ctx.fillRect(pt.x, pt.y, ast.sz, ast.sz);
    }

    // 3. Depth-sorted Solar System Bodies
    const drawList = [];
    for (const body of SOLAR_BODIES) {
      if (body.kind === 'moon') continue;
      const pos = this._getPlanetPos(body);
      const pt = this._projectPoint(pos[0] - offset[0], pos[1] - offset[1], pos[2] - offset[2], camDist, focal, basis);
      if (!pt.visible) continue;
      drawList.push({ body, pt, pos });
    }
    drawList.sort((a, b) => b.pt.z - a.pt.z);

    for (const item of drawList) {
      const { body, pt, pos } = item;
      const r = Math.max(body.id === 'sun' ? 9 : 4.2, Math.min(82, body.radius * pt.scale));
      ctx.globalAlpha = weight;

      if (body.id === 'sun') {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const glowR = r * 4.4;
        ctx.drawImage(this.sprites.gold, pt.x - glowR, pt.y - glowR, glowR * 2, glowR * 2);
        ctx.drawImage(this.sprites.red, pt.x - r * 2.1, pt.y - r * 2.1, r * 4.2, r * 4.2);
        ctx.restore();

        const ok = this._drawTexturedBody(ctx, 'sun', pt.x, pt.y, r, basis, [0, 0, 1], t);
        if (!ok) {
          ctx.fillStyle = '#fff9df';
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, r, 0, TAU);
          ctx.fill();
        }
      } else {
        // Real heliocentric sunlight vector pointing FROM this planet toward the Sun at [0,0,0]!
        const sunDirFromPlanet = [-pos[0], -pos[1] + 0.18, -pos[2]];
        const ok = this._drawTexturedBody(ctx, body.id, pt.x, pt.y, r, basis, sunDirFromPlanet, t);

        if (!ok) {
          if (body.ringed) this._drawPlanetRing(ctx, pt.x, pt.y, r, true);
          const grad = ctx.createRadialGradient(pt.x - r * 0.3, pt.y - r * 0.3, r * 0.1, pt.x, pt.y, r);
          grad.addColorStop(0, '#ffffff');
          grad.addColorStop(0.28, body.color);
          grad.addColorStop(1, '#0d1528');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, r, 0, TAU);
          ctx.fill();
          if (body.ringed) this._drawPlanetRing(ctx, pt.x, pt.y, r, false);
        }

        // Earth pulsing NASA home beacon when viewed at Solar System scale
        if (body.id === 'earth') {
          const pulse = 1 + 0.16 * Math.sin(t * 3.4);
          ctx.strokeStyle = 'rgba(56, 152, 255, 0.85)';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, (r + 5) * pulse, 0, TAU);
          ctx.stroke();
        }
      }

      if (this.showLabels) {
        const isFocus = this.selectedId === body.id || body.id === 'earth';
        const sky = this.liveData?.bodySky?.[body.id];
        const labelX = pt.x + (body.ringed ? r * 2.35 : r) + 7;
        ctx.font = isFocus
          ? '600 10.5px "Orbitron", system-ui, sans-serif'
          : '500 10px "IBM Plex Mono", ui-monospace, monospace';
        ctx.fillStyle = body.id === 'earth' ? '#6ec1ff' : isFocus ? '#ffffff' : 'rgba(210, 226, 248, 0.88)';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        const suffix = sky && sky.visible && body.id !== 'earth' ? ` · +${Math.round(sky.alt)}° ${sky.compass}` : '';
        ctx.fillText(`${body.name.toUpperCase()}${suffix}`, labelX, pt.y);
      }

      this.hitTargets.push({
        id: body.id,
        x: pt.x,
        y: pt.y,
        radius: Math.max(24, (body.ringed ? r * 1.9 : r) + 14),
        priority: body.id === 'earth' ? 5 : 3
      });
    }

    ctx.restore();
  }

  _getPlanetPos(body) {
    if (body.orbitR <= 0) return [0, 0, 0];
    const baseLon = this.liveData?.helioLon?.[body.id] ?? body.phase0;
    // Prograde counter-clockwise heliocentric longitude viewed from ecliptic North (+Y)
    const angle = -(baseLon + (this.simDays / body.periodDays) * TAU);
    const inc = body.inclination * DEG;
    return [
      Math.cos(angle) * body.orbitR,
      Math.sin(angle) * body.orbitR * Math.sin(inc),
      Math.sin(angle) * body.orbitR * Math.cos(inc)
    ];
  }

  _drawPlanetRing(ctx, x, y, r, isBack) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.34);
    const startA = isBack ? Math.PI : 0;
    const endA = isBack ? TAU : Math.PI;
    ctx.strokeStyle = 'rgba(232, 212, 166, 0.72)';
    ctx.lineWidth = Math.max(2, r * 0.34);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 2.05, r * 0.62, 0, startA, endA);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 244, 212, 0.42)';
    ctx.lineWidth = Math.max(1, r * 0.14);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.62, r * 0.48, 0, startA, endA);
    ctx.stroke();
    ctx.restore();
  }

  // ==========================================================================
  // Layer 2: Local 3D Stellar Neighborhood (Nearby Stars & Orion Nebula)
  // ==========================================================================

  _drawLocalStarsRealm(ctx, w, h, basis, focal, weight, t) {
    const camDist = 2.4 * Math.pow(3.2, this.logScale - 4.5);
    ctx.save();
    ctx.globalAlpha = weight;

    // Concentric light-year distance rings centered on Sol
    for (const rad of [1.5, 3.2, 5.4]) {
      ctx.strokeStyle = 'rgba(56, 152, 255, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      let started = false;
      for (let i = 0; i <= 64; i++) {
        const a = (i / 64) * TAU;
        const pt = this._projectPoint(Math.cos(a) * rad, 0, Math.sin(a) * rad, camDist, focal, basis);
        if (pt.visible) {
          if (!started) { ctx.moveTo(pt.x, pt.y); started = true; }
          else ctx.lineTo(pt.x, pt.y);
        } else started = false;
      }
      ctx.stroke();
    }

    // Filler 3D local stars
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const ls of this.localStars) {
      const pt = this._projectPoint(ls.pos[0], ls.pos[1], ls.pos[2], camDist, focal, basis);
      if (!pt.visible) continue;
      const sz = Math.max(2, Math.min(18, ls.sz * pt.scale * 0.045));
      ctx.globalAlpha = weight * ls.alpha;
      ctx.drawImage(this.sprites[ls.sprite], pt.x - sz, pt.y - sz, sz * 2, sz * 2);
    }

    // Sol Origin Beacon
    const solP = this._projectPoint(0, 0, 0, camDist, focal, basis);
    if (solP.visible) {
      ctx.globalAlpha = weight;
      ctx.drawImage(this.sprites.gold, solP.x - 16, solP.y - 16, 32, 32);
    }

    // Named Nearby 3D Stars & Orion Nebula
    for (const st of NEARBY_STARS_3D) {
      const pt = this._projectPoint(st.pos[0], st.pos[1], st.pos[2], camDist, focal, basis);
      if (!pt.visible) continue;

      // Subtle 3D distance vector from Sol to this star
      if (solP.visible) {
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = 'rgba(98, 174, 255, 0.22)';
        ctx.setLineDash([3, 5]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(solP.x, solP.y);
        ctx.lineTo(pt.x, pt.y);
        ctx.stroke();
        ctx.restore();
      }

      const spriteKey = st.kind === 'nebula3d' ? 'rose' : st.id === 'proxima' ? 'red' : 'blue';
      const glowR = st.kind === 'nebula3d' ? 28 : 16;
      ctx.globalAlpha = weight * 0.95;
      ctx.drawImage(this.sprites[spriteKey], pt.x - glowR, pt.y - glowR, glowR * 2, glowR * 2);
      ctx.drawImage(this.sprites.white, pt.x - 7, pt.y - 7, 14, 14);

      if (this.showLabels) {
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.font = '600 10.5px "Orbitron", system-ui, sans-serif';
        ctx.fillStyle = '#eef4ff';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(st.name.toUpperCase(), pt.x + 14, pt.y - 5);
        ctx.font = '500 9.5px "IBM Plex Mono", ui-monospace, monospace';
        ctx.fillStyle = '#6ec1ff';
        ctx.fillText(st.distanceLabel, pt.x + 14, pt.y + 8);
        ctx.restore();
      }

      this.hitTargets.push({
        id: st.id,
        x: pt.x,
        y: pt.y,
        radius: 26,
        priority: 4
      });
    }
    ctx.restore();

    if (solP.visible && this.showLabels) {
      ctx.font = '600 10.5px "Orbitron", system-ui, sans-serif';
      ctx.fillStyle = '#fc3d21';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText('SOLAR SYSTEM · ORIGIN', solP.x, solP.y + 14);
    }

    ctx.restore();
  }

  // ==========================================================================
  // Layer 1: 3D Intergalactic Universe & 12 Volumetric Galaxies (Galaxy-to-Galaxy!)
  // ==========================================================================

  _drawGalaxiesRealm(ctx, w, h, basis, focal, weight, t) {
    // Smooth logarithmic camera distance around this.focusPos
    // logScale 6.72 -> Milky Way fills screen nicely (camDist ~3.2)
    // logScale 8.15 -> Local Group overview (camDist ~10.8)
    // logScale 9.40 -> Full Virgo Supercluster & 12 galaxies in 3D space (camDist ~28)
    const camDist = 2.65 * Math.pow(2.45, this.logScale - 6.55);
    const rotAngle = t * 0.045 * (this.timeRate === 0 ? 0 : 1);

    ctx.save();
    ctx.globalAlpha = weight;

    // 1. Project every galaxy center first & depth-sort back-to-front
    const projectedGalaxies = [];
    for (const g of GALAXIES) {
      const gx = g.pos3D[0] - this.focusPos[0];
      const gy = g.pos3D[1] - this.focusPos[1];
      const gz = g.pos3D[2] - this.focusPos[2];
      const pt = this._projectPoint(gx, gy, gz, camDist, focal, basis);
      projectedGalaxies.push({ g, gx, gy, gz, pt });
    }
    projectedGalaxies.sort((a, b) => b.pt.z - a.pt.z);

    // 2. Subtle Intergalactic Navigation Arcs connecting Focused Galaxy to Nearby Galaxies
    if (this.showLabels && this.logScale > 7.05) {
      const focusEntry = projectedGalaxies.find(e => e.g.id === this.focusedId) || projectedGalaxies.find(e => e.g.id === 'milky-way');
      if (focusEntry && focusEntry.pt.visible) {
        ctx.save();
        for (const item of projectedGalaxies) {
          if (item === focusEntry || !item.pt.visible || item.pt.z <= 0.3) continue;
          const isSelected = this.selectedId === item.g.id;
          ctx.strokeStyle = isSelected
            ? 'rgba(252, 61, 33, 0.55)'
            : 'rgba(56, 152, 255, 0.14)';
          ctx.lineWidth = isSelected ? 1.4 : 0.9;
          ctx.setLineDash(isSelected ? [] : [4, 7]);
          ctx.beginPath();
          ctx.moveTo(focusEntry.pt.x, focusEntry.pt.y);
          ctx.lineTo(item.pt.x, item.pt.y);
          ctx.stroke();
        }
        ctx.setLineDash([]);
        ctx.restore();
      }
    }

    // 3. Render every 3D Volumetric Galaxy
    for (const item of projectedGalaxies) {
      const { g, gx, gy, gz, pt } = item;
      if (!pt.visible || pt.z <= 0.25) continue;

      const appSize = g.size * pt.scale;
      const isFocused = g.id === this.focusedId;
      const isSelected = g.id === this.selectedId;
      const particles = this.galaxyMeshes.get(g.id);

      // Dynamic LOD: full lush detail for close/focused galaxy, crisp fast LOD for distant galaxies
      const stride = appSize > 110 ? 1 : appSize > 45 ? 2 : appSize > 18 ? 4 : 7;

      // Soft ambient galactic core halo
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const coreHalo = Math.max(12, Math.min(185, appSize * 0.55));
      ctx.globalAlpha = weight * 0.42;
      ctx.drawImage(this.sprites.gold, pt.x - coreHalo, pt.y - coreHalo, coreHalo * 2, coreHalo * 2);

      // Slow organic galactic spin around galaxy's local Y-axis
      const cSpin = Math.cos(rotAngle * g.spin);
      const sSpin = Math.sin(rotAngle * g.spin);

      // Render 3D star & nebula particles (crisp Hubble/JWST point-star fidelity)
      const darkQueue = [];
      for (let i = 0; i < particles.length; i += stride) {
        const p = particles[i];
        const rx = p.x * cSpin - p.z * sSpin;
        const rz = p.x * sSpin + p.z * cSpin;
        const proj = this._projectPoint(gx + rx, gy + p.y, gz + rz, camDist, focal, basis);
        if (!proj.visible) continue;

        const rad = Math.max(1.1, Math.min(20, p.sz * proj.scale * 0.022));
        if (p.isDark) {
          darkQueue.push({ x: proj.x, y: proj.y, rad: rad * 1.5, a: p.alpha });
          continue;
        }
        ctx.globalAlpha = Math.min(0.88, weight * p.alpha * (stride > 2 ? 1.15 : 0.72));
        ctx.drawImage(this.sprites[p.sprite], proj.x - rad, proj.y - rad, rad * 2, rad * 2);
      }
      ctx.restore();

      // Render absorbing equatorial dust lanes (Sombrero M104, Centaurus A, Black Eye M64)
      if (darkQueue.length > 0 && appSize > 32) {
        ctx.save();
        for (const d of darkQueue) {
          ctx.globalAlpha = weight * d.a * 0.88;
          ctx.drawImage(this.sprites.dark, d.x - d.rad, d.y - d.rad, d.rad * 2, d.rad * 2);
        }
        ctx.restore();
      }

      // Milky Way "YOU ARE HERE · SOLAR SYSTEM" Beacon at 26,670 ly radius
      if (g.hasSolarMarker && appSize > 55) {
        const [sx, sy, sz] = rotateLocal3D(g.size * 0.48, 0, g.size * 0.12, g.tiltX, g.tiltZ);
        const solP = this._projectPoint(gx + sx, gy + sy, gz + sz, camDist, focal, basis);
        if (solP.visible) {
          const pulse = 1 + 0.2 * Math.sin(t * 4.0);
          ctx.save();
          ctx.fillStyle = '#3898ff';
          ctx.beginPath();
          ctx.arc(solP.x, solP.y, 4.2, 0, TAU);
          ctx.fill();
          ctx.strokeStyle = 'rgba(56, 152, 255, 0.88)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(solP.x, solP.y, 9.5 * pulse, 0, TAU);
          ctx.stroke();

          if (this.showLabels) {
            const alignRight = solP.x > w * 0.56;
            ctx.font = '600 9.5px "IBM Plex Mono", ui-monospace, monospace';
            ctx.fillStyle = '#7ec8ff';
            ctx.textAlign = alignRight ? 'right' : 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText('SOLAR SYSTEM · YOU ARE HERE', alignRight ? solP.x - 14 : solP.x + 14, solP.y);
          }
          ctx.restore();
        }
      }

      // NASA Telemetry Target Reticle & Label for Galaxy
      if (isSelected || isFocused) {
        const rBracket = Math.max(22, Math.min(62, appSize * 0.55));
        ctx.save();
        ctx.strokeStyle = isSelected ? 'rgba(252, 61, 33, 0.88)' : 'rgba(56, 152, 255, 0.55)';
        ctx.lineWidth = 1.4;
        const seg = Math.PI / 5.5;
        for (let k = 0; k < 4; k++) {
          const a0 = k * (Math.PI / 2) + Math.PI / 4 - seg / 2;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, rBracket, a0, a0 + seg);
          ctx.stroke();
        }
        ctx.restore();
      }

      if (this.showLabels) {
        const yOff = Math.max(18, Math.min(92, appSize * 0.52)) + 10;
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.font = isFocused || isSelected
          ? '700 11.5px "Orbitron", system-ui, sans-serif'
          : '600 10px "Orbitron", system-ui, sans-serif';
        ctx.fillStyle = isSelected
          ? '#ff7d66'
          : g.id === 'milky-way'
            ? '#7ec8ff'
            : 'rgba(240, 246, 255, 0.92)';
        ctx.fillText(g.shortName.toUpperCase(), pt.x, pt.y + yOff);

        ctx.font = '500 9.5px "IBM Plex Mono", ui-monospace, monospace';
        ctx.fillStyle = 'rgba(154, 180, 214, 0.84)';
        ctx.fillText(g.distMly === 0 ? 'HOME GALAXY' : `${g.distMly} MLY`, pt.x, pt.y + yOff + 14);
        ctx.restore();
      }

      // Clickable galaxy hit target
      this.hitTargets.push({
        id: g.id,
        x: pt.x,
        y: pt.y,
        radius: Math.max(28, Math.min(82, appSize * 0.55)),
        priority: isFocused ? 1 : 6 // Prefer clicking neighboring galaxies to jump!
      });
    }

    ctx.restore();
  }

  // ==========================================================================
  // Layer 5: Relativistic Starlight Warp Streaks during Intergalactic Flight
  // ==========================================================================

  _drawWarpStreaks(ctx, w, h, dt) {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const maxR = Math.hypot(cx, cy);
    const e = this.warpEnergy;

    ctx.save();
    ctx.lineCap = 'round';
    for (const s of this.warpStreaks) {
      s.z += dt * s.speed * (1.2 + e * 3.4);
      if (s.z > 1) s.z -= 1;

      const r1 = (0.08 + s.z * s.z * s.radius) * maxR;
      const len = (18 + e * 145) * s.z;
      const r0 = Math.max(12, r1 - len);

      const cosA = Math.cos(s.angle);
      const sinA = Math.sin(s.angle);

      ctx.strokeStyle = s.tint;
      ctx.globalAlpha = Math.min(0.85, e * s.z * 0.95);
      ctx.lineWidth = 0.8 + s.z * 1.6;
      ctx.beginPath();
      ctx.moveTo(cx + cosA * r0, cy + sinA * r0);
      ctx.lineTo(cx + cosA * r1, cy + sinA * r1);
      ctx.stroke();
    }
    ctx.restore();
  }
}

export { COSMIC_REALMS, SOLAR_BODIES, NEARBY_STARS_3D, GALAXIES, ALL_COSMIC_TARGETS, COSMIC_TARGET_MAP };
