/**
 * Star Finder — Main Application Controller (Live Sky + 3D Earth-to-Galaxy Space Travel)
 */

import {
  getLocalSiderealTime,
  computeSolarSystem,
  raDecToAltAz,
  azToCompass,
  bvToColor,
  formatRA,
  formatDec,
  findNearestCityName
} from './astronomy.js';
import { STARS, STAR_MAP } from './data/stars.js';
import { CONSTELLATIONS, CONSTELLATION_MAP } from './data/constellations.js';
import {
  COSMIC_REALMS,
  SOLAR_BODIES,
  NEARBY_STARS_3D,
  GALAXIES,
  COSMIC_TARGET_MAP
} from './data/cosmos.js';
import {
  OrbitalIntelligence,
  DEEP_SPACE_TRACKERS,
  getMeteorShowersStatus,
  computeRiseSetTimes,
  getUpcomingEclipses,
  formatLightTime
} from './orbital-intel.js';
import {
  LiveImageryManager,
  IMAGERY_WORLDS,
  LIVE_VIDEO_STREAMS,
  getLiveAuroraMap
} from './live-imagery.js';
import { SkyCamera } from './sensors.js';
import { SkyRenderer } from './renderer.js';
import { SpaceTravelEngine } from './space-travel.js';

const APP_VERSION = 'v1.18';
const APP_BUILD_DESC = 'Live ISS TV: NASA HD Earth + SEN 4K Cam';
const STORAGE_KEY = 'star_finder_prefs_v2';

// Default location (New York) until GPS or city selection updates it
const DEFAULT_LOCATION = { lat: 40.7128, lon: -74.006, label: 'New York (Default)' };

const state = {
  mode: 'sky', // 'sky' | 'space'
  location: { ...DEFAULT_LOCATION },
  showForms: true,
  showLines: true,
  showLabels: true,
  showGrid: false,
  oledBlack: false,
  layers: {
    stations: true,
    starlink: false,
    nav: false,
    landmarks: true
  },
  liveSatellites: [],
  arMode: false,
  selected: null,    // Live Sky selection: { kind: 'star' | 'body' | 'constellation', data }
  guideTarget: null, // Live Sky guide target (star, body, constellation, satellite, radiant)
  spaceSelected: null,
  spaceSelectedSatId: null,
  intelTab: 'passes',
  liveStreamId: 'nasa-iss-hd',
  pipOpen: false,
  pipCollapsed: false,
  imageryWorld: 'sun',
  imageryIndex: 0,
  searchFilter: 'visible',
  compassOffsetDeg: 0,
  screenRollOverride: 'auto',
  cinemaMode: false
};

let solarSystem = [];
let arStream = null;
let toastTimer = null;
let intelTickTimer = null;
let pipTickTimer = null;

// DOM references — Shared & Live Sky
const canvas = document.getElementById('sky-canvas');
const spaceCanvas = document.getElementById('space-canvas');
const arVideo = document.getElementById('ar-video');
const centerCrosshair = document.getElementById('center-crosshair');
const hudHeading = document.getElementById('hud-heading');
const hudLocation = document.getElementById('hud-location');
const guideBanner = document.getElementById('guide-banner');
const guideBannerName = document.getElementById('guide-banner-name');
const warpBanner = document.getElementById('warp-banner');
const warpBannerName = document.getElementById('warp-banner-name');
const toastEl = document.getElementById('toast');

const tabModeSky = document.getElementById('tab-mode-sky');
const tabModeSpace = document.getElementById('tab-mode-space');
const btnFullscreen = document.getElementById('btn-fullscreen');
const btnCinemaHud = document.getElementById('btn-cinema-hud');
const fsFloatingBar = document.getElementById('fs-floating-bar');
const btnFsShowHud = document.getElementById('btn-fs-show-hud');
const btnFsExit = document.getElementById('btn-fs-exit');

const welcomeOverlay = document.getElementById('welcome-overlay');
const infoSheet = document.getElementById('info-sheet');
const sheetSwatch = document.getElementById('sheet-swatch');
const sheetName = document.getElementById('sheet-name');
const sheetSubtitle = document.getElementById('sheet-subtitle');
const sheetDesc = document.getElementById('sheet-desc');
const sheetStats = document.getElementById('sheet-stats');
const sheetRelated = document.getElementById('sheet-related');
const btnSheetGuide = document.getElementById('btn-sheet-guide');
const btnSheetConstellation = document.getElementById('btn-sheet-constellation');

const searchModal = document.getElementById('search-modal');
const searchInput = document.getElementById('search-input');
const searchResults = document.getElementById('search-results');

const intelModal = document.getElementById('intel-modal');
const intelBody = document.getElementById('intel-body');
const intelLocationSub = document.getElementById('intel-location-sub');
const btnSpaceRadar = document.getElementById('btn-space-radar');
const btnSkyRadar = document.getElementById('btn-sky-radar');

const liveTvPip = document.getElementById('live-tv-pip');
const pipTitle = document.getElementById('pip-title');
const pipFrameWrap = document.getElementById('pip-frame-wrap');
const pipIssStatus = document.getElementById('pip-iss-status');
const pipSourceLink = document.getElementById('pip-source-link');
const btnPipSwitch = document.getElementById('btn-pip-switch');
const btnPipExpand = document.getElementById('btn-pip-expand');
const btnPipCollapse = document.getElementById('btn-pip-collapse');
const btnPipClose = document.getElementById('btn-pip-close');

const photoLightbox = document.getElementById('photo-lightbox');
const lbBadge = document.getElementById('lb-badge');
const lbTitle = document.getElementById('lb-title');
const lbCredit = document.getElementById('lb-credit');
const lbImg = document.getElementById('lb-img');
const lbTimestamp = document.getElementById('lb-timestamp');
const lbDesc = document.getElementById('lb-desc');

const settingsModal = document.getElementById('settings-modal');
const settingsCoords = document.getElementById('settings-coords');
const compassOffsetSlider = document.getElementById('compass-offset-slider');
const compassOffsetValue = document.getElementById('compass-offset-value');
const btnResyncCompass = document.getElementById('btn-resync-compass');
const horizonAlignValue = document.getElementById('horizon-align-value');
const horizonAlignChips = document.getElementById('horizon-align-chips');
const toggleGridInput = document.getElementById('toggle-grid');
const toggleOledInput = document.getElementById('toggle-oled');
const appVersionBadge = document.getElementById('app-version-badge');
const appBuildDetail = document.getElementById('app-build-detail');
const btnCheckUpdate = document.getElementById('btn-check-update');

const btnToggleCompass = document.getElementById('toggle-compass');
const btnToggleAR = document.getElementById('toggle-ar');
const btnToggleForms = document.getElementById('toggle-forms');
const btnToggleLines = document.getElementById('toggle-lines');
const btnToggleLabels = document.getElementById('toggle-labels');

// DOM references — 3D Space Travel Mode
const spaceDestStrip = document.getElementById('space-dest-strip');
const btnAllDestinations = document.getElementById('btn-all-destinations');
const destinationsSheet = document.getElementById('destinations-sheet');
const destinationsList = document.getElementById('destinations-list');
const spaceDossier = document.getElementById('space-dossier');
const sdCatalog = document.getElementById('sd-catalog');
const sdName = document.getElementById('sd-name');
const sdSubtitle = document.getElementById('sd-subtitle');
const sdLiveStrip = document.getElementById('sd-live-strip');
const sdLivePhoto = document.getElementById('sd-live-photo');
const sdDesc = document.getElementById('sd-desc');
const sdStats = document.getElementById('sd-stats');
const btnSdWarp = document.getElementById('btn-sd-warp');
const btnSdNext = document.getElementById('btn-sd-next');
const btnSdSky = document.getElementById('btn-sd-sky');
const btnSdEarth = document.getElementById('btn-sd-earth');
const spRealmLabel = document.getElementById('sp-realm-label');
const spScaleVal = document.getElementById('sp-scale-val');
const btnSpGps = document.getElementById('sp-gps');
const btnSpOrbit = document.getElementById('sp-orbit');
const btnSpLabels = document.getElementById('sp-labels');

// Load saved preferences
function loadPrefs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('star_finder_prefs_v1');
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (saved.location && typeof saved.location.lat === 'number' && typeof saved.location.lon === 'number') {
      state.location = saved.location;
    }
    if (typeof saved.showForms === 'boolean') state.showForms = saved.showForms;
    if (typeof saved.showLines === 'boolean') state.showLines = saved.showLines;
    if (typeof saved.showLabels === 'boolean') state.showLabels = saved.showLabels;
    if (typeof saved.showGrid === 'boolean') state.showGrid = saved.showGrid;
    if (typeof saved.oledBlack === 'boolean') state.oledBlack = saved.oledBlack;
    if (saved.layers && typeof saved.layers === 'object') {
      state.layers = { ...state.layers, ...saved.layers };
    }
    if (typeof saved.compassOffsetDeg === 'number') state.compassOffsetDeg = saved.compassOffsetDeg;
    if (saved.screenRollOverride === 'auto' || [0, 90, 180, 270].includes(saved.screenRollOverride)) {
      state.screenRollOverride = saved.screenRollOverride;
    }
  } catch {
    // Ignore storage errors in private browsing
  }
}

function savePrefs() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      location: state.location,
      showForms: state.showForms,
      showLines: state.showLines,
      showLabels: state.showLabels,
      showGrid: state.showGrid,
      oledBlack: state.oledBlack,
      layers: state.layers,
      compassOffsetDeg: state.compassOffsetDeg,
      screenRollOverride: state.screenRollOverride
    }));
  } catch {
    // Ignore storage errors
  }
}

function showToast(message, durationMs = 3400) {
  toastEl.textContent = message;
  toastEl.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.add('hidden');
  }, durationMs);
}

/** Graceful multi-step image fallback so live space photos never show a broken image icon offline */
function bindSafeImgFallback(imgEl, { fallback, offlineFallback } = {}) {
  if (!imgEl) return;
  let step = 0;
  imgEl.onerror = () => {
    if (step === 0 && fallback && imgEl.src !== fallback) {
      step = 1;
      imgEl.src = fallback;
    } else if (step <= 1 && offlineFallback && !imgEl.src.endsWith(offlineFallback.replace('./', ''))) {
      step = 2;
      imgEl.src = offlineFallback;
    } else {
      imgEl.onerror = null;
    }
  };
}

function openPhotoLightbox(item) {
  if (!item || !photoLightbox) return;
  lbBadge.textContent = item.badge || 'LIVE SPACE PHOTO';
  lbBadge.className = `intel-pill ${/live|daily|sol/i.test(item.badge || '') ? 'is-live' : ''}`;
  lbTitle.textContent = item.title || '';
  lbCredit.textContent = item.credit || '';
  lbDesc.textContent = item.desc || '';
  if (lbTimestamp) {
    if (item.capturedAt) {
      const isArch = Boolean(item.isArchive);
      lbTimestamp.classList.toggle('is-archive', isArch);
      lbTimestamp.innerHTML = `<span class="cam-ts-dot${isArch ? ' is-archive' : ''}" aria-hidden="true"></span>${item.capturedAt}`;
      lbTimestamp.classList.remove('hidden');
    } else {
      lbTimestamp.classList.remove('is-archive');
      lbTimestamp.innerHTML = '';
      lbTimestamp.classList.add('hidden');
    }
  }
  lbImg.alt = item.title || 'Space photograph';
  bindSafeImgFallback(lbImg, item);
  lbImg.src = item.url;
  photoLightbox.classList.remove('hidden');
}

function closePhotoLightbox() {
  photoLightbox?.classList.add('hidden');
}

// Initialize Live Sky Camera, Live Sky Renderer, Orbital Intelligence, Live Imagery & 3D Space Travel Engine
loadPrefs();

const orbitalIntel = new OrbitalIntelligence();
const liveImagery = new LiveImageryManager();

const camera = new SkyCamera(
  canvas,
  (x, y) => handleCanvasTap(x, y),
  info => {
    syncControlUI();
    if (info?.toast) showToast(info.toast, 4200);
  }
);
camera.compassOffsetDeg = state.compassOffsetDeg;
camera.screenRollOverride = state.screenRollOverride;

const renderer = new SkyRenderer(canvas, camera);

const spaceEngine = new SpaceTravelEngine(spaceCanvas, {
  onSelect: target => {
    state.spaceSelectedSatId = null;
    renderSpaceDossier(target);
  },
  onSelectSatellite: satId => renderSatelliteDossier(satId),
  onAutoOrbitChange: on => {
    btnSpOrbit?.setAttribute('aria-pressed', String(on));
  },
  onFlightStart: target => {
    if (!target) return;
    warpBannerName.textContent = target.name.toUpperCase();
    warpBanner.classList.remove('hidden');
    syncDestStripActive(target.id);
  },
  onFlightEnd: target => {
    warpBanner.classList.add('hidden');
    if (target) syncDestStripActive(target.id);
  }
});
spaceEngine.setOrbitalIntel(orbitalIntel);

function applyOledMode(on) {
  state.oledBlack = Boolean(on);
  document.body.classList.toggle('oled-black', state.oledBlack);
  spaceEngine.oledBlack = state.oledBlack;
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) themeMeta.setAttribute('content', state.oledBlack ? '#000000' : '#040812');
}

function syncSpaceLayers() {
  spaceEngine.layers = { ...state.layers };
}

applyOledMode(state.oledBlack);
syncSpaceLayers();

// ============================================================================
// Mode Switching: Live Sky <-> 3D Space Travel
// ============================================================================

