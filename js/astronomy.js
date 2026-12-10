/**
 * Astronomical Coordinate & Solar System Ephemeris Engine
 * Pure JS, zero dependencies, accurate for naked-eye stargazing (1900–2100).
 */

export const DEG2RAD = Math.PI / 180;
export const RAD2DEG = 180 / Math.PI;

/** Normalize angle to [0, 360) */
export function norm360(deg) {
  let d = deg % 360;
  if (d < 0) d += 360;
  return d;
}

/** Normalize angle to [-180, 180) */
export function norm180(deg) {
  let d = norm360(deg);
  if (d >= 180) d -= 360;
  return d;
}

/** Julian Date from JS Date */
export function getJulianDate(date = new Date()) {
  return date.getTime() / 86400000 + 2440587.5;
}

/** Days since J2000.0 (2000-01-01 12:00 TT) */
export function getDaysSinceJ2000(date = new Date()) {
  return getJulianDate(date) - 2451545.0;
}

/** Local Sidereal Time in degrees [0, 360) */
export function getLocalSiderealTime(date, lonDeg) {
  const d = getDaysSinceJ2000(date);
  const gmst = 280.46061837 + 360.98564736629 * d;
  return norm360(gmst + lonDeg);
}

/**
 * Convert Equatorial (RA in hours, Dec in degrees) to Horizontal (Alt, Az in degrees)
 * Azimuth: 0° = North, 90° = East, 180° = South, 270° = West
 */
export function raDecToAltAz(raHours, decDeg, latDeg, lstDeg) {
  const haRad = (lstDeg - raHours * 15) * DEG2RAD;
  const decRad = decDeg * DEG2RAD;
  const latRad = latDeg * DEG2RAD;

  const sinDec = Math.sin(decRad);
  const cosDec = Math.cos(decRad);
  const sinLat = Math.sin(latRad);
  const cosLat = Math.cos(latRad);
  const cosHa = Math.cos(haRad);
  const sinHa = Math.sin(haRad);

  const sinAlt = Math.max(-1, Math.min(1, sinDec * sinLat + cosDec * cosLat * cosHa));
  const alt = Math.asin(sinAlt) * RAD2DEG;

  const y = -sinHa * cosDec;
  const x = sinDec * cosLat - cosDec * sinLat * cosHa;
  const az = norm360(Math.atan2(y, x) * RAD2DEG);

  return { alt, az };
}

/**
 * Convert Horizontal (alt, az in degrees) to World ENU unit vector:
 * +X = East, +Y = North, +Z = Up (Zenith)
 */
export function altAzToENU(altDeg, azDeg) {
  const alt = altDeg * DEG2RAD;
  const az = azDeg * DEG2RAD;
  const cosAlt = Math.cos(alt);
  return [
    cosAlt * Math.sin(az),
    cosAlt * Math.cos(az),
    Math.sin(alt)
  ];
}

/**
 * Convert World ENU unit vector back to Horizontal (alt, az in degrees)
 */
export function enuToAltAz(vec) {
  const [x, y, z] = vec;
  const alt = Math.asin(Math.max(-1, Math.min(1, z))) * RAD2DEG;
  const az = norm360(Math.atan2(x, y) * RAD2DEG);
  return { alt, az };
}

/** Cardinal / intercardinal compass label for an azimuth */
export function azToCompass(azDeg) {
  const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  return dirs[Math.round(norm360(azDeg) / 22.5) % 16];
}

/** Format Right Ascension (decimal hours) as 05h 55m */
export function formatRA(raHours) {
  const totalSec = Math.round(norm360(raHours * 15) / 15 * 3600);
  const h = Math.floor(totalSec / 3600) % 24;
  const m = Math.floor((totalSec % 3600) / 60);
  return `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m`;
}

/** Format Declination (decimal degrees) as +07° 24' */
export function formatDec(decDeg) {
  const sign = decDeg >= 0 ? '+' : '−';
  const abs = Math.abs(decDeg);
  const d = Math.floor(abs);
  const m = Math.round((abs - d) * 60);
  return `${sign}${String(d).padStart(2, '0')}° ${String(m === 60 ? 59 : m).padStart(2, '0')}′`;
}

/** Angular separation in degrees between two ENU unit vectors */
export function angularSeparation(v1, v2) {
  const dot = Math.max(-1, Math.min(1, v1[0] * v2[0] + v1[1] * v2[1] + v1[2] * v2[2]));
  return Math.acos(dot) * RAD2DEG;
}

