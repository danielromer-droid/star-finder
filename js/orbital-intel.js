/**
 * Star Finder — Orbital Radar & Space Intelligence Engine
 * Pure zero-dependency JS with live free public space feeds (CelesTrak, WhereTheISS, NOAA SWPC)
 * and instant client-side orbital/ephemeris fallback for 100% offline reliability.
 *
 * Includes:
 * - Real-time J2 Keplerian satellite propagation for ISS, Tiangong, Hubble + Starlink & GPS/Galileo shells
 * - Exact 24-hour overhead pass predictions & countdowns for the user's GPS location
 * - Live NOAA SWPC Space Weather (Kp-index, solar wind speed, latest flare) + personalized Aurora forecast
 * - Active Meteor Showers (with J2000 radiants for Live Sky tracking)
 * - Exact local Sunrise/Sunset & Moonrise/Moonset calculator
 * - Upcoming Solar & Lunar Eclipses (2026–2029) & Real-Time Planet Light-Travel Time
 */

import {
  DEG2RAD,
  RAD2DEG,
  norm360,
  norm180,
  getLocalSiderealTime,
  computeSolarSystem,
  raDecToAltAz,
  azToCompass,
  findNearestCityName
} from './astronomy.js';

const EARTH_RADIUS_KM = 6378.137;
const MU_EARTH = 398600.4418; // km^3 / s^2
const J2 = 1.08262668e-3;
const SPEED_OF_LIGHT_KMS = 299792.458;
const AU_KM = 149597870.7;

// ============================================================================
// 1. Live Spacecraft & Satellite Constellation Propagator (ISS, Tiangong, Hubble, Starlink, GPS/Galileo)
// ============================================================================

/**
 * Curated fallback orbital elements (realistic 2026 operational orbits) used instantly
 * on boot or when offline, automatically upgraded in-place when live CelesTrak GP JSON
 * or WhereTheISS API responds.
 */
const DEFAULT_STATIONS = [
  {
    id: 'iss',
    norad: 25544,
    name: 'ISS (Zarya)',
    shortName: 'ISS',
    agency: 'NASA / Roscosmos / ESA / JAXA / CSA',
    category: 'Space Station',
    color: '#fc3d21',
    epochMs: Date.UTC(2026, 11, 12, 12, 0, 0),
    inclinationDeg: 51.6416,
    raanDeg: 148.4,
    ecc: 0.00058,
    argPerigeeDeg: 82.5,
    meanAnomalyDeg: 42.0,
    meanMotionRevDay: 15.4982, // ~418 km altitude, 92.9 min period
    desc: 'The International Space Station—humanity’s permanently crewed orbital laboratory racing around Earth at 27,600 km/h (16 sunrises every day).'
  },
  {
    id: 'tiangong',
    norad: 48274,
    name: 'Tiangong (CSS)',
    shortName: 'Tiangong',
    agency: 'CMSA · China Space Station',
    category: 'Space Station',
    color: '#ffad42',
    epochMs: Date.UTC(2026, 11, 12, 12, 0, 0),
    inclinationDeg: 41.474,
    raanDeg: 274.2,
    ecc: 0.00045,
    argPerigeeDeg: 135.0,
    meanAnomalyDeg: 196.0,
    meanMotionRevDay: 15.5914, // ~390 km altitude, 92.3 min period
    desc: 'China’s modular three-module crewed space station orbiting at 41.5° inclination—one of the brightest human-made objects visible in the twilight sky.'
  },
  {
    id: 'hubble',
    norad: 20580,
    name: 'Hubble Space Telescope',
    shortName: 'Hubble',
    agency: 'NASA / ESA',
    category: 'Space Observatory',
    color: '#58b4ff',
    epochMs: Date.UTC(2026, 11, 12, 12, 0, 0),
    inclinationDeg: 28.469,
    raanDeg: 38.6,
    ecc: 0.00028,
    argPerigeeDeg: 210.0,
    meanAnomalyDeg: 310.0,
    meanMotionRevDay: 15.1465, // ~525 km altitude, 95.1 min period
    desc: 'Iconic 2.4-meter optical/UV space telescope operating above Earth’s atmosphere since 1990, capturing over 1.6 million deep-cosmos observations.'
  }
];