function setMode(nextMode) {
  if (nextMode !== 'sky' && nextMode !== 'space') return;
  state.mode = nextMode;
  const isSpace = nextMode === 'space';

  document.body.classList.toggle('mode-space', isSpace);
  document.body.classList.toggle('mode-sky', !isSpace);

  tabModeSky.classList.toggle('active', !isSpace);
  tabModeSky.setAttribute('aria-selected', String(!isSpace));
  tabModeSpace.classList.toggle('active', isSpace);
  tabModeSpace.setAttribute('aria-selected', String(isSpace));

  canvas.classList.toggle('hidden', isSpace);
  spaceCanvas.classList.toggle('hidden', !isSpace);
  spaceEngine.active = isSpace;

  const hasDossier = Boolean(state.spaceSelected || state.spaceSelectedSatId);
  document.querySelectorAll('.sky-only').forEach(el => el.classList.toggle('hidden', isSpace));
  document.querySelectorAll('.space-only').forEach(el => {
    if (el.id === 'space-dossier') {
      el.classList.toggle('hidden', !isSpace || !hasDossier);
    } else {
      el.classList.toggle('hidden', !isSpace);
    }
  });

  if (isSpace) {
    closeInfoSheet();
    guideBanner.classList.add('hidden');
    centerCrosshair.classList.add('hidden');
    if (state.arMode) disableARCamera();
    spaceEngine.resize();
    document.body.classList.toggle('dossier-open', hasDossier);
  } else {
    closeDestinationsSheet();
    warpBanner.classList.add('hidden');
    document.body.classList.remove('dossier-open');
    renderer.resize();
    syncControlUI();
    if (state.guideTarget) guideBanner.classList.remove('hidden');
  }
  updateLocationHUD();
}

tabModeSky.addEventListener('click', () => setMode('sky'));
tabModeSpace.addEventListener('click', () => setMode('space'));

document.getElementById('btn-brand').addEventListener('click', () => {
  if (state.mode === 'space') {
    spaceEngine.returnToEarth();
    syncDestStripActive('earth');
    showToast('Returning to Earth Orbit.');
  } else {
    setMode('space');
    spaceEngine.returnToEarth();
    showToast('3D Space Travel active — pinch/scroll or tap any galaxy to warp.');
  }
});

// ============================================================================
// 3D Space Destination Strip, Directory Sheet & NASA Mission Dossier
// ============================================================================

const QUICK_DEST_IDS = [
  'earth', 'moon', 'sun', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune',
  'milky-way', 'andromeda', 'whirlpool-m51', 'sombrero-m104',
  'centaurus-a', 'cigar-m82', 'pinwheel-m101', 'virgo-m87'
];

function buildSpaceDestinationsUI() {
  // 1. Horizontal quick-jump strip
  spaceDestStrip.innerHTML = '';
  for (const id of QUICK_DEST_IDS) {
    const item = COSMIC_TARGET_MAP[id];
    if (!item) continue;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'dest-chip';
    btn.dataset.targetId = item.id;
    const dotColor = item.accent || item.color || '#3898ff';
    const tag = item.kind === 'galaxy' ? (item.distMly === 0 ? 'HOME' : `${item.distMly} Mly`) : '';
    btn.innerHTML = `<i style="background:${dotColor}"></i><span>${item.shortName || item.name}</span><small class="dest-chip-tag">${tag}</small>`;
    if (!tag) btn.querySelector('.dest-chip-tag').style.display = 'none';
    btn.addEventListener('click', () => {
      closeDestinationsSheet();
      spaceEngine.flyTo(item.id, true);
    });
    spaceDestStrip.appendChild(btn);
  }
  syncDestStripActive('earth');

  // 2. Full Cosmic Flight Directory Sheet
  destinationsList.innerHTML = '';
  const groups = [
    { label: 'Home & Solar System', items: SOLAR_BODIES },
    { label: 'Local Stellar Sector', items: NEARBY_STARS_3D },
    { label: '3D Galaxies · Intergalactic Space', items: GALAXIES }
  ];

  for (const grp of groups) {
    const hdr = document.createElement('div');
    hdr.className = 'ds-group-label';
    hdr.textContent = grp.label;
    destinationsList.appendChild(hdr);

    for (const item of grp.items) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ds-row';
      btn.dataset.targetId = item.id;
      const dotColor = item.accent || item.color || '#3898ff';
      const dotHtml = item.tex
        ? `<span class="ds-dot orb-tex" style="background-color:${dotColor};background-image:url('${item.tex}')"></span>`
        : `<span class="ds-dot" style="background:${dotColor};box-shadow:0 0 8px ${dotColor}"></span>`;
      btn.innerHTML = `
        <span class="ds-row-left">
          ${dotHtml}
          <span>
            <span class="ds-name">${item.name}</span>
            <span class="ds-sub">${item.subtitle}</span>
          </span>
        </span>
        <span class="ds-dist">${item.distanceLabel}</span>
      `;
      btn.addEventListener('click', () => {
        closeDestinationsSheet();
        spaceEngine.flyTo(item.id, true);
      });
      destinationsList.appendChild(btn);
    }
  }
}

function updateSpaceLiveBadges(bodySky) {
  if (!bodySky) return;
  spaceDestStrip.querySelectorAll('.dest-chip').forEach(btn => {
    const id = btn.dataset.targetId;
    const sky = bodySky[id];
    if (!sky) return;
    const tagEl = btn.querySelector('.dest-chip-tag');
    if (!tagEl) return;
    if (sky.visible) {
      tagEl.textContent = `+${Math.round(sky.alt)}°`;
      tagEl.classList.add('live-sky-tag');
      tagEl.style.display = '';
    } else {
      tagEl.textContent = '';
      tagEl.classList.remove('live-sky-tag');
      tagEl.style.display = 'none';
    }
  });

  destinationsList.querySelectorAll('.ds-row').forEach(btn => {
    const id = btn.dataset.targetId;
    const distEl = btn.querySelector('.ds-dist');
    if (!distEl) return;
    if (id === 'earth') {
      const shortLoc = state.location.label.replace(/\s*\(Default\)/i, '');
      distEl.textContent = `LIVE · ${shortLoc}`;
      distEl.classList.add('live-up');
      return;
    }
    const sky = bodySky[id];
    if (!sky) return;
    if (sky.visible) {
      distEl.textContent = `+${Math.round(sky.alt)}° ${sky.compass} · UP`;
      distEl.classList.add('live-up');
    } else {
      distEl.textContent = `${sky.dist} · Below`;
      distEl.classList.remove('live-up');
    }
  });
}

function syncDestStripActive(targetId) {
  spaceDestStrip.querySelectorAll('.dest-chip').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.targetId === targetId);
  });
}

function toggleDestinationsSheet() {
  const willOpen = destinationsSheet.classList.contains('hidden');
  destinationsSheet.classList.toggle('hidden', !willOpen);
  btnAllDestinations.setAttribute('aria-expanded', String(willOpen));
}

function closeDestinationsSheet() {
  destinationsSheet.classList.add('hidden');
  btnAllDestinations.setAttribute('aria-expanded', 'false');
}

btnAllDestinations.addEventListener('click', toggleDestinationsSheet);
document.getElementById('btn-close-dest-sheet').addEventListener('click', closeDestinationsSheet);

// Allow PC mouse wheel to scroll the 3D quick-jump destination strip horizontally
spaceDestStrip?.addEventListener('wheel', e => {
  if (spaceDestStrip.scrollWidth > spaceDestStrip.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
    e.preventDefault();
    spaceDestStrip.scrollLeft += e.deltaY;
  }
}, { passive: false });

let latestBodySky = {};

function updateDossierLivePhoto(bodyId) {
  if (!sdLivePhoto) return;
  const photo = bodyId ? liveImagery.getFeaturedPhotoForBody(bodyId, { now: new Date(), moonSky: latestBodySky.moon }) : null;
  if (!photo) {
    sdLivePhoto.classList.add('hidden');
    sdLivePhoto.dataset.photoKey = '';
    return;
  }

  const key = `${bodyId}:${photo.url}`;
  if (sdLivePhoto.dataset.photoKey !== key) {
    sdLivePhoto.dataset.photoKey = key;
    sdLivePhoto.innerHTML = `
      <img class="sd-live-photo-thumb" src="${photo.url}" alt="${photo.title}" decoding="sync">
      <div class="sd-live-photo-info">
        <span class="sd-live-photo-kicker">${photo.badge}</span>
        <span class="sd-live-photo-title">${photo.title}</span>
        <span class="sd-live-photo-cta">Tap for full gallery &amp; live views →</span>
      </div>
    `;
    bindSafeImgFallback(sdLivePhoto.querySelector('img'), photo);
  }
  sdLivePhoto.onclick = () => {
    state.imageryWorld = bodyId;
    state.imageryIndex = 0;
    openIntelModal('photos');
  };
  sdLivePhoto.classList.remove('hidden');
}

function renderSpaceDossier(target) {
  state.spaceSelected = target;
  if (!target || state.mode !== 'space') {
    if (!state.spaceSelectedSatId) {
      spaceDossier.classList.add('hidden');
      document.body.classList.remove('dossier-open');
    }
    return;
  }
  state.spaceSelectedSatId = null;

  sdCatalog.textContent = target.catalog;
  sdName.textContent = target.name;
  sdSubtitle.textContent = target.subtitle;
  sdDesc.textContent = target.desc;
  btnSdNext.textContent = 'Next Galaxy →';

  const sky = latestBodySky[target.id];
  const isSolar = target.kind === 'earth' || target.kind === 'moon' || target.kind === 'planet';

  if (target.id === 'earth') {
    const sunSky = latestBodySky.sun;
    const moonSky = latestBodySky.moon;
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const dayPhase = !sunSky ? 'Live'
      : sunSky.alt > 0 ? 'Daylight'
        : sunSky.alt > -12 ? 'Twilight'
          : 'Nighttime';
    const shortLoc = state.location.label.replace(/\s*\(Default\)/i, '');

    sdLiveStrip.className = 'sd-live-strip is-visible';
    sdLiveStrip.innerHTML = `<span class="sd-live-dot"></span><span>LIVE AT ${shortLoc.toUpperCase()} · ${dayPhase.toUpperCase()}${sunSky ? ` (SUN ${sunSky.alt >= 0 ? '+' : ''}${Math.round(sunSky.alt)}°)` : ''}</span>`;
    sdLiveStrip.classList.remove('hidden');
    updateDossierLivePhoto('earth');

    sdStats.innerHTML = `
      <div class="stat-cell"><span class="stat-label">Your Position</span><span class="stat-val">${formatCoords(state.location.lat, state.location.lon)}</span></div>
      <div class="stat-cell"><span class="stat-label">Local Sky</span><span class="stat-val">${dayPhase} · ${nowTime}</span></div>
      <div class="stat-cell"><span class="stat-label">Live Moon</span><span class="stat-val">${moonSky?.phaseName ? `${moonSky.illumination}% ${moonSky.phaseName.split(' ')[0]}` : '384,400 km'}</span></div>
      <div class="stat-cell"><span class="stat-label">Diameter</span><span class="stat-val">${target.diameter}</span></div>
      <div class="stat-cell"><span class="stat-label">Sun Altitude</span><span class="stat-val">${sunSky ? `${sunSky.alt >= 0 ? '+' : ''}${sunSky.alt.toFixed(1)}° ${sunSky.compass}` : '—'}</span></div>
      <div class="stat-cell"><span class="stat-label">Orbital Speed</span><span class="stat-val">29.78 km/s</span></div>
    `;

    btnSdSky.textContent = state.location.isGps ? 'Center My GPS' : 'Sync My GPS';
    btnSdSky.classList.remove('hidden');
    btnSdSky.onclick = () => requestGPS(false, { focusEarth: true });
    btnSdEarth.classList.add('hidden');
  } else if (isSolar && sky) {
    const altStr = `${sky.alt >= 0 ? '+' : ''}${sky.alt.toFixed(1)}° ${sky.compass}`;
    const statusLabel = sky.visible ? 'VISIBLE IN YOUR SKY NOW' : 'BELOW YOUR HORIZON';
    sdLiveStrip.className = `sd-live-strip ${sky.visible ? 'is-visible' : ''}`;
    sdLiveStrip.innerHTML = `<span class="sd-live-dot"></span><span>${statusLabel} · ${altStr} · ${sky.dist}</span>`;
    sdLiveStrip.classList.remove('hidden');
    updateDossierLivePhoto(target.id);

    if (target.id === 'moon' && sky.phaseName) {
      sdSubtitle.textContent = `${sky.phaseName} · ${sky.illumination}% Illuminated Tonight`;
    }

    sdStats.innerHTML = `
      <div class="stat-cell"><span class="stat-label">Live Distance</span><span class="stat-val">${sky.dist}</span></div>
      <div class="stat-cell"><span class="stat-label">Light-Time</span><span class="stat-val">${sky.lightTime || '—'}</span></div>
      <div class="stat-cell"><span class="stat-label">Sky Position</span><span class="stat-val">${altStr}</span></div>
      <div class="stat-cell"><span class="stat-label">Diameter</span><span class="stat-val">${target.diameter}</span></div>
      <div class="stat-cell"><span class="stat-label">Age / Orbit</span><span class="stat-val">${target.periodOrAge}</span></div>
      <div class="stat-cell"><span class="stat-label">${target.id === 'moon' ? 'Live Phase' : 'Telemetry'}</span><span class="stat-val">${target.id === 'moon' && sky.phaseName ? `${sky.illumination}% ${sky.phaseName}` : target.tempOrRedshift}</span></div>
    `;

    btnSdSky.textContent = 'Find in My Sky';
    btnSdSky.classList.remove('hidden');
    btnSdSky.onclick = () => {
      if (!sky.rawBody) return;
      const liveTarget = { kind: 'body', data: sky.rawBody };
      setMode('sky');
      selectObject(liveTarget);
      setGuideTarget(liveTarget);
      showToast(`Guiding to ${sky.rawBody.name} (${altStr}) from your location.`, 3400);
    };
    btnSdEarth.classList.remove('hidden');
    btnSdEarth.classList.remove('btn-full');
  } else {
    sdLiveStrip.classList.add('hidden');
    updateDossierLivePhoto(null);
    btnSdSky.classList.add('hidden');
    btnSdEarth.classList.remove('hidden');
    btnSdEarth.classList.add('btn-full');
    sdStats.innerHTML = `
      <div class="stat-cell"><span class="stat-label">Distance</span><span class="stat-val">${target.distanceLabel}</span></div>
      <div class="stat-cell"><span class="stat-label">Diameter</span><span class="stat-val">${target.diameter}</span></div>
      <div class="stat-cell"><span class="stat-label">Population</span><span class="stat-val">${target.massOrStars}</span></div>
      <div class="stat-cell"><span class="stat-label">Region</span><span class="stat-val">${target.constellation}</span></div>
      <div class="stat-cell"><span class="stat-label">Age / Orbit</span><span class="stat-val">${target.periodOrAge}</span></div>
      <div class="stat-cell"><span class="stat-label">Telemetry</span><span class="stat-val">${target.tempOrRedshift}</span></div>
    `;
  }

  const isFocusedOrHeadingHere =
    target.id === spaceEngine.focusedId || spaceEngine.flight?.targetId === target.id;
  btnSdWarp.textContent = isFocusedOrHeadingHere ? 'Center Orbit' : 'Warp Here';
  spaceDossier.classList.remove('hidden');
  document.body.classList.add('dossier-open');
}