/** Convert B-V color index to authentic star RGB hex */
export function bvToColor(bv = 0.2) {
  // Smooth physical approximation of blackbody star tint
  const t = Math.max(-0.4, Math.min(2.0, bv));
  let r, g, b;
  if (t < 0.0) {
    const f = (t + 0.4) / 0.4;
    r = 165 + 45 * f;
    g = 195 + 35 * f;
    b = 255;
  } else if (t < 0.4) {
    const f = t / 0.4;
    r = 210 + 45 * f;
    g = 230 + 22 * f;
    b = 255 - 10 * f;
  } else if (t < 0.8) {
    const f = (t - 0.4) / 0.4;
    r = 255;
    g = 252 - 20 * f;
    b = 245 - 60 * f;
  } else if (t < 1.4) {
    const f = (t - 0.8) / 0.6;
    r = 255;
    g = 232 - 58 * f;
    b = 185 - 85 * f;
  } else {
    const f = (t - 1.4) / 0.6;
    r = 255;
    g = 174 - 50 * f;
    b = 100 - 30 * f;
  }
  return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
}

// ============================================================================
// Solar System Ephemeris (Sun, Moon, Mercury, Venus, Mars, Jupiter, Saturn, Uranus, Neptune)
// ============================================================================

/** Solve Kepler's Equation E - e*sin(E) = M (radians) */
function solveKepler(M, e) {
  let E = M + e * Math.sin(M) * (1 + e * Math.cos(M));
  for (let i = 0; i < 6; i++) {
    const dE = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    E -= dE;
    if (Math.abs(dE) < 1e-7) break;
  }
  return E;
}

/** Obliquity of the ecliptic in radians */
function getObliquity(d) {
  return (23.4393 - 3.563e-7 * d) * DEG2RAD;
}

/** Ecliptic Cartesian (x, y, z) -> Equatorial (raHours, decDeg, distAU) */
function eclipticToEquatorial(xe, ye, ze, d) {
  const eps = getObliquity(d);
  const xeq = xe;
  const yeq = ye * Math.cos(eps) - ze * Math.sin(eps);
  const zeq = ye * Math.sin(eps) + ze * Math.cos(eps);
  const r = Math.sqrt(xeq * xeq + yeq * yeq + zeq * zeq);
  const ra = norm360(Math.atan2(yeq, xeq) * RAD2DEG) / 15;
  const dec = Math.asin(Math.max(-1, Math.min(1, zeq / r))) * RAD2DEG;
  return { ra, dec, distAU: r };
}

/** Compute Sun's geocentric ecliptic coordinates & Equatorial RA/Dec */
function computeSun(d) {
  const w = 282.9404 + 4.70935e-5 * d; // longitude of perihelion
  const e = 0.016709 - 1.151e-9 * d;
  const M = norm360(356.0470 + 0.9856002585 * d) * DEG2RAD;
  const E = solveKepler(M, e);
  const xv = Math.cos(E) - e;
  const yv = Math.sqrt(1 - e * e) * Math.sin(E);
  const v = Math.atan2(yv, xv) * RAD2DEG;
  const r = Math.sqrt(xv * xv + yv * yv);
  const lonsun = norm360(v + w) * DEG2RAD;

  const xs = r * Math.cos(lonsun);
  const ys = r * Math.sin(lonsun);
  const eq = eclipticToEquatorial(xs, ys, 0, d);

  return {
    id: 'sun',
    type: 'sun',
    name: 'Sun',
    subtitle: 'G2V Main-Sequence Star',
    ra: eq.ra,
    dec: eq.dec,
    mag: -26.74,
    dist: `${eq.distAU.toFixed(3)} AU`,
    color: '#ffe599',
    lonsun: lonsun * RAD2DEG,
    xs, ys,
    desc: 'Our home star at the center of the Solar System. Never look directly at the Sun without certified solar filters.'
  };
}