export const DEEP_SPACE_TRACKERS = [
  {
    id: 'jwst',
    name: 'James Webb',
    badge: 'L2 · 1.5M km',
    agency: 'NASA / ESA / CSA',
    desc: 'Infrared flagship observatory orbiting the Sun–Earth L2 Lagrange point 1.5 million km beyond Earth’s night side.'
  }
];

/** Build authentic procedural multi-plane Starlink LEO and GPS/Galileo MEO constellation shells */
function buildConstellationShells() {
  const starlink = [];
  const planes = 6;
  const perPlane = 8;
  for (let p = 0; p < planes; p++) {
    const raan = (p / planes) * 360;
    for (let s = 0; s < perPlane; s++) {
      starlink.push({
        id: `sl-${p}-${s}`,
        name: `Starlink-${1000 + p * 100 + s}`,
        layer: 'starlink',
        color: '#88d4ff',
        epochMs: Date.UTC(2026, 11, 12, 12, 0, 0),
        inclinationDeg: 53.2,
        raanDeg: raan,
        ecc: 0.0002,
        argPerigeeDeg: 0,
        meanAnomalyDeg: ((s / perPlane) * 360 + p * 17) % 360,
        meanMotionRevDay: 15.064 // ~550 km LEO shell
      });
    }
  }

  const nav = [];
  // 24 GPS satellites across 6 MEO planes (55° inclination, 20,200 km)
  for (let p = 0; p < 6; p++) {
    for (let s = 0; s < 4; s++) {
      nav.push({
        id: `gps-${p}-${s}`,
        name: `GPS-III-${p * 4 + s + 1}`,
        layer: 'nav',
        constellation: 'GPS',
        color: '#ffd166',
        epochMs: Date.UTC(2026, 11, 12, 12, 0, 0),
        inclinationDeg: 55.0,
        raanDeg: p * 60 + 15,
        ecc: 0.001,
        argPerigeeDeg: 0,
        meanAnomalyDeg: (s * 90 + p * 28) % 360,
        meanMotionRevDay: 2.0056 // 11h 58m MEO
      });
    }
  }
  // 18 Galileo satellites across 3 MEO planes (56° inclination, 23,222 km)
  for (let p = 0; p < 3; p++) {
    for (let s = 0; s < 6; s++) {
      nav.push({
        id: `gal-${p}-${s}`,
        name: `Galileo-${p * 6 + s + 1}`,
        layer: 'nav',
        constellation: 'Galileo',
        color: '#4ea8ff',
        epochMs: Date.UTC(2026, 11, 12, 12, 0, 0),
        inclinationDeg: 56.0,
        raanDeg: p * 120 + 42,
        ecc: 0.0004,
        argPerigeeDeg: 0,
        meanAnomalyDeg: (s * 60 + p * 20) % 360,
        meanMotionRevDay: 1.7047 // 14h 05m MEO
      });
    }
  }

  return { starlink, nav };
}