function renderSatelliteDossier(satId) {
  const sat = orbitalIntel.getStation(satId);
  if (!sat || state.mode !== 'space') return;

  state.spaceSelected = null;
  state.spaceSelectedSatId = satId;

  const now = new Date();
  const live = state.liveSatellites.find(s => s.sat.id === satId)
    || orbitalIntel.getLiveStationStates(state.location.lat, state.location.lon, now, solarSystem[0]).find(s => s.sat.id === satId);
  if (!live) return;

  const passes = orbitalIntel.getUpcomingPasses(state.location.lat, state.location.lon, now);
  const nextPass = passes.find(p => p.satId === satId && p.endMs > now.getTime());
  const nextPassStr = nextPass
    ? `${new Date(nextPass.startMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · ${nextPass.maxAlt}°`
    : '24h+ away';

  const altStr = `${live.alt >= 0 ? '+' : ''}${live.alt.toFixed(1)}° ${live.compass}`;
  const isUp = live.alt >= 0;

  sdCatalog.textContent = `NORAD #${sat.norad} · ${sat.category.toUpperCase()}`;
  sdName.textContent = sat.name;
  sdSubtitle.textContent = sat.agency;
  sdDesc.textContent = sat.desc;

  sdLiveStrip.className = `sd-live-strip ${isUp ? 'is-visible' : ''}`;
  sdLiveStrip.innerHTML = isUp
    ? `<span class="sd-live-dot"></span><span>OVERHEAD IN YOUR SKY · ${altStr} · ${Math.round(live.rangeKm).toLocaleString()} KM</span>`
    : `<span class="sd-live-dot"></span><span>NOW OVER ${live.region.toUpperCase()} · ${Math.round(live.altKm)} KM ALT · ${live.isSunlit ? 'SUNLIT' : 'ECLIPSED'}</span>`;
  sdLiveStrip.classList.remove('hidden');
  if (satId === 'iss' && sdLivePhoto) {
    const leadStream = LIVE_VIDEO_STREAMS[0];
    const key = `iss-live-tv:${leadStream.id}`;
    if (sdLivePhoto.dataset.photoKey !== key) {
      sdLivePhoto.dataset.photoKey = key;
      sdLivePhoto.innerHTML = `
        <img class="sd-live-photo-thumb" src="${leadStream.posterUrl}" alt="Live Earth from the ISS (NASA HD &amp; SEN 4K)" decoding="sync">
        <div class="sd-live-photo-info">
          <span class="sd-live-photo-kicker">NASA HD · SEN 4K LIVE</span>
          <span class="sd-live-photo-title">Watch Earth Live from the ISS</span>
          <span class="sd-live-photo-cta">Tap for NASA HD Earth &amp; SEN 4K Cam →</span>
        </div>
      `;
      bindSafeImgFallback(sdLivePhoto.querySelector('img'), { fallback: './textures/earth.jpg' });
    }
    sdLivePhoto.onclick = () => openIntelModal('tv');
    sdLivePhoto.classList.remove('hidden');
  } else {
    updateDossierLivePhoto(null);
  }

  sdStats.innerHTML = `
    <div class="stat-cell"><span class="stat-label">Altitude</span><span class="stat-val">${Math.round(live.altKm)} km</span></div>
    <div class="stat-cell"><span class="stat-label">Velocity</span><span class="stat-val">${Math.round(live.speedKmS * 3600).toLocaleString()} km/h</span></div>
    <div class="stat-cell"><span class="stat-label">Now Over</span><span class="stat-val">${live.region}</span></div>
    <div class="stat-cell"><span class="stat-label">Sky Position</span><span class="stat-val">${altStr}</span></div>
    <div class="stat-cell"><span class="stat-label">Orbit</span><span class="stat-val">${sat.inclinationDeg.toFixed(1)}° · ${Math.round(live.periodMin)}m</span></div>
    <div class="stat-cell"><span class="stat-label">Next Pass</span><span class="stat-val">${nextPassStr}</span></div>
  `;

  btnSdWarp.textContent = 'Center Orbit';
  btnSdNext.textContent = 'All Passes →';
  btnSdSky.textContent = 'Point at Sky';
  btnSdSky.classList.remove('hidden');
  btnSdSky.onclick = () => guideToSatelliteInSky(satId);
  btnSdEarth.classList.remove('hidden');
  btnSdEarth.classList.remove('btn-full');

  spaceDossier.classList.remove('hidden');
  document.body.classList.add('dossier-open');
}

document.getElementById('btn-close-dossier').addEventListener('click', () => {
  spaceEngine.selectedId = null;
  state.spaceSelectedSatId = null;
  renderSpaceDossier(null);
});

btnSdWarp.addEventListener('click', () => {
  if (state.spaceSelectedSatId) {
    spaceEngine.focusOnSatellite(state.spaceSelectedSatId);
  } else if (state.spaceSelected) {
    spaceEngine.flyTo(state.spaceSelected.id, true);
  }
});

btnSdNext.addEventListener('click', () => {
  if (state.spaceSelectedSatId) {
    openIntelModal('passes');
    return;
  }
  const next = spaceEngine.flyToNextGalaxy();
  showToast(`Warping to ${next.name} (${next.distanceLabel})`, 2600);
});

btnSdEarth.addEventListener('click', () => {
  state.spaceSelectedSatId = null;
  spaceEngine.returnToEarth();
  syncDestStripActive('earth');
  showToast('Returning to Earth Orbit.');
});

// Right-Side Circular 3D Controls
document.getElementById('sp-zoom-in').addEventListener('click', () => {
  const step = spaceEngine.targetLogScale < 1.35 ? 0.28 : 0.65;
  spaceEngine.zoomBy(-step);
});
document.getElementById('sp-zoom-out').addEventListener('click', () => {
  const step = spaceEngine.targetLogScale < 1.1 ? 0.34 : 0.65;
  spaceEngine.zoomBy(step);
});
document.getElementById('sp-home').addEventListener('click', () => {
  state.spaceSelectedSatId = null;
  spaceEngine.returnToEarth();
  syncDestStripActive('earth');
});
btnSpGps?.addEventListener('click', () => {
  requestGPS(false, { focusEarth: true });
});
btnSpOrbit.addEventListener('click', () => {
  spaceEngine.autoOrbit = !spaceEngine.autoOrbit;
  btnSpOrbit.setAttribute('aria-pressed', String(spaceEngine.autoOrbit));
});
btnSpLabels.addEventListener('click', () => {
  spaceEngine.showLabels = !spaceEngine.showLabels;
  btnSpLabels.setAttribute('aria-pressed', String(spaceEngine.showLabels));
});
document.getElementById('sp-next-galaxy').addEventListener('click', () => {
  const next = spaceEngine.flyToNextGalaxy();
  showToast(`Warping to ${next.name} · ${next.distanceLabel}`, 2600);
});

// Bottom-Left Cosmic Scale Breadcrumbs & Time Warp
document.querySelectorAll('.scale-step').forEach(btn => {
  btn.addEventListener('click', () => {
    const realm = COSMIC_REALMS.find(r => r.id === btn.dataset.realm);
    if (!realm) return;
    state.spaceSelectedSatId = null;
    if (realm.id === 'solar') {
      spaceEngine.flyTo('sun', false, 3.15);
      renderSpaceDossier(null);
    } else if (realm.targetId === 'sol-sector') {
      spaceEngine.targetFocusPos = [0, 0, 0];
      spaceEngine.focusedId = 'sun';
      spaceEngine.setLogScale(realm.logScale);
      renderSpaceDossier(null);
    } else if (realm.id === 'local-group') {
      spaceEngine.flyTo('andromeda', true, 7.95);
    } else if (realm.id === 'deep-space') {
      spaceEngine.flyTo('milky-way', false, 9.05);
      renderSpaceDossier(null);
    } else {
      spaceEngine.flyTo(realm.targetId, realm.id !== 'earth');
    }
  });
});

function setActiveTimeWarpButton(rateStr) {
  document.querySelectorAll('.tw-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.rate === rateStr);
  });
}

document.querySelectorAll('.tw-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const rateStr = btn.dataset.rate;
    setActiveTimeWarpButton(rateStr);
    if (rateStr === 'live') {
      spaceEngine.setLiveRealTime();
      refreshSkyData();
      showToast('Synced to LIVE real-time Earth & planetary positions.', 2400);
    } else {
      spaceEngine.liveRealTime = false;
      spaceEngine.timeRate = parseFloat(rateStr) || 0;
    }
  });
});

// ============================================================================
// Astronomical Update Loop (Live Sky + Live 3D Ephemeris + Live Satellites)
// ============================================================================

function refreshSkyData() {
  const now = new Date();
  const lst = getLocalSiderealTime(now, state.location.lon);
  solarSystem = computeSolarSystem(now);
  renderer.updateSkyPositions(state.location.lat, lst, solarSystem);

  // Build observer-relative live sky lookup for every Solar System body (with real-time light travel time)
  const bodySky = {};
  for (const b of solarSystem) {
    const hz = renderer.bodyCoords.get(b.id);
    if (!hz) continue;
    bodySky[b.id] = {
      alt: hz.alt,
      az: hz.az,
      compass: azToCompass(hz.az),
      visible: hz.alt >= 0,
      dist: b.dist,
      lightTime: formatLightTime({ geoDistAU: b.geoDistAU, distKm: b.distKm }),
      phaseName: b.phaseName,
      illumination: b.illumination,
      rawBody: b
    };
  }
  latestBodySky = bodySky;

  // Propagate live space stations (ISS, Tiangong, Hubble) relative to observer GPS
  state.liveSatellites = orbitalIntel.getLiveStationStates(
    state.location.lat,
    state.location.lon,
    now,
    solarSystem[0]
  );

  // Keep active Live Sky satellite or meteor radiant guide coordinates fresh
  if (state.guideTarget?.kind === 'satellite') {
    const live = state.liveSatellites.find(s => s.sat.id === state.guideTarget.data.id);
    if (live) {
      state.guideTarget.data.alt = live.alt;
      state.guideTarget.data.az = live.az;
    }
  } else if (state.guideTarget?.kind === 'radiant') {
    const hz = raDecToAltAz(state.guideTarget.data.ra, state.guideTarget.data.dec, state.location.lat, lst);
    state.guideTarget.data.alt = hz.alt;
    state.guideTarget.data.az = hz.az;
  }

  spaceEngine.setLiveEphemeris({
    location: state.location,
    solarSystem,
    bodySky
  });
  updateSpaceLiveBadges(bodySky);
  updateLocationHUD();

  if (state.selected) {
    renderInfoSheet(state.selected);
  }
  if (state.mode === 'space') {
    if (state.spaceSelectedSatId) {
      renderSatelliteDossier(state.spaceSelectedSatId);
    } else if (state.spaceSelected) {
      renderSpaceDossier(state.spaceSelected);
    }
  }
}

function formatCoords(lat, lon) {
  const latStr = `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? 'N' : 'S'}`;
  const lonStr = `${Math.abs(lon).toFixed(2)}°${lon >= 0 ? 'E' : 'W'}`;
  return `${latStr}, ${lonStr}`;
}

function updateLocationHUD() {
  const now = new Date();
  const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  hudLocation.textContent = `${state.location.label} · ${timeStr}`;
  settingsCoords.textContent = formatCoords(state.location.lat, state.location.lon);
  btnSpGps?.classList.toggle('gps-locked', Boolean(state.location.isGps));
  if (state.mode === 'space') {
    hudHeading.textContent = `${state.location.isGps ? 'GPS' : 'LIVE'} · ${formatCoords(state.location.lat, state.location.lon)}`;
  }
}

function requestGPS(silent = false, { focusEarth = false } = {}) {
  if (!('geolocation' in navigator)) {
    if (!silent) showToast('Geolocation is not supported in this browser. Pick a site in Mission Settings.');
    return;
  }
  if (!silent) showToast('Acquiring live GPS coordinates…', 2400);

  navigator.geolocation.getCurrentPosition(
    pos => {
      const lat = pos.coords.latitude;
      const lon = pos.coords.longitude;
      const nearCity = findNearestCityName(lat, lon);
      state.location = {
        lat,
        lon,
        isGps: true,
        label: nearCity ? `${nearCity} (GPS)` : `GPS ${formatCoords(lat, lon)}`
      };
      savePrefs();
      spaceEngine.setLiveRealTime();
      setActiveTimeWarpButton('live');
      refreshSkyData();

      if (focusEarth || state.mode === 'space') {
        spaceEngine.focusOnLocation(lat, lon, {
          flyIfAway: focusEarth,
          pauseOrbit: true,
          openEarthDossier: false
        });
        syncDestStripActive('earth');
      }
      if (!silent) {
        const display = nearCity || formatCoords(lat, lon);
        showToast(`Live GPS locked on ${display} · Earth, Moon & planets synced!`, 3400);
      }
    },
    err => {
      if (!silent) {
        const msg = err.code === 1
          ? 'Location permission denied. Pick your city in Mission Settings.'
          : 'Could not lock GPS signal. Using current location.';
        showToast(msg, 3800);
      }
    },
    { enableHighAccuracy: false, timeout: 9000, maximumAge: silent ? 60000 : 0 }
  );
}

// ============================================================================
// AR Rear Camera Control
// ============================================================================

async function enableARCamera() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    showToast('Camera access requires HTTPS and a compatible mobile browser.', 3800);
    return;
  }
  try {
    arStream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: 'environment' },
        width: { ideal: 1920 },
        height: { ideal: 1080 }
      },
      audio: false
    });
    arVideo.srcObject = arStream;
    await arVideo.play();
    arVideo.classList.add('active');
    state.arMode = true;
    syncControlUI();
    showToast('AR Camera active — point toward the night sky.');
  } catch {
    state.arMode = false;
    syncControlUI();
    showToast('Could not open rear camera. Check Safari camera permissions.', 3800);
  }
}