/** Compute Moon's geocentric position + live phase name and illumination % */
function computeMoon(d, sunLonDeg) {
  const N = norm360(125.1228 - 0.0529538083 * d) * DEG2RAD;
  const i = 5.1454 * DEG2RAD;
  const w = norm360(318.0634 + 0.1643573223 * d) * DEG2RAD;
  const a = 60.2666; // Earth radii
  const e = 0.054900;
  const M = norm360(115.3654 + 13.0649929509 * d) * DEG2RAD;

  const E = solveKepler(M, e);
  const xv = a * (Math.cos(E) - e);
  const yv = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const v = Math.atan2(yv, xv);
  const r = Math.sqrt(xv * xv + yv * yv);

  const vw = v + w;
  const cosN = Math.cos(N), sinN = Math.sin(N);
  const cosVW = Math.cos(vw), sinVW = Math.sin(vw);
  const cosI = Math.cos(i), sinI = Math.sin(i);

  let xh = r * (cosN * cosVW - sinN * sinVW * cosI);
  let yh = r * (sinN * cosVW + cosN * sinVW * cosI);
  let zh = r * (sinVW * sinI);

  // Major lunar perturbations (Evection, Variation, Annual equation)
  let lon = norm360(Math.atan2(yh, xh) * RAD2DEG);
  let lat = Math.atan2(zh, Math.sqrt(xh * xh + yh * yh)) * RAD2DEG;

  const Ms = norm360(356.0470 + 0.9856002585 * d) * DEG2RAD;
  const Mm = M;
  const Ls = sunLonDeg * DEG2RAD;
  const Lm = norm360((N + w + M) * RAD2DEG) * DEG2RAD;
  const D = Lm - Ls;
  const F = Lm - N;

  lon += -1.274 * Math.sin(Mm - 2 * D)
       + 0.658 * Math.sin(2 * D)
       - 0.186 * Math.sin(Ms)
       - 0.059 * Math.sin(2 * Mm - 2 * D)
       - 0.057 * Math.sin(Mm - 2 * D + Ms)
       + 0.053 * Math.sin(Mm + 2 * D)
       + 0.046 * Math.sin(2 * D - Ms)
       + 0.041 * Math.sin(Mm - Ms)
       - 0.035 * Math.sin(D)
       - 0.031 * Math.sin(Mm + Ms);

  lat += -0.173 * Math.sin(F - 2 * D)
       - 0.055 * Math.sin(Mm - F - 2 * D)
       - 0.046 * Math.sin(Mm + F - 2 * D)
       + 0.033 * Math.sin(F + 2 * D)
       + 0.017 * Math.sin(2 * Mm + F);

  const lonRad = lon * DEG2RAD;
  const latRad = lat * DEG2RAD;
  const xe = Math.cos(lonRad) * Math.cos(latRad);
  const ye = Math.sin(lonRad) * Math.cos(latRad);
  const ze = Math.sin(latRad);
  const eq = eclipticToEquatorial(xe, ye, ze, d);

  const elongation = norm360(lon - sunLonDeg);
  const illumination = Math.round(((1 - Math.cos(elongation * DEG2RAD)) / 2) * 100);
  const phaseAngle = elongation;
  let phaseName = 'New Moon';
  if (phaseAngle < 12 || phaseAngle >= 348) phaseName = 'New Moon';
  else if (phaseAngle < 78) phaseName = 'Waxing Crescent';
  else if (phaseAngle < 102) phaseName = 'First Quarter';
  else if (phaseAngle < 168) phaseName = 'Waxing Gibbous';
  else if (phaseAngle < 192) phaseName = 'Full Moon';
  else if (phaseAngle < 258) phaseName = 'Waning Gibbous';
  else if (phaseAngle < 282) phaseName = 'Last Quarter';
  else phaseName = 'Waning Crescent';

  const distKm = Math.round(r * 6371);

  return {
    id: 'moon',
    type: 'moon',
    name: 'Moon',
    subtitle: `${phaseName} · ${illumination}% lit`,
    ra: eq.ra,
    dec: eq.dec,
    mag: -12.6 + (1 - illumination / 100) * 6,
    dist: `${distKm.toLocaleString()} km`,
    distKm,
    helioLonDeg: norm360(lon),
    color: '#e8ecf2',
    phaseName,
    illumination,
    phaseAngle,
    desc: `Earth’s natural satellite, currently in its ${phaseName} phase (${illumination}% illuminated) at roughly ${distKm.toLocaleString()} km away.`
  };
}

/**
 * Standard J2000 orbital elements (Paul Schlyter / JPL low-precision)
 * Elements at d = days since 2000 Jan 0.0 UT (note: d_schlyter = d + 1.5)
 */
