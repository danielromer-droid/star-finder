/**
 * Star Finder — 3D Space Travel Engine (Earth -> Solar System -> Milky Way -> Galaxy to Galaxy)
 * Pure high-DPI Canvas 2D + 3D perspective engine, zero external dependencies, 100% offline-ready.
 *
 * Features:
 * - Procedural 3D rotating Earth globe with real world continents, live solar day/night terminator,
 *   NASA Black Marble city lights, clouds, Fresnel atmosphere, orbiting ISS & 3D Moon
 * - Continuous logarithmic 3D scale (logScale 0.0 -> 10.0) across Earth, Solar System, Local Stars,
 *   Milky Way, Local Group, and Deep Intergalactic Space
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

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;

// ============================================================================
// Simplified World Continents (lon, lat in degrees) & Major Night City Lights
// ============================================================================

const CONTINENTS = [
  // North America
  [[-166,65],[-152,70],[-130,69],[-110,68],[-94,62],[-80,62],[-65,58],[-55,48],[-67,44],[-75,35],[-81,25],[-89,21],[-97,20],[-105,20],[-114,31],[-123,40],[-125,49],[-136,57],[-152,60],[-166,65]],
  // Greenland
  [[-52,60],[-42,61],[-24,70],[-20,80],[-46,82],[-66,76],[-54,67],[-52,60]],
  // South America
  [[-78,9],[-68,11],[-60,8],[-50,0],[-35,-6],[-39,-18],[-48,-27],[-58,-38],[-67,-54],[-74,-52],[-72,-35],[-71,-18],[-81,-5],[-78,9]],
  // Europe
  [[-9,37],[-9,43],[-2,43],[2,51],[8,54],[10,58],[5,61],[18,69],[30,70],[42,67],[54,68],[56,55],[44,46],[30,46],[26,41],[22,37],[14,41],[8,44],[2,42],[-5,36],[-9,37]],
  // UK & Ireland
  [[-6,50],[1,51],[-2,58],[-6,57],[-6,50]],
  // Africa
  [[-17,15],[-6,35],[10,37],[25,32],[33,31],[43,12],[51,11],[41,-3],[40,-16],[33,-26],[20,-35],[14,-22],[9,-4],[2,6],[-8,5],[-17,15]],
  // Madagascar
  [[44,-25],[47,-25],[50,-13],[44,-16],[44,-25]],
  // Asia
  [[28,41],[40,42],[52,40],[56,55],[60,68],[85,73],[115,74],[145,71],[170,66],[162,58],[142,54],[132,43],[122,39],[121,30],[114,22],[108,15],[101,13],[103,2],[98,16],[89,22],[80,8],[72,20],[62,25],[56,26],[48,30],[36,34],[28,41]],
  // Japan
  [[130,32],[136,34],[141,38],[145,44],[140,41],[135,36],[130,32]],
  // Indonesia / Sumatra / Java / Borneo
  [[96,5],[105,-6],[115,-8],[105,-2],[96,5]],
  [[109,2],[118,5],[116,-3],[110,-2],[109,2]],
  // Australia
  [[114,-22],[124,-16],[136,-12],[143,-11],[153,-26],[150,-37],[138,-35],[124,-34],[115,-34],[114,-22]],
  // New Zealand
  [[167,-46],[172,-43],[178,-37],[174,-36],[171,-41],[167,-46]],
  // Antarctica (polar cap strip)
  [[-180,-72],[-120,-74],[-60,-65],[0,-70],[60,-68],[120,-67],[180,-72],[180,-86],[-180,-86],[-180,-72]]
];

// Major global metropolitan clusters for night-side Black Marble lights [lon, lat, intensity]
const CITY_LIGHTS = [
  [-74,40.7,1.0],[-87.6,41.8,0.85],[-118.2,34.0,0.95],[-122.4,37.8,0.8],[-95.3,29.7,0.8],
  [-80.2,25.8,0.75],[-99.1,19.4,0.9],[-79.4,43.7,0.8],[-71.1,42.3,0.75],[-104.9,39.7,0.65],
  [-46.6,-23.5,0.95],[-43.2,-22.9,0.8],[-58.4,-34.6,0.85],[-74.1,4.6,0.7],[-77.0,-12.0,0.65],
  [-0.1,51.5,1.0],[2.3,48.8,0.95],[-3.7,40.4,0.85],[12.5,41.9,0.85],[13.4,52.5,0.85],
  [4.9,52.4,0.85],[9.2,45.5,0.8],[19.0,47.5,0.75],[21.0,52.2,0.75],[37.6,55.7,0.95],
  [29.0,41.0,0.9],[31.2,30.0,0.95],[3.4,6.5,0.75],[28.0,-26.2,0.75],[36.8,-1.3,0.6],
  [55.3,25.2,0.9],[46.7,24.7,0.75],[51.4,35.7,0.8],[72.8,19.0,0.95],[77.2,28.6,1.0],
  [88.4,22.6,0.85],[77.6,13.0,0.8],[100.5,13.7,0.85],[103.8,1.3,0.85],[106.8,-6.2,0.8],
  [116.4,39.9,1.0],[121.5,31.2,1.0],[114.2,22.3,0.95],[104.1,30.6,0.8],[127.0,37.5,0.95],
  [139.7,35.7,1.0],[135.5,34.7,0.9],[121.0,14.6,0.75],[151.2,-33.9,0.85],[145.0,-37.8,0.75]
];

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
    this.yaw = -0.58;
    this.pitch = 0.34;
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

    // Simulation toggles
    this.autoOrbit = true;
    this.showLabels = true;
    this.timeRate = 1; // 1x, 10x, 100x, 1000x (0 = paused)
    this.simDays = 0;
    this.earthRot = 1.95; // Initial longitude showing Americas / Atlantic / Europe
    this.lastFrameMs = 0;

    // Hit-test cache updated each frame
    this.hitTargets = [];
    this.active = false;

    // Pre-build cached sprites, deep sky background stars, asteroid belt, and 3D galaxy geometries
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
    this.targetLogScale = Math.max(0.05, Math.min(9.9, this.targetLogScale + deltaLog));
    // If zooming back down below Milky Way scale while away from Milky Way, smoothly bring focus home
    if (this.targetLogScale < 6.1 && Math.hypot(...this.targetFocusPos) > 0.05) {
      this.targetFocusPos = [0, 0, 0];
      this.focusedId = this.targetLogScale < 1.6 ? 'earth' : 'sun';
    }
  }

  setLogScale(val) {
    this.flight = null;
    this.targetLogScale = Math.max(0.05, Math.min(9.9, val));
    if (this.targetLogScale < 6.1 && Math.hypot(...this.targetFocusPos) > 0.05) {
      this.targetFocusPos = [0, 0, 0];
      this.focusedId = this.targetLogScale < 1.6 ? 'earth' : 'sun';
    }
  }

  /** Smooth cinematic 3D Warp Flight to any cosmic destination (Earth, Planet, Star, or Galaxy) */
  flyTo(targetId, openDossier = true) {
    const target = COSMIC_TARGET_MAP[targetId];
    if (!target) return;

    const endPos = target.kind === 'galaxy' ? [...target.pos3D] : [0, 0, 0];
    const endScale = target.focusScale ?? 6.8;

    const startPos = [...this.focusPos];
    const startScale = this.logScale;
    const dist3D = Math.hypot(
      endPos[0] - startPos[0],
      endPos[1] - startPos[1],
      endPos[2] - startPos[2]
    );
    const scaleSpan = Math.abs(endScale - startScale);

    // Mid-flight cinematic arc pulls slightly out for sweeping galaxy-to-galaxy transitions
    const midScale = dist3D > 0.5
      ? Math.min(9.65, Math.max(startScale, endScale) + Math.min(1.15, 0.35 + dist3D * 0.045))
      : (startScale + endScale) * 0.5;

    const duration = Math.max(950, Math.min(2300, 950 + dist3D * 58 + scaleSpan * 155));

    // Gently re-angle pitch for dramatic showcase (edge-on for Sombrero/Cigar, 3/4 for spirals/Earth)
    let endPitch = 0.38;
    if (target.id === 'earth') endPitch = 0.28;
    else if (target.morphology === 'sombrero' || target.morphology === 'starburst') endPitch = 0.14;
    else if (target.id === 'sun') endPitch = 0.52;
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
      endYaw: this.yaw + (dist3D > 0.5 ? 0.55 : 0.25),
      targetId: target.id,
      targetName: target.name,
      hasWarp: dist3D > 0.5 || scaleSpan > 2.2
    };

    this.focusedId = target.id;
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

  selectTarget(targetId, flyIfGalaxy = false) {
    const target = COSMIC_TARGET_MAP[targetId];
    if (!target) return;
    this.selectedId = target.id;
    this.callbacks.onSelect?.(target);
    if (flyIfGalaxy && (target.kind === 'galaxy' || target.id === 'earth' || target.id === 'sun')) {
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
    const y = this.height * 0.5 - yc * scale;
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
      realm = 'Earth Orbit';
      realmId = 'earth';
      const altKm = Math.round(320 * Math.pow(10, s * 1.48));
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

    // 1. Advance time simulation (Earth rotation & planetary orbits)
    this.earthRot += dt * 0.075 * (this.timeRate === 0 ? 0 : Math.min(18, Math.pow(this.timeRate, 0.42)));
    this.simDays += dt * 2.4 * this.timeRate;

    // 2. Advance active warp flight OR smooth orbital damping
    if (this.flight) {
      const f = this.flight;
      const raw = Math.min(1, (nowMs - f.startMs) / f.duration);
      // Cubic ease in-out
      const ease = raw < 0.5 ? 4 * raw * raw * raw : 1 - Math.pow(-2 * raw + 2, 3) / 2;

      for (let i = 0; i < 3; i++) {
        this.focusPos[i] = f.startPos[i] + (f.endPos[i] - f.startPos[i]) * ease;
      }
      // Quadratic Bezier scale arch for dramatic pull-out -> warp -> dive-in
      const inv = 1 - ease;
      this.logScale = inv * inv * f.startScale + 2 * inv * ease * f.midScale + ease * ease * f.endScale;
      this.pitch = f.startPitch + (f.endPitch - f.startPitch) * ease;
      this.yaw = f.startYaw + (f.endYaw - f.startYaw) * ease;

      this.targetFocusPos = [...this.focusPos];
      this.targetLogScale = this.logScale;
      this.targetPitch = this.pitch;
      this.targetYaw = this.yaw;

      // Bell-curve relativistic warp streak intensity peaking mid-flight
      this.warpEnergy = f.hasWarp ? Math.sin(raw * Math.PI) : 0;

      if (raw >= 1) {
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
    const basis = this._getCameraBasis();
    const focal = Math.min(w, h) * 1.08;

    this.hitTargets = [];

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Deep cosmos backdrop
    const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.85);
    bgGrad.addColorStop(0, '#071124');
    bgGrad.addColorStop(0.55, '#040813');
    bgGrad.addColorStop(1, '#02040a');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Layer 0: Infinite deep-space starfield
    this._drawDeepStarfield(ctx, w, h, basis, t);

    // Compute realm blend weights from continuous logScale (smooth cross-fades!)
    const s = this.logScale;
    const atHomeGalaxy = Math.hypot(...this.focusPos) < 1.8;

    const earthWeight = atHomeGalaxy ? Math.max(0, Math.min(1, 1 - (s - 1.35) / 0.85)) : 0;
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

    // Layer 4: 3D Rotating Earth Globe & Moon / ISS (Realm 1)
    if (earthWeight > 0.01) {
      this._drawEarthRealm(ctx, w, h, basis, focal, earthWeight, t);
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
  // Layer 4: 3D Earth Globe (Continents, Day/Night Terminator, City Lights, ISS, Moon)
  // ==========================================================================

  _drawEarthRealm(ctx, w, h, basis, focal, weight, t) {
    // Radius smoothly scales with logScale (0.05 -> close LEO fill, 0.55 -> iconic hero globe, 2.0 -> shrinks smoothly)
    const camDist = 1.65 * Math.pow(3.45, this.logScale);
    const earthPx = Math.min(w, h) * 1.15 / camDist;
    if (earthPx < 3) return;

    const cx = w * 0.5;
    const cy = h * 0.5;
    const R = earthPx;

    // Live solar illumination vector in world space (angled upper-front-left for vibrant Blue Marble day side + dramatic night terminator with city lights on right!)
    const sunWorld = [-0.52, 0.36, 0.77];
    const sunLen = Math.hypot(...sunWorld);
    const sx = sunWorld[0] / sunLen, sy = sunWorld[1] / sunLen, sz = sunWorld[2] / sunLen;

    // Transform sun into screen-local coordinates for smooth ocean & atmospheric shading
    const sunCamX = sx * basis.right[0] + sy * basis.right[1] + sz * basis.right[2];
    const sunCamY = -(sx * basis.up[0] + sy * basis.up[1] + sz * basis.up[2]);

    // Orbiting Moon & ISS positions
    const moonAngle = 0.8 + this.simDays * 0.045;
    const moonDist = 3.25;
    const moonW = [
      Math.cos(moonAngle) * moonDist,
      Math.sin(moonAngle) * moonDist * 0.16,
      Math.sin(moonAngle) * moonDist
    ];
    const moonP = this._projectPoint(moonW[0], moonW[1], moonW[2], camDist, focal, basis);

    const issAngle = t * 0.34;
    const issR = 1.19;
    const issInc = 51.6 * DEG;
    const issW = [
      Math.cos(issAngle) * issR,
      Math.sin(issAngle) * issR * Math.sin(issInc),
      Math.sin(issAngle) * issR * Math.cos(issInc)
    ];
    const issP = this._projectPoint(issW[0], issW[1], issW[2], camDist, focal, basis);

    ctx.save();
    ctx.globalAlpha = weight;

    // 1. Back half of Moon & ISS orbital rings
    this._drawEarthOrbitRing(ctx, issR, issInc, camDist, focal, basis, 'rgba(56, 152, 255, 0.42)', 1.25, true);
    this._drawEarthOrbitRing(ctx, moonDist, 9 * DEG, camDist, focal, basis, 'rgba(180, 206, 240, 0.18)', 1.0, true);

    // If Moon is behind Earth, render it first
    if (moonP.visible && moonP.z > camDist) {
      this._drawMoonBody(ctx, moonP, R, weight);
    }

    // 2. Outer Fresnel Atmospheric Rim Glow
    const atmoGrad = ctx.createRadialGradient(
      cx + sunCamX * R * 0.24,
      cy + sunCamY * R * 0.24,
      R * 0.86,
      cx,
      cy,
      R * 1.25
    );
    atmoGrad.addColorStop(0, 'rgba(72, 174, 255, 0.46)');
    atmoGrad.addColorStop(0.45, 'rgba(32, 126, 255, 0.20)');
    atmoGrad.addColorStop(1, 'rgba(11, 61, 145, 0)');
    ctx.fillStyle = atmoGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 1.25, 0, TAU);
    ctx.fill();

    // 3. Base 3D Ocean Sphere (Vibrant NASA Blue Marble Day/Night Shaded)
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, TAU);
    ctx.clip();

    const oceanGrad = ctx.createRadialGradient(
      cx + sunCamX * R * 0.44,
      cy + sunCamY * R * 0.44,
      R * 0.06,
      cx - sunCamX * R * 0.22,
      cy - sunCamY * R * 0.22,
      R * 1.32
    );
    oceanGrad.addColorStop(0, '#2a84e8');
    oceanGrad.addColorStop(0.38, '#1452b3');
    oceanGrad.addColorStop(0.72, '#082558');
    oceanGrad.addColorStop(1, '#030816');
    ctx.fillStyle = oceanGrad;
    ctx.fillRect(cx - R, cy - R, R * 2, R * 2);

    // Subtle NASA latitude/longitude telemetry graticule on oceans
    if (R > 42) {
      ctx.strokeStyle = 'rgba(148, 200, 255, 0.11)';
      ctx.lineWidth = 0.85;
      for (let lat = -60; lat <= 60; lat += 30) {
        this._drawSpherePolyline(ctx, Array.from({ length: 49 }, (_, k) => [-180 + k * 7.5, lat]), cx, cy, R, basis, false);
        ctx.stroke();
      }
      for (let lon = -180; lon < 180; lon += 30) {
        this._drawSpherePolyline(ctx, Array.from({ length: 31 }, (_, k) => [lon, -75 + k * 5]), cx, cy, R, basis, false);
        ctx.stroke();
      }
    }

    // 4. Real 3D Projected World Continents (with Vibrant Day/Night Lighting)
    for (let cIdx = 0; cIdx < CONTINENTS.length; cIdx++) {
      const poly = CONTINENTS[cIdx];
      const isIce = cIdx === 1 || cIdx === CONTINENTS.length - 1;

      let sumX = 0, sumY = 0, sumZ = 0;
      const screenPts = [];
      let visibleCount = 0;
      for (let i = 0; i < poly.length; i++) {
        const [lon, lat] = poly[i];
        const pt = this._latLonToSphereScreen(lat, lon, cx, cy, R, basis);
        sumX += pt.wx; sumY += pt.wy; sumZ += pt.wz;
        if (pt.facing > -0.14) visibleCount++;
        screenPts.push(pt);
      }
      if (visibleCount < 2) continue;

      const cLen = Math.hypot(sumX, sumY, sumZ) || 1;
      const sunDot = (sumX * sx + sumY * sy + sumZ * sz) / cLen;
      const lit = Math.max(0, Math.min(1, (sunDot + 0.34) / 1.05));

      ctx.beginPath();
      let started = false;
      for (let i = 0; i < screenPts.length; i++) {
        const p = screenPts[i];
        let px = p.x, py = p.y;
        if (p.facing < 0) {
          const d = Math.hypot(px - cx, py - cy) || 1;
          px = cx + ((px - cx) / d) * R * 1.01;
          py = cy + ((py - cy) / d) * R * 1.01;
        }
        if (!started) {
          ctx.moveTo(px, py);
          started = true;
        } else {
          ctx.lineTo(px, py);
        }
      }
      ctx.closePath();

      if (isIce) {
        const v = Math.round(92 + lit * 155);
        ctx.fillStyle = `rgb(${v}, ${Math.min(255, v + 8)}, ${Math.min(255, v + 18)})`;
      } else {
        const rCol = Math.round(18 + lit * 74);
        const gCol = Math.round(36 + lit * 116);
        const bCol = Math.round(28 + lit * 56);
        ctx.fillStyle = `rgb(${rCol}, ${gCol}, ${bCol})`;
      }
      ctx.fill();
      ctx.strokeStyle = isIce ? 'rgba(225, 244, 255, 0.45)' : `rgba(148, 224, 182, ${(0.18 + lit * 0.34).toFixed(2)})`;
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }

    // 5. Drifting Subtle Atmospheric Cloud Bands
    if (R > 35) {
      ctx.save();
      ctx.strokeStyle = 'rgba(240, 248, 255, 0.22)';
      ctx.lineCap = 'round';
      const cloudBands = [
        { lat: 44, lon0: -95, span: 68, w: R * 0.042 },
        { lat: 16, lon0: 15, span: 55, w: R * 0.036 },
        { lat: -28, lon0: -145, span: 75, w: R * 0.044 },
        { lat: -48, lon0: 70, span: 85, w: R * 0.038 },
        { lat: 8, lon0: 118, span: 52, w: R * 0.034 }
      ];
      for (const b of cloudBands) {
        const drift = (t * 2.2) % 360;
        const pts = [];
        for (let k = 0; k <= 12; k++) {
          pts.push([b.lon0 + drift + (k / 12) * b.span, b.lat + Math.sin(k * 0.9) * 3.5]);
        }
        ctx.lineWidth = Math.max(1.5, b.w);
        this._drawSpherePolyline(ctx, pts, cx, cy, R * 1.008, basis, false);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 6. NASA Black Marble Night-Side City Lights
    if (R > 36) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const [lon, lat, inten] of CITY_LIGHTS) {
        const pt = this._latLonToSphereScreen(lat, lon, cx, cy, R, basis);
        if (pt.facing <= 0.05) continue;
        const sunDot = pt.wx * sx + pt.wy * sy + pt.wz * sz;
        if (sunDot > 0.14) continue;
        const nightFactor = Math.min(1, (0.14 - sunDot) / 0.34);
        const glowR = Math.max(2.4, R * 0.028 * inten);
        ctx.globalAlpha = weight * nightFactor * inten * 0.95;
        ctx.drawImage(this.sprites.gold, pt.x - glowR * 2.1, pt.y - glowR * 2.1, glowR * 4.2, glowR * 4.2);
      }
      ctx.restore();
    }

    // 7. Crisp Spherical Night Terminator Shadow Overlay
    const shadowGrad = ctx.createRadialGradient(
      cx + sunCamX * R * 0.56,
      cy + sunCamY * R * 0.56,
      R * 0.62,
      cx - sunCamX * R * 0.25,
      cy - sunCamY * R * 0.25,
      R * 1.24
    );
    shadowGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    shadowGrad.addColorStop(0.58, 'rgba(3, 8, 22, 0.14)');
    shadowGrad.addColorStop(1, 'rgba(2, 5, 14, 0.74)');
    ctx.fillStyle = shadowGrad;
    ctx.fillRect(cx - R, cy - R, R * 2, R * 2);

    // Inner bright blue atmospheric rim on the edge of the globe
    const rimGrad = ctx.createRadialGradient(cx, cy, R * 0.84, cx, cy, R);
    rimGrad.addColorStop(0, 'rgba(72, 168, 255, 0)');
    rimGrad.addColorStop(0.75, 'rgba(72, 168, 255, 0.18)');
    rimGrad.addColorStop(1, 'rgba(136, 218, 255, 0.64)');
    ctx.fillStyle = rimGrad;
    ctx.fillRect(cx - R, cy - R, R * 2, R * 2);

    ctx.restore(); // end globe clip

    // 8. Front half of ISS & Moon orbital rings
    this._drawEarthOrbitRing(ctx, issR, issInc, camDist, focal, basis, 'rgba(80, 174, 255, 0.72)', 1.4, false);
    this._drawEarthOrbitRing(ctx, moonDist, 9 * DEG, camDist, focal, basis, 'rgba(196, 220, 248, 0.28)', 1.0, false);

    // ISS spacecraft live beacon
    if (issP.visible && (issP.z < camDist || Math.hypot(issP.x - cx, issP.y - cy) > R * 0.96)) {
      ctx.fillStyle = '#fc3d21';
      ctx.beginPath();
      ctx.arc(issP.x, issP.y, 3.4, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(252, 61, 33, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(issP.x, issP.y, 7 + Math.sin(t * 4) * 1.5, 0, TAU);
      ctx.stroke();

      if (this.showLabels && R > 55) {
        ctx.font = '600 10px "IBM Plex Mono", ui-monospace, monospace';
        ctx.fillStyle = 'rgba(244, 247, 252, 0.92)';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText('ISS · 408 KM', issP.x + 11, issP.y);
      }
    }

    // Moon in front of Earth
    if (moonP.visible && moonP.z <= camDist) {
      this._drawMoonBody(ctx, moonP, R, weight);
    }

    // Earth label & hit target
    if (this.showLabels && weight > 0.35 && R > 20) {
      ctx.font = '600 11px "Orbitron", system-ui, sans-serif';
      ctx.fillStyle = 'rgba(244, 247, 252, 0.9)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText('EARTH · LAUNCH ORIGIN', cx, cy + R + 16);
    }

    this.hitTargets.push({
      id: 'earth',
      x: cx,
      y: cy,
      radius: Math.max(26, Math.min(R, 140)),
      priority: 1
    });

    ctx.restore();
  }

  _latLonToSphereScreen(latDeg, lonDeg, cx, cy, R, basis) {
    const lat = latDeg * DEG;
    const lon = lonDeg * DEG + this.earthRot;
    const cl = Math.cos(lat);
    const wx = cl * Math.cos(lon);
    const wy = Math.sin(lat);
    const wz = cl * Math.sin(lon);

    const xc = wx * basis.right[0] + wy * basis.right[1] + wz * basis.right[2];
    const yc = wx * basis.up[0] + wy * basis.up[1] + wz * basis.up[2];
    const facing = wx * basis.back[0] + wy * basis.back[1] + wz * basis.back[2];

    return { x: cx + xc * R, y: cy - yc * R, facing, wx, wy, wz };
  }

  _drawSpherePolyline(ctx, pts, cx, cy, R, basis, close = false) {
    ctx.beginPath();
    let started = false;
    for (let i = 0; i < pts.length; i++) {
      const p = this._latLonToSphereScreen(pts[i][1], pts[i][0], cx, cy, R, basis);
      if (p.facing > 0.02) {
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
    if (close && started) ctx.closePath();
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

  _drawMoonBody(ctx, moonP, earthR, weight) {
    const r = Math.max(4.5, Math.min(26, earthR * 0.24));
    ctx.save();
    ctx.globalAlpha = weight;
    const grad = ctx.createRadialGradient(moonP.x + r * 0.35, moonP.y - r * 0.25, r * 0.1, moonP.x, moonP.y, r);
    grad.addColorStop(0, '#f3f6fb');
    grad.addColorStop(0.55, '#aeb8c9');
    grad.addColorStop(1, '#262f42');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(moonP.x, moonP.y, r, 0, TAU);
    ctx.fill();

    if (this.showLabels) {
      ctx.font = '500 10.5px "IBM Plex Mono", ui-monospace, monospace';
      ctx.fillStyle = 'rgba(218, 232, 250, 0.88)';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('MOON', moonP.x + r + 7, moonP.y);
    }

    this.hitTargets.push({
      id: 'moon',
      x: moonP.x,
      y: moonP.y,
      radius: Math.max(22, r + 14),
      priority: 4
    });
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
      const { body, pt } = item;
      const r = Math.max(body.id === 'sun' ? 7 : 3.2, Math.min(76, body.radius * pt.scale));
      ctx.globalAlpha = weight;

      if (body.id === 'sun') {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const glowR = r * 4.8;
        ctx.drawImage(this.sprites.gold, pt.x - glowR, pt.y - glowR, glowR * 2, glowR * 2);
        ctx.drawImage(this.sprites.white, pt.x - r * 1.9, pt.y - r * 1.9, r * 3.8, r * 3.8);
        ctx.restore();

        ctx.fillStyle = '#fff9df';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r, 0, TAU);
        ctx.fill();
      } else {
        // Saturn translucent back ring
        if (body.ringed) {
          this._drawPlanetRing(ctx, pt.x, pt.y, r, true);
        }

        // Planet body sphere
        const grad = ctx.createRadialGradient(pt.x - r * 0.3, pt.y - r * 0.3, r * 0.1, pt.x, pt.y, r);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.28, body.color);
        grad.addColorStop(1, '#0d1528');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r, 0, TAU);
        ctx.fill();

        // Jupiter cloud bands
        if (body.banded && r > 7) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, r, 0, TAU);
          ctx.clip();
          ctx.fillStyle = 'rgba(170, 108, 62, 0.35)';
          ctx.fillRect(pt.x - r, pt.y - r * 0.42, r * 2, r * 0.24);
          ctx.fillRect(pt.x - r, pt.y + r * 0.14, r * 2, r * 0.22);
          ctx.restore();
        }

        // Saturn translucent front ring
        if (body.ringed) {
          this._drawPlanetRing(ctx, pt.x, pt.y, r, false);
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
        ctx.font = isFocus
          ? '600 10.5px "Orbitron", system-ui, sans-serif'
          : '500 10px "IBM Plex Mono", ui-monospace, monospace';
        ctx.fillStyle = body.id === 'earth' ? '#6ec1ff' : isFocus ? '#ffffff' : 'rgba(210, 226, 248, 0.85)';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(body.name.toUpperCase(), pt.x + (body.ringed ? r * 2.2 : r) + 7, pt.y);
      }

      this.hitTargets.push({
        id: body.id,
        x: pt.x,
        y: pt.y,
        radius: Math.max(22, r + 14),
        priority: body.id === 'earth' ? 5 : 3
      });
    }

    ctx.restore();
  }

  _getPlanetPos(body) {
    if (body.orbitR <= 0) return [0, 0, 0];
    const angle = body.phase0 + (this.simDays / body.periodDays) * TAU;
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
