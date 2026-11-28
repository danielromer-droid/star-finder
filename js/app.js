/**
 * Star Finder — Main Application Controller
 */

import {
  getLocalSiderealTime,
  computeSolarSystem,
  azToCompass,
  bvToColor,
  formatRA,
  formatDec
} from './astronomy.js';
import { STARS, STAR_MAP } from './data/stars.js';
import { CONSTELLATIONS, CONSTELLATION_MAP } from './data/constellations.js';
import { SkyCamera } from './sensors.js';
import { SkyRenderer } from './renderer.js';

const STORAGE_KEY = 'star_finder_prefs_v1';

// Default location (New York) until GPS or city selection updates it
const DEFAULT_LOCATION = { lat: 40.7128, lon: -74.006, label: 'New York (Default)' };

const state = {
  location: { ...DEFAULT_LOCATION },
  showForms: true,
  showLines: true,
  showLabels: true,
  showGrid: false,
  arMode: false,
  selected: null,    // { kind: 'star' | 'body' | 'constellation', data }
  guideTarget: null, // { kind: 'star' | 'body' | 'constellation', data }
  searchFilter: 'visible',
  compassOffsetDeg: 0
};

let solarSystem = [];
let arStream = null;
let toastTimer = null;

// DOM references
const canvas = document.getElementById('sky-canvas');
const arVideo = document.getElementById('ar-video');
const centerCrosshair = document.getElementById('center-crosshair');
const hudHeading = document.getElementById('hud-heading');
const hudLocation = document.getElementById('hud-location');
const guideBanner = document.getElementById('guide-banner');
const guideBannerName = document.getElementById('guide-banner-name');
const toastEl = document.getElementById('toast');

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

const settingsModal = document.getElementById('settings-modal');
const settingsCoords = document.getElementById('settings-coords');
const compassOffsetSlider = document.getElementById('compass-offset-slider');
const compassOffsetValue = document.getElementById('compass-offset-value');
const toggleGridInput = document.getElementById('toggle-grid');

const btnToggleCompass = document.getElementById('toggle-compass');
const btnToggleAR = document.getElementById('toggle-ar');
const btnToggleForms = document.getElementById('toggle-forms');
const btnToggleLines = document.getElementById('toggle-lines');
const btnToggleLabels = document.getElementById('toggle-labels');

// Load saved preferences
function loadPrefs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (saved.location && typeof saved.location.lat === 'number' && typeof saved.location.lon === 'number') {
      state.location = saved.location;
    }
    if (typeof saved.showForms === 'boolean') state.showForms = saved.showForms;
    if (typeof saved.showLines === 'boolean') state.showLines = saved.showLines;
    if (typeof saved.showLabels === 'boolean') state.showLabels = saved.showLabels;
    if (typeof saved.showGrid === 'boolean') state.showGrid = saved.showGrid;
    if (typeof saved.compassOffsetDeg === 'number') state.compassOffsetDeg = saved.compassOffsetDeg;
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
      compassOffsetDeg: state.compassOffsetDeg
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

// Initialize Camera & Renderer
loadPrefs();

const camera = new SkyCamera(
  canvas,
  (x, y) => handleCanvasTap(x, y),
  info => {
    syncControlUI();
    if (info?.toast) showToast(info.toast, 4200);
  }
);
camera.compassOffsetDeg = state.compassOffsetDeg;

const renderer = new SkyRenderer(canvas, camera);

// ============================================================================
// Astronomical Update Loop
// ============================================================================

