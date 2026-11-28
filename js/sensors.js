/**
 * Sky Camera & iPhone Orientation Sensor Engine
 * - Full 3D rotation matrix & quaternion slerp smoothing (no gimbal lock at zenith)
 * - Native iOS Safari DeviceOrientationEvent.requestPermission() + webkitCompassHeading alignment
 * - Android Chrome deviceorientationabsolute support
 * - Smooth touch drag, mouse drag, pinch-to-zoom, wheel zoom, and animated slew-to-target
 */

import { DEG2RAD, RAD2DEG, norm360, norm180, enuToAltAz } from './astronomy.js';

// ============================================================================
// Minimal 3x3 Matrix & Quaternion Math
// ============================================================================

function mat3ToQuat(m) {
  // m is 3x3 column-major: [right(0,1,2), up(3,4,5), back(6,7,8)]
  const m00 = m[0], m10 = m[1], m20 = m[2];
  const m01 = m[3], m11 = m[4], m21 = m[5];
  const m02 = m[6], m12 = m[7], m22 = m[8];
  const trace = m00 + m11 + m22;
  let w, x, y, z;
  if (trace > 0) {
    const s = 0.5 / Math.sqrt(trace + 1.0);
    w = 0.25 / s;
    x = (m21 - m12) * s;
    y = (m02 - m20) * s;
    z = (m10 - m01) * s;
  } else if (m00 > m11 && m00 > m22) {
    const s = 2.0 * Math.sqrt(1.0 + m00 - m11 - m22);
    w = (m21 - m12) / s;
    x = 0.25 * s;
    y = (m01 + m10) / s;
    z = (m02 + m20) / s;
  } else if (m11 > m22) {
    const s = 2.0 * Math.sqrt(1.0 + m11 - m00 - m22);
    w = (m02 - m20) / s;
    x = (m01 + m10) / s;
    y = 0.25 * s;
    z = (m12 + m21) / s;
  } else {
    const s = 2.0 * Math.sqrt(1.0 + m22 - m00 - m11);
    w = (m10 - m01) / s;
    x = (m02 + m20) / s;
    y = (m12 + m21) / s;
    z = 0.25 * s;
  }
  const len = Math.hypot(w, x, y, z) || 1;
  return [x / len, y / len, z / len, w / len];
}

function quatToBasis(q) {
  const [x, y, z, w] = q;
  const xx = x * x, yy = y * y, zz = z * z;
  const xy = x * y, xz = x * z, yz = y * z;
  const wx = w * x, wy = w * y, wz = w * z;

  const right   = [1 - 2 * (yy + zz), 2 * (xy + wz),     2 * (xz - wy)];
  const up      = [2 * (xy - wz),     1 - 2 * (xx + zz), 2 * (yz + wx)];
  const back    = [2 * (xz + wy),     2 * (yz - wx),     1 - 2 * (xx + yy)];
  const forward = [-back[0], -back[1], -back[2]];

  return { right, up, forward, back };
}

function slerpQuat(q1, q2, t) {
  let dot = q1[0] * q2[0] + q1[1] * q2[1] + q1[2] * q2[2] + q1[3] * q2[3];
  let b = q2;
  if (dot < 0) {
    dot = -dot;
    b = [-q2[0], -q2[1], -q2[2], -q2[3]];
  }
  if (dot > 0.9995) {
    const r = [
      q1[0] + t * (b[0] - q1[0]),
      q1[1] + t * (b[1] - q1[1]),
      q1[2] + t * (b[2] - q1[2]),
      q1[3] + t * (b[3] - q1[3])
    ];
    const len = Math.hypot(...r) || 1;
    return r.map(v => v / len);
  }
  const theta0 = Math.acos(Math.min(1, dot));
  const theta = theta0 * t;
  const sinTheta = Math.sin(theta);
  const sinTheta0 = Math.sin(theta0);
  const s0 = Math.cos(theta) - dot * sinTheta / sinTheta0;
  const s1 = sinTheta / sinTheta0;
  return [
    s0 * q1[0] + s1 * b[0],
    s0 * q1[1] + s1 * b[1],
    s0 * q1[2] + s1 * b[2],
    s0 * q1[3] + s1 * b[3]
  ];
}