const PLANET_ELEMENTS = [
  {
    id: 'mercury', name: 'Mercury', subtitle: 'Terrestrial Planet', color: '#c8c2b8', magBase: -0.4,
    N: [48.3313, 3.24587e-5], i: [7.0047, 5.00e-8], w: [29.1241, 1.01444e-5],
    a: 0.387098, e: [0.205635, 5.59e-10], M: [168.6562, 4.0923344368],
    desc: 'The smallest and innermost planet of the Solar System. Best glimpsed low on the horizon shortly after sunset or before sunrise.'
  },
  {
    id: 'venus', name: 'Venus', subtitle: 'Terrestrial Planet', color: '#fff3d6', magBase: -4.2,
    N: [76.6799, 2.46590e-5], i: [3.3946, 2.75e-8], w: [54.8910, 1.38374e-5],
    a: 0.723330, e: [0.006773, -1.302e-9], M: [48.0052, 1.6021302244],
    desc: 'The brightest planet in Earth’s sky, wrapped in reflective sulfuric acid clouds. Known as the Morning Star or Evening Star.'
  },
  {
    id: 'mars', name: 'Mars', subtitle: 'Terrestrial Planet', color: '#f08b5b', magBase: 0.2,
    N: [49.5574, 2.11081e-5], i: [1.8497, -1.78e-8], w: [286.5016, 2.92961e-5],
    a: 1.523688, e: [0.093405, 2.516e-9], M: [18.6021, 0.5240207766],
    desc: 'The Red Planet, colored by iron oxide dust across its surface. Home to Olympus Mons, the tallest volcano in the Solar System.'
  },
  {
    id: 'jupiter', name: 'Jupiter', subtitle: 'Gas Giant', color: '#f2d9b6', magBase: -2.4,
    N: [100.4542, 2.76854e-5], i: [1.3030, -1.557e-7], w: [273.8777, 1.64505e-5],
    a: 5.20256, e: [0.048498, 4.469e-9], M: [19.8950, 0.0830853001],
    desc: 'The largest planet in our Solar System, more than twice as massive as all other planets combined. Its four Galilean moons are visible even in binoculars.'
  },
  {
    id: 'saturn', name: 'Saturn', subtitle: 'Ringed Gas Giant', color: '#ebd7a7', magBase: 0.4,
    N: [113.6634, 2.38980e-5], i: [2.4886, -1.081e-7], w: [339.3939, 2.97661e-5],
    a: 9.55475, e: [0.055546, -9.499e-9], M: [316.9670, 0.0334442282],
    desc: 'Adorned with an iconic ring system made of billions of ice and rock particles. Its pale golden glow moves slowly along the zodiac.'
  },
  {
    id: 'uranus', name: 'Uranus', subtitle: 'Ice Giant', color: '#a8e3eb', magBase: 5.7,
    N: [74.0005, 1.3978e-5], i: [0.7733, 1.9e-8], w: [96.6612, 3.0565e-5],
    a: 19.18171, e: [0.047318, 7.45e-9], M: [142.5905, 0.011725806],
    desc: 'An ice giant that rotates almost completely on its side. At magnitude +5.7 it lies right at the edge of naked-eye visibility under dark skies.'
  },
  {
    id: 'neptune', name: 'Neptune', subtitle: 'Ice Giant', color: '#7ea8f8', magBase: 7.8,
    N: [131.7806, 3.0173e-5], i: [1.7700, -2.55e-7], w: [272.8461, -6.027e-6],
    a: 30.05826, e: [0.008606, 2.15e-9], M: [260.2471, 0.005995147],
    desc: 'The farthest major planet from the Sun, swept by supersonic winds. Requires binoculars or a telescope to spot as a tiny pale-blue dot.'
  }
];