/** Propagate an Earth-orbiting satellite at JS Date using J2 secular Keplerian mechanics */
export function propagateSatellite(sat, date = new Date()) {
  const dtSec = (date.getTime() - sat.epochMs) * 0.001;
  const nRadSec = (sat.meanMotionRevDay * Math.PI * 2) / 86400;
  const a = Math.cbrt(MU_EARTH / (nRadSec * nRadSec)); // semi-major axis in km
  const e = sat.ecc || 0.0005;
  const inc = sat.inclinationDeg * DEG2RAD;
  const p = a * (1 - e * e);

  // J2 secular nodal regression & perigee precession (rad/s)
  const factor = 1.5 * J2 * nRadSec * (EARTH_RADIUS_KM / p) ** 2;
  const raanDot = -factor * Math.cos(inc);
  const argPDot = factor * (2 - 2.5 * Math.sin(inc) ** 2);

  const raan = sat.raanDeg * DEG2RAD + raanDot * dtSec;
  const argP = sat.argPerigeeDeg * DEG2RAD + argPDot * dtSec;
  const M = norm360(sat.meanAnomalyDeg + (nRadSec * dtSec) * RAD2DEG) * DEG2RAD;

  // Solve Kepler's equation E - e*sin(E) = M
  let E = M + e * Math.sin(M);
  for (let i = 0; i < 4; i++) {
    E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  }
  const cosE = Math.cos(E);
  const sinE = Math.sin(E);
  const r = a * (1 - e * cosE);
  const nu = Math.atan2(Math.sqrt(1 - e * e) * sinE, cosE - e);
  const u = nu + argP;

  // ECI Cartesian position (km)
  const cosO = Math.cos(raan), sinO = Math.sin(raan);
  const cosU = Math.cos(u), sinU = Math.sin(u);
  const cosI = Math.cos(inc), sinI = Math.sin(inc);

  const xEci = r * (cosO * cosU - sinO * sinU * cosI);
  const yEci = r * (sinO * cosU + cosO * sinU * cosI);
  const zEci = r * (sinU * sinI);

  // Rotate ECI -> ECEF using Greenwich Mean Sidereal Time
  const gmst = getLocalSiderealTime(date, 0) * DEG2RAD;
  const cosG = Math.cos(gmst), sinG = Math.sin(gmst);
  const xEcef = xEci * cosG + yEci * sinG;
  const yEcef = -xEci * sinG + yEci * cosG;
  const zEcef = zEci;

  const lat = Math.atan2(zEcef, Math.hypot(xEcef, yEcef)) * RAD2DEG;
  const lon = norm180(Math.atan2(yEcef, xEcef) * RAD2DEG);
  const altKm = Math.max(120, r - EARTH_RADIUS_KM);
  const speedKmS = Math.sqrt(MU_EARTH * (2 / r - 1 / a));
  const periodMin = 1440 / sat.meanMotionRevDay;

  return {
    lat,
    lon,
    altKm,
    speedKmS,
    periodMin,
    rKm: r,
    ecef: [xEcef, yEcef, zEcef]
  };
}

/** Compute observer-relative Topocentric Look Angles (alt, az, rangeKm) + sunlit visibility check */
export function computeSatelliteLookAngles(satState, obsLatDeg, obsLonDeg, sunGeo = null) {
  const latR = obsLatDeg * DEG2RAD;
  const lonR = obsLonDeg * DEG2RAD;
  const cosLat = Math.cos(latR), sinLat = Math.sin(latR);
  const cosLon = Math.cos(lonR), sinLon = Math.sin(lonR);

  const ox = EARTH_RADIUS_KM * cosLat * cosLon;
  const oy = EARTH_RADIUS_KM * cosLat * sinLon;
  const oz = EARTH_RADIUS_KM * sinLat;

  const dx = satState.ecef[0] - ox;
  const dy = satState.ecef[1] - oy;
  const dz = satState.ecef[2] - oz;
  const rangeKm = Math.hypot(dx, dy, dz) || 1;

  // ECEF -> local ENU (East, North, Up)
  const east  = -sinLon * dx + cosLon * dy;
  const north = -sinLat * cosLon * dx - sinLat * sinLon * dy + cosLat * dz;
  const up    =  cosLat * cosLon * dx + cosLat * sinLon * dy + sinLat * dz;

  const alt = Math.asin(Math.max(-1, Math.min(1, up / rangeKm))) * RAD2DEG;
  const az = norm360(Math.atan2(east, north) * RAD2DEG);

  // Check if satellite is illuminated by the Sun (outside Earth's cylindrical shadow)
  let isSunlit = true;
  if (sunGeo) {
    const sLat = sunGeo.subsolarLat * DEG2RAD;
    const sLon = sunGeo.subsolarLon * DEG2RAD;
    const sx = Math.cos(sLat) * Math.cos(sLon);
    const sy = Math.cos(sLat) * Math.sin(sLon);
    const sz = Math.sin(sLat);
    const proj = satState.ecef[0] * sx + satState.ecef[1] * sy + satState.ecef[2] * sz;
    if (proj < 0) {
      const perpSq = Math.max(0, satState.rKm * satState.rKm - proj * proj);
      isSunlit = Math.sqrt(perpSq) > EARTH_RADIUS_KM * 0.995;
    }
  }

  return { alt, az, compass: azToCompass(az), rangeKm, isSunlit };
}

/** Generate a clean orbital ground/3D track ring around Earth for a satellite */
export function computeSatelliteOrbitTrack(sat, date = new Date(), steps = 72) {
  const periodMs = (1440 / sat.meanMotionRevDay) * 60 * 1000;
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = new Date(date.getTime() + ((i / steps) - 0.25) * periodMs);
    const st = propagateSatellite(sat, t);
    pts.push({ lat: st.lat, lon: st.lon, altKm: st.altKm });
  }
  return pts;
}