/** Build W3C intrinsic Z(alpha) * X(beta) * Y(gamma) * Z(-screenAngle) column-major 3x3 matrix */
function buildDeviceBasis(alphaDeg, betaDeg, gammaDeg, screenAngleDeg) {
  const a = alphaDeg * DEG2RAD;
  const b = betaDeg * DEG2RAD;
  const g = gammaDeg * DEG2RAD;
  const s = -screenAngleDeg * DEG2RAD;

  const cA = Math.cos(a), sA = Math.sin(a);
  const cB = Math.cos(b), sB = Math.sin(b);
  const cG = Math.cos(g), sG = Math.sin(g);

  // R = Rz(a) * Rx(b) * Ry(g)
  const r00 = cA * cG - sA * sB * sG;
  const r01 = -sA * cB;
  const r02 = cA * sG + sA * sB * cG;

  const r10 = sA * cG + cA * sB * sG;
  const r11 = cA * cB;
  const r12 = sA * sG - cA * sB * cG;

  const r20 = -cB * sG;
  const r21 = sB;
  const r22 = cB * cG;

  // Post-multiply by Rz(s) for screen orientation
  const cS = Math.cos(s), sS = Math.sin(s);
  const m00 = r00 * cS + r01 * sS;
  const m10 = r10 * cS + r11 * sS;
  const m20 = r20 * cS + r21 * sS;

  const m01 = -r00 * sS + r01 * cS;
  const m11 = -r10 * sS + r11 * cS;
  const m21 = -r20 * sS + r21 * cS;

  const m02 = r02;
  const m12 = r12;
  const m22 = r22;

  return [m00, m10, m20, m01, m11, m21, m02, m12, m22];
}

/** Build manual camera basis from horizontal (az, alt) degrees */
function buildManualBasis(azDeg, altDeg) {
  const az = azDeg * DEG2RAD;
  const alt = altDeg * DEG2RAD;
  const cosAlt = Math.cos(alt), sinAlt = Math.sin(alt);
  const sinAz = Math.sin(az), cosAz = Math.cos(az);

  const forward = [cosAlt * sinAz, cosAlt * cosAz, sinAlt];
  const right   = [cosAz, -sinAz, 0];
  // up = right x forward
  const up = [
    right[1] * forward[2] - right[2] * forward[1],
    right[2] * forward[0] - right[0] * forward[2],
    right[0] * forward[1] - right[1] * forward[0]
  ];
  const back = [-forward[0], -forward[1], -forward[2]];
  return { right, up, forward, back };
}

export class SkyCamera {
  constructor(canvas, onTap, onStateChange) {
    this.canvas = canvas;
    this.onTap = onTap;
    this.onStateChange = onStateChange;

    // Mode: 'manual' | 'compass'
    this.mode = 'manual';
    this.compassSupported = typeof window !== 'undefined' && 'DeviceOrientationEvent' in window;
    this.compassPermissionNeeded =
      this.compassSupported && typeof DeviceOrientationEvent.requestPermission === 'function';
    this.hasSensorData = false;
    this.compassAccuracy = null;

    // Manual view state (starts facing South-Southwest at 35° altitude — great night sky view)
    this.manualAz = 195;
    this.manualAlt = 35;
    this.velAz = 0;
    this.velAlt = 0;

    // Animated slew target (manual mode)
    this.slewTarget = null;

    // Field of view (degrees)
    this.fov = 60;
    this.minFov = 24;
    this.maxFov = 88;

    // Compass calibration offset (degrees, adjustable in settings for MagSafe / declination)
    this.compassOffsetDeg = 0;

    // Sensor quaternion state
    this.targetQuat = null;
    this.smoothQuat = null;
    this.iosAlphaOffset = null;
    this.iosOffsetSamples = 0;
    this.usingAbsoluteEvent = false;

    // Current camera basis in World ENU
    this.basis = buildManualBasis(this.manualAz, this.manualAlt);

    // Touch / pointer gesture tracking
    this.pointers = new Map();
    this.isDragging = false;
    this.dragMoved = false;
    this.pointerDownPos = null;
    this.lastPointerPos = null;
    this.pinchStartDist = null;
    this.pinchStartFov = null;

    this._onOrientation = this._handleOrientation.bind(this);
    this._onOrientationAbs = this._handleOrientationAbsolute.bind(this);

    this._bindCanvasEvents();
  }