function refreshSkyData() {
  const now = new Date();
  const lst = getLocalSiderealTime(now, state.location.lon);
  solarSystem = computeSolarSystem(now);
  renderer.updateSkyPositions(state.location.lat, lst, solarSystem);
  updateLocationHUD();
  if (state.selected) {
    renderInfoSheet(state.selected);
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
}

function requestGPS(silent = false) {
  if (!('geolocation' in navigator)) {
    if (!silent) showToast('Geolocation is not supported in this browser. Pick a city in Settings.');
    return;
  }
  if (!silent) showToast('Finding your GPS sky coordinates…', 2400);

  navigator.geolocation.getCurrentPosition(
    pos => {
      state.location = {
        lat: pos.coords.latitude,
        lon: pos.coords.longitude,
        label: `GPS (${formatCoords(pos.coords.latitude, pos.coords.longitude)})`
      };
      savePrefs();
      refreshSkyData();
      if (!silent) showToast('Sky synced to your live GPS location.');
    },
    err => {
      if (!silent) {
        const msg = err.code === 1
          ? 'Location permission denied. You can choose a city in Sky Settings.'
          : 'Could not lock GPS signal. Using current location.';
        showToast(msg, 3800);
      }
    },
    { enableHighAccuracy: false, timeout: 9000, maximumAge: 300000 }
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
  } catch (err) {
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
// Tap Selection & Info Bottom Sheet
// ============================================================================

function handleCanvasTap(x, y) {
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
    sheetSwatch.style.background = b.color;
    sheetSwatch.style.color = b.color;
    sheetName.textContent = b.name;
    sheetSubtitle.textContent = b.subtitle;
    sheetDesc.textContent = b.desc;

    sheetStats.innerHTML = `
      <div class="stat-cell"><span class="stat-label">Magnitude</span><span class="stat-val">${b.mag.toFixed(1)}</span></div>
      <div class="stat-cell"><span class="stat-label">Distance</span><span class="stat-val">${b.dist}</span></div>
      <div class="stat-cell"><span class="stat-label">Altitude</span><span class="stat-val">${altStr}</span></div>
      <div class="stat-cell"><span class="stat-label">Direction</span><span class="stat-val">${azStr}</span></div>
      <div class="stat-cell"><span class="stat-label">RA / Dec</span><span class="stat-val">${formatDec(b.dec)}</span></div>
      <div class="stat-cell"><span class="stat-label">Status</span><span class="stat-val">${visStr}</span></div>
    `;
  } else if (target.kind === 'constellation') {
    const c = target.data;
    sheetSwatch.style.background = '#e8c987';
    sheetSwatch.style.color = '#e8c987';
    sheetName.textContent = c.name;
    sheetSubtitle.textContent = `${c.english} · Best in ${c.bestSeason}`;
    sheetDesc.textContent = c.desc;

    sheetStats.innerHTML = `
      <div class="stat-cell"><span class="stat-label">Hemisphere</span><span class="stat-val">${c.hemisphere}</span></div>
      <div class="stat-cell"><span class="stat-label">Altitude</span><span class="stat-val">${altStr}</span></div>
      <div class="stat-cell"><span class="stat-label">Direction</span><span class="stat-val">${azStr}</span></div>
    `;

    // Show brightest stars in this constellation as clickable chips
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
    guideBannerName.textContent = target.data.name;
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
// Search Modal
// ============================================================================

function getAllSearchEntries() {
  const entries = [];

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
      color: '#e8c987',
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
  let entries = getAllSearchEntries();

  if (state.searchFilter === 'visible' && !query) {
    entries = entries.filter(e => e.alt > 2 && (e.kind !== 'star' || e.mag < 2.6));
  } else if (state.searchFilter === 'constellation') {
    entries = entries.filter(e => e.kind === 'constellation');
  } else if (state.searchFilter === 'body') {
    entries = entries.filter(e => e.kind === 'body');
  } else if (state.searchFilter === 'star') {
    entries = entries.filter(e => e.kind === 'star');
  }

  if (query) {
    entries = entries.filter(e => e.searchText.includes(query));
    entries.sort((a, b) => {
      const aStarts = a.name.toLowerCase().startsWith(query) ? 0 : 1;
      const bStarts = b.name.toLowerCase().startsWith(query) ? 0 : 1;
      if (aStarts !== bStarts) return aStarts - bStarts;
      return b.alt - a.alt;
    });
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
    searchResults.innerHTML = `<li class="search-empty">No celestial objects matched "${query}". Try searching Orion, Sirius, Jupiter, or Moon.</li>`;
    return;
  }

  for (const item of sliced) {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'search-item';

    const above = item.alt >= 0;
    const altText = above ? `+${Math.round(item.alt)}° ${azToCompass(item.az)}` : 'Below horizon';

    btn.innerHTML = `
      <span class="search-item-left">
        <span class="search-dot" style="background:${item.color};box-shadow:0 0 8px ${item.color}"></span>
        <span>
          <span class="search-item-name">${item.name}</span>
          <span class="search-item-sub">${item.sub}</span>
        </span>
      </span>
      <span class="search-item-alt ${above ? 'above' : ''}">${altText}</span>
    `;

    btn.addEventListener('click', () => {
      closeSearchModal();
      const target = { kind: item.kind, data: item.data };
      selectObject(target);
      setGuideTarget(target);
    });

    li.appendChild(btn);
    searchResults.appendChild(li);
  }
}

function openSearchModal() {
  searchModal.classList.remove('hidden');
  renderSearchResults();
  setTimeout(() => searchInput.focus(), 80);
}

function closeSearchModal() {
  searchModal.classList.add('hidden');
}

// ============================================================================
// UI Sync & Event Bindings
// ============================================================================

function syncControlUI() {
  const isCompass = camera.mode === 'compass';
  btnToggleCompass.classList.toggle('active', isCompass);
  btnToggleCompass.setAttribute('aria-pressed', String(isCompass));
  centerCrosshair.classList.toggle('hidden', !isCompass);

  btnToggleAR.classList.toggle('active', state.arMode);
  btnToggleAR.setAttribute('aria-pressed', String(state.arMode));

  btnToggleForms.classList.toggle('active', state.showForms);
  btnToggleForms.setAttribute('aria-pressed', String(state.showForms));

  btnToggleLines.classList.toggle('active', state.showLines);
  btnToggleLines.setAttribute('aria-pressed', String(state.showLines));

  btnToggleLabels.classList.toggle('active', state.showLabels);
  btnToggleLabels.setAttribute('aria-pressed', String(state.showLabels));

  toggleGridInput.checked = state.showGrid;
  compassOffsetSlider.value = String(state.compassOffsetDeg);
  compassOffsetValue.textContent = `${state.compassOffsetDeg > 0 ? '+' : ''}${state.compassOffsetDeg}°`;
}

// Welcome Overlay Actions
document.getElementById('btn-start-live').addEventListener('click', async () => {
  welcomeOverlay.classList.add('hidden');
  requestGPS(false);
  const res = await camera.enableCompass();
  if (!res.ok) {
    showToast(res.reason, 4500);
  } else {
    showToast('Point your phone up at the sky! Tap any star for details.', 3600);
  }
});

document.getElementById('btn-start-manual').addEventListener('click', () => {
  welcomeOverlay.classList.add('hidden');
  requestGPS(true);
  showToast('Drag to explore the sky · Pinch to zoom · Tap any star.', 3400);
});

// Bottom Dock Toggles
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
  if (state.arMode) {
    disableARCamera();
  } else {
    enableARCamera();
  }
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
function openSettings() {
  updateLocationHUD();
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

document.getElementById('btn-use-gps').addEventListener('click', () => {
  requestGPS(false);
});

document.querySelectorAll('#city-chips .chip-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    state.location = {
      lat: parseFloat(btn.dataset.lat),
      lon: parseFloat(btn.dataset.lon),
      label: btn.dataset.name
    };
    savePrefs();
    refreshSkyData();
    showToast(`Sky set to ${btn.dataset.name}.`);
  });
});

compassOffsetSlider.addEventListener('input', () => {
  const val = parseInt(compassOffsetSlider.value, 10) || 0;
  state.compassOffsetDeg = val;
  camera.compassOffsetDeg = val;
  compassOffsetValue.textContent = `${val > 0 ? '+' : ''}${val}°`;
  savePrefs();
});

toggleGridInput.addEventListener('change', () => {
  state.showGrid = toggleGridInput.checked;
  savePrefs();
});

// Escape key closes modals / sheet on desktop
window.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    closeSearchModal();
    closeSettings();
    closeInfoSheet();
  }
});

// Handle Viewport Resize / Phone Orientation Flip
window.addEventListener('resize', () => renderer.resize());

// ============================================================================
// Main 60 FPS Render Loop & Periodic Sky Refresh
// ============================================================================

syncControlUI();
refreshSkyData();

// Update sky coordinates every 3 seconds to track Earth's rotation live
setInterval(refreshSkyData, 3000);

let lastHudUpdate = 0;
function animate(timeMs) {
  camera.update();
  renderer.render(state, timeMs);

  // Update live heading telemetry ~12x/sec to keep DOM work minimal
  if (timeMs - lastHudUpdate > 80) {
    lastHudUpdate = timeMs;
    const look = camera.getLookAltAz();
    const azInt = Math.round(look.az) % 360;
    const altInt = Math.round(look.alt);
    hudHeading.textContent = `${String(azInt).padStart(3, '0')}° ${azToCompass(azInt)} · ${altInt >= 0 ? '+' : ''}${altInt}°`;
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