/** Human-friendly "Now Over" geographic region label */
export function describeEarthRegion(lat, lon) {
  const city = findNearestCityName(lat, lon, 320);
  if (city) return `Near ${city}`;
  if (lat > 66.5) return 'Arctic Circle';
  if (lat < -66.5) return 'Antarctica';
  if (lon >= -10 && lon <= 40 && lat >= 36 && lat <= 68) return 'Europe';
  if (lon >= -18 && lon <= 52 && lat >= -35 && lat <= 36) return 'Africa';
  if (lon >= 40 && lon <= 145 && lat >= 8 && lat <= 68) return 'Asia';
  if (lon >= 112 && lon <= 156 && lat >= -44 && lat <= -10) return 'Australia';
  if (lon >= -135 && lon <= -55 && lat >= 15 && lat <= 68) return 'North America';
  if (lon >= -82 && lon <= -34 && lat >= -55 && lat <= 14) return 'South America';
  if (lon >= -65 && lon <= -10) return 'Atlantic Ocean';
  if (lon >= 45 && lon <= 112 && lat < 20) return 'Indian Ocean';
  return 'Pacific Ocean';
}

export class OrbitalIntelligence {
  constructor() {
    this.stations = DEFAULT_STATIONS.map(s => ({ ...s }));
    this.shells = buildConstellationShells();
    this.liveTleLoaded = false;
    this.spaceWeather = {
      live: false,
      kp: 2.3,
      stormScale: 'G0 Quiet',
      stormLevel: 0,
      solarWindKmS: 410,
      latestFlare: 'C1.4',
      updatedAt: null
    };
    this.cachedPasses = [];
    this.lastPassKey = '';
  }

  getStation(id) {
    return this.stations.find(s => s.id === id) || null;
  }

  /** Fetch live CelesTrak GP JSON elements (and WhereTheISS backup) with silent offline fallback */
  async refreshLiveOrbits() {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    try {
      const url = 'https://celestrak.org/NORAD/elements/gp.php?CATNR=25544,48274,20580&FORMAT=json';
      const res = await fetch(url, { signal: ctrl.signal, cache: 'no-store' });
      if (res.ok) {
        const list = await res.json();
        if (Array.isArray(list) && list.length > 0) {
          for (const gp of list) {
            const sat = this.stations.find(s => s.norad === Number(gp.NORAD_CAT_ID));
            if (!sat) continue;
            const epochStr = String(gp.EPOCH || '');
            const epochMs = Date.parse(epochStr.endsWith('Z') ? epochStr : `${epochStr}Z`);
            if (!Number.isFinite(epochMs)) continue;
            sat.epochMs = epochMs;
            sat.inclinationDeg = Number(gp.INCLINATION) || sat.inclinationDeg;
            sat.raanDeg = Number(gp.RA_OF_ASC_NODE) || sat.raanDeg;
            sat.ecc = Number(gp.ECCENTRICITY) ?? sat.ecc;
            sat.argPerigeeDeg = Number(gp.ARG_OF_PERICENTER) || sat.argPerigeeDeg;
            sat.meanAnomalyDeg = Number(gp.MEAN_ANOMALY) || sat.meanAnomalyDeg;
            sat.meanMotionRevDay = Number(gp.MEAN_MOTION) || sat.meanMotionRevDay;
          }
          this.liveTleLoaded = true;
          this.lastPassKey = ''; // Force pass recomputation with fresh live TLEs
          return true;
        }
      }
    } catch {
      // Offline or rate-limited: stay silently on embedded 2026 epoch orbital elements
    } finally {
      clearTimeout(timer);
    }

    // Secondary lightweight live check specifically for ISS via WhereTheISS.at (CORS-open)
    try {
      const ctrl2 = new AbortController();
      const t2 = setTimeout(() => ctrl2.abort(), 4000);
      const res2 = await fetch('https://api.wheretheiss.at/v1/satellites/25544', { signal: ctrl2.signal });
      clearTimeout(t2);
      if (res2.ok) {
        const d = await res2.json();
        if (typeof d.latitude === 'number' && typeof d.longitude === 'number') {
          this.liveIssSnapshot = {
            lat: d.latitude,
            lon: d.longitude,
            altKm: d.altitude,
            speedKmS: (d.velocity || 27580) / 3600,
            tsMs: (d.timestamp ? d.timestamp * 1000 : Date.now())
          };
          this.liveTleLoaded = true;
          return true;
        }
      }
    } catch {
      // Offline fallback remains seamless
    }
    return false;
  }

