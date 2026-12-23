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

/** Normalize any angle in degrees to one of {0, 90, 180, 270} */
function normalizeRightAngle(deg) {
  const n = Math.round((Number(deg) || 0) / 90) * 90;
  return ((n % 360) + 360) % 360;
}

/** Circular mean of angles in degrees, returned in (-180, 180] */
function circularMeanDeg(anglesDeg) {
  let sx = 0, sy = 0;
  for (let i = 0; i < anglesDeg.length; i++) {
    const r = anglesDeg[i] * DEG2RAD;
    sx += Math.cos(r);
    sy += Math.sin(r);
  }
  return norm180(Math.atan2(sy, sx) * RAD2DEG);
}

/** Mean resultant length R in [0, 1] measuring angular concentration (1 = identical) */
function circularResultant(anglesDeg) {
  if (!anglesDeg.length) return 0;
  let sx = 0, sy = 0;
  for (let i = 0; i < anglesDeg.length; i++) {
    const r = anglesDeg[i] * DEG2RAD;
    sx += Math.cos(r);
    sy += Math.sin(r);
  }
  return Math.hypot(sx, sy) / anglesDeg.length;
}

/**
 * Determine the CoreMotion reference azimuth that corresponds to iOS Safari's
 * event.webkitCompassHeading (CLLocationManager.heading.magneticHeading with WebKit's
 * fixed CLDeviceOrientationPortrait headingOrientation), plus whether the current 3D
 * posture is clean enough to lock North.
 *
 * Returns { refAz: number | null, quality: 'high' | 'provisional' | 'none' }.
 */
export function getIosCompassReference(rawMat) {
  // Raw device axes in CoreMotion Z-vertical world frame:
  // +X_dev (portrait right edge): (rawMat[0], rawMat[1], rawMat[2])
  // +Y_dev (portrait top edge):   (rawMat[3], rawMat[4], rawMat[5])
  // +Z_dev (out of screen face):  (rawMat[6], rawMat[7], rawMat[8])
  const xZ = rawMat[2];
  const yx = rawMat[3], yy = rawMat[4], yZ = rawMat[5];
  const yHoriz = Math.hypot(yx, yy);
  const fx = -rawMat[6], fy = -rawMat[7], zZ = rawMat[8];
  const fHoriz = Math.hypot(fx, fy);

  // 1. Flat or reading-angle tilt (screen facing up, beta <= ~72°):
  //    Covers flat/tilted Portrait and Landscape; CLHeading unambiguously measures az(+Y_dev).
  if (zZ >= 0.30 && yHoriz >= 0.35) {
    return { refAz: norm360(Math.atan2(yx, yy) * RAD2DEG), quality: 'high' };
  }

  // 2. Upright Landscape near horizon (+Y_dev lies nearly horizontal, +/-X_dev points up):
  //    WebKit leaves CLLocationManager in CLDeviceOrientationPortrait, so webkitCompassHeading
  //    tracks +Y_dev (90° left/right of rear camera -Z_dev) cleanly in Landscape-Left & Right.
  if (Math.abs(xZ) >= 0.65 && Math.abs(yZ) <= 0.40 && yHoriz >= 0.85) {
    return {
      refAz: norm360(Math.atan2(yx, yy) * RAD2DEG),
      quality: zZ >= -0.25 ? 'high' : 'provisional'
    };
  }

  // 3. Upright Portrait below vertical (beta ~ 72°..89°, |roll| <= ~16°, screen not past vertical):
  //    +Y_dev points nearly straight up, so -Z_dev is non-singular AND agrees with +Y_dev before
  //    the beta > 90° flip zone.
  if (yZ >= 0.90 && Math.abs(xZ) <= 0.28 && zZ >= 0.02 && fHoriz >= 0.80) {
    return { refAz: norm360(Math.atan2(fx, fy) * RAD2DEG), quality: 'high' };
  }

  // 4. Past-vertical skyward posture (pointing up at the sky, beta > ~89°, zZ < 0.02):
  //    DANGER ZONE for CLHeading: +Y_dev leans backward (180° opposite -Z_dev) and iOS
  //    CoreLocation flips/drifts here. NEVER update a locked North offset in this zone;
  //    only allow a one-time provisional seed if Compass was enabled while already aimed high.
  if (Math.abs(xZ) >= 0.50 && yHoriz >= 0.70) {
    return { refAz: norm360(Math.atan2(yx, yy) * RAD2DEG), quality: 'provisional' };
  }
  if (fHoriz >= 0.35) {
    return { refAz: norm360(Math.atan2(fx, fy) * RAD2DEG), quality: 'provisional' };
  }

  return { refAz: null, quality: 'none' };
}

