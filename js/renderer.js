/**
 * High-DPI Celestial Sky Canvas Renderer
 * Renders:
 * - Authentic night sky gradient (or transparent AR camera mode)
 * - Real J2000 Milky Way galactic plane glow & faint field stars
 * - Horizon line, cardinal compass labels, optional sky grid
 * - Celestial-anchored constellation mythological silhouettes ("forms")
 * - Constellation stick-figure lines & names
 * - Twinkling B-V spectral stars with magnitude-scaled halos & diffraction spikes
 * - Sun, live-phase Moon, and 7 planets (including ringed Saturn)
 * - Selection reticle & Search Guide directional arrow
 */

import {
  raDecToAltAz,
  altAzToENU,
  bvToColor,
  angularSeparation,
  azToCompass,
  DEG2RAD
} from './astronomy.js';
import { STARS, STAR_MAP } from './data/stars.js';
import { CONSTELLATIONS } from './data/constellations.js';
import { MILKY_WAY_NODES, FIELD_STARS } from './data/background-stars.js';

const COMPASS_LABELS = [
  { az: 0, label: 'N', major: true },
  { az: 45, label: 'NE', major: false },
  { az: 90, label: 'E', major: true },
  { az: 135, label: 'SE', major: false },
  { az: 180, label: 'S', major: true },
  { az: 225, label: 'SW', major: false },
  { az: 270, label: 'W', major: true },
  { az: 315, label: 'NW', major: false }
];