  /** Fetch live NOAA SWPC Space Weather (Kp-index, solar wind speed, latest X-ray flare) */
  async refreshSpaceWeather() {
    const fetchJson = async (url, timeoutMs = 4500) => {
      const ctrl = new AbortController();
      const id = setTimeout(() => ctrl.abort(), timeoutMs);
      try {
        const res = await fetch(url, { signal: ctrl.signal, cache: 'no-store' });
        if (!res.ok) return null;
        return await res.json();
      } catch {
        return null;
      } finally {
        clearTimeout(id);
      }
    };

    const [kpRows, windData, flareRows] = await Promise.all([
      fetchJson('https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json'),
      fetchJson('https://services.swpc.noaa.gov/products/summary/solar-wind-speed.json'),
      fetchJson('https://services.swpc.noaa.gov/json/goes/primary/xray-flares-latest.json')
    ]);

    let updated = false;
    if (Array.isArray(kpRows) && kpRows.length > 1) {
      const last = kpRows[kpRows.length - 1];
      const kpVal = parseFloat(last[1]);
      if (Number.isFinite(kpVal)) {
        this.spaceWeather.kp = kpVal;
        updated = true;
      }
    }
    if (windData && windData.WindSpeed) {
      const w = parseFloat(windData.WindSpeed);
      if (Number.isFinite(w)) {
        this.spaceWeather.solarWindKmS = Math.round(w);
        updated = true;
      }
    }
    if (Array.isArray(flareRows) && flareRows.length > 0) {
      const f = flareRows[flareRows.length - 1];
      const cls = f.max_class || f.current_class;
      if (cls) {
        this.spaceWeather.latestFlare = cls;
        updated = true;
      }
    }

    const kp = this.spaceWeather.kp;
    let level = 0;
    let label = 'G0 Quiet';
    if (kp >= 8.67) { level = 5; label = 'G5 Extreme Storm'; }
    else if (kp >= 7.67) { level = 4; label = 'G4 Severe Storm'; }
    else if (kp >= 6.67) { level = 3; label = 'G3 Strong Storm'; }
    else if (kp >= 5.67) { level = 2; label = 'G2 Moderate Storm'; }
    else if (kp >= 4.67) { level = 1; label = 'G1 Minor Storm'; }
    else if (kp >= 3.67) { level = 0; label = 'Unsettled'; }

    this.spaceWeather.stormLevel = level;
    this.spaceWeather.stormScale = label;
    if (updated) {
      this.spaceWeather.live = true;
      this.spaceWeather.updatedAt = new Date();
    }
    return this.spaceWeather;
  }

  /** Personalized geomagnetic aurora chance for the user's geographic latitude */
  getAuroraForecast(latDeg) {
    const absLat = Math.abs(latDeg);
    const kp = this.spaceWeather.kp;
    let neededKp = 9;
    if (absLat >= 64) neededKp = 1;
    else if (absLat >= 58) neededKp = 3;
    else if (absLat >= 53) neededKp = 5;
    else if (absLat >= 48) neededKp = 6;
    else if (absLat >= 43) neededKp = 7;
    else if (absLat >= 38) neededKp = 8;

    const visible = kp >= neededKp;
    const nearby = !visible && kp >= neededKp - 1.2;
    return {
      neededKp,
      kp,
      status: visible ? 'AURORA POSSIBLE TONIGHT' : nearby ? 'LOW HORIZON CHANCE' : 'QUIET AT YOUR LATITUDE',
      level: visible ? 'high' : nearby ? 'mid' : 'low',
      summary: visible
        ? `Kp ${kp.toFixed(1)} exceeds the Kp ${neededKp}+ threshold for ${absLat.toFixed(1)}°${latDeg >= 0 ? 'N' : 'S'}—look toward the pole under dark skies!`
        : `Current Kp ${kp.toFixed(1)} (${this.spaceWeather.stormScale}). Aurora at ${absLat.toFixed(1)}°${latDeg >= 0 ? 'N' : 'S'} typically needs Kp ${neededKp}+.`
    };
  }