function disableARCamera() {
  if (arStream) {
    for (const track of arStream.getTracks()) track.stop();
    arStream = null;
  }
  arVideo.srcObject = null;
  arVideo.classList.remove('active');
  state.arMode = false;
  syncControlUI();
}

// ============================================================================
// Live Sky Tap Selection & Info Bottom Sheet
// ============================================================================

function handleCanvasTap(x, y) {
  if (state.mode !== 'sky') return;
  const hit = renderer.hitTest(x, y);
  if (!hit) {
    closeInfoSheet();
    return;
  }
  selectObject({ kind: hit.kind, data: hit.data });
}

function selectObject(target) {
  state.selected = target;
  renderInfoSheet(target);
  infoSheet.classList.remove('hidden');
}

function closeInfoSheet() {
  state.selected = null;
  infoSheet.classList.add('hidden');
}

function getHorizontalForTarget(target) {
  if (target.kind === 'star') return renderer.starCoords.get(target.data.id);
  if (target.kind === 'body') return renderer.bodyCoords.get(target.data.id);
  if (target.kind === 'constellation') return renderer.conCoords.get(target.data.id);
  if (target.kind === 'satellite' || target.kind === 'radiant') {
    if (typeof target.data.alt === 'number' && typeof target.data.az === 'number') {
      return { alt: target.data.alt, az: target.data.az };
    }
  }
  return null;
}

function renderInfoSheet(target) {
  const hz = getHorizontalForTarget(target);
  const altStr = hz ? `${hz.alt >= 0 ? '+' : ''}${hz.alt.toFixed(1)}°` : '—';
  const azStr = hz ? `${Math.round(hz.az)}° ${azToCompass(hz.az)}` : '—';
  const visStr = hz ? (hz.alt >= 0 ? 'Visible' : 'Below horizon') : '—';

  sheetRelated.classList.add('hidden');
  sheetRelated.innerHTML = '';
  btnSheetConstellation.classList.add('hidden');
  sheetSwatch.classList.remove('orb-tex');
  sheetSwatch.style.backgroundImage = '';

  if (target.kind === 'star') {
    const s = target.data;
    const color = bvToColor(s.bv);
    const parentCon = CONSTELLATION_MAP[s.con];

    sheetSwatch.style.background = color;
    sheetSwatch.style.color = color;
    sheetName.textContent = s.name;
    sheetSubtitle.textContent = `${s.bayer} · ${s.spec}`;
    sheetDesc.textContent = s.desc;

    const compactAlt = hz ? `${hz.alt >= 0 ? '+' : ''}${Math.round(hz.alt)}°` : '—';
    sheetStats.innerHTML = `
      <div class="stat-cell"><span class="stat-label">Magnitude</span><span class="stat-val">${s.mag.toFixed(2)}</span></div>
      <div class="stat-cell"><span class="stat-label">Distance</span><span class="stat-val">${s.dist}</span></div>
      <div class="stat-cell"><span class="stat-label">Sky Position</span><span class="stat-val">${compactAlt} ${azToCompass(hz?.az ?? 0)}</span></div>
      <div class="stat-cell"><span class="stat-label">Constellation</span><span class="stat-val">${parentCon ? parentCon.name : s.con}</span></div>
      <div class="stat-cell"><span class="stat-label">Right Asc.</span><span class="stat-val">${formatRA(s.ra)}</span></div>
      <div class="stat-cell"><span class="stat-label">Status</span><span class="stat-val">${visStr}</span></div>
    `;

    if (parentCon) {
      btnSheetConstellation.textContent = `View ${parentCon.name}`;
      btnSheetConstellation.classList.remove('hidden');
      btnSheetConstellation.onclick = () => selectObject({ kind: 'constellation', data: parentCon });
    }
  } else if (target.kind === 'body') {
    const b = target.data;
    const cosmicBody = COSMIC_TARGET_MAP[b.id];
    const lightTime = formatLightTime({ geoDistAU: b.geoDistAU, distKm: b.distKm });
    sheetSwatch.style.background = b.color;
    sheetSwatch.style.color = b.color;
    if (cosmicBody?.tex) {
      sheetSwatch.classList.add('orb-tex');
      sheetSwatch.style.backgroundImage = `url('${cosmicBody.tex}')`;
    }
    sheetName.textContent = b.name;
    sheetSubtitle.textContent = b.subtitle;
    sheetDesc.textContent = b.desc;

    sheetStats.innerHTML = `
      <div class="stat-cell"><span class="stat-label">Magnitude</span><span class="stat-val">${b.mag.toFixed(1)}</span></div>
      <div class="stat-cell"><span class="stat-label">Distance</span><span class="stat-val">${b.dist}</span></div>
      <div class="stat-cell"><span class="stat-label">Light-Time</span><span class="stat-val">${lightTime}</span></div>
      <div class="stat-cell"><span class="stat-label">Altitude</span><span class="stat-val">${altStr}</span></div>
      <div class="stat-cell"><span class="stat-label">Direction</span><span class="stat-val">${azStr}</span></div>
      <div class="stat-cell"><span class="stat-label">Status</span><span class="stat-val">${visStr}</span></div>
    `;

    // Offer 3D Space close-up fly-to shortcut for Solar System bodies
    if (cosmicBody) {
      btnSheetConstellation.textContent = 'Explore in 3D';
      btnSheetConstellation.classList.remove('hidden');
      btnSheetConstellation.onclick = () => {
        setMode('space');
        spaceEngine.flyTo(b.id, true);
      };
    }
  } else if (target.kind === 'constellation') {
    const c = target.data;
    sheetSwatch.style.background = '#3898ff';
    sheetSwatch.style.color = '#3898ff';
    sheetName.textContent = c.name;
    sheetSubtitle.textContent = `${c.english} · Best in ${c.bestSeason}`;
    sheetDesc.textContent = c.desc;

    sheetStats.innerHTML = `
      <div class="stat-cell"><span class="stat-label">Hemisphere</span><span class="stat-val">${c.hemisphere}</span></div>
      <div class="stat-cell"><span class="stat-label">Altitude</span><span class="stat-val">${altStr}</span></div>
      <div class="stat-cell"><span class="stat-label">Direction</span><span class="stat-val">${azStr}</span></div>
    `;

    const conStars = c.starIds
      .map(id => STAR_MAP[id])
      .filter(Boolean)
      .sort((a, b) => a.mag - b.mag)
      .slice(0, 6);

    if (conStars.length > 0) {
      sheetRelated.innerHTML = `<span class="sheet-related-label">Notable Stars in ${c.name}</span><div class="related-chips"></div>`;
      const container = sheetRelated.querySelector('.related-chips');
      for (const s of conStars) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'chip-btn';
        btn.textContent = s.name;
        btn.addEventListener('click', () => {
          selectObject({ kind: 'star', data: s });
          const sc = renderer.starCoords.get(s.id);
          if (sc && camera.mode === 'manual') camera.slewTo(sc.az, sc.alt);
        });
        container.appendChild(btn);
      }
      sheetRelated.classList.remove('hidden');
    }
  }

  const isCurrentlyGuided =
    state.guideTarget &&
    state.guideTarget.kind === target.kind &&
    state.guideTarget.data.id === target.data.id;

  btnSheetGuide.textContent = isCurrentlyGuided ? 'Stop Guiding' : 'Guide Me Here';
}

function setGuideTarget(target) {
  state.guideTarget = target;
  if (target) {
    guideBannerName.textContent = target.data.name.toUpperCase();
    guideBanner.classList.remove('hidden');
    const hz = getHorizontalForTarget(target);
    if (hz && camera.mode === 'manual') {
      camera.slewTo(hz.az, hz.alt);
    }
  } else {
    guideBanner.classList.add('hidden');
  }
  if (state.selected) renderInfoSheet(state.selected);
}

// ============================================================================
// Unified Search Modal (Live Sky + 3D Galaxies + Live Space Stations)
// ============================================================================

function getAllSearchEntries() {
  const entries = [];

  for (const live of state.liveSatellites) {
    const sat = live.sat;
    entries.push({
      kind: 'satellite',
      data: sat,
      name: sat.name,
      sub: `NORAD #${sat.norad} · ${Math.round(live.altKm)} km · Over ${live.region}`,
      color: sat.color,
      alt: live.alt,
      az: live.az,
      distBadge: `${Math.round(live.altKm)} km LEO`,
      priority: 0,
      searchText: `${sat.name} ${sat.shortName} ${sat.norad} ${sat.agency} satellite station orbit`.toLowerCase()
    });
  }

  for (const g of GALAXIES) {
    entries.push({
      kind: 'galaxy',
      data: g,
      name: g.name,
      sub: `${g.catalog} · ${g.subtitle}`,
      color: g.accent || '#3898ff',
      alt: 45,
      az: 0,
      distBadge: g.distMly === 0 ? '3D HOME' : `${g.distMly} Mly`,
      priority: 1,
      searchText: `${g.name} ${g.shortName} ${g.catalog} ${g.constellation} galaxy 3d deep space`.toLowerCase()
    });
  }

  for (const body of solarSystem) {
    const hz = renderer.bodyCoords.get(body.id);
    entries.push({
      kind: 'body',
      data: body,
      name: body.name,
      sub: body.subtitle,
      color: body.color,
      alt: hz ? hz.alt : -90,
      az: hz ? hz.az : 0,
      priority: body.id === 'moon' || body.id === 'jupiter' || body.id === 'venus' || body.id === 'saturn' || body.id === 'mars' ? 0 : 1,
      searchText: `${body.name} ${body.subtitle} planet solar system`.toLowerCase()
    });
  }

  for (const c of CONSTELLATIONS) {
    const hz = renderer.conCoords.get(c.id);
    entries.push({
      kind: 'constellation',
      data: c,
      name: c.name,
      sub: `${c.english} · Constellation`,
      color: '#3898ff',
      alt: hz ? hz.alt : -90,
      az: hz ? hz.az : 0,
      priority: 1,
      searchText: `${c.name} ${c.english} ${c.id} constellation`.toLowerCase()
    });
  }

  for (const s of STARS) {
    const hz = renderer.starCoords.get(s.id);
    const parentCon = CONSTELLATION_MAP[s.con];
    entries.push({
      kind: 'star',
      data: s,
      name: s.name,
      sub: `${s.bayer} · ${parentCon ? parentCon.name : s.con} · mag ${s.mag.toFixed(1)}`,
      color: bvToColor(s.bv),
      alt: hz ? hz.alt : -90,
      az: hz ? hz.az : 0,
      priority: s.mag < 1.5 ? 0 : 2,
      mag: s.mag,
      searchText: `${s.name} ${s.bayer} ${parentCon ? parentCon.name : ''} ${s.con}`.toLowerCase()
    });
  }

  return entries;
}

function renderSearchResults() {
  const query = searchInput.value.trim().toLowerCase();
  const allEntries = getAllSearchEntries();
  let entries = allEntries;

  if (state.searchFilter === 'visible' && !query) {
    entries = entries.filter(e => e.kind !== 'galaxy' && e.alt > 2 && (e.kind !== 'star' || e.mag < 2.6));
  } else if (state.searchFilter === 'galaxy') {
    entries = entries.filter(e => e.kind === 'galaxy');
  } else if (state.searchFilter === 'constellation') {
    entries = entries.filter(e => e.kind === 'constellation');
  } else if (state.searchFilter === 'body') {
    entries = entries.filter(e => e.kind === 'body');
  } else if (state.searchFilter === 'star') {
    entries = entries.filter(e => e.kind === 'star');
  }

  if (query) {
    entries = entries.filter(e => e.searchText.includes(query));
    // If the active tab filter hid matches for a typed query (e.g. searching "Mars" while on Galaxies tab), search everything!
    if (entries.length === 0) {
      entries = allEntries.filter(e => e.searchText.includes(query));
    }
    entries.sort((a, b) => {
      const aStarts = a.name.toLowerCase().startsWith(query) ? 0 : 1;
      const bStarts = b.name.toLowerCase().startsWith(query) ? 0 : 1;
      if (aStarts !== bStarts) return aStarts - bStarts;
      return b.alt - a.alt;
    });
  } else if (state.searchFilter === 'galaxy') {
    entries.sort((a, b) => a.data.distMly - b.data.distMly);
  } else if (state.searchFilter === 'star') {
    entries.sort((a, b) => a.mag - b.mag);
  } else if (state.searchFilter === 'visible') {
    entries.sort((a, b) => (a.priority - b.priority) || (b.alt - a.alt));
  } else {
    entries.sort((a, b) => (a.alt > 0 ? 0 : 1) - (b.alt > 0 ? 0 : 1) || a.name.localeCompare(b.name));
  }

  const sliced = entries.slice(0, 60);
  searchResults.innerHTML = '';

  if (sliced.length === 0) {
    searchResults.innerHTML = `<li class="search-empty">No celestial targets matched "${query}". Try ISS, Hubble, Andromeda, Orion, Sirius, or Saturn.</li>`;
    return;
  }

  for (const item of sliced) {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'search-item';

    const isGalaxy = item.kind === 'galaxy';
    const isSatellite = item.kind === 'satellite';
    const cosmicBody = item.kind === 'body' ? COSMIC_TARGET_MAP[item.data.id] : null;
    const above = item.alt >= 0;
    const altText = isGalaxy
      ? `3D · ${item.distBadge}`
      : isSatellite
        ? `LIVE · ${item.distBadge}`
        : state.mode === 'space' && cosmicBody
          ? `3D · ${cosmicBody.distanceLabel}`
          : above
            ? `+${Math.round(item.alt)}° ${azToCompass(item.az)}`
            : 'Below horizon';

    const dotHtml = cosmicBody?.tex
      ? `<span class="search-dot orb-tex" style="background-color:${item.color};background-image:url('${cosmicBody.tex}')"></span>`
      : `<span class="search-dot" style="background:${item.color};box-shadow:0 0 8px ${item.color}"></span>`;

    btn.innerHTML = `
      <span class="search-item-left">
        ${dotHtml}
        <span>
          <span class="search-item-name">${item.name}</span>
          <span class="search-item-sub">${item.sub}</span>
        </span>
      </span>
      <span class="search-item-alt ${isGalaxy || isSatellite || (state.mode === 'space' && cosmicBody) ? 'galaxy-tag' : above ? 'above' : ''}">${altText}</span>
    `;

    btn.addEventListener('click', () => {
      closeSearchModal();
      if (isSatellite) {
        trackSatelliteIn3D(item.data.id);
      } else if (isGalaxy || (state.mode === 'space' && cosmicBody)) {
        setMode('space');
        spaceEngine.flyTo(item.data.id, true);
      } else {
        setMode('sky');
        const target = { kind: item.kind, data: item.data };
        selectObject(target);
        setGuideTarget(target);
      }
    });

    li.appendChild(btn);
    searchResults.appendChild(li);
  }
}