  _getScreenAngle() {
    if (window.screen && window.screen.orientation && typeof window.screen.orientation.angle === 'number') {
      return window.screen.orientation.angle;
    }
    if (typeof window.orientation === 'number') {
      return window.orientation;
    }
    return 0;
  }

  /**
   * Request iOS sensor permission (must be called inside a user gesture click/tap handler)
   * and switch to live compass mode.
   */
  async enableCompass() {
    if (!this.compassSupported) {
      return { ok: false, reason: 'Motion sensors are not available on this device. Use touch or mouse drag to explore the sky.' };
    }

    if (typeof DeviceOrientationEvent.requestPermission === 'function') {
      try {
        const res = await DeviceOrientationEvent.requestPermission();
        if (res !== 'granted') {
          return { ok: false, reason: 'Compass & motion permission was denied. Enable Motion & Orientation Access in Safari settings to point at the sky.' };
        }
      } catch (err) {
        return { ok: false, reason: `Could not access iPhone sensors: ${err.message}` };
      }
    }

    this.iosAlphaOffset = null;
    this.iosOffsetSamples = 0;
    this.hasSensorData = false;
    this.usingAbsoluteEvent = false;

    window.addEventListener('deviceorientationabsolute', this._onOrientationAbs, true);
    window.addEventListener('deviceorientation', this._onOrientation, true);

    this.mode = 'compass';
    this.slewTarget = null;
    this.onStateChange?.();

    // Check after 1.6s if device actually emits sensor events (e.g. desktop browsers report DeviceOrientationEvent but never fire values)
    setTimeout(() => {
      if (this.mode === 'compass' && !this.hasSensorData) {
        this.disableCompass();
        this.onStateChange?.({
          toast: 'No compass sensor detected on this device — switched to Touch Explore mode.'
        });
      }
    }, 1600);

    return { ok: true };
  }

  disableCompass() {
    window.removeEventListener('deviceorientationabsolute', this._onOrientationAbs, true);
    window.removeEventListener('deviceorientation', this._onOrientation, true);

    // Preserve exact current view direction when switching back to manual
    if (this.mode === 'compass') {
      const look = this.getLookAltAz();
      this.manualAz = look.az;
      this.manualAlt = Math.max(-85, Math.min(85, look.alt));
    }
    this.mode = 'manual';
    this.velAz = 0;
    this.velAlt = 0;
    this.onStateChange?.();
  }

  _handleOrientationAbsolute(event) {
    if (event.alpha === null || event.beta === null || event.gamma === null) return;
    this.usingAbsoluteEvent = true;
    this._processOrientation(event, true);
  }

  _handleOrientation(event) {
    if (this.usingAbsoluteEvent) return;
    if (event.alpha === null || event.beta === null || event.gamma === null) return;
    this._processOrientation(event, Boolean(event.absolute));
  }