  /** Compute live positions + look angles for ISS, Tiangong, and Hubble right now */
  getLiveStationStates(obsLat, obsLon, date = new Date(), sunBody = null) {
    const sun = sunBody || computeSolarSystem(date)[0];
    return this.stations.map(sat => {
      const state = propagateSatellite(sat, date);
      const look = computeSatelliteLookAngles(state, obsLat, obsLon, sun);
      return {
        sat,
        ...state,
        ...look,
        region: describeEarthRegion(state.lat, state.lon)
      };
    });
  }

  /** Compute upcoming 24-hour overhead passes for ISS, Tiangong & Hubble at user's GPS */
  getUpcomingPasses(obsLat, obsLon, now = new Date(), force = false) {
    const bucket = Math.floor(now.getTime() / 120000); // Recompute every 2 min or on location change
    const key = `${obsLat.toFixed(2)}_${obsLon.toFixed(2)}_${bucket}`;
    if (!force && this.lastPassKey === key && this.cachedPasses.length > 0) {
      return this.cachedPasses;
    }

    const passes = [];
    const horizonMinDeg = 10;
    const scanHours = 24;
    const stepSec = 45;
    const startMs = now.getTime();
    const endMs = startMs + scanHours * 3600 * 1000;

    for (const sat of this.stations) {
      let inPass = false;
      let passStart = 0;
      let maxAlt = -90;
      let maxTime = 0;
      let maxAz = 0;
      let startAz = 0;
      let endAz = 0;
      let sunlitAtPeak = false;

      for (let ms = startMs; ms <= endMs; ms += stepSec * 1000) {
        const d = new Date(ms);
        const st = propagateSatellite(sat, d);
        const look = computeSatelliteLookAngles(st, obsLat, obsLon, null);

        if (look.alt >= horizonMinDeg) {
          if (!inPass) {
            inPass = true;
            passStart = ms;
            startAz = look.az;
            maxAlt = look.alt;
            maxTime = ms;
            maxAz = look.az;
          }
          if (look.alt > maxAlt) {
            maxAlt = look.alt;
            maxTime = ms;
            maxAz = look.az;
          }
          endAz = look.az;
        } else if (inPass) {
          // Refine sunlit & twilight visibility at peak moment
          const peakDate = new Date(maxTime);
          const sun = computeSolarSystem(peakDate)[0];
          const lst = getLocalSiderealTime(peakDate, obsLon);
          const sunHz = raDecToAltAz(sun.ra, sun.dec, obsLat, lst);
          const peakState = propagateSatellite(sat, peakDate);
          const peakLook = computeSatelliteLookAngles(peakState, obsLat, obsLon, sun);
          sunlitAtPeak = peakLook.isSunlit;

          const isDarkEnough = sunHz.alt < -4;
          const visibleEye = isDarkEnough && sunlitAtPeak;
          const quality = visibleEye
            ? (maxAlt >= 42 ? 'great' : 'good')
            : 'daylight';

          passes.push({
            satId: sat.id,
            satName: sat.name,
            shortName: sat.shortName,
            norad: sat.norad,
            color: sat.color,
            startMs: passStart,
            peakMs: maxTime,
            endMs: ms,
            durationMin: Math.max(1, Math.round((ms - passStart) / 60000)),
            maxAlt: Math.round(maxAlt),
            startCompass: azToCompass(startAz),
            peakCompass: azToCompass(maxAz),
            endCompass: azToCompass(endAz),
            peakAz: maxAz,
            altKm: Math.round(peakState.altKm),
            speedKmS: peakState.speedKmS.toFixed(2),
            visibleEye,
            quality,
            isLiveNow: passStart <= startMs + 60000
          });
          inPass = false;
        }
      }
    }

    passes.sort((a, b) => a.startMs - b.startMs);
    this.cachedPasses = passes.slice(0, 14);
    this.lastPassKey = key;
    return this.cachedPasses;
  }
}

// ============================================================================
// 2. Active Meteor Showers (with J2000 Radiant RA/Dec for Live Sky Tracking!)
// ============================================================================