function openSearchModal() {
  if (!searchInput.value.trim()) {
    if (state.mode === 'space') {
      state.searchFilter = 'all';
    } else if (state.searchFilter === 'galaxy') {
      state.searchFilter = 'visible';
    }
    document.querySelectorAll('.tab-chip').forEach(t => {
      t.classList.toggle('active', t.dataset.filter === state.searchFilter);
    });
  }
  searchModal.classList.remove('hidden');
  renderSearchResults();
  setTimeout(() => searchInput.focus(), 80);
}

function closeSearchModal() {
  searchModal.classList.add('hidden');
}

// ============================================================================
// Orbital Radar & Tonight's Sky Intelligence Hub (#intel-modal)
// ============================================================================

function formatCountdown(ms) {
  if (ms <= 0) return 'OVERHEAD NOW';
  const totalSec = Math.floor(ms / 1000);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = n => String(n).padStart(2, '0');
  return hrs > 0
    ? `${pad(hrs)}h : ${pad(mins)}m : ${pad(secs)}s`
    : `${pad(mins)}m : ${pad(secs)}s`;
}

function trackSatelliteIn3D(satId) {
  closeIntelModal();
  closeDestinationsSheet();
  state.layers.stations = true;
  syncSpaceLayers();
  savePrefs();
  setMode('space');
  spaceEngine.focusOnSatellite(satId);
  syncDestStripActive('earth');
}

function guideToSatelliteInSky(satId) {
  const now = new Date();
  const live = state.liveSatellites.find(s => s.sat.id === satId)
    || orbitalIntel.getLiveStationStates(state.location.lat, state.location.lon, now, solarSystem[0]).find(s => s.sat.id === satId);
  if (!live) return;
  closeIntelModal();
  closeInfoSheet();
  setMode('sky');
  setGuideTarget({
    kind: 'satellite',
    data: { id: live.sat.id, name: live.sat.name, alt: live.alt, az: live.az }
  });
  const altStr = `${live.alt >= 0 ? '+' : ''}${Math.round(live.alt)}° ${live.compass}`;
  showToast(`Guiding to ${live.sat.shortName} (${altStr}) in your sky.`, 3600);
}

function guideToMeteorRadiant(shower) {
  const now = new Date();
  const lst = getLocalSiderealTime(now, state.location.lon);
  const hz = raDecToAltAz(shower.ra, shower.dec, state.location.lat, lst);
  closeIntelModal();
  closeInfoSheet();
  setMode('sky');
  setGuideTarget({
    kind: 'radiant',
    data: {
      id: shower.id,
      name: `${shower.name} Radiant`,
      ra: shower.ra,
      dec: shower.dec,
      alt: hz.alt,
      az: hz.az
    }
  });
  const altStr = `${hz.alt >= 0 ? '+' : ''}${Math.round(hz.alt)}° ${azToCompass(hz.az)}`;
  showToast(`Guiding to ${shower.name} meteor radiant in ${shower.con} (${altStr}).`, 3800);
}

function getLiveIssSnapshot(now = new Date()) {
  const fromState = state.liveSatellites.find(s => s.sat.id === 'iss');
  if (fromState) return fromState;
  const computed = orbitalIntel.getLiveStationStates(state.location.lat, state.location.lon, now, solarSystem[0]);
  return computed.find(s => s.sat.id === 'iss') || null;
}

function getActiveLiveStream(streamId = state.liveStreamId) {
  return LIVE_VIDEO_STREAMS.find(s => s.id === streamId) || LIVE_VIDEO_STREAMS[0];
}

function buildStreamIframeHtml(stream, { pip = false } = {}) {
  const src = pip ? stream.pipEmbedUrl : stream.embedUrl;
  return `<iframe src="${src}" title="${stream.title}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`;
}

function syncLiveIssTelemetryTick() {
  const iss = getLiveIssSnapshot(new Date());
  if (!iss) return;
  const altKm = Math.round(iss.altKm);
  const spdKmh = Math.round(iss.speedKmS * 3600).toLocaleString();
  const sunLabel = iss.isSunlit ? '☀ DAYLIGHT' : '☾ NIGHT SIDE';

  const tvRegion = document.getElementById('tv-iss-region');
  const tvMetrics = document.getElementById('tv-iss-metrics');
  const tvSun = document.getElementById('tv-iss-sun');
  if (tvRegion) tvRegion.textContent = `ISS OVER ${iss.region.toUpperCase()}`;
  if (tvMetrics) tvMetrics.textContent = `${altKm} KM · ${spdKmh} KM/H`;
  if (tvSun) {
    tvSun.textContent = sunLabel;
    tvSun.classList.toggle('is-night', !iss.isSunlit);
  }

  if (state.pipOpen && pipIssStatus) {
    pipIssStatus.textContent = `ISS OVER ${iss.region.toUpperCase()} · ${altKm} KM · ${iss.isSunlit ? 'SUNLIT' : 'NIGHT'}`;
  }
}

function openLiveTvPip(streamId = state.liveStreamId) {
  const stream = getActiveLiveStream(streamId);
  state.liveStreamId = stream.id;
  state.pipOpen = true;
  state.pipCollapsed = false;

  if (pipTitle) pipTitle.textContent = stream.shortLabel.toUpperCase();
  if (pipSourceLink) {
    pipSourceLink.href = stream.sourceUrl;
    pipSourceLink.textContent = stream.pipSourceLabel || 'Open ↗';
  }
  if (pipFrameWrap) {
    pipFrameWrap.innerHTML = buildStreamIframeHtml(stream, { pip: true });
  }
  if (liveTvPip) {
    liveTvPip.classList.remove('hidden', 'is-collapsed');
  }
  if (btnPipCollapse) {
    btnPipCollapse.textContent = '—';
    btnPipCollapse.title = 'Collapse video';
  }

  syncLiveIssTelemetryTick();
  clearInterval(pipTickTimer);
  pipTickTimer = setInterval(syncLiveIssTelemetryTick, 1000);
}

function closeLiveTvPip() {
  state.pipOpen = false;
  state.pipCollapsed = false;
  clearInterval(pipTickTimer);
  pipTickTimer = null;
  if (pipFrameWrap) pipFrameWrap.innerHTML = '';
  liveTvPip?.classList.add('hidden');
  liveTvPip?.classList.remove('is-collapsed');
}

function toggleLiveTvPipCollapse() {
  if (!state.pipOpen || !liveTvPip) return;
  state.pipCollapsed = !state.pipCollapsed;
  liveTvPip.classList.toggle('is-collapsed', state.pipCollapsed);
  if (btnPipCollapse) {
    btnPipCollapse.textContent = state.pipCollapsed ? '▢' : '—';
    btnPipCollapse.title = state.pipCollapsed ? 'Show video' : 'Collapse video';
  }
}

function updatePassCountdownTick() {
  if (intelModal.classList.contains('hidden')) return;
  const el = intelBody.querySelector('[data-countdown-ms]');
  if (el) {
    const targetMs = Number(el.dataset.countdownMs);
    if (Number.isFinite(targetMs)) {
      el.textContent = formatCountdown(targetMs - Date.now());
    }
  }
  if (state.intelTab === 'tv') {
    syncLiveIssTelemetryTick();
  }
}

function renderIntelModal() {
  const now = new Date();
  const shortLoc = state.location.label.replace(/\s*\(Default\)/i, '');
  const feedTag = orbitalIntel.liveTleLoaded || orbitalIntel.spaceWeather.live || liveImagery.satTimesLoaded || liveImagery.marsLoaded || liveImagery.epicLoaded
    ? 'Live Space Feeds'
    : 'Offline Ephemeris';
  intelLocationSub.textContent = `${shortLoc} · ${formatCoords(state.location.lat, state.location.lon)} · ${feedTag}`;

  document.querySelectorAll('.intel-tab').forEach(tab => {
    const active = tab.dataset.tab === state.intelTab;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
  });

  if (state.intelTab === 'passes') {
    renderIntelPassesTab(now);
  } else if (state.intelTab === 'tv') {
    if (state.pipOpen) closeLiveTvPip();
    renderIntelTvTab(now);
  } else if (state.intelTab === 'photos') {
    renderIntelPhotosTab(now);
  } else if (state.intelTab === 'tonight') {
    renderIntelTonightTab(now);
  } else if (state.intelTab === 'weather') {
    renderIntelWeatherTab();
  } else if (state.intelTab === 'layers') {
    renderIntelLayersTab();
  }
}

function renderIntelTvTab(now) {
  const active = getActiveLiveStream(state.liveStreamId);
  const iss = getLiveIssSnapshot(now);
  const issRegion = iss ? `ISS OVER ${iss.region.toUpperCase()}` : 'ISS ORBITAL TELEMETRY LIVE';
  const issMetrics = iss ? `${Math.round(iss.altKm)} KM · ${Math.round(iss.speedKmS * 3600).toLocaleString()} KM/H` : '420 KM · 27,600 KM/H';
  const issSunCls = iss && !iss.isSunlit ? 'is-night' : '';
  const issSunTxt = iss ? (iss.isSunlit ? '☀ DAYLIGHT' : '☾ NIGHT SIDE') : 'ORBITING';

  const switcherHtml = LIVE_VIDEO_STREAMS.length > 1
    ? `<div class="tv-stream-switcher" role="group" aria-label="Choose live ISS video feed">${LIVE_VIDEO_STREAMS.map(stream => {
        const isAct = stream.id === active.id ? 'active' : '';
        return `
          <button class="tv-stream-card ${isAct}" type="button" data-tv-stream="${stream.id}" aria-pressed="${stream.id === active.id}">
            <span class="tv-stream-top">
              <span class="tv-stream-name"><span class="tab-live-dot" aria-hidden="true"></span>${stream.shortLabel}</span>
              <span class="tv-stream-badge">${stream.badge}</span>
            </span>
            <span class="tv-stream-sub">${stream.kicker}</span>
          </button>
        `;
      }).join('')}</div>`
    : '';

  intelBody.innerHTML = `
    <div>
      <div class="intel-section-head" style="margin-bottom:${switcherHtml ? '7px' : '0'}">
        <span class="intel-section-title">24/7 Live ISS Earth Video</span>
        <span class="intel-pill is-live">NASA HD · SEN 4K</span>
      </div>
      ${switcherHtml}
    </div>

    <div class="tv-stage-card">
      <div class="tv-player-wrap">
        ${buildStreamIframeHtml(active, { pip: false })}
      </div>
      <div class="tv-iss-bar" aria-live="polite">
        <span class="tv-iss-loc">
          <span class="pass-sat-dot" style="background:#38e8a8;box-shadow:0 0 7px #38e8a8"></span>
          <span id="tv-iss-region">${issRegion}</span>
        </span>
        <span class="tv-iss-metrics">
          <span id="tv-iss-metrics">${issMetrics}</span>
          <span id="tv-iss-sun" class="tv-iss-sun ${issSunCls}">${issSunTxt}</span>
        </span>
      </div>
      <div class="tv-meta">
        <p class="tv-desc">${active.desc}</p>
        <div class="tv-actions">
          <button id="btn-tv-pin-3d" class="btn-nasa-red btn-compact" type="button">Pin Over 3D Globe</button>
          <button id="btn-tv-track-iss" class="btn-primary btn-compact" type="button">Track ISS 3D →</button>
          <a class="btn-secondary btn-compact" href="${active.sourceUrl}" target="_blank" rel="noopener">${active.sourceLabel}</a>
        </div>
      </div>
    </div>
  `;

  intelBody.querySelectorAll('[data-tv-stream]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (state.liveStreamId === btn.dataset.tvStream) return;
      state.liveStreamId = btn.dataset.tvStream;
      renderIntelTvTab(new Date());
    });
  });

  document.getElementById('btn-tv-pin-3d')?.addEventListener('click', () => {
    const streamId = active.id;
    closeIntelModal();
    closeDestinationsSheet();
    state.layers.stations = true;
    syncSpaceLayers();
    savePrefs();
    setMode('space');
    spaceEngine.focusOnSatellite('iss');
    // Close the satellite dossier opened by focusOnSatellite so the 3D Earth + PiP stay unobstructed
    spaceEngine.selectedId = null;
    state.spaceSelected = null;
    state.spaceSelectedSatId = null;
    spaceDossier.classList.add('hidden');
    document.body.classList.remove('dossier-open');
    syncDestStripActive('earth');
    openLiveTvPip(streamId);
    showToast(`Pinned ${active.shortLabel} over live 3D ISS orbit.`, 2800);
  });

  document.getElementById('btn-tv-track-iss')?.addEventListener('click', () => {
    trackSatelliteIn3D('iss');
  });
}

function stepImageryWorld(delta) {
  const len = IMAGERY_WORLDS.length;
  if (!len) return;
  const curIdx = Math.max(0, IMAGERY_WORLDS.findIndex(w => w.id === (state.imageryWorld || 'sun')));
  const nextIdx = (curIdx + delta + len) % len;
  state.imageryWorld = IMAGERY_WORLDS[nextIdx].id;
  state.imageryIndex = 0;
  renderIntelPhotosTab(new Date());
}

