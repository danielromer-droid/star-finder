/**
 * Galactic Plane (Milky Way) & Subtle Faint Field Stars
 * Uses exact J2000 Galactic coordinates:
 * North Galactic Pole: RA = 192.8595° (12.8573h), Dec = +27.1283°
 * Galactic Center (l=0, b=0): RA = 266.405° (17.7603h), Dec = -28.936°
 */

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

/** Convert Galactic (l, b in degrees) to Equatorial J2000 (raHours, decDeg) */
export function galacticToEquatorial(lDeg, bDeg) {
  const raNGP = 192.85948 * DEG2RAD;
  const decNGP = 27.12825 * DEG2RAD;
  const lNCP = 122.93192 * DEG2RAD;

  const l = lDeg * DEG2RAD;
  const b = bDeg * DEG2RAD;

  const sinDec = Math.sin(b) * Math.sin(decNGP) + Math.cos(b) * Math.cos(decNGP) * Math.cos(lNCP - l);
  const dec = Math.asin(Math.max(-1, Math.min(1, sinDec))) * RAD2DEG;

  const y = Math.cos(b) * Math.sin(lNCP - l);
  const x = Math.sin(b) * Math.cos(decNGP) - Math.cos(b) * Math.sin(decNGP) * Math.cos(lNCP - l);
  let raDeg = (Math.atan2(y, x) + raNGP) * RAD2DEG;
  raDeg = ((raDeg % 360) + 360) % 360;

  return { ra: raDeg / 15, dec };
}

/** Generate Milky Way soft glow nodes along galactic latitude b=0 (brighter near galactic core l=0) */
export const MILKY_WAY_NODES = (() => {
  const nodes = [];
  for (let l = 0; l < 360; l += 6) {
    // Brightness peaks around Sagittarius/Scorpius (l ~ 0°) and Cygnus (l ~ 75°)
    const coreDist = Math.min(l, 360 - l);
    const coreBoost = Math.exp(-(coreDist * coreDist) / (2 * 45 * 45));
    const cygDist = Math.abs(l - 75);
    const cygBoost = 0.55 * Math.exp(-(cygDist * cygDist) / (2 * 30 * 30));
    const carDist = Math.abs(l - 290);
    const carBoost = 0.5 * Math.exp(-(carDist * carDist) / (2 * 35 * 35));

    const intensity = 0.25 + 0.75 * Math.min(1, coreBoost + cygBoost + carBoost);
    const widthDeg = 9 + 7 * coreBoost;

    const eq = galacticToEquatorial(l, 0);
    nodes.push({ ra: eq.ra, dec: eq.dec, intensity, widthDeg });
  }
  return nodes;
})();

/** Deterministic PRNG (Mulberry32) so background field stars never shift between loads */
function mulberry32(seed) {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Subtle faint background field stars (non-clickable texture for depth, clustered near Milky Way) */
export const FIELD_STARS = (() => {
  const rand = mulberry32(20261128);
  const stars = [];

  // 320 uniform faint sky stars
  for (let i = 0; i < 320; i++) {
    const ra = rand() * 24;
    const dec = Math.asin(2 * rand() - 1) * RAD2DEG;
    const mag = 4.6 + rand() * 1.4;
    const bv = -0.15 + rand() * 1.45;
    const twinklePhase = rand() * Math.PI * 2;
    stars.push({ ra, dec, mag, bv, twinklePhase });
  }

  // 260 faint Milky Way band stars (realistic galactic density)
  for (let i = 0; i < 260; i++) {
    const l = rand() * 360;
    // Gaussian spread around galactic equator b = 0
    const u1 = Math.max(1e-6, rand());
    const u2 = rand();
    const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    const b = Math.max(-30, Math.min(30, z * 9.5));
    const eq = galacticToEquatorial(l, b);
    const mag = 4.8 + rand() * 1.3;
    const bv = -0.1 + rand() * 1.1;
    const twinklePhase = rand() * Math.PI * 2;
    stars.push({ ra: eq.ra, dec: eq.dec, mag, bv, twinklePhase });
  }

  return stars;
})();