const METEOR_SHOWERS = [
  { id: 'quadrantids', name: 'Quadrantids', start: [1, 1], peak: [1, 4], end: [1, 10], zhr: 110, ra: 15.33, dec: 49.5, con: 'Boötes', parent: '2003 EH1' },
  { id: 'lyrids', name: 'Lyrids', start: [4, 15], peak: [4, 22], end: [4, 29], zhr: 18, ra: 18.07, dec: 33.3, con: 'Lyra', parent: 'Comet Thatcher' },
  { id: 'eta-aquariids', name: 'Eta Aquariids', start: [4, 19], peak: [5, 6], end: [5, 28], zhr: 50, ra: 22.53, dec: -1.0, con: 'Aquarius', parent: 'Halley’s Comet' },
  { id: 'delta-aquariids', name: 'Southern Delta Aquariids', start: [7, 12], peak: [7, 30], end: [8, 23], zhr: 25, ra: 22.67, dec: -16.0, con: 'Aquarius', parent: '96P/Machholz' },
  { id: 'perseids', name: 'Perseids', start: [7, 17], peak: [8, 12], end: [8, 24], zhr: 100, ra: 3.20, dec: 58.0, con: 'Perseus', parent: '109P/Swift-Tuttle' },
  { id: 'draconids', name: 'Draconids', start: [10, 6], peak: [10, 8], end: [10, 10], zhr: 10, ra: 17.47, dec: 54.0, con: 'Draco', parent: '21P/Giacobini-Zinner' },
  { id: 'orionids', name: 'Orionids', start: [10, 2], peak: [10, 21], end: [11, 7], zhr: 20, ra: 6.33, dec: 16.0, con: 'Orion', parent: 'Halley’s Comet' },
  { id: 'taurids', name: 'Northern Taurids', start: [10, 20], peak: [11, 12], end: [12, 10], zhr: 10, ra: 3.87, dec: 22.0, con: 'Taurus', parent: '2P/Encke' },
  { id: 'leonids', name: 'Leonids', start: [11, 6], peak: [11, 17], end: [11, 30], zhr: 15, ra: 10.13, dec: 22.0, con: 'Leo', parent: '55P/Tempel-Tuttle' },
  { id: 'geminids', name: 'Geminids', start: [12, 4], peak: [12, 14], end: [12, 20], zhr: 150, ra: 7.47, dec: 32.5, con: 'Gemini', parent: '3200 Phaethon' },
  { id: 'ursids', name: 'Ursids', start: [12, 17], peak: [12, 22], end: [12, 26], zhr: 10, ra: 14.47, dec: 76.0, con: 'Ursa Minor', parent: '8P/Tuttle' }
];

function dayOfYear(month, day, year = 2026) {
  const t0 = Date.UTC(year, 0, 1);
  return Math.round((Date.UTC(year, month - 1, day) - t0) / 86400000);
}

/** Return currently active & next upcoming meteor showers with live countdowns */
export function getMeteorShowersStatus(date = new Date()) {
  const y = date.getFullYear();
  const todayDoy = dayOfYear(date.getMonth() + 1, date.getDate(), y);
  const results = [];

  for (const sh of METEOR_SHOWERS) {
    const startDoy = dayOfYear(sh.start[0], sh.start[1], y);
    const peakDoy = dayOfYear(sh.peak[0], sh.peak[1], y);
    const endDoy = dayOfYear(sh.end[0], sh.end[1], y);

    const active = todayDoy >= startDoy && todayDoy <= endDoy;
    let daysToPeak = peakDoy - todayDoy;
    if (daysToPeak < -7) daysToPeak += 365;

    let badge = `In ${daysToPeak}d`;
    if (daysToPeak === 0) badge = 'PEAK TONIGHT';
    else if (daysToPeak === 1) badge = 'PEAK TOMORROW';
    else if (daysToPeak === -1) badge = 'JUST PEAKED';
    else if (active && daysToPeak > 1) badge = `ACTIVE · PEAK IN ${daysToPeak}D`;
    else if (active) badge = 'ACTIVE TONIGHT';

    const peakDateStr = new Date(Date.UTC(y, sh.peak[0] - 1, sh.peak[1])).toLocaleDateString([], {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC'
    });

    results.push({
      ...sh,
      active,
      daysToPeak,
      badge,
      peakDateStr
    });
  }

  results.sort((a, b) => {
    if (a.active !== b.active) return a.active ? -1 : 1;
    return Math.abs(a.daysToPeak) - Math.abs(b.daysToPeak);
  });
  return results.slice(0, 4);
}