function renderIntelPhotosTab(now) {
  const worldId = state.imageryWorld || 'sun';
  const items = liveImagery.getItemsForWorld(worldId, { now, moonSky: latestBodySky.moon });
  const safeIdx = Math.max(0, Math.min(items.length - 1, state.imageryIndex || 0));
  state.imageryIndex = safeIdx;
  const active = items[safeIdx];

  let worldPills = '';
  for (const w of IMAGERY_WORLDS) {
    const isAct = w.id === worldId ? 'active' : '';
    const liveDot = w.live ? '<span class="world-pill-live" aria-label="Live feed">LIVE</span>' : '';
    worldPills += `
      <button class="world-pill ${isAct}" type="button" role="tab" aria-selected="${w.id === worldId}" data-img-world="${w.id}" title="${w.label}${w.live ? ' (Live feed)' : ''}">
        <span class="world-pill-dot" style="background:${w.color}"></span>
        <span class="world-pill-name">${w.label}</span>
        ${liveDot}
      </button>
    `;
  }

  let channelPills = '';
  if (items.length > 1) {
    items.forEach((it, idx) => {
      channelPills += `<button class="channel-pill ${idx === safeIdx ? 'active' : ''}" type="button" data-img-idx="${idx}">${it.shortLabel}</button>`;
    });
  }
  if (worldId === 'earth') {
    channelPills += `<button id="btn-earth-live-tv" class="channel-pill channel-pill-live" type="button">● Live ISS TV →</button>`;
  }

  const isLiveBadge = active && /live|daily|sol/i.test(active.badge || '');
  const html = `
    <div>
      <div class="intel-section-head">
        <span class="intel-section-title">Live &amp; Daily Space Photography</span>
        <span class="intel-pill is-live">NASA · EUMETSAT · NOAA · JMA</span>
      </div>
      <div class="live-world-strip" role="tablist" aria-label="Select Solar System world">
        ${worldPills}
      </div>
    </div>

    ${active ? `
    <div class="live-cam-card">
      <div class="live-cam-stage-wrap">
        <button id="btn-cam-prev" class="cam-nav-btn cam-nav-prev" type="button" aria-label="Previous world" title="Previous world (←)">&#8249;</button>
        <button id="btn-live-cam-zoom" class="live-cam-stage" type="button" aria-label="Open full-screen view of ${active.title}">
          <img id="live-cam-img" src="${active.url}" alt="${active.title}" decoding="sync">
          ${active.capturedAt ? `<span id="live-cam-timestamp" class="live-cam-timestamp${active.isArchive ? ' is-archive' : ''}"><span class="cam-ts-dot${active.isArchive ? ' is-archive' : ''}" aria-hidden="true"></span>${active.capturedAt}</span>` : ''}
          <span class="live-cam-zoom-hint">Tap to Zoom</span>
        </button>
        <button id="btn-cam-next" class="cam-nav-btn cam-nav-next" type="button" aria-label="Next world" title="Next world (→)">&#8250;</button>
      </div>
      <div class="live-cam-meta">
        <div class="live-cam-head">
          <span class="intel-pill ${isLiveBadge ? 'is-live' : ''}">${active.badge}</span>
          <h3 class="live-cam-title">${active.title}</h3>
        </div>
        <p class="live-cam-credit">${active.credit}</p>
        <p class="live-cam-desc">${active.desc}</p>
        ${channelPills ? `<div class="channel-strip" role="group" aria-label="Camera or wavelength filter">${channelPills}</div>` : ''}
        <div class="live-cam-actions">
          <button id="btn-refresh-pics" class="btn-secondary btn-compact" type="button">Refresh Live</button>
          <button id="btn-pic-to-3d" class="btn-primary btn-compact" type="button">Explore in 3D →</button>
        </div>
      </div>
    </div>
    ` : ''}
  `;

  intelBody.innerHTML = html;

  const imgEl = document.getElementById('live-cam-img');
  if (imgEl && active) bindSafeImgFallback(imgEl, active);

  document.getElementById('btn-live-cam-zoom')?.addEventListener('click', () => {
    if (active) openPhotoLightbox(active);
  });

  document.getElementById('btn-cam-prev')?.addEventListener('click', () => stepImageryWorld(-1));
  document.getElementById('btn-cam-next')?.addEventListener('click', () => stepImageryWorld(1));

  intelBody.querySelectorAll('[data-img-world]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.imageryWorld = btn.dataset.imgWorld;
      state.imageryIndex = 0;
      renderIntelPhotosTab(new Date());
    });
  });

  intelBody.querySelectorAll('[data-img-idx]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.imageryIndex = Number(btn.dataset.imgIdx) || 0;
      renderIntelPhotosTab(new Date());
    });
  });

  document.getElementById('btn-earth-live-tv')?.addEventListener('click', () => {
    state.intelTab = 'tv';
    renderIntelModal();
  });

  document.getElementById('btn-refresh-pics')?.addEventListener('click', async () => {
    showToast('Refreshing live NASA, EUMETSAT, JMA & NOAA space imagery…', 2400);
    await liveImagery.refreshLiveFeeds();
    renderIntelPhotosTab(new Date());
  });

  document.getElementById('btn-pic-to-3d')?.addEventListener('click', () => {
    closeIntelModal();
    setMode('space');
    spaceEngine.flyTo(worldId, true);
  });
}

function renderIntelPassesTab(now) {
  const passes = orbitalIntel.getUpcomingPasses(state.location.lat, state.location.lon, now);
  const liveSats = state.liveSatellites.length > 0
    ? state.liveSatellites
    : orbitalIntel.getLiveStationStates(state.location.lat, state.location.lon, now, solarSystem[0]);

  const heroPass = passes.find(p => p.visibleEye && p.endMs > now.getTime()) || passes.find(p => p.endMs > now.getTime()) || passes[0];
  let html = '';

  if (heroPass) {
    const startStr = new Date(heroPass.startMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const heroTag = heroPass.visibleEye ? 'NEXT VISIBLE PASS' : 'NEXT OVERHEAD PASS';
    const qualityCls = heroPass.quality === 'great' ? 'q-great' : heroPass.quality === 'good' ? 'q-good' : 'q-day';
    const qualityTxt = heroPass.quality === 'great' ? 'BRIGHT PASS' : heroPass.quality === 'good' ? 'VISIBLE' : 'DAYLIGHT';
    html += `
      <div class="pass-hero">
        <div class="pass-hero-top">
          <span class="pass-hero-kicker">
            <span class="pass-sat-dot" style="background:${heroPass.color};box-shadow:0 0 8px ${heroPass.color}"></span>
            <span>${heroTag} · ${heroPass.satName.toUpperCase()}</span>
          </span>
          <span class="quality-badge ${qualityCls}">${qualityTxt}</span>
        </div>
        <div class="pass-countdown" data-countdown-ms="${heroPass.startMs}">${formatCountdown(heroPass.startMs - now.getTime())}</div>
        <div class="pass-hero-meta">
          Starts ${startStr} · Peak <strong>${heroPass.maxAlt}° ${heroPass.peakCompass}</strong> · Arc ${heroPass.startCompass} → ${heroPass.endCompass} · ${heroPass.durationMin} min
        </div>
        <div class="pass-hero-actions">
          <button class="btn-nasa-red btn-compact" type="button" data-track-sat="${heroPass.satId}">Track in 3D</button>
          <button class="btn-primary btn-compact" type="button" data-sky-sat="${heroPass.satId}">Point at Sky</button>
          ${heroPass.satId === 'iss' ? '<button class="btn-secondary btn-compact" type="button" data-open-tv="nasa-iss-hd">Live NASA TV</button>' : ''}
        </div>
      </div>
    `;
  }

  html += `
    <div>
      <div class="intel-section-head">
        <span class="intel-section-title">Live Spacecraft Telemetry</span>
        <span class="intel-pill ${orbitalIntel.liveTleLoaded ? 'is-live' : ''}">${orbitalIntel.liveTleLoaded ? 'LIVE TLE' : '2026 EPHEMERIS'}</span>
      </div>
      <div class="station-grid">
  `;

  for (const s of liveSats) {
    const altLabel = `${s.alt >= 0 ? '+' : ''}${Math.round(s.alt)}° ${s.compass}`;
    html += `
      <div class="station-card">
        <div class="station-head">
          <span class="station-title">
            <span class="pass-sat-dot" style="background:${s.sat.color};box-shadow:0 0 7px ${s.sat.color}"></span>
            ${s.sat.shortName}
          </span>
          <span class="intel-pill ${s.alt >= 0 ? 'is-live' : ''}">${s.alt >= 0 ? `UP ${altLabel}` : `${Math.round(s.altKm)} KM`}</span>
        </div>
        <div class="station-meta">
          Over <strong>${s.region}</strong><br>
          ${Math.round(s.speedKmS * 3600).toLocaleString()} km/h · ${s.isSunlit ? 'Sunlit' : 'Earth Shadow'}
        </div>
        <div class="station-actions">
          <button class="intel-mini-btn" type="button" data-track-sat="${s.sat.id}">Track 3D</button>
          <button class="intel-mini-btn accent" type="button" data-sky-sat="${s.sat.id}">Live Sky</button>
          ${s.sat.id === 'iss' ? '<button class="intel-mini-btn live-tv-btn" type="button" data-open-tv="nasa-iss-hd">Live TV</button>' : ''}
        </div>
      </div>
    `;
  }

  for (const deep of DEEP_SPACE_TRACKERS) {
    html += `
      <div class="station-card">
        <div class="station-head">
          <span class="station-title">
            <span class="pass-sat-dot" style="background:#f5c542;box-shadow:0 0 7px #f5c542"></span>
            ${deep.name}
          </span>
          <span class="intel-pill">${deep.badge}</span>
        </div>
        <div class="station-meta">${deep.desc}</div>
      </div>
    `;
  }

  html += `
      </div>
    </div>
    <div>
      <div class="intel-section-head">
        <span class="intel-section-title">Upcoming 24h Overhead Passes</span>
        <span class="intel-pill">${passes.length} PREDICTED</span>
      </div>
      <div class="pass-list">
  `;

  if (passes.length === 0) {
    html += `<div class="pass-row"><span class="pass-row-sub">No >10° passes in the next 24h at your latitude.</span></div>`;
  } else {
    for (const p of passes.slice(0, 10)) {
      const tStr = new Date(p.startMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const qCls = p.quality === 'great' ? 'q-great' : p.quality === 'good' ? 'q-good' : 'q-day';
      const qTxt = p.quality === 'great' ? 'BRIGHT' : p.quality === 'good' ? 'VISIBLE' : 'DAYLIGHT';
      html += `
        <button class="pass-row" type="button" data-track-sat="${p.satId}" style="width:100%;text-align:left;cursor:pointer">
          <span class="pass-row-left">
            <span class="pass-row-title">
              <span class="pass-sat-dot" style="background:${p.color}"></span>
              ${p.satName}
            </span>
            <span class="pass-row-sub">Peak ${p.maxAlt}° ${p.peakCompass} · ${p.startCompass}→${p.endCompass} · ${p.durationMin}m</span>
          </span>
          <span class="pass-row-right">
            <span class="pass-time">${tStr}</span>
            <span class="quality-badge ${qCls}">${qTxt}</span>
          </span>
        </button>
      `;
    }
  }

  html += '</div></div>';
  intelBody.innerHTML = html;

  intelBody.querySelectorAll('[data-track-sat]').forEach(btn => {
    btn.addEventListener('click', () => trackSatelliteIn3D(btn.dataset.trackSat));
  });
  intelBody.querySelectorAll('[data-sky-sat]').forEach(btn => {
    btn.addEventListener('click', () => guideToSatelliteInSky(btn.dataset.skySat));
  });
  intelBody.querySelectorAll('[data-open-tv]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.liveStreamId = btn.dataset.openTv || 'nasa-iss-hd';
      state.intelTab = 'tv';
      renderIntelModal();
    });
  });
}

function renderIntelTonightTab(now) {
  const sunTimes = computeRiseSetTimes('sun', state.location.lat, state.location.lon, now);
  const moonTimes = computeRiseSetTimes('moon', state.location.lat, state.location.lon, now);
  const sunSky = latestBodySky.sun;
  const moonSky = latestBodySky.moon;
  const showers = getMeteorShowersStatus(now);
  const eclipses = getUpcomingEclipses(now);

  let html = `
    <div>
      <div class="intel-section-head">
        <span class="intel-section-title">Local Sun &amp; Moon Ephemeris</span>
        <span class="intel-pill is-live">TODAY</span>
      </div>
      <div class="sun-moon-grid">
        <div class="ephem-card">
          <span class="ephem-title">SUN</span>
          <div class="ephem-row"><span>Sunrise</span><strong>${sunTimes.rise}</strong></div>
          <div class="ephem-row"><span>Sunset</span><strong>${sunTimes.set}</strong></div>
          <div class="ephem-row"><span>Now</span><strong>${sunSky ? `${sunSky.alt >= 0 ? '+' : ''}${Math.round(sunSky.alt)}° ${sunSky.compass}` : '—'}</strong></div>
        </div>
        <div class="ephem-card">
          <span class="ephem-title">MOON</span>
          <div class="ephem-row"><span>Moonrise</span><strong>${moonTimes.rise}</strong></div>
          <div class="ephem-row"><span>Moonset</span><strong>${moonTimes.set}</strong></div>
          <div class="ephem-row"><span>Phase</span><strong>${moonSky?.phaseName ? `${moonSky.illumination}% ${moonSky.phaseName.split(' ')[0]}` : '—'}</strong></div>
        </div>
      </div>
    </div>

    <div>
      <div class="intel-section-head">
        <span class="intel-section-title">Meteor Showers &amp; Radiants</span>
        <span class="intel-pill">${showers.some(s => s.active) ? 'ACTIVE NOW' : 'UPCOMING'}</span>
      </div>
      <div class="shower-list">
  `;

  showers.forEach((sh, idx) => {
    html += `
      <div class="shower-card ${sh.active ? 'is-active' : ''}">
        <div class="shower-top">
          <span class="shower-name">${sh.name}</span>
          <span class="intel-pill ${sh.active ? 'is-live' : ''}">${sh.badge}</span>
        </div>
        <div class="shower-meta">
          Peak ${sh.peakDateStr} · Up to <strong>${sh.zhr}/hr</strong> · Radiant in ${sh.con} (${sh.parent})
        </div>
        <div>
          <button class="intel-mini-btn accent" type="button" data-shower-idx="${idx}">Find Radiant in Live Sky →</button>
        </div>
      </div>
    `;
  });

  html += `
      </div>
    </div>

    <div>
      <div class="intel-section-head">
        <span class="intel-section-title">Planets Tonight &amp; Light-Time</span>
        <span class="intel-pill">SPEED OF LIGHT</span>
      </div>
      <div class="planet-light-list">
  `;

  for (const b of solarSystem) {
    const sky = latestBodySky[b.id];
    if (!sky) continue;
    const skyTxt = sky.visible ? `+${Math.round(sky.alt)}° ${sky.compass}` : 'Below';
    html += `
      <button class="planet-light-row" type="button" data-fly-body="${b.id}">
        <span class="pl-name">
          <span class="pass-sat-dot" style="background:${b.color}"></span>
          ${b.name}
        </span>
        <span class="pl-sky ${sky.visible ? 'is-up' : ''}">${skyTxt}</span>
        <span class="pl-light">${sky.lightTime}</span>
      </button>
    `;
  }

  html += `
      </div>
    </div>

    <div>
      <div class="intel-section-head">
        <span class="intel-section-title">Upcoming Solar &amp; Lunar Eclipses</span>
        <span class="intel-pill">2027–2028</span>
      </div>
      <div class="eclipse-list">
  `;

  for (const ec of eclipses) {
    html += `
      <div class="eclipse-row">
        <div class="pass-row-left">
          <span class="pass-row-title">${ec.kind}</span>
          <span class="pass-row-sub">${ec.dateLabel} · ${ec.region}</span>
        </div>
        <span class="intel-pill ${ec.kind.includes('Total') ? 'is-alert' : ''}">In ${ec.days}d</span>
      </div>
    `;
  }

  html += '</div></div>';
  intelBody.innerHTML = html;

  intelBody.querySelectorAll('[data-shower-idx]').forEach(btn => {
    btn.addEventListener('click', () => {
      const sh = showers[Number(btn.dataset.showerIdx)];
      if (sh) guideToMeteorRadiant(sh);
    });
  });

  intelBody.querySelectorAll('[data-fly-body]').forEach(btn => {
    btn.addEventListener('click', () => {
      const bodyId = btn.dataset.flyBody;
      closeIntelModal();
      setMode('space');
      spaceEngine.flyTo(bodyId, true);
    });
  });
}