  _processOrientation(event, isAbsolute) {
    this.hasSensorData = true;
    const screenAngle = this._getScreenAngle();
    const { alpha, beta, gamma } = event;

    let alphaEff = alpha;

    // iOS Safari supplies webkitCompassHeading (degrees clockwise from Magnetic North)
    if (typeof event.webkitCompassHeading === 'number' && !Number.isNaN(event.webkitCompassHeading)) {
      this.compassAccuracy = typeof event.webkitCompassAccuracy === 'number' ? event.webkitCompassAccuracy : null;
      const rawMat = buildDeviceBasis(alpha, beta, gamma, screenAngle);
      // Forward vector in raw ENU is -back = (-m02, -m12, -m22)
      const fx = -rawMat[6];
      const fy = -rawMat[7];
      const horizLen = Math.hypot(fx, fy);

      if (horizLen > 0.25) {
        const rawAz = norm360(Math.atan2(fx, fy) * RAD2DEG);
        const targetOffset = norm180(rawAz - event.webkitCompassHeading);
        if (this.iosAlphaOffset === null) {
          this.iosAlphaOffset = targetOffset;
          this.iosOffsetSamples = 1;
        } else {
          // Fast lock on first few readings, gentle drift tracking afterward
          const diff = norm180(targetOffset - this.iosAlphaOffset);
          const gain = this.iosOffsetSamples < 8 ? 0.35 : 0.04;
          this.iosAlphaOffset = norm180(this.iosAlphaOffset + diff * gain);
          this.iosOffsetSamples++;
        }
      }
      if (this.iosAlphaOffset !== null) {
        alphaEff = alpha + this.iosAlphaOffset;
      }
    } else if (!isAbsolute) {
      // Relative-only fallback on non-iOS devices without absolute sensor
      alphaEff = alpha;
    }

    // Apply user manual calibration offset (note: +offset shifts compass heading clockwise -> subtract from alpha)
    alphaEff -= this.compassOffsetDeg;

    const mat = buildDeviceBasis(alphaEff, beta, gamma, screenAngle);
    this.targetQuat = mat3ToQuat(mat);
    if (!this.smoothQuat) {
      this.smoothQuat = this.targetQuat;
    }
  }

  /** Smoothly slew manual camera to look at (az, alt) */
  slewTo(azDeg, altDeg) {
    if (this.mode === 'compass') return; // In live compass mode, guide arrow directs the user
    this.velAz = 0;
    this.velAlt = 0;
    this.slewTarget = {
      az: norm360(azDeg),
      alt: Math.max(-82, Math.min(82, altDeg))
    };
  }

  /** Update camera state each animation frame */
  update() {
    if (this.mode === 'compass' && this.targetQuat && this.smoothQuat) {
      this.smoothQuat = slerpQuat(this.smoothQuat, this.targetQuat, 0.24);
      this.basis = quatToBasis(this.smoothQuat);
      return;
    }

    // Manual mode update
    if (this.slewTarget) {
      const dAz = norm180(this.slewTarget.az - this.manualAz);
      const dAlt = this.slewTarget.alt - this.manualAlt;
      if (Math.abs(dAz) < 0.15 && Math.abs(dAlt) < 0.15) {
        this.manualAz = this.slewTarget.az;
        this.manualAlt = this.slewTarget.alt;
        this.slewTarget = null;
      } else {
        this.manualAz = norm360(this.manualAz + dAz * 0.14);
        this.manualAlt += dAlt * 0.14;
      }
    } else if (!this.isDragging) {
      if (Math.abs(this.velAz) > 0.005 || Math.abs(this.velAlt) > 0.005) {
        this.manualAz = norm360(this.manualAz + this.velAz);
        this.manualAlt = Math.max(-85, Math.min(85, this.manualAlt + this.velAlt));
        this.velAz *= 0.91;
        this.velAlt *= 0.91;
      }
    }

    this.basis = buildManualBasis(this.manualAz, this.manualAlt);
  }

  /** Current look direction in horizontal (alt, az) degrees */
  getLookAltAz() {
    return enuToAltAz(this.basis.forward);
  }