/** Build W3C intrinsic Z(alpha) * X(beta) * Y(gamma) * Z(-screenAngle) column-major 3x3 matrix */
export function buildDeviceBasis(alphaDeg, betaDeg, gammaDeg, screenAngleDeg) {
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
    // Screen horizon alignment override: 'auto' | 0 | 90 | 180 | 270
    this.screenRollOverride = 'auto';

    // Sensor quaternion & orientation alignment state
    this.targetQuat = null;
    this.smoothQuat = null;
    this.iosAlphaOffset = null;
    this.iosOffsetSamples = 0;
    this.iosOffsetLocked = false;
    this._iosCalibSamples = [];
    this.usingAbsoluteEvent = false;
    this._seenWebkitCompass = false;
    this.lastOrientKey = null;
    this.lockedScreenAngle = null;
    this._angleVotes = [];
    this.activeScreenAngle = 0;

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
    this._onScreenRotate = this._handleScreenRotate.bind(this);

    this._bindCanvasEvents();
  }

  _isIPhone() {
    if (typeof navigator === 'undefined') return false;
    return /iPhone|iPod/.test(navigator.userAgent || '');
  }

  _isAppleMobileWebKit() {
    if (this._seenWebkitCompass) return true;
    if (typeof navigator === 'undefined') return false;
    const ua = navigator.userAgent || '';
    const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    return isIOS;
  }

  /**
   * Read the browser's reported screen rotation angle (0, 90, 180, 270).
   * Prefers window.orientation on iOS/iPadOS because WebKit's Screen Orientation API
   * (iOS 16.4+, WebKit bug #254863) inverts 90/270 in landscape and landscape-native
   * iPads can offset screen.orientation.angle by 90° relative to CoreMotion axes.
   */
  _getReportedScreenAngle() {
    if (typeof window.orientation === 'number') {
      return normalizeRightAngle(window.orientation);
    }
    if (window.screen && window.screen.orientation && typeof window.screen.orientation.angle === 'number') {
      const raw = normalizeRightAngle(window.screen.orientation.angle);
      if (this._isAppleMobileWebKit() && (raw === 90 || raw === 270)) {
        return (360 - raw) % 360;
      }
      return raw;
    }
    return 0;
  }

  /** Clear cached gravity-verified screen alignment (e.g. after device rotation or settings change) */
  resetScreenAlignment() {
    this.lastOrientKey = null;
    this.lockedScreenAngle = null;
    this._angleVotes = [];
    this.smoothQuat = null;
  }

  /** Force a fresh iOS Magnetic North lock (e.g. after moving away from magnetic interference) */
  recalibrateCompass() {
    this.iosAlphaOffset = null;
    this.iosOffsetSamples = 0;
    this.iosOffsetLocked = false;
    this._iosCalibSamples = [];
    this.smoothQuat = null;
  }

  _handleScreenRotate() {
    this.resetScreenAlignment();
  }

  /**
   * Determine the exact 90°-step screen-to-sensor frame alignment (0, 90, 180, or 270).
   * On portrait-native iPhones with window.orientation, trusts window.orientation directly so
   * Portrait Orientation Lock and high-sky Portrait <-> Landscape turns never misfire.
   * On iPads and tablets in 'auto' mode, starts from the browser's reported screen angle and
   * verifies it against the physical gravity vector from (beta, gamma) on the first upright
   * readings after enabling compass or rotating, self-healing landscape-native iPad Pro/Air,
   * iPadOS Stage Manager, and WebKit angle bugs while preserving natural hand-roll once locked.
   */
  _resolveScreenAngle(betaDeg, gammaDeg) {
    if (typeof this.screenRollOverride === 'number' && Number.isFinite(this.screenRollOverride)) {
      const fixed = normalizeRightAngle(this.screenRollOverride);
      this.activeScreenAngle = fixed;
      return fixed;
    }

    const reportedAngle = this._getReportedScreenAngle();
    const isLandscape = typeof window !== 'undefined' && window.innerWidth > window.innerHeight;
    const orientKey = `${reportedAngle}:${isLandscape ? 'L' : 'P'}`;

    if (orientKey !== this.lastOrientKey) {
      this.lastOrientKey = orientKey;
      this.lockedScreenAngle = null;
      this._angleVotes = [];
      this.smoothQuat = null;
    }

    // iPhones are always portrait-native and window.orientation reflects the exact Safari
    // viewport rotation (including when Portrait Orientation Lock is enabled).
    if (this._isIPhone() && typeof window !== 'undefined' && typeof window.orientation === 'number') {
      this.lockedScreenAngle = reportedAngle;
      this.activeScreenAngle = reportedAngle;
      return reportedAngle;
    }

    if (this.lockedScreenAngle !== null) {
      this.activeScreenAngle = this.lockedScreenAngle;
      return this.lockedScreenAngle;
    }

    // World UP projected into raw sensor XY plane: (r20, r21) = (-cos(b)*sin(g), sin(b))
    const bRad = betaDeg * DEG2RAD;
    const gRad = gammaDeg * DEG2RAD;
    const r20 = -Math.cos(bRad) * Math.sin(gRad);
    const r21 = Math.sin(bRad);
    const horizMag = Math.hypot(r20, r21);

    // Wait until device is held away from flat/zenith (|alt| < ~65°) before locking 90° frame
    if (horizMag <= 0.42) {
      this.activeScreenAngle = reportedAngle;
      return reportedAngle;
    }

    // For screen angle k, resulting screen-UP Z-component is r20*sin(k) + r21*cos(k)
    const scores = {
      0: r21,
      90: r20,
      180: -r21,
      270: -r20
    };

    let bestAngle = reportedAngle;
    if (scores[reportedAngle] / horizMag < 0.76) {
      let bestScore = -Infinity;
      for (const k of [0, 90, 180, 270]) {
        if (scores[k] > bestScore) {
          bestScore = scores[k];
          bestAngle = k;
        }
      }
    }

    if (scores[bestAngle] / horizMag >= 0.76) {
      this._angleVotes.push(bestAngle);
      if (this._angleVotes.length > 4) this._angleVotes.shift();
      if (this._angleVotes.length === 4 && this._angleVotes.every(v => v === bestAngle)) {
        this.lockedScreenAngle = bestAngle;
      }
    }

    this.activeScreenAngle = bestAngle;
    return bestAngle;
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
        return { ok: false, reason: `Could not access device motion sensors: ${err.message}` };
      }
    }

    this.recalibrateCompass();
    this.hasSensorData = false;
    this.usingAbsoluteEvent = false;
    this.resetScreenAlignment();

    window.addEventListener('deviceorientationabsolute', this._onOrientationAbs, true);
    window.addEventListener('deviceorientation', this._onOrientation, true);
    window.addEventListener('orientationchange', this._onScreenRotate);
    window.screen?.orientation?.addEventListener?.('change', this._onScreenRotate);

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
    window.removeEventListener('orientationchange', this._onScreenRotate);
    window.screen?.orientation?.removeEventListener?.('change', this._onScreenRotate);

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
    const { alpha, beta, gamma } = event;
    const hasWebkitCompass = typeof event.webkitCompassHeading === 'number' && !Number.isNaN(event.webkitCompassHeading);
    if (hasWebkitCompass) this._seenWebkitCompass = true;

    const screenAngle = this._resolveScreenAngle(beta, gamma);
    let alphaEff = alpha;

    // iOS Safari supplies webkitCompassHeading (CLHeading.magneticHeading with fixed
    // CLDeviceOrientationPortrait). Lock iosAlphaOffset ONCE from clean, steady readings,
    // then trust CoreMotion's continuous 3D gyroscope so Portrait <-> Landscape rotations
    // aim at the exact same sky point and high-sky zenith tilts never spin or drift.
    if (hasWebkitCompass) {
      const acc = typeof event.webkitCompassAccuracy === 'number' ? event.webkitCompassAccuracy : null;
      this.compassAccuracy = acc;
      const accuracyValid = acc === null ? true : (acc >= 0 && acc <= 50);

      if (!this.iosOffsetLocked && accuracyValid) {
        const rawMat = buildDeviceBasis(alpha, beta, gamma, 0);
        const ref = getIosCompassReference(rawMat);

        if (ref.refAz !== null && ref.quality !== 'none') {
          const candidateOffset = norm180(ref.refAz - event.webkitCompassHeading);

          if (ref.quality === 'high') {
            if (this._iosCalibSamples.length === 0) {
              this._iosCalibSamples.push(candidateOffset);
              this.iosAlphaOffset = candidateOffset;
              this.iosOffsetSamples = 1;
            } else {
              const runningMean = circularMeanDeg(this._iosCalibSamples);
              const delta = Math.abs(norm180(candidateOffset - runningMean));
              if (delta <= 25) {
                this._iosCalibSamples.push(candidateOffset);
                if (this._iosCalibSamples.length > 10) this._iosCalibSamples.shift();
                this.iosAlphaOffset = circularMeanDeg(this._iosCalibSamples);
                this.iosOffsetSamples = this._iosCalibSamples.length;
                if (this._iosCalibSamples.length >= 8 && circularResultant(this._iosCalibSamples) >= 0.985) {
                  this.iosOffsetLocked = true;
                }
              } else {
                // Device was turning rapidly or magnetometer just settled — restart clean window
                this._iosCalibSamples = [candidateOffset];
                this.iosAlphaOffset = candidateOffset;
                this.iosOffsetSamples = 1;
              }
            }
          } else if (this.iosAlphaOffset === null) {
            // One-time provisional seed if Compass was toggled on while already pointing steep skyward.
            // Never integrated continuously (prevents high-sky spin) and upgrades cleanly once leveled.
            this.iosAlphaOffset = candidateOffset;
            this.iosOffsetSamples = 1;
          }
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