function renderIntelWeatherTab() {
  const wx = orbitalIntel.spaceWeather;
  const aurora = orbitalIntel.getAuroraForecast(state.location.lat);
  const auroraMap = getLiveAuroraMap(state.location.lat);
  const kpPct = Math.max(2, Math.min(98, (wx.kp / 9) * 100));
  const stormAlert = wx.stormLevel >= 1;

  intelBody.innerHTML = `
    <div class="kp-hero">
      <div class="kp-top">
        <div>
          <span class="intel-kicker">NOAA SWPC PLANETARY K-INDEX</span>
          <div class="kp-big">Kp ${wx.kp.toFixed(1)}</div>
        </div>
        <span class="intel-pill ${stormAlert ? 'is-alert' : wx.live ? 'is-live' : ''}">${wx.stormScale}</span>
      </div>
      <div class="kp-meter" aria-label="Planetary Kp geomagnetic index ${wx.kp.toFixed(1)} out of 9">
        <div class="kp-marker" style="left:${kpPct}%"></div>
      </div>
      <div class="kp-scale-labels">
        <span>0 Quiet</span>
        <span>3 Unsettled</span>
        <span>5 G1 Storm</span>
        <span>7 G3</span>
        <span>9 G5</span>
      </div>
      <div class="wx-stats-grid">
        <div class="stat-cell"><span class="stat-label">Solar Wind</span><span class="stat-val">${wx.solarWindKmS} km/s</span></div>
        <div class="stat-cell"><span class="stat-label">GOES Flare</span><span class="stat-val">${wx.latestFlare}</span></div>
        <div class="stat-cell"><span class="stat-label">Feed</span><span class="stat-val">${wx.live ? 'Live NOAA' : 'Nominal'}</span></div>
      </div>
    </div>

    <div class="aurora-card aurora-${aurora.level}">
      <div class="intel-section-head" style="margin-bottom:0">
        <span class="aurora-status">${aurora.status}</span>
        <span class="intel-pill ${aurora.level === 'high' ? 'is-live' : ''}">NEEDS Kp ${aurora.neededKp}+</span>
      </div>
      <p class="aurora-summary">${aurora.summary}</p>
    </div>

    <div id="aurora-map-card" class="aurora-map-card" role="button" tabindex="0" aria-label="View full-size ${auroraMap.title}">
      <img id="aurora-map-img" class="aurora-map-img" src="${auroraMap.url}" alt="${auroraMap.title}" decoding="sync">
      <div class="aurora-map-foot">
        <span>${auroraMap.title}</span>
        <span class="intel-pill is-live">${auroraMap.badge}</span>
      </div>
    </div>

    <div class="sd-actions">
      <button id="btn-refresh-wx" class="btn-primary btn-compact" type="button">Refresh Live Feeds</button>
      <button id="btn-wx-sun-pics" class="btn-secondary btn-compact" type="button">Live Sun Pics →</button>
    </div>
  `;

  const mapImg = document.getElementById('aurora-map-img');
  const mapCard = document.getElementById('aurora-map-card');
  if (mapImg && mapCard) {
    mapImg.onerror = () => { mapCard.style.display = 'none'; };
    mapCard.addEventListener('click', () => openPhotoLightbox(auroraMap));
  }

  document.getElementById('btn-refresh-wx')?.addEventListener('click', async () => {
    showToast('Refreshing live CelesTrak orbits, NOAA space weather & NASA imagery…', 2200);
    await refreshOrbitalFeeds();
    renderIntelModal();
  });

  document.getElementById('btn-wx-sun-pics')?.addEventListener('click', () => {
    state.imageryWorld = 'sun';
    state.imageryIndex = 0;
    state.intelTab = 'photos';
    renderIntelModal();
  });
}

function renderIntelLayersTab() {
  const layerRows = [
    {
      key: 'stations',
      name: 'Live Space Stations & Observatories',
      desc: 'ISS (Zarya), Tiangong (CSS), and Hubble with real-time orbital tracks around 3D Earth.'
    },
    {
      key: 'starlink',
      name: 'Starlink LEO Constellation Shell',
      desc: '48 satellites across 6 inclined 53.2° low-Earth orbital planes (~550 km altitude).'
    },
    {
      key: 'nav',
      name: 'GPS & Galileo MEO Navigation Shells',
      desc: '42 medium-Earth orbit positioning satellites (~20,200–23,222 km altitude).'
    },
    {
      key: 'landmarks',
      name: '3D Surface Landmarks & Deep-Space Orbiters',
      desc: 'Apollo/Artemis sites & LRO on Moon; Perseverance, Curiosity & MRO on Mars; Parker Solar Probe at Sun.'
    }
  ];

  let html = `
    <div>
      <div class="intel-section-head">
        <span class="intel-section-title">3D Space Overlays</span>
        <span class="intel-pill is-live">ZERO-DEP 3D</span>
      </div>
      <div class="layer-list">
  `;

  for (const row of layerRows) {
    const checked = state.layers[row.key] ? 'checked' : '';
    html += `
      <div class="layer-card">
        <div class="layer-info">
          <span class="layer-name">${row.name}</span>
          <span class="layer-desc">${row.desc}</span>
        </div>
        <label class="switch">
          <input type="checkbox" data-layer-key="${row.key}" ${checked}>
          <span class="switch-track"></span>
        </label>
      </div>
    `;
  }

  html += `
      </div>
    </div>
    <div>
      <div class="intel-section-head">
        <span class="intel-section-title">Quick 3D Inspections</span>
      </div>
      <div class="sd-actions" style="flex-wrap:wrap">
        <button class="btn-primary btn-compact" type="button" data-quick-body="earth">3D Earth Orbits</button>
        <button class="btn-secondary btn-compact" type="button" data-quick-body="moon">Moon Landmarks</button>
        <button class="btn-secondary btn-compact" type="button" data-quick-body="mars">Mars Rovers</button>
        <button class="btn-secondary btn-compact" type="button" data-quick-body="sun">Sun Probes</button>
      </div>
    </div>
  `;

  intelBody.innerHTML = html;

  intelBody.querySelectorAll('[data-layer-key]').forEach(input => {
    input.addEventListener('change', () => {
      const key = input.dataset.layerKey;
      state.layers[key] = input.checked;
      syncSpaceLayers();
      savePrefs();
    });
  });

  intelBody.querySelectorAll('[data-quick-body]').forEach(btn => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.quickBody;
      closeIntelModal();
      setMode('space');
      if (targetId === 'earth') {
        spaceEngine.flyTo('earth', false, 0.56);
      } else {
        spaceEngine.flyTo(targetId, true);
      }
    });
  });
}

function openIntelModal(tab = state.intelTab) {
  if (tab) state.intelTab = tab;
  closeDestinationsSheet();
  closeSearchModal();
  closeSettings();
  intelModal.classList.remove('hidden');
  renderIntelModal();
  clearInterval(intelTickTimer);
  intelTickTimer = setInterval(updatePassCountdownTick, 1000);
}

function closeIntelModal() {
  intelModal.classList.add('hidden');
  clearInterval(intelTickTimer);
  intelTickTimer = null;
  // Unmount any live video stream iframe so audio/playback stops immediately on close
  if (intelBody.querySelector('iframe')) {
    intelBody.innerHTML = '';
  }
}

btnPipSwitch?.addEventListener('click', () => {
  const curIdx = LIVE_VIDEO_STREAMS.findIndex(s => s.id === state.liveStreamId);
  const next = LIVE_VIDEO_STREAMS[(curIdx + 1) % LIVE_VIDEO_STREAMS.length];
  openLiveTvPip(next.id);
  showToast(`Switched pinned stream to ${next.shortLabel}.`, 2200);
});

btnPipExpand?.addEventListener('click', () => {
  const activeId = state.liveStreamId;
  closeLiveTvPip();
  state.liveStreamId = activeId;
  openIntelModal('tv');
});

btnPipCollapse?.addEventListener('click', toggleLiveTvPipCollapse);
btnPipClose?.addEventListener('click', closeLiveTvPip);

async function refreshOrbitalFeeds() {
  const syncOpenViews = () => {
    refreshSkyData();
    if (state.pipOpen) syncLiveIssTelemetryTick();
    if (!intelModal.classList.contains('hidden')) {
      if (state.intelTab === 'tv') {
        syncLiveIssTelemetryTick();
      } else {
        renderIntelModal();
      }
    }
  };

  await Promise.allSettled([
    orbitalIntel.refreshLiveOrbits().then(updated => {
      if (updated) syncOpenViews();
    }),
    orbitalIntel.refreshSpaceWeather(),
    liveImagery.refreshLiveFeeds({
      onTimestampsReady: () => {
        if (!intelModal.classList.contains('hidden') && state.intelTab === 'photos') {
          renderIntelModal();
        }
      }
    })
  ]);
  syncOpenViews();
}

// ============================================================================
// UI Sync & Event Bindings
// ============================================================================

function syncControlUI() {
  const isCompass = camera.mode === 'compass';
  btnToggleCompass.classList.toggle('active', isCompass);
  btnToggleCompass.setAttribute('aria-pressed', String(isCompass));
  centerCrosshair.classList.toggle('hidden', !isCompass || state.mode !== 'sky');

  btnToggleAR.classList.toggle('active', state.arMode);
  btnToggleAR.setAttribute('aria-pressed', String(state.arMode));

  btnToggleForms.classList.toggle('active', state.showForms);
  btnToggleForms.setAttribute('aria-pressed', String(state.showForms));

  btnToggleLines.classList.toggle('active', state.showLines);
  btnToggleLines.setAttribute('aria-pressed', String(state.showLines));

  btnToggleLabels.classList.toggle('active', state.showLabels);
  btnToggleLabels.setAttribute('aria-pressed', String(state.showLabels));

  toggleGridInput.checked = state.showGrid;
  if (toggleOledInput) toggleOledInput.checked = state.oledBlack;
  compassOffsetSlider.value = String(state.compassOffsetDeg);
  compassOffsetValue.textContent = `${state.compassOffsetDeg > 0 ? '+' : ''}${state.compassOffsetDeg}°`;
  if (horizonAlignValue) {
    horizonAlignValue.textContent = state.screenRollOverride === 'auto'
      ? 'Auto'
      : `${state.screenRollOverride}°`;
  }
  horizonAlignChips?.querySelectorAll('[data-roll]').forEach(btn => {
    const val = btn.dataset.roll === 'auto' ? 'auto' : Number(btn.dataset.roll);
    const active = val === state.screenRollOverride;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
}

// Welcome Overlay Actions
document.getElementById('btn-start-space').addEventListener('click', () => {
  welcomeOverlay.classList.add('hidden');
  setMode('space');
  requestGPS(true, { focusEarth: true });
  showToast('Live 3D Space active · Tap the GPS crosshair anytime to center on your location!', 4200);
});

document.getElementById('btn-start-live').addEventListener('click', async () => {
  welcomeOverlay.classList.add('hidden');
  setMode('sky');
  requestGPS(false);
  const res = await camera.enableCompass();
  if (!res.ok) {
    showToast(res.reason, 4500);
  } else {
    showToast('Point your phone up at the sky! Tap any star for telemetry.', 3600);
  }
});

document.getElementById('btn-start-manual').addEventListener('click', () => {
  welcomeOverlay.classList.add('hidden');
  setMode('sky');
  requestGPS(true);
  showToast('Drag to explore the night sky · Switch to 3D Space anytime.', 3600);
});

// Bottom Dock Toggles (Live Sky)
btnToggleCompass.addEventListener('click', async () => {
  if (camera.mode === 'compass') {
    camera.disableCompass();
    showToast('Switched to Touch Explore mode.');
  } else {
    const res = await camera.enableCompass();
    if (!res.ok) showToast(res.reason, 4200);
    else showToast('Live Compass Sky Tracking enabled.');
  }
});

btnToggleAR.addEventListener('click', () => {
  if (state.arMode) disableARCamera();
  else enableARCamera();
});

btnToggleForms.addEventListener('click', () => {
  state.showForms = !state.showForms;
  savePrefs();
  syncControlUI();
});

btnToggleLines.addEventListener('click', () => {
  state.showLines = !state.showLines;
  savePrefs();
  syncControlUI();
});

btnToggleLabels.addEventListener('click', () => {
  state.showLabels = !state.showLabels;
  savePrefs();
  syncControlUI();
});

// Orbital Radar Modal Events (accessible from both 3D Space bar and Live Sky dock)
btnSpaceRadar?.addEventListener('click', () => openIntelModal());
btnSkyRadar?.addEventListener('click', () => openIntelModal());
document.getElementById('btn-close-intel')?.addEventListener('click', closeIntelModal);
intelModal?.addEventListener('click', e => {
  if (e.target === intelModal) closeIntelModal();
});
document.querySelectorAll('.intel-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    state.intelTab = tab.dataset.tab;
    renderIntelModal();
  });
});