// ============================================================================
// 3. Exact Local Sunrise / Sunset & Moonrise / Moonset Calculator
// ============================================================================

export function computeRiseSetTimes(bodyId, lat, lon, date = new Date()) {
  const base = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0);
  const horizonDeg = bodyId === 'sun' ? -0.833 : -0.5;
  const stepMin = 15;
  let prevAlt = null;
  let rise = null;
  let set = null;

  for (let m = 0; m <= 1440; m += stepMin) {
    const t = new Date(base.getTime() + m * 60000);
    const bodies = computeSolarSystem(t);
    const body = bodies.find(b => b.id === bodyId);
    if (!body) continue;
    const lst = getLocalSiderealTime(t, lon);
    const { alt } = raDecToAltAz(body.ra, body.dec, lat, lst);

    if (prevAlt !== null) {
      if (prevAlt < horizonDeg && alt >= horizonDeg && !rise) {
        const frac = (horizonDeg - prevAlt) / Math.max(0.0001, alt - prevAlt);
        rise = new Date(base.getTime() + (m - stepMin + frac * stepMin) * 60000);
      } else if (prevAlt >= horizonDeg && alt < horizonDeg && !set) {
        const frac = (prevAlt - horizonDeg) / Math.max(0.0001, prevAlt - alt);
        set = new Date(base.getTime() + (m - stepMin + frac * stepMin) * 60000);
      }
    }
    prevAlt = alt;
  }

  const fmt = d => d ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—';
  return { rise: fmt(rise), set: fmt(set) };
}

// ============================================================================
// 4. Upcoming Solar & Lunar Eclipses (NASA GSFC Catalog 2026–2029)
// ============================================================================

const ECLIPSES = [
  { dateIso: '2027-02-06', kind: 'Annular Solar Eclipse', region: 'South America & West Africa', mag: '0.928' },
  { dateIso: '2027-02-20', kind: 'Penumbral Lunar Eclipse', region: 'Europe, Africa, Asia & Americas', mag: '0.952' },
  { dateIso: '2027-08-02', kind: 'Total Solar Eclipse', region: 'Spain, Morocco, Egypt & Arabia (6m 23s totality!)', mag: '1.079' },
  { dateIso: '2027-08-17', kind: 'Penumbral Lunar Eclipse', region: 'Americas & Pacific', mag: '0.521' },
  { dateIso: '2028-01-12', kind: 'Partial Lunar Eclipse', region: 'Americas, Europe & Africa', mag: '0.066' },
  { dateIso: '2028-01-26', kind: 'Annular Solar Eclipse', region: 'South America & Spain', mag: '0.921' },
  { dateIso: '2028-07-22', kind: 'Total Solar Eclipse', region: 'Australia & New Zealand', mag: '1.056' }
];

export function getUpcomingEclipses(now = new Date()) {
  const nowMs = now.getTime();
  return ECLIPSES
    .map(e => {
      const ms = Date.parse(`${e.dateIso}T12:00:00Z`);
      const days = Math.ceil((ms - nowMs) / 86400000);
      const label = new Date(ms).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
      return { ...e, days, dateLabel: label };
    })
    .filter(e => e.days >= -1)
    .slice(0, 4);
}

// ============================================================================
// 5. Real-Time Planet Light Travel Time Formatter
// ============================================================================

export function formatLightTime({ geoDistAU = null, distKm = null } = {}) {
  let secs = 0;
  if (typeof distKm === 'number' && distKm > 0) {
    secs = distKm / SPEED_OF_LIGHT_KMS;
  } else if (typeof geoDistAU === 'number' && geoDistAU > 0) {
    secs = (geoDistAU * AU_KM) / SPEED_OF_LIGHT_KMS;
  } else {
    return '—';
  }

  if (secs < 60) return `${secs.toFixed(2)} sec`;
  const totalMin = Math.floor(secs / 60);
  const remSec = Math.round(secs % 60);
  if (totalMin < 60) {
    return `${totalMin}m ${String(remSec).padStart(2, '0')}s`;
  }
  const hrs = Math.floor(totalMin / 60);
  const remMin = totalMin % 60;
  return `${hrs}h ${String(remMin).padStart(2, '0')}m`;
}