export class SkyRenderer {
  constructor(canvas, camera) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: true });
    this.camera = camera;

    this.width = 0;
    this.height = 0;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    // Pre-computed star colors
    this.starColors = new Map();
    for (const s of STARS) {
      this.starColors.set(s.id, bvToColor(s.bv));
    }
    this.fieldColors = FIELD_STARS.map(s => bvToColor(s.bv));

    // Cached current horizontal coordinates (updated whenever time/location updates)
    this.starCoords = new Map(); // id -> { alt, az, enu }
    this.bodyCoords = new Map(); // id -> { alt, az, enu, body }
    this.conCoords = new Map();  // id -> { alt, az, enu, formsENU }
    this.milkyWayENU = [];
    this.fieldENU = [];

    // Cached projected clickable targets from latest frame
    this.hitTargets = [];

    this.resize();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(1, rect.width);
    this.height = Math.max(1, rect.height);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
  }

  /** Recompute ENU world vectors for all stars, constellations, Milky Way & planets */
  updateSkyPositions(latDeg, lstDeg, solarSystemBodies) {
    // 1. Bright catalog stars
    for (const s of STARS) {
      const { alt, az } = raDecToAltAz(s.ra, s.dec, latDeg, lstDeg);
      const enu = altAzToENU(alt, az);
      this.starCoords.set(s.id, { alt, az, enu });
    }

    // 2. Solar System bodies
    this.bodyCoords.clear();
    for (const body of solarSystemBodies) {
      const { alt, az } = raDecToAltAz(body.ra, body.dec, latDeg, lstDeg);
      const enu = altAzToENU(alt, az);
      this.bodyCoords.set(body.id, { alt, az, enu, body });
    }

    // 3. Constellations & their celestial silhouette forms
    for (const c of CONSTELLATIONS) {
      const { alt, az } = raDecToAltAz(c.ra, c.dec, latDeg, lstDeg);
      const enu = altAzToENU(alt, az);
      const formsENU = c.forms.map(f => ({
        closed: f.closed,
        pts: f.pts.map(pt => {
          const hz = raDecToAltAz(pt.ra, pt.dec, latDeg, lstDeg);
          return altAzToENU(hz.alt, hz.az);
        })
      }));
      this.conCoords.set(c.id, { alt, az, enu, formsENU });
    }

    // 4. Milky Way nodes
    this.milkyWayENU = MILKY_WAY_NODES.map(n => {
      const { alt, az } = raDecToAltAz(n.ra, n.dec, latDeg, lstDeg);
      return { enu: altAzToENU(alt, az), alt, intensity: n.intensity, widthDeg: n.widthDeg };
    });

    // 5. Faint field stars
    this.fieldENU = FIELD_STARS.map(s => {
      const { alt, az } = raDecToAltAz(s.ra, s.dec, latDeg, lstDeg);
      return { enu: altAzToENU(alt, az), alt, mag: s.mag, twinklePhase: s.twinklePhase };
    });
  }

  /** Hit-test a tap/click in CSS pixel coordinates */
  hitTest(px, py) {
    let best = null;
    let bestScore = Infinity;

    for (const item of this.hitTargets) {
      const dist = Math.hypot(item.x - px, item.y - py);
      if (dist <= item.radius) {
        // Prefer planets & bright stars over constellation center labels when overlapping
        const priorityBias = item.kind === 'body' ? -6 : item.kind === 'star' ? -2 : 8;
        const score = dist + priorityBias;
        if (score < bestScore) {
          bestScore = score;
          best = item;
        }
      }
    }
    return best;
  }

  /** Main 60 FPS render pass */
  render(state, timeMs) {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const t = timeMs * 0.001;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    ctx.clearRect(0, 0, w, h);

    this.hitTargets = [];

    // 1. Background sky (or transparent vignette in AR camera mode)
    if (state.arMode) {
      this._drawARVignette(ctx, w, h);
    } else {
      this._drawNightSkyBackdrop(ctx, w, h, Boolean(state.oledBlack));
      this._drawMilkyWay(ctx, w, h);
    }

    // 2. Subtle Horizon & Azimuth Grid
    if (state.showGrid) {
      this._drawSkyGrid(ctx, w, h, state.arMode);
    }
    this._drawHorizon(ctx, w, h, state.arMode);

    // 3. Faint background field stars (skip when AR is active to keep camera crisp)
    if (!state.arMode) {
      this._drawFieldStars(ctx, w, h, t);
    }

    // Determine highlighted constellation (if user selected a constellation or a star belonging to one)
    const activeConId =
      state.selected?.kind === 'constellation'
        ? state.selected.data.id
        : state.selected?.kind === 'star'
          ? state.selected.data.con
          : state.guideTarget?.kind === 'constellation'
            ? state.guideTarget.data.id
            : null;

    // 4. Constellation Artistic Silhouettes ("Forms")
    if (state.showForms) {
      this._drawConstellationForms(ctx, w, h, activeConId, state.arMode);
    }

    // 5. Constellation Stick-Figure Lines
    if (state.showLines) {
      this._drawConstellationLines(ctx, w, h, activeConId);
    }

    // 6. Constellation Labels
    if (state.showLabels) {
      this._drawConstellationLabels(ctx, w, h, activeConId);
    }

    // 7. Bright Catalog Stars + Labels
    this._drawBrightStars(ctx, w, h, t, state);

    // 8. Solar System Bodies (Sun, Moon, Planets)
    this._drawSolarSystem(ctx, w, h, state);

    // 8b. Live Overhead Space Stations & Active Meteor Shower Radiant
    this._drawLiveSkyOverlays(ctx, w, h, state, t);

    // 9. Active Selection Reticle
    if (state.selected) {
      this._drawSelectionReticle(ctx, w, h, state.selected, t);
    }

    // 10. Search Guide Arrow / Lock Ring
    if (state.guideTarget) {
      this._drawGuideOverlay(ctx, w, h, state.guideTarget, t);
    }

    ctx.restore();
  }

  _drawNightSkyBackdrop(ctx, w, h, oledBlack = false) {
    if (oledBlack) {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, w, h);
      return;
    }
    // Deep ink-navy sky gradient tilted subtly by look altitude
    const look = this.camera.getLookAltAz();
    const horizonShift = Math.max(-0.5, Math.min(0.6, look.alt / 90));
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#03060f');
    grad.addColorStop(Math.max(0.15, Math.min(0.85, 0.52 + horizonShift * 0.45)), '#071022');
    grad.addColorStop(1, '#0d1b31');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle dark earth silhouette below the 0° horizon
    const pts = [];
    for (let az = 0; az <= 360; az += 5) {
      const p = this.camera.project(altAzToENU(0, az), w, h);
      if (p.zfwd > 0.05) pts.push(p);
    }
    // Check if nadir (straight down) is in view or horizon cuts across screen
    if (pts.length >= 2) {
      // Draw subtle atmospheric glow along horizon band
      ctx.save();
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const prev = pts[i - 1];
        const curr = pts[i];
        if (i === 0 || Math.hypot(curr.x - prev.x, curr.y - prev.y) > w * 0.7) {
          ctx.moveTo(curr.x, curr.y);
        } else {
          ctx.lineTo(curr.x, curr.y);
        }
      }
      ctx.strokeStyle = 'rgba(130, 172, 224, 0.14)';
      ctx.lineWidth = 22;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawARVignette(ctx, w, h) {
    // Gentle dark contrast wash + edge vignette so stars remain super legible over camera feed
    ctx.fillStyle = 'rgba(4, 8, 18, 0.28)';
    ctx.fillRect(0, 0, w, h);

    const grad = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.25, w / 2, h / 2, Math.max(w, h) * 0.75);
    grad.addColorStop(0, 'rgba(4, 8, 18, 0)');
    grad.addColorStop(1, 'rgba(4, 8, 18, 0.52)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  _drawMilkyWay(ctx, w, h) {
    const focal = Math.min(w, h) / (2 * Math.tan((this.camera.fov * DEG2RAD) / 2));
    ctx.save();
    for (const node of this.milkyWayENU) {
      const p = this.camera.project(node.enu, w, h);
      if (!p.visible || p.zfwd <= 0.15) continue;
      const r = (node.widthDeg * DEG2RAD * focal) / p.zfwd;
      if (r < 6 || r > Math.max(w, h) * 1.4) continue;

      const horizonFade = node.alt < -4 ? 0.2 : node.alt < 8 ? 0.2 + 0.8 * ((node.alt + 4) / 12) : 1;
      const alpha = 0.042 * node.intensity * horizonFade;

      const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
      grad.addColorStop(0, `rgba(170, 198, 232, ${alpha.toFixed(4)})`);
      grad.addColorStop(0.55, `rgba(130, 165, 210, ${(alpha * 0.45).toFixed(4)})`);
      grad.addColorStop(1, 'rgba(130, 165, 210, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawSkyGrid(ctx, w, h, arMode) {
    ctx.save();
    ctx.strokeStyle = arMode ? 'rgba(190, 215, 245, 0.14)' : 'rgba(140, 175, 215, 0.10)';
    ctx.lineWidth = 1;

    // Altitude circles every 30°
    for (const alt of [30, 60]) {
      ctx.beginPath();
      let started = false;
      for (let az = 0; az <= 360; az += 6) {
        const p = this.camera.project(altAzToENU(alt, az), w, h);
        if (p.zfwd > 0.1) {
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
    }

    // Azimuth meridians every 45°
    for (let az = 0; az < 360; az += 45) {
      ctx.beginPath();
      let started = false;
      for (let alt = 0; alt <= 90; alt += 6) {
        const p = this.camera.project(altAzToENU(alt, az), w, h);
        if (p.zfwd > 0.1) {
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
    }

    // Zenith marker
    const zp = this.camera.project([0, 0, 1], w, h);
    if (zp.visible) {
      ctx.strokeStyle = 'rgba(56, 152, 255, 0.55)';
      ctx.beginPath();
      ctx.moveTo(zp.x - 6, zp.y);
      ctx.lineTo(zp.x + 6, zp.y);
      ctx.moveTo(zp.x, zp.y - 6);
      ctx.lineTo(zp.x, zp.y + 6);
      ctx.stroke();
      ctx.fillStyle = 'rgba(124, 196, 255, 0.8)';
      ctx.font = '600 9.5px "IBM Plex Mono", ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('ZENITH +90°', zp.x, zp.y - 10);
    }
    ctx.restore();
  }

  _drawHorizon(ctx, w, h, arMode) {
    ctx.save();
    ctx.beginPath();
    let started = false;
    let prev = null;
    for (let az = 0; az <= 360; az += 3) {
      const p = this.camera.project(altAzToENU(0, az), w, h);
      if (p.zfwd > 0.08) {
        if (!started || (prev && Math.hypot(p.x - prev.x, p.y - prev.y) > w * 0.6)) {
          ctx.moveTo(p.x, p.y);
          started = true;
        } else {
          ctx.lineTo(p.x, p.y);
        }
        prev = p;
      } else {
        started = false;
        prev = null;
      }
    }
    ctx.strokeStyle = arMode ? 'rgba(56, 152, 255, 0.55)' : 'rgba(130, 178, 232, 0.30)';
    ctx.lineWidth = 1.25;
    ctx.setLineDash([4, 6]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Compass ticks & cardinal letters along the horizon
    for (let az = 0; az < 360; az += 15) {
      const p0 = this.camera.project(altAzToENU(0, az), w, h);
      const p1 = this.camera.project(altAzToENU(1.3, az), w, h);
      if (p0.visible && p1.visible) {
        ctx.strokeStyle = az === 0 ? 'rgba(252, 61, 33, 0.85)' : az % 90 === 0 ? 'rgba(56, 152, 255, 0.78)' : 'rgba(148, 184, 228, 0.36)';
        ctx.lineWidth = az % 90 === 0 ? 1.6 : 1;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
    }

    for (const c of COMPASS_LABELS) {
      const p = this.camera.project(altAzToENU(2.8, c.az), w, h);
      if (!p.visible) continue;
      ctx.font = c.major
        ? '700 12px "Orbitron", system-ui, sans-serif'
        : '500 9.5px "IBM Plex Mono", ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = c.label === 'N'
        ? '#fc3d21'
        : c.major
          ? 'rgba(240, 246, 255, 0.90)'
          : 'rgba(160, 194, 234, 0.58)';
      ctx.fillText(c.label, p.x, p.y);
    }

    ctx.restore();
  }

  _drawFieldStars(ctx, w, h, t) {
    ctx.save();
    for (let i = 0; i < this.fieldENU.length; i++) {
      const f = this.fieldENU[i];
      if (f.alt < -2) continue;
      const p = this.camera.project(f.enu, w, h);
      if (!p.visible) continue;

      const horizonFade = f.alt < 5 ? Math.max(0.15, (f.alt + 2) / 7) : 1;
      const twinkle = 0.78 + 0.22 * Math.sin(t * 2.1 + f.twinklePhase);
      const r = Math.max(0.55, (6.3 - f.mag) * 0.42);

      ctx.globalAlpha = Math.max(0.12, (6.4 - f.mag) * 0.24 * horizonFade * twinkle);
      ctx.fillStyle = this.fieldColors[i];
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /** Draw smooth organic spline shapes ("forms") anchored directly to celestial star coordinates */
  _drawConstellationForms(ctx, w, h, activeConId, arMode) {
    ctx.save();
    for (const c of CONSTELLATIONS) {
      const cc = this.conCoords.get(c.id);
      if (!cc) continue;
      const isHighlighted = c.id === activeConId;
      const belowHorizon = cc.alt < -8;

      for (const form of cc.formsENU) {
        const pts = [];
        let allBehind = true;
        let anyInvalid = false;

        for (const enu of form.pts) {
          const p = this.camera.project(enu, w, h);
          if (p.zfwd <= 0.14) {
            anyInvalid = true;
            break;
          }
          if (p.visible) allBehind = false;
          pts.push(p);
        }

        if (anyInvalid || allBehind || pts.length < 3) continue;

        // Smooth closed or open quadratic Bezier spline through midpoints
        ctx.beginPath();
        if (form.closed) {
          const last = pts[pts.length - 1];
          const first = pts[0];
          ctx.moveTo((last.x + first.x) * 0.5, (last.y + first.y) * 0.5);
          for (let i = 0; i < pts.length; i++) {
            const curr = pts[i];
            const next = pts[(i + 1) % pts.length];
            ctx.quadraticCurveTo(curr.x, curr.y, (curr.x + next.x) * 0.5, (curr.y + next.y) * 0.5);
          }
          ctx.closePath();

          const fillAlpha = isHighlighted
            ? (arMode ? 0.20 : 0.14)
            : belowHorizon
              ? 0.025
              : (arMode ? 0.09 : 0.055);
          ctx.fillStyle = isHighlighted
            ? `rgba(56, 152, 255, ${fillAlpha})`
            : `rgba(130, 178, 232, ${fillAlpha})`;
          ctx.fill();
        } else {
          ctx.moveTo(pts[0].x, pts[0].y);
          for (let i = 1; i < pts.length - 1; i++) {
            const xc = (pts[i].x + pts[i + 1].x) * 0.5;
            const yc = (pts[i].y + pts[i + 1].y) * 0.5;
            ctx.quadraticCurveTo(pts[i].x, pts[i].y, xc, yc);
          }
          ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
        }

        const strokeAlpha = isHighlighted
          ? 0.68
          : belowHorizon
            ? 0.10
            : (arMode ? 0.34 : 0.24);
        ctx.strokeStyle = isHighlighted
          ? `rgba(78, 168, 255, ${strokeAlpha})`
          : `rgba(148, 190, 236, ${strokeAlpha})`;
        ctx.lineWidth = isHighlighted ? 1.6 : 1.1;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  _drawConstellationLines(ctx, w, h, activeConId) {
    ctx.save();
    ctx.lineCap = 'round';
    for (const c of CONSTELLATIONS) {
      const isHighlighted = c.id === activeConId;
      const cc = this.conCoords.get(c.id);
      const dim = cc && cc.alt < -4 ? 0.45 : 1;

      ctx.strokeStyle = isHighlighted
        ? `rgba(78, 168, 255, ${(0.88 * dim).toFixed(2)})`
        : `rgba(148, 190, 238, ${(0.34 * dim).toFixed(2)})`;
      ctx.lineWidth = isHighlighted ? 1.7 : 1.05;

      ctx.beginPath();
      for (const [idA, idB] of c.lines) {
        const a = this.starCoords.get(idA);
        const b = this.starCoords.get(idB);
        if (!a || !b) continue;
        const pA = this.camera.project(a.enu, w, h);
        const pB = this.camera.project(b.enu, w, h);
        if (pA.zfwd <= 0.12 || pB.zfwd <= 0.12) continue;
        if (!pA.visible && !pB.visible) continue;
        ctx.moveTo(pA.x, pA.y);
        ctx.lineTo(pB.x, pB.y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawConstellationLabels(ctx, w, h, activeConId) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (const c of CONSTELLATIONS) {
      const cc = this.conCoords.get(c.id);
      if (!cc) continue;
      const p = this.camera.project(cc.enu, w, h);
      if (!p.visible || p.zfwd <= 0.15) continue;

      const isHighlighted = c.id === activeConId;
      const alpha = cc.alt < -2 ? 0.32 : isHighlighted ? 0.98 : 0.70;

      ctx.font = isHighlighted
        ? '700 11px "Orbitron", system-ui, sans-serif'
        : '600 10px "Orbitron", system-ui, sans-serif';
      ctx.fillStyle = isHighlighted
        ? `rgba(126, 200, 255, ${alpha})`
        : `rgba(176, 208, 244, ${alpha})`;
      ctx.letterSpacing = '1.8px';
      ctx.fillText(c.name.toUpperCase(), p.x, p.y);

      // Show English "form" title beneath constellation name when zoomed in or highlighted
      if (isHighlighted || this.camera.fov < 68) {
        ctx.font = '500 9.5px "IBM Plex Mono", ui-monospace, monospace';
        ctx.fillStyle = isHighlighted
          ? `rgba(156, 212, 255, ${(alpha * 0.85).toFixed(2)})`
          : `rgba(150, 184, 224, ${(alpha * 0.65).toFixed(2)})`;
        ctx.fillText(c.english.toUpperCase(), p.x, p.y + 13);
      }

      // Register constellation label as clickable target
      this.hitTargets.push({
        kind: 'constellation',
        id: c.id,
        data: c,
        x: p.x,
        y: p.y,
        radius: 34
      });
    }
    ctx.restore();
  }

  _drawBrightStars(ctx, w, h, t, state) {
    ctx.save();
    // Show more star names as user zooms in
    const labelMagCutoff = this.camera.fov < 38 ? 3.8 : this.camera.fov < 54 ? 2.85 : 2.15;

    for (let i = 0; i < STARS.length; i++) {
      const s = STARS[i];
      const sc = this.starCoords.get(s.id);
      if (!sc) continue;
      const p = this.camera.project(sc.enu, w, h);
      if (!p.visible || p.zfwd <= 0.1) continue;

      const color = this.starColors.get(s.id);
      const belowHorizon = sc.alt < 0;
      const horizonDim = belowHorizon ? 0.34 : sc.alt < 6 ? 0.6 + 0.4 * (sc.alt / 6) : 1;

      // Subtle atmospheric scintillation
      const twinkleAmp = sc.alt < 20 ? 0.12 : 0.05;
      const twinkle = 1 - twinkleAmp + twinkleAmp * Math.sin(t * (2.6 + (i % 5) * 0.4) + i * 1.7);

      // Apparent magnitude -> crisp star core radius
      const magClamped = Math.max(-1.5, Math.min(5.0, s.mag));
      const coreR = Math.max(1.3, (4.7 - magClamped) * 0.82) * (state.arMode ? 1.15 : 1);
      const haloR = coreR * (s.mag < 1.2 ? 4.4 : 3.0);

      ctx.globalAlpha = horizonDim * twinkle;

      // Soft airy-disc radial halo
      const halo = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, haloR);
      halo.addColorStop(0, color);
      halo.addColorStop(0.35, color.replace('rgb(', 'rgba(').replace(')', ', 0.42)'));
      halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(p.x, p.y, haloR, 0, Math.PI * 2);
      ctx.fill();

      // Bright core
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, coreR * 0.62, 0, Math.PI * 2);
      ctx.fill();

      // Delicate 4-point diffraction spikes on 1st-magnitude jewels
      if (s.mag < 0.85 && !belowHorizon) {
        const spikeLen = coreR * 3.8;
        ctx.strokeStyle = color.replace('rgb(', 'rgba(').replace(')', ', 0.55)');
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(p.x - spikeLen, p.y);
        ctx.lineTo(p.x + spikeLen, p.y);
        ctx.moveTo(p.x, p.y - spikeLen);
        ctx.lineTo(p.x, p.y + spikeLen);
        ctx.stroke();
      }

      // Star name label
      const isSelected = state.selected?.kind === 'star' && state.selected.data.id === s.id;
      const isGuided = state.guideTarget?.kind === 'star' && state.guideTarget.data.id === s.id;
      if (state.showLabels && (s.mag <= labelMagCutoff || isSelected || isGuided)) {
        ctx.globalAlpha = belowHorizon ? 0.35 : isSelected ? 1 : 0.86;
        ctx.font = s.mag < 1.0 || isSelected
          ? '600 11px "IBM Plex Sans", system-ui, sans-serif'
          : '400 10px "IBM Plex Sans", system-ui, sans-serif';
        ctx.fillStyle = isSelected ? '#7cc4ff' : '#e8eef8';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(s.name, p.x + coreR + 6, p.y - 1);
      }

      // Clickable hit target (generous 28px touch radius on iPhone!)
      this.hitTargets.push({
        kind: 'star',
        id: s.id,
        data: s,
        x: p.x,
        y: p.y,
        radius: Math.max(24, coreR + 18)
      });
    }
    ctx.restore();
  }

  _drawSolarSystem(ctx, w, h, state) {
    ctx.save();
    for (const [id, entry] of this.bodyCoords.entries()) {
      const { body, enu, alt } = entry;
      const p = this.camera.project(enu, w, h);
      if (!p.visible || p.zfwd <= 0.1) continue;

      const alpha = alt < 0 ? 0.38 : 1;
      ctx.globalAlpha = alpha;

      if (body.type === 'sun') {
        const r = 13;
        const grad = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, r * 3.2);
        grad.addColorStop(0, '#fffdf2');
        grad.addColorStop(0.3, 'rgba(255, 224, 130, 0.85)');
        grad.addColorStop(0.65, 'rgba(255, 185, 85, 0.25)');
        grad.addColorStop(1, 'rgba(255, 185, 85, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r * 3.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#fff9df';
        ctx.beginPath();
        ctx.arc(p.x, p.y, r * 0.72, 0, Math.PI * 2);
        ctx.fill();
      } else if (body.type === 'moon') {
        const r = 11.5;
        // Soft lunar glow
        const glow = ctx.createRadialGradient(p.x, p.y, r * 0.4, p.x, p.y, r * 2.8);
        glow.addColorStop(0, 'rgba(232, 238, 250, 0.35)');
        glow.addColorStop(1, 'rgba(232, 238, 250, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r * 2.8, 0, Math.PI * 2);
        ctx.fill();

        // Dark lunar limb
        ctx.fillStyle = '#1b2232';
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();

        // Illuminated lunar phase using live elongation angle
        const phaseRad = (body.phaseAngle * Math.PI) / 180;
        ctx.save();
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.clip();
        ctx.fillStyle = '#eef2fa';
        // Draw right or left lit half based on waxing (0..180) vs waning (180..360)
        const waxing = body.phaseAngle <= 180;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, waxing ? -Math.PI / 2 : Math.PI / 2, waxing ? Math.PI / 2 : (3 * Math.PI) / 2);
        const termX = Math.cos(phaseRad) * r;
        ctx.ellipse(p.x, p.y, Math.abs(termX), r, 0, waxing ? Math.PI / 2 : -Math.PI / 2, waxing ? -Math.PI / 2 : Math.PI / 2, waxing ? termX < 0 : termX > 0);
        ctx.fill();
        ctx.restore();

        ctx.strokeStyle = 'rgba(232, 238, 250, 0.65)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        // Planet
        const r = body.id === 'jupiter' || body.id === 'venus' ? 5.2 : body.id === 'saturn' || body.id === 'mars' ? 4.4 : 3.5;

        // Subtle planetary halo
        const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 3.2);
        glow.addColorStop(0, body.color);
        glow.addColorStop(0.45, 'rgba(255, 240, 210, 0.25)');
        glow.addColorStop(1, 'rgba(255, 240, 210, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r * 3.2, 0, Math.PI * 2);
        ctx.fill();

        // Saturn's iconic ring
        if (body.id === 'saturn') {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(-0.36);
          ctx.strokeStyle = 'rgba(235, 215, 167, 0.85)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.ellipse(0, 0, r * 2.35, r * 0.72, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Planetary disc
        ctx.fillStyle = body.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();

        // Subtle orbital indicator circle so planets are immediately distinguishable from stars
        ctx.strokeStyle = 'rgba(56, 152, 255, 0.65)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r + 4.5, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (state.showLabels) {
        const offset = body.type === 'moon' || body.type === 'sun' ? 18 : 13;
        ctx.font = '600 10.5px "Orbitron", system-ui, sans-serif';
        ctx.fillStyle = '#82c8ff';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(body.name.toUpperCase(), p.x + offset, p.y);
      }

      this.hitTargets.push({
        kind: 'body',
        id,
        data: body,
        x: p.x,
        y: p.y,
        radius: 32
      });
    }
    ctx.restore();
  }

  /** Render live overhead space stations (ISS/Tiangong/Hubble) and active guided meteor radiants in Live Sky */
  _drawLiveSkyOverlays(ctx, w, h, state, t) {
    // 1. Live Overhead Space Stations (above horizon OR actively guided)
    const sats = state.liveSatellites || [];
    for (const s of sats) {
      const isGuided = state.guideTarget?.kind === 'satellite' && state.guideTarget.data.id === s.sat.id;
      if (s.alt < -2 && !isGuided) continue;
      const enu = altAzToENU(s.alt, s.az);
      const p = this.camera.project(enu, w, h);
      if (!p.visible || p.zfwd <= 0.08) continue;

      ctx.save();
      const pulse = 7 + 2.5 * Math.sin(t * 4.5);
      ctx.strokeStyle = s.sat.color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(p.x, p.y, pulse, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
      ctx.fill();

      if (state.showLabels || isGuided) {
        ctx.font = '600 10px "IBM Plex Mono", ui-monospace, monospace';
        ctx.fillStyle = s.sat.color;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        const altSign = s.alt >= 0 ? '+' : '';
        ctx.fillText(`${s.sat.shortName.toUpperCase()} · ${altSign}${Math.round(s.alt)}°`, p.x + 12, p.y);
      }
      ctx.restore();
    }

    // 2. Active Guided Meteor Shower Radiant Burst Reticle
    if (state.guideTarget?.kind === 'radiant') {
      const rData = state.guideTarget.data;
      if (typeof rData.alt === 'number' && typeof rData.az === 'number') {
        const p = this.camera.project(altAzToENU(rData.alt, rData.az), w, h);
        if (p.visible && p.zfwd > 0.08) {
          ctx.save();
          ctx.strokeStyle = 'rgba(56, 232, 168, 0.85)';
          ctx.lineWidth = 1.4;
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2 + t * 0.25;
            const r0 = 7 + 2 * Math.sin(t * 3);
            const r1 = 20 + 4 * Math.sin(t * 3 + i);
            ctx.beginPath();
            ctx.moveTo(p.x + Math.cos(a) * r0, p.y + Math.sin(a) * r0);
            ctx.lineTo(p.x + Math.cos(a) * r1, p.y + Math.sin(a) * r1);
            ctx.stroke();
          }
          ctx.font = '700 10px "Orbitron", system-ui, sans-serif';
          ctx.fillStyle = '#5ef0b8';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          const radiantLabel = /radiant/i.test(rData.name)
            ? rData.name.toUpperCase()
            : `${rData.name.toUpperCase()} RADIANT`;
          ctx.fillText(radiantLabel, p.x, p.y + 24);
          ctx.restore();
        }
      }
    }
  }

  _getTargetENU(target) {
    if (!target) return null;
    if (target.kind === 'star') return this.starCoords.get(target.data.id);
    if (target.kind === 'body') return this.bodyCoords.get(target.data.id);
    if (target.kind === 'constellation') return this.conCoords.get(target.data.id);
    if (target.kind === 'satellite' || target.kind === 'radiant') {
      const d = target.data;
      if (typeof d.alt === 'number' && typeof d.az === 'number') {
        return { alt: d.alt, az: d.az, enu: altAzToENU(d.alt, d.az) };
      }
    }
    return null;
  }

  _drawSelectionReticle(ctx, w, h, selected, t) {
    const entry = this._getTargetENU(selected);
    if (!entry) return;
    const p = this.camera.project(entry.enu, w, h);
    if (!p.visible || p.zfwd <= 0.1) return;

    const pulse = 1 + 0.08 * Math.sin(t * 3.6);
    const r = (selected.kind === 'constellation' ? 28 : 18) * pulse;

    ctx.save();
    ctx.strokeStyle = 'rgba(56, 152, 255, 0.95)';
    ctx.lineWidth = 1.5;

    // 4 crisp NASA aerospace reticle brackets around target
    const seg = Math.PI / 5;
    for (let k = 0; k < 4; k++) {
      const a0 = k * (Math.PI / 2) + Math.PI / 4 - seg / 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, a0, a0 + seg);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawGuideOverlay(ctx, w, h, guideTarget, t) {
    const entry = this._getTargetENU(guideTarget);
    if (!entry) return;

    const sepDeg = angularSeparation(this.camera.basis.forward, entry.enu);
    const p = this.camera.project(entry.enu, w, h);
    const inView = p.zfwd > 0.1 && p.x > 40 && p.x < w - 40 && p.y > 70 && p.y < h - 100;

    ctx.save();

    if (inView && sepDeg < 18) {
      // Target is right in front of the user — draw a crisp pulsing NASA Vermilion target lock
      const r = 24 + 3 * Math.sin(t * 4.5);
      ctx.strokeStyle = '#fc3d21';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(252, 61, 33, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r + 8, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();
      return;
    }

    // Target is off-center or behind camera: compute exact 2D screen direction from camera-space (xc, yc)
    const dirX = p.xc;
    const dirY = -p.yc; // canvas Y points down
    const len = Math.hypot(dirX, dirY) || 1;
    const ux = dirX / len;
    const uy = dirY / len;
    const angle = Math.atan2(uy, ux);

    // Position guide badge neatly on an inner ring so it never hits iPhone notches or bottom bar
    const rx = Math.min(w * 0.40, 175);
    const ry = Math.min(h * 0.34, 230);
    const gx = w * 0.5 + ux * rx;
    const gy = h * 0.5 + uy * ry;

    // Subtle guide tether from center toward arrow
    ctx.strokeStyle = 'rgba(252, 61, 33, 0.34)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([3, 6]);
    ctx.beginPath();
    ctx.moveTo(w * 0.5 + ux * 28, h * 0.5 + uy * 28);
    ctx.lineTo(gx - ux * 22, gy - uy * 22);
    ctx.stroke();
    ctx.setLineDash([]);

    // Rotating directional chevron
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(angle);
    ctx.fillStyle = '#fc3d21';
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(-8, -9);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-8, 9);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Label pill next to chevron
    const labelName = guideTarget.data.name.toUpperCase();
    const statusText = entry.alt < 0
      ? `${Math.round(sepDeg)}° · BELOW HORIZON`
      : `${Math.round(sepDeg)}° · ${azToCompass(entry.az)}`;

    ctx.font = '700 10.5px "Orbitron", system-ui, sans-serif';
    const textW = Math.max(ctx.measureText(labelName).width, ctx.measureText(statusText).width) + 26;
    const pillH = 38;
    const lx = Math.max(14 + textW / 2, Math.min(w - 14 - textW / 2, gx - ux * 36));
    const ly = Math.max(76 + pillH / 2, Math.min(h - 110 - pillH / 2, gy - uy * 36));

    ctx.fillStyle = 'rgba(7, 13, 25, 0.90)';
    ctx.strokeStyle = 'rgba(252, 61, 33, 0.52)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(lx - textW / 2, ly - pillH / 2, textW, pillH, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f4f7fc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labelName, lx, ly - 7);

    ctx.font = '500 9.5px "IBM Plex Mono", ui-monospace, monospace';
    ctx.fillStyle = '#7cc4ff';
    ctx.fillText(statusText, lx, ly + 8);

    ctx.restore();
  }
}