// Info Sheet Buttons
document.getElementById('btn-close-sheet').addEventListener('click', closeInfoSheet);

btnSheetGuide.addEventListener('click', () => {
  if (!state.selected) return;
  const already =
    state.guideTarget &&
    state.guideTarget.kind === state.selected.kind &&
    state.guideTarget.data.id === state.selected.data.id;
  setGuideTarget(already ? null : state.selected);
});

document.getElementById('btn-clear-guide').addEventListener('click', () => {
  setGuideTarget(null);
});

// Search Modal Events
document.getElementById('btn-search').addEventListener('click', openSearchModal);
document.getElementById('btn-close-search').addEventListener('click', closeSearchModal);
searchModal.addEventListener('click', e => {
  if (e.target === searchModal) closeSearchModal();
});
searchInput.addEventListener('input', renderSearchResults);

document.querySelectorAll('.tab-chip').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab-chip').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    state.searchFilter = tab.dataset.filter;
    renderSearchResults();
  });
});

// Settings Modal Events
async function syncVersionBox() {
  if (appVersionBadge) appVersionBadge.textContent = APP_VERSION;
  let cacheTag = '';
  try {
    if ('caches' in window) {
      const keys = await caches.keys();
      const sfCache = keys.filter(k => k.startsWith('star-finder-')).sort().pop();
      if (sfCache) cacheTag = ` · Cache ${sfCache.replace('star-finder-', '')}`;
    }
  } catch {
    // Ignore cache inspection errors in private browsing
  }
  if (appBuildDetail) {
    appBuildDetail.textContent = `STAR FINDER ${APP_VERSION} · ${APP_BUILD_DESC}${cacheTag}`;
  }
}

function openSettings() {
  updateLocationHUD();
  syncVersionBox();
  settingsModal.classList.remove('hidden');
}
function closeSettings() {
  settingsModal.classList.add('hidden');
}

document.getElementById('btn-settings').addEventListener('click', openSettings);
document.getElementById('btn-location').addEventListener('click', openSettings);
document.getElementById('btn-close-settings').addEventListener('click', closeSettings);
settingsModal.addEventListener('click', e => {
  if (e.target === settingsModal) closeSettings();
});

btnCheckUpdate?.addEventListener('click', async () => {
  btnCheckUpdate.disabled = true;
  btnCheckUpdate.textContent = 'Checking for latest update…';
  showToast('Checking for latest Star Finder update…', 2600);
  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map(r => r.update().catch(() => {})));
    }
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map(k => caches.delete(k).catch(() => {})));
    }
  } catch {
    // Reload cleanly regardless
  }
  const url = new URL(window.location.href);
  url.searchParams.set('v', String(Date.now()));
  window.location.replace(url.toString());
});

// Full-Screen Live Space Photo Lightbox Events
document.getElementById('btn-close-lightbox')?.addEventListener('click', closePhotoLightbox);
photoLightbox?.addEventListener('click', e => {
  if (e.target === photoLightbox) closePhotoLightbox();
});

document.getElementById('btn-use-gps').addEventListener('click', () => {
  closeSettings();
  requestGPS(false, { focusEarth: state.mode === 'space' });
});

document.querySelectorAll('#city-chips .chip-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const lat = parseFloat(btn.dataset.lat);
    const lon = parseFloat(btn.dataset.lon);
    state.location = {
      lat,
      lon,
      isGps: false,
      label: btn.dataset.name
    };
    savePrefs();
    spaceEngine.setLiveRealTime();
    setActiveTimeWarpButton('live');
    refreshSkyData();
    if (state.mode === 'space') {
      closeSettings();
      spaceEngine.focusOnLocation(lat, lon, { flyIfAway: true, pauseOrbit: true });
      syncDestStripActive('earth');
    }
    showToast(`Live Earth & sky synced to ${btn.dataset.name}.`);
  });
});

compassOffsetSlider.addEventListener('input', () => {
  const val = parseInt(compassOffsetSlider.value, 10) || 0;
  state.compassOffsetDeg = val;
  camera.compassOffsetDeg = val;
  compassOffsetValue.textContent = `${val > 0 ? '+' : ''}${val}°`;
  savePrefs();
});

btnResyncCompass?.addEventListener('click', () => {
  camera.recalibrateCompass();
  camera.resetScreenAlignment();
  if (camera.mode === 'compass') {
    showToast('Compass re-syncing — hold steady near horizon for 1 second to lock North.', 3200);
  } else {
    showToast('Compass North lock reset — enable Live Compass to re-align.', 2800);
  }
});

horizonAlignChips?.querySelectorAll('[data-roll]').forEach(btn => {
  btn.addEventListener('click', () => {
    const val = btn.dataset.roll === 'auto' ? 'auto' : Number(btn.dataset.roll);
    state.screenRollOverride = val;
    camera.screenRollOverride = val;
    camera.resetScreenAlignment();
    syncControlUI();
    savePrefs();
    showToast(
      val === 'auto'
        ? 'Horizon Alignment set to Auto (gravity-verified).'
        : `Horizon Alignment locked to ${val}°.`,
      2400
    );
  });
});

toggleGridInput.addEventListener('change', () => {
  state.showGrid = toggleGridInput.checked;
  savePrefs();
});

toggleOledInput?.addEventListener('change', () => {
  applyOledMode(toggleOledInput.checked);
  savePrefs();
  showToast(state.oledBlack ? 'OLED Pure-Black Dark Sky enabled (#000000).' : 'Standard NASA deep-space theme restored.', 2400);
});

// ============================================================================
// Full Screen Mode (Native Browser Fullscreen API + iOS Edge-to-Edge Fallback)
// ============================================================================

function getNativeFullscreenEl() {
  return (
    document.fullscreenElement ||
    document.webkitFullscreenElement ||
    document.mozFullScreenElement ||
    document.msFullscreenElement ||
    null
  );
}

function resizeAllCanvases() {
  renderer.resize();
  spaceEngine.resize();
  requestAnimationFrame(() => {
    renderer.resize();
    spaceEngine.resize();
  });
}

function syncFullscreenUI() {
  const isNativeFS = Boolean(getNativeFullscreenEl());
  const isAnyFS = isNativeFS || state.cinemaMode;

  document.body.classList.toggle('is-fullscreen', isAnyFS);
  document.body.classList.toggle('fs-cinema', state.cinemaMode);

  if (btnFullscreen) {
    btnFullscreen.setAttribute('aria-pressed', String(isAnyFS));
    btnFullscreen.title = isAnyFS ? 'Exit Full Screen (F)' : 'Full Screen (F)';
    btnFullscreen.setAttribute('aria-label', isAnyFS ? 'Exit full screen' : 'Enter full screen');
  }

  // Show the header Hide-HUD button whenever native fullscreen is active with HUD visible
  if (btnCinemaHud) {
    btnCinemaHud.classList.toggle('hidden', !isNativeFS || state.cinemaMode);
  }

  // Show the floating Exit pill whenever HUD is hidden (either desktop Clean View or iOS Full-Screen View)
  if (fsFloatingBar) {
    fsFloatingBar.classList.toggle('hidden', !state.cinemaMode);
  }
  if (btnFsShowHud) {
    btnFsShowHud.classList.toggle('hidden', !isNativeFS);
  }

  resizeAllCanvases();
}

async function exitFullscreenAll() {
  state.cinemaMode = false;
  if (getNativeFullscreenEl()) {
    try {
      const exitFn =
        document.exitFullscreen ||
        document.webkitExitFullscreen ||
        document.mozCancelFullScreen ||
        document.msExitFullscreen;
      if (exitFn) await exitFn.call(document);
    } catch {
      // Ignore exit errors
    }
  }
  syncFullscreenUI();
}

async function toggleFullscreen() {
  const isNativeFS = Boolean(getNativeFullscreenEl());
  if (isNativeFS || state.cinemaMode) {
    await exitFullscreenAll();
    return;
  }

  const rootEl = document.documentElement;
  const reqFn =
    rootEl.requestFullscreen ||
    rootEl.webkitRequestFullscreen ||
    rootEl.mozRequestFullScreen ||
    rootEl.msRequestFullscreen;
  const nativeEnabled = document.fullscreenEnabled ?? document.webkitFullscreenEnabled ?? true;

  if (reqFn && nativeEnabled) {
    try {
      await reqFn.call(rootEl);
    } catch {
      // Fall through cleanly to edge-to-edge immersion view if browser denies native fullscreen
    }
    if (getNativeFullscreenEl()) {
      syncFullscreenUI();
      showToast('Full Screen active · Press H to hide HUD or Esc to exit.', 2600);
      return;
    }
  }

  // Fallback for iPhone Safari, webviews, or browsers where native Fullscreen is unavailable:
  closePhotoLightbox();
  closeSearchModal();
  closeIntelModal();
  closeSettings();
  closeDestinationsSheet();
  state.cinemaMode = true;
  syncFullscreenUI();
  showToast('Full Screen view active · Tap Exit Full Screen to restore controls.', 2600);
}

function toggleCinemaHud() {
  if (!getNativeFullscreenEl() && !state.cinemaMode) return;
  state.cinemaMode = !state.cinemaMode;
  if (state.cinemaMode) {
    closePhotoLightbox();
    closeSearchModal();
    closeIntelModal();
    closeSettings();
    closeDestinationsSheet();
  }
  syncFullscreenUI();
}

btnFullscreen?.addEventListener('click', toggleFullscreen);
btnCinemaHud?.addEventListener('click', toggleCinemaHud);
btnFsShowHud?.addEventListener('click', () => {
  state.cinemaMode = false;
  syncFullscreenUI();
});
btnFsExit?.addEventListener('click', exitFullscreenAll);

document.addEventListener('fullscreenchange', () => {
  if (!getNativeFullscreenEl()) state.cinemaMode = false;
  syncFullscreenUI();
});
document.addEventListener('webkitfullscreenchange', () => {
  if (!getNativeFullscreenEl()) state.cinemaMode = false;
  syncFullscreenUI();
});

// Keyboard shortcuts: Escape closes lightbox/modals/drawers/cinema, F toggles Full Screen, H hides HUD in Full Screen
window.addEventListener('keydown', e => {
  const tag = e.target?.tagName;
  const typing = tag === 'INPUT' || tag === 'TEXTAREA' || e.target?.isContentEditable;

  if (e.key === 'Escape') {
    if (photoLightbox && !photoLightbox.classList.contains('hidden')) {
      closePhotoLightbox();
      return;
    }
    const hadModal =
      !searchModal.classList.contains('hidden') ||
      !intelModal.classList.contains('hidden') ||
      !settingsModal.classList.contains('hidden') ||
      !infoSheet.classList.contains('hidden') ||
      !destinationsSheet.classList.contains('hidden');
    closeSearchModal();
    closeIntelModal();
    closeSettings();
    closeInfoSheet();
    closeDestinationsSheet();
    if (!hadModal && state.cinemaMode) {
      exitFullscreenAll();
    }
    return;
  }

  if (typing || e.metaKey || e.ctrlKey || e.altKey) return;

  if (!intelModal.classList.contains('hidden') && state.intelTab === 'photos' && (!photoLightbox || photoLightbox.classList.contains('hidden'))) {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      stepImageryWorld(-1);
      return;
    }
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      stepImageryWorld(1);
      return;
    }
  }

  if (e.key === 'f' || e.key === 'F') {
    e.preventDefault();
    toggleFullscreen();
  } else if ((e.key === 'h' || e.key === 'H') && (getNativeFullscreenEl() || state.cinemaMode)) {
    e.preventDefault();
    toggleCinemaHud();
  }
});

// Handle Viewport Resize & iPad/iPhone Orientation Flips
function handleViewportOrientationChange() {
  camera.resetScreenAlignment();
  resizeAllCanvases();
  // iPadOS/iOS Safari finishes updating innerWidth/innerHeight asynchronously after rotation animation
  setTimeout(resizeAllCanvases, 150);
  setTimeout(resizeAllCanvases, 400);
}
window.addEventListener('resize', resizeAllCanvases);
window.addEventListener('orientationchange', handleViewportOrientationChange);
window.screen?.orientation?.addEventListener?.('change', handleViewportOrientationChange);

// ============================================================================
// Main 60 FPS Render Loop & Periodic Sky Refresh
// ============================================================================

buildSpaceDestinationsUI();
syncControlUI();
refreshSkyData();
spaceEngine.focusOnLocation(state.location.lat, state.location.lon, { flyIfAway: false, pauseOrbit: false });
setMode('sky');

// Non-blocking background sync of live CelesTrak TLE orbits & NOAA SWPC space weather (silent offline fallback)
refreshOrbitalFeeds();
setInterval(refreshSkyData, 3000);
setInterval(refreshOrbitalFeeds, 15 * 60 * 1000);

let lastHudUpdate = 0;
function animate(timeMs) {
  if (state.mode === 'space') {
    spaceEngine.render(timeMs);
    if (timeMs - lastHudUpdate > 90) {
      lastHudUpdate = timeMs;
      const tel = spaceEngine.getTelemetry();
      spRealmLabel.textContent = tel.realm.toUpperCase();
      spScaleVal.textContent = tel.scaleText;

      // Sync active cosmic scale breadcrumb pill
      document.querySelectorAll('.scale-step').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.realm === tel.realmId);
      });
    }
  } else {
    camera.update();
    renderer.render(state, timeMs);

    if (timeMs - lastHudUpdate > 80) {
      lastHudUpdate = timeMs;
      const look = camera.getLookAltAz();
      const azInt = Math.round(look.az) % 360;
      const altInt = Math.round(look.alt);
      hudHeading.textContent = `${String(azInt).padStart(3, '0')}° ${azToCompass(azInt)} · ${altInt >= 0 ? '+' : ''}${altInt}°`;
    }
  }

  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);

// Register offline Service Worker for dark-sky use without cell signal
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