  /**
   * Project a World ENU unit vector onto canvas pixel coordinates (CSS px).
   * Returns { x, y, zfwd, visible, xc, yc }
   */
  project(enuVec, width, height) {
    const { right, up, forward } = this.basis;
    const xc = enuVec[0] * right[0] + enuVec[1] * right[1] + enuVec[2] * right[2];
    const yc = enuVec[0] * up[0] + enuVec[1] * up[1] + enuVec[2] * up[2];
    const zfwd = enuVec[0] * forward[0] + enuVec[1] * forward[1] + enuVec[2] * forward[2];

    const focal = Math.min(width, height) / (2 * Math.tan((this.fov * DEG2RAD) / 2));
    if (zfwd <= 0.04) {
      return { x: -9999, y: -9999, zfwd, visible: false, xc, yc };
    }

    const x = width * 0.5 + (xc / zfwd) * focal;
    const y = height * 0.5 - (yc / zfwd) * focal;
    const margin = 140;
    const visible = x > -margin && x < width + margin && y > -margin && y < height + margin;
    return { x, y, zfwd, visible, xc, yc };
  }

  _bindCanvasEvents() {
    const el = this.canvas;

    el.addEventListener('pointerdown', e => {
      el.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (this.pointers.size === 1) {
        this.isDragging = true;
        this.dragMoved = false;
        this.slewTarget = null;
        this.velAz = 0;
        this.velAlt = 0;
        this.pointerDownPos = { x: e.clientX, y: e.clientY };
        this.lastPointerPos = { x: e.clientX, y: e.clientY };
      } else if (this.pointers.size === 2) {
        this.isDragging = false;
        this.dragMoved = true;
        const pts = [...this.pointers.values()];
        this.pinchStartDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        this.pinchStartFov = this.fov;
      }
    });

    el.addEventListener('pointermove', e => {
      if (!this.pointers.has(e.pointerId)) return;
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (this.pointers.size === 2 && this.pinchStartDist) {
        const pts = [...this.pointers.values()];
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        if (dist > 10) {
          const scale = this.pinchStartDist / dist;
          this.fov = Math.max(this.minFov, Math.min(this.maxFov, this.pinchStartFov * scale));
        }
        return;
      }

      if (this.isDragging && this.lastPointerPos) {
        const dx = e.clientX - this.lastPointerPos.x;
        const dy = e.clientY - this.lastPointerPos.y;

        if (this.pointerDownPos) {
          const totalDist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
          if (totalDist > 8) this.dragMoved = true;
        }

        // Only pan manually when in manual mode (in compass mode, dragging switches gently? No, keep compass locked unless toggled, or allow pinch-zoom!)
        if (this.mode === 'manual') {
          const degPerPx = this.fov / Math.min(el.clientWidth || 400, el.clientHeight || 600);
          const cosAlt = Math.max(0.25, Math.cos(this.manualAlt * DEG2RAD));
          const dAz = -(dx * degPerPx) / cosAlt;
          const dAlt = dy * degPerPx;

          this.manualAz = norm360(this.manualAz + dAz);
          this.manualAlt = Math.max(-85, Math.min(85, this.manualAlt + dAlt));
          this.velAz = dAz * 0.7;
          this.velAlt = dAlt * 0.7;
        }

        this.lastPointerPos = { x: e.clientX, y: e.clientY };
      }
    });

    const handleUp = e => {
      const wasTap = this.pointers.size === 1 && !this.dragMoved && this.pointerDownPos;
      const tapPos = wasTap ? { x: e.clientX, y: e.clientY } : null;

      this.pointers.delete(e.pointerId);
      if (this.pointers.size < 2) {
        this.pinchStartDist = null;
      }
      if (this.pointers.size === 0) {
        this.isDragging = false;
        this.pointerDownPos = null;
        this.lastPointerPos = null;
      }

      if (tapPos) {
        const rect = el.getBoundingClientRect();
        this.onTap?.(tapPos.x - rect.left, tapPos.y - rect.top);
      }
    };

    el.addEventListener('pointerup', handleUp);
    el.addEventListener('pointercancel', handleUp);

    // Mouse wheel zoom for desktop preview
    el.addEventListener('wheel', e => {
      e.preventDefault();
      const delta = e.deltaY > 0 ? 1.07 : 0.93;
      this.fov = Math.max(this.minFov, Math.min(this.maxFov, this.fov * delta));
    }, { passive: false });
  }
}