/** Compute Sun, Moon, and all 7 major planets for a given JS Date */
export function computeSolarSystem(date = new Date()) {
  // Schlyter epoch is 2000 Jan 0.0 UT = JD 2451543.5
  const d = getJulianDate(date) - 2451543.5;
  const gmstDeg = getLocalSiderealTime(date, 0);
  const sun = computeSun(d);
  sun.gmstDeg = gmstDeg;
  sun.subsolarLat = sun.dec;
  sun.subsolarLon = norm180(sun.ra * 15 - gmstDeg);
  sun.earthHelioLonDeg = norm360(sun.lonsun + 180);
  sun.geoDistAU = Math.hypot(sun.xs, sun.ys);

  const moon = computeMoon(d, sun.lonsun);

  const bodies = [sun, moon];

  for (const p of PLANET_ELEMENTS) {
    const N = norm360(p.N[0] + p.N[1] * d) * DEG2RAD;
    const inc = (p.i[0] + p.i[1] * d) * DEG2RAD;
    const w = norm360(p.w[0] + p.w[1] * d) * DEG2RAD;
    const a = p.a;
    const e = p.e[0] + p.e[1] * d;
    const M = norm360(p.M[0] + p.M[1] * d) * DEG2RAD;

    const E = solveKepler(M, e);
    const xv = a * (Math.cos(E) - e);
    const yv = a * Math.sqrt(1 - e * e) * Math.sin(E);
    const v = Math.atan2(yv, xv);
    const r = Math.sqrt(xv * xv + yv * yv);

    const vw = v + w;
    const cosN = Math.cos(N), sinN = Math.sin(N);
    const cosVW = Math.cos(vw), sinVW = Math.sin(vw);
    const cosI = Math.cos(inc), sinI = Math.sin(inc);

    const xh = r * (cosN * cosVW - sinN * sinVW * cosI);
    const yh = r * (sinN * cosVW + cosN * sinVW * cosI);
    const zh = r * (sinVW * sinI);

    // Geocentric ecliptic = heliocentric planet + geocentric Sun
    const xg = xh + sun.xs;
    const yg = yh + sun.ys;
    const zg = zh;

    const eq = eclipticToEquatorial(xg, yg, zg, d);

    bodies.push({
      id: p.id,
      type: 'planet',
      name: p.name,
      subtitle: p.subtitle,
      ra: eq.ra,
      dec: eq.dec,
      mag: p.magBase,
      dist: `${eq.distAU.toFixed(2)} AU`,
      geoDistAU: eq.distAU,
      helioDistAU: r,
      helioLonDeg: norm360(Math.atan2(yh, xh) * RAD2DEG),
      helioLatDeg: Math.atan2(zh, Math.hypot(xh, yh)) * RAD2DEG,
      color: p.color,
      desc: p.desc
    });
  }

  return bodies;
}

/** Offline privacy-preserving nearest-city lookup for GPS labels (~110 km threshold) */
const WORLD_CITIES = [
  ['New York', 40.71, -74.01], ['Los Angeles', 34.05, -118.24], ['San Francisco', 37.77, -122.42],
  ['Chicago', 41.88, -87.63], ['Miami', 25.76, -80.19], ['Houston', 29.76, -95.37],
  ['Toronto', 43.65, -79.38], ['Montreal', 45.50, -73.57], ['Quebec City', 46.81, -71.21],
  ['Vancouver', 49.28, -123.12], ['Mexico City', 19.43, -99.13], ['Bogota', 4.71, -74.07],
  ['Lima', -12.05, -77.04], ['Sao Paulo', -23.55, -46.63], ['Rio de Janeiro', -22.91, -43.17],
  ['Buenos Aires', -34.60, -58.38], ['Santiago', -33.45, -70.67], ['London', 51.51, -0.13],
  ['Paris', 48.86, 2.35], ['Lyon', 45.76, 4.84], ['Marseille', 43.30, 5.37],
  ['Brussels', 50.85, 4.35], ['Geneva', 46.20, 6.14], ['Amsterdam', 52.37, 4.90],
  ['Madrid', 40.42, -3.70], ['Barcelona', 41.39, 2.17], ['Lisbon', 38.72, -9.14],
  ['Rome', 41.90, 12.50], ['Milan', 45.46, 9.19], ['Berlin', 52.52, 13.40],
  ['Munich', 48.14, 11.58], ['Vienna', 48.21, 16.37], ['Stockholm', 59.33, 18.07],
  ['Athens', 37.98, 23.73], ['Istanbul', 41.01, 28.98], ['Cairo', 30.04, 31.24],
  ['Casablanca', 33.57, -7.59], ['Cape Town', -33.92, 18.42], ['Dubai', 25.20, 55.27],
  ['Mumbai', 19.08, 72.88], ['New Delhi', 28.61, 77.21], ['Singapore', 1.35, 103.82],
  ['Bangkok', 13.76, 100.50], ['Hong Kong', 22.32, 114.17], ['Beijing', 39.90, 116.41],
  ['Shanghai', 31.23, 121.47], ['Seoul', 37.57, 126.98], ['Tokyo', 35.68, 139.65],
  ['Sydney', -33.87, 151.21], ['Melbourne', -37.81, 144.96], ['Auckland', -36.85, 174.76]
];

export function findNearestCityName(lat, lon, maxDistKm = 110) {
  let bestName = null;
  let bestKm = maxDistKm;
  const latR = lat * DEG2RAD;
  for (const [name, cLat, cLon] of WORLD_CITIES) {
    const dLat = (cLat - lat) * DEG2RAD;
    const dLon = (cLon - lon) * DEG2RAD;
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(latR) * Math.cos(cLat * DEG2RAD) * Math.sin(dLon / 2) ** 2;
    const km = 12742 * Math.asin(Math.min(1, Math.sqrt(a)));
    if (km < bestKm) {
      bestKm = km;
      bestName = name;
    }
  }
  return bestName;
}
