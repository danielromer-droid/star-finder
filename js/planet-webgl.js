/**
 * Star Finder — Pure Native WebGL 3D Photorealistic Planetary Renderer
 * Zero external libraries (no Three.js required), 100% offline-ready.
 *
 * Renders true 3D UV-mapped photographic spheres for:
 * - Sun (animated NASA SDO solar photosphere + coronal limb glow)
 * - Earth (NASA Blue Marble day + NASA Black Marble city lights across real solar terminator + azure Fresnel atmosphere)
 * - Moon (NASA LRO global lunar mosaic, crisp airless limb)
 * - Mercury, Venus, Mars, Jupiter, Saturn (with real 3D Cassini-Division rings + planetary ring shadow!), Uranus, Neptune
 */

const DEG = Math.PI / 180;

const PLANET_VISUALS = {
  sun: {
    tex: 'textures/sun.jpg',
    fallback: '#ffbe4a',
    tiltDeg: 7.25,
    isSun: true,
    atmoColor: [1.0, 0.72, 0.25],
    atmoStrength: 0.75,
    spinSpeed: 0.055
  },
  mercury: {
    tex: 'textures/mercury.jpg',
    fallback: '#9e9990',
    tiltDeg: 0.03,
    atmoColor: [0.7, 0.7, 0.7],
    atmoStrength: 0.04,
    spinSpeed: 0.035
  },
  venus: {
    tex: 'textures/venus.jpg',
    fallback: '#dfb872',
    tiltDeg: 177.4,
    atmoColor: [1.0, 0.84, 0.48],
    atmoStrength: 0.58,
    spinSpeed: -0.025
  },
  earth: {
    tex: 'textures/earth.jpg',
    nightTex: 'textures/earth_night.jpg',
    fallback: '#1c63c4',
    tiltDeg: 23.44,
    isEarth: true,
    atmoColor: [0.30, 0.68, 1.0],
    atmoStrength: 0.82,
    spinSpeed: 0.085
  },
  moon: {
    tex: 'textures/moon.jpg',
    fallback: '#b9bec8',
    tiltDeg: 6.68,
    atmoColor: [0.8, 0.84, 0.9],
    atmoStrength: 0.03,
    spinSpeed: 0.03
  },
  mars: {
    tex: 'textures/mars.jpg',
    fallback: '#c95c38',
    tiltDeg: 25.19,
    atmoColor: [0.98, 0.56, 0.34],
    atmoStrength: 0.42,
    spinSpeed: 0.082
  },
  jupiter: {
    tex: 'textures/jupiter.jpg',
    fallback: '#d4b18a',
    tiltDeg: 3.13,
    atmoColor: [0.95, 0.84, 0.68],
    atmoStrength: 0.26,
    spinSpeed: 0.165
  },
  saturn: {
    tex: 'textures/saturn.jpg',
    fallback: '#e0c994',
    tiltDeg: 26.73,
    hasRings: true,
    ringInner: 1.24,
    ringOuter: 2.38,
    ringStyle: 1.0, // Rich multi-band icy Cassini rings
    atmoColor: [0.95, 0.85, 0.64],
    atmoStrength: 0.28,
    spinSpeed: 0.145
  },
  uranus: {
    tex: 'textures/uranus.jpg',
    fallback: '#8cdbe8',
    tiltDeg: 97.77,
    hasRings: true,
    ringInner: 1.48,
    ringOuter: 1.88,
    ringStyle: 2.0, // Delicate pale cyan ice rings
    atmoColor: [0.58, 0.90, 0.98],
    atmoStrength: 0.54,
    spinSpeed: -0.11
  },
  neptune: {
    tex: 'textures/neptune.jpg',
    fallback: '#3c6be6',
    tiltDeg: 28.32,
    atmoColor: [0.30, 0.56, 1.0],
    atmoStrength: 0.62,
    spinSpeed: 0.115
  }
};

// ============================================================================
// GLSL Shaders (Sphere Surface + Earth Day/Night + Sun + 3D Planetary Rings)
// ============================================================================

const SPHERE_VS = `
  attribute vec3 aPos;
  attribute vec2 aUv;
  uniform mat4 uModelView;
  uniform mat4 uProj;
  uniform mat3 uNormalMat;
  varying vec2 vUv;
  varying vec3 vNormalV;
  varying vec3 vPosV;
  void main() {
    vUv = aUv;
    vec4 mvPos = uModelView * vec4(aPos, 1.0);
    vPosV = mvPos.xyz;
    vNormalV = normalize(uNormalMat * aPos);
    gl_Position = uProj * mvPos;
  }
`;

const SPHERE_FS = `
  precision highp float;
  varying vec2 vUv;
  varying vec3 vNormalV;
  varying vec3 vPosV;

  uniform sampler2D uTex;
  uniform sampler2D uNightTex;
  uniform vec3 uSunDirV;
  uniform vec3 uAtmoColor;
  uniform float uAtmoStrength;
  uniform float uIsEarth;
  uniform float uIsSun;
  uniform float uHasNight;
  uniform float uTime;

  void main() {
    vec3 N = normalize(vNormalV);
    vec3 V = normalize(-vPosV);
    float NdotV = max(0.0, dot(N, V));

    if (uIsSun > 0.5) {
      // Animated solar photosphere plasma + natural limb darkening
      vec2 uv1 = vec2(fract(vUv.x + uTime * 0.004), vUv.y);
      vec2 uv2 = vec2(fract(vUv.x - uTime * 0.0025), clamp(vUv.y + sin(vUv.x * 12.0 + uTime * 0.3) * 0.003, 0.002, 0.998));
      vec3 c1 = texture2D(uTex, uv1).rgb;
      vec3 c2 = texture2D(uTex, uv2).rgb;
      vec3 col = mix(c1, c2, 0.32) * 1.18;
      // Subtle limb darkening -> fiery orange rim
      float limb = pow(NdotV, 0.42);
      col *= mix(vec3(1.05, 0.46, 0.10), vec3(1.12, 1.04, 0.92), limb);
      // Hot coronal edge highlight
      float rim = pow(1.0 - NdotV, 3.2);
      col += vec3(1.0, 0.62, 0.18) * rim * 0.65;
      gl_FragColor = vec4(col, 1.0);
      return;
    }

    vec3 L = normalize(uSunDirV);
    float NdotL = dot(N, L);
    vec3 dayCol = texture2D(uTex, vUv).rgb;

    // Smooth atmospheric twilight terminator
    float wrap = uIsEarth > 0.5 ? 0.16 : 0.10;
    float diff = smoothstep(-wrap, 0.85, NdotL);
    float directLit = max(0.0, NdotL);

    // Subtle planet-shine ambient so the dark side stays visible as a 3D orb
    vec3 col = dayCol * (0.11 + 0.94 * pow(max(0.0, (NdotL + wrap) / (1.0 + wrap)), 0.86));

    if (uIsEarth > 0.5) {
      // Blend NASA Black Marble city lights on the night hemisphere (isolate warm golden city clusters)
      float nightMask = smoothstep(0.18, -0.18, NdotL);
      if (uHasNight > 0.5) {
        vec3 nightCol = texture2D(uNightTex, vUv).rgb;
        // Isolate warm yellow/amber/white city clusters while suppressing blue-teal background land tint
        float warm = max(0.0, nightCol.r * 0.72 + nightCol.g * 0.35 - nightCol.b * 0.72);
        float brightCore = smoothstep(0.36, 0.78, min(nightCol.r, nightCol.g)) * step(nightCol.b * 0.90, nightCol.r);
        float cityStrength = smoothstep(0.04, 0.30, warm) + brightCore * 1.15;
        vec3 cityGlow = vec3(1.0, 0.84, 0.50) * cityStrength * 1.55;
        vec3 deepNight = dayCol * vec3(0.05, 0.08, 0.14);
        col = mix(col, deepNight + cityGlow, nightMask);
      }
      // Subtle ocean specular reflection on sunlit hemisphere
      float isOcean = smoothstep(0.08, 0.30, dayCol.b - max(dayCol.r, dayCol.g * 0.92));
      vec3 H = normalize(L + V);
      float spec = pow(max(0.0, dot(N, H)), 38.0) * isOcean * smoothstep(0.0, 0.25, NdotL);
      col += vec3(0.55, 0.78, 1.0) * spec * 0.42;
      // Subtle warm sunset blush right along the terminator
      float dusk = exp(-pow((NdotL + 0.02) / 0.11, 2.0));
      col += vec3(0.28, 0.12, 0.04) * dusk * 0.32;
    }

    // Physical Fresnel atmospheric rim scattering (strongest on sunlit limb)
    float fresnel = pow(1.0 - NdotV, 2.8);
    float sunRim = smoothstep(-0.35, 0.55, NdotL);
    col += uAtmoColor * fresnel * uAtmoStrength * (0.18 + 0.82 * sunRim);

    gl_FragColor = vec4(col, 1.0);
  }
`;

const RING_VS = `
  attribute vec3 aPos;
  attribute float aRad;
  uniform mat4 uModelView;
  uniform mat4 uProj;
  varying vec3 vLocalPos;
  varying float vRad;
  void main() {
    vLocalPos = aPos;
    vRad = aRad;
    gl_Position = uProj * uModelView * vec4(aPos, 1.0);
  }
`;

const RING_FS = `
  precision highp float;
  varying vec3 vLocalPos;
  varying float vRad;

  uniform vec3 uSunDirLocal;
  uniform float uRingInner;
  uniform float uRingOuter;
  uniform float uRingStyle;

  void main() {
    float t = clamp((vRad - uRingInner) / (uRingOuter - uRingInner), 0.0, 1.0);
    if (t <= 0.0 || t >= 1.0) discard;

    vec3 col;
    float alpha;

    if (uRingStyle < 1.5) {
      // Authentic Saturn ring structure: C Ring -> B Ring -> Cassini Division -> A Ring (with Encke Gap)
      float fine = 0.86 + 0.14 * sin(t * 140.0) * cos(t * 53.0);
      float micro = 0.92 + 0.08 * sin(t * 310.0);

      // C Ring (inner dusky translucent ring: 0.00 - 0.22)
      float cRing = smoothstep(0.0, 0.06, t) * (1.0 - smoothstep(0.20, 0.24, t));
      // B Ring (bright dense icy golden-white ring: 0.22 - 0.62)
      float bRing = smoothstep(0.20, 0.26, t) * (1.0 - smoothstep(0.60, 0.635, t));
      // Cassini Division (crisp dark gap: 0.62 - 0.695)
      // A Ring (luminous outer silver-cream ring: 0.695 - 0.97)
      float aRing = smoothstep(0.68, 0.715, t) * (1.0 - smoothstep(0.95, 1.0, t));
      // Encke Gap inside outer A ring (~0.895)
      float encke = 1.0 - 0.78 * exp(-pow((t - 0.895) / 0.012, 2.0));

      alpha = (cRing * 0.26 + bRing * 0.92 + aRing * 0.66 * encke) * fine;
      vec3 cCol = vec3(0.56, 0.50, 0.42);
      vec3 bCol = mix(vec3(0.84, 0.75, 0.58), vec3(0.96, 0.90, 0.76), smoothstep(0.24, 0.55, t));
      vec3 aCol = mix(vec3(0.78, 0.73, 0.63), vec3(0.86, 0.82, 0.74), smoothstep(0.70, 0.94, t));
      col = (cCol * cRing * 0.4 + bCol * bRing + aCol * aRing * 0.88) / max(0.001, cRing * 0.4 + bRing + aRing * 0.88);
      col *= micro;
    } else {
      // Uranus delicate cyan icy rings
      float bands = 0.45 + 0.55 * pow(sin(t * 46.0) * 0.5 + 0.5, 2.0);
      alpha = smoothstep(0.0, 0.12, t) * (1.0 - smoothstep(0.88, 1.0, t)) * 0.34 * bands;
      col = vec3(0.64, 0.90, 0.98);
    }

    // Real 3D Shadow cast by Saturn onto its rings!
    vec3 L = normalize(uSunDirLocal);
    float b = dot(vLocalPos, L);
    float shadow = 1.0;
    if (b < 0.0) {
      // Closest distance from planet center [0,0,0] to ray vLocalPos + s*L (s > 0)
      vec3 closest = vLocalPos - b * L;
      float d = length(closest);
      shadow = smoothstep(0.94, 1.03, d);
    }

    col *= (0.14 + 0.86 * shadow);
    gl_FragColor = vec4(col * alpha, alpha);
  }
`;

// ============================================================================
// Minimal 4x4 Matrix Math
// ============================================================================

function mat4Multiply(a, b) {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      out[c * 4 + r] =
        a[0 * 4 + r] * b[c * 4 + 0] +
        a[1 * 4 + r] * b[c * 4 + 1] +
        a[2 * 4 + r] * b[c * 4 + 2] +
        a[3 * 4 + r] * b[c * 4 + 3];
    }
  }
  return out;
}

function mat4Perspective(fovRad, near, far) {
  const f = 1.0 / Math.tan(fovRad * 0.5);
  const nf = 1.0 / (near - far);
  return new Float32Array([
    f, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0
  ]);
}

function mat4RotY(rad) {
  const c = Math.cos(rad), s = Math.sin(rad);
  return new Float32Array([
    c, 0, -s, 0,
    0, 1, 0, 0,
    s, 0, c, 0,
    0, 0, 0, 1
  ]);
}

function mat4RotZ(rad) {
  const c = Math.cos(rad), s = Math.sin(rad);
  return new Float32Array([
    c, s, 0, 0,
    -s, c, 0, 0,
    0, 0, 1, 0,
    0, 0, 0, 1
  ]);
}

function mat4FromBasisAndDist(basis, camDist) {
  const [rx, ry, rz] = basis.right;
  const [ux, uy, uz] = basis.up;
  const [bx, by, bz] = basis.back;
  // Column-major view matrix mapping world -> camera space where camera sits at +camDist * back
  return new Float32Array([
    rx, ux, bx, 0,
    ry, uy, by, 0,
    rz, uz, bz, 0,
    0,  0, -camDist, 1
  ]);
}

function extractMat3(m4) {
  return new Float32Array([
    m4[0], m4[1], m4[2],
    m4[4], m4[5], m4[6],
    m4[8], m4[9], m4[10]
  ]);
}

// ============================================================================
// PlanetWebGLRenderer Class
// ============================================================================

export class PlanetWebGLRenderer {
  constructor(sizePx = 1024) {
    this.size = sizePx;
    this.canvas = document.createElement('canvas');
    this.canvas.width = sizePx;
    this.canvas.height = sizePx;
    this.ready = false;
    this.textures = new Map();
    this.loadedFlags = new Map();

    try {
      this.gl = this.canvas.getContext('webgl', {
        alpha: true,
        antialias: true,
        premultipliedAlpha: true,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance'
      });
      if (!this.gl) return;
      this._initGL();
      this._preloadTextures();
      this.ready = true;
    } catch {
      this.ready = false;
    }
  }

  _compile(type, src) {
    const gl = this.gl;
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(sh) || 'Shader compile failed');
    }
    return sh;
  }

  _link(vsSrc, fsSrc) {
    const gl = this.gl;
    const prog = gl.createProgram();
    gl.attachShader(prog, this._compile(gl.VERTEX_SHADER, vsSrc));
    gl.attachShader(prog, this._compile(gl.FRAGMENT_SHADER, fsSrc));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(prog) || 'Program link failed');
    }
    return prog;
  }

  _initGL() {
    const gl = this.gl;
    this.anisoExt =
      gl.getExtension('EXT_texture_filter_anisotropic') ||
      gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
    this.maxAniso = this.anisoExt ? Math.min(8, gl.getParameter(this.anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) : 1;

    // 1. Compile sphere & ring shader programs
    this.sphereProg = this._link(SPHERE_VS, SPHERE_FS);
    this.sphereLoc = {
      aPos: gl.getAttribLocation(this.sphereProg, 'aPos'),
      aUv: gl.getAttribLocation(this.sphereProg, 'aUv'),
      uModelView: gl.getUniformLocation(this.sphereProg, 'uModelView'),
      uProj: gl.getUniformLocation(this.sphereProg, 'uProj'),
      uNormalMat: gl.getUniformLocation(this.sphereProg, 'uNormalMat'),
      uTex: gl.getUniformLocation(this.sphereProg, 'uTex'),
      uNightTex: gl.getUniformLocation(this.sphereProg, 'uNightTex'),
      uSunDirV: gl.getUniformLocation(this.sphereProg, 'uSunDirV'),
      uAtmoColor: gl.getUniformLocation(this.sphereProg, 'uAtmoColor'),
      uAtmoStrength: gl.getUniformLocation(this.sphereProg, 'uAtmoStrength'),
      uIsEarth: gl.getUniformLocation(this.sphereProg, 'uIsEarth'),
      uIsSun: gl.getUniformLocation(this.sphereProg, 'uIsSun'),
      uHasNight: gl.getUniformLocation(this.sphereProg, 'uHasNight'),
      uTime: gl.getUniformLocation(this.sphereProg, 'uTime')
    };

    this.ringProg = this._link(RING_VS, RING_FS);
    this.ringLoc = {
      aPos: gl.getAttribLocation(this.ringProg, 'aPos'),
      aRad: gl.getAttribLocation(this.ringProg, 'aRad'),
      uModelView: gl.getUniformLocation(this.ringProg, 'uModelView'),
      uProj: gl.getUniformLocation(this.ringProg, 'uProj'),
      uSunDirLocal: gl.getUniformLocation(this.ringProg, 'uSunDirLocal'),
      uRingInner: gl.getUniformLocation(this.ringProg, 'uRingInner'),
      uRingOuter: gl.getUniformLocation(this.ringProg, 'uRingOuter'),
      uRingStyle: gl.getUniformLocation(this.ringProg, 'uRingStyle')
    };

    // 2. Build UV Sphere Geometry (64 lon x 48 lat)
    const lonSegs = 64, latSegs = 48;
    const pos = [], uvs = [], idx = [];
    for (let y = 0; y <= latSegs; y++) {
      const v = y / latSegs;
      const theta = v * Math.PI;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      for (let x = 0; x <= lonSegs; x++) {
        const u = x / lonSegs;
        const phi = (u - 0.5) * Math.PI * 2;
        pos.push(sinT * Math.sin(phi), cosT, sinT * Math.cos(phi));
        uvs.push(u, v);
      }
    }
    for (let y = 0; y < latSegs; y++) {
      for (let x = 0; x < lonSegs; x++) {
        const a = y * (lonSegs + 1) + x;
        const b = a + lonSegs + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }

    this.spherePosBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.spherePosBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pos), gl.STATIC_DRAW);

    this.sphereUvBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.sphereUvBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(uvs), gl.STATIC_DRAW);

    this.sphereIdxBuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.sphereIdxBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    this.sphereIdxCount = idx.length;

    // 3. Build 3D Annulus Ring Geometry (unit normalized 0..1 interpolated at render via aRad)
    const rSegs = 128;
    const rPos = [], rRad = [], rIdx = [];
    for (let i = 0; i <= rSegs; i++) {
      const a = (i / rSegs) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      // Inner vertex (flag 0) and outer vertex (flag 1)
      rPos.push(ca, 0, sa, ca, 0, sa);
      rRad.push(0.0, 1.0);
    }
    for (let i = 0; i < rSegs; i++) {
      const k = i * 2;
      rIdx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }

    this.ringUnitPos = new Float32Array(rPos);
    this.ringPosBuf = gl.createBuffer();
    this.ringRadBuf = gl.createBuffer();
    this.ringIdxBuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ringIdxBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(rIdx), gl.STATIC_DRAW);
    this.ringIdxCount = rIdx.length;
    this._lastRingKey = '';

    // Pre-build projection matrix (tight FOV 24° gives realistic tele-spacecraft planetary perspective!)
    this.fovRad = 24 * DEG;
    this.projMat = mat4Perspective(this.fovRad, 0.5, 40.0);
  }

  _makeSolidTex(hex) {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    const n = parseInt(hex.replace('#', ''), 16);
    const px = new Uint8Array([(n >> 16) & 255, (n >> 8) & 255, n & 255, 255]);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return tex;
  }

  _loadTexture(key, url, fallbackHex) {
    const gl = this.gl;
    const tex = this._makeSolidTex(fallbackHex);
    this.textures.set(key, tex);
    this.loadedFlags.set(key, false);

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      // Use clamp-to-edge on non-POT textures safely (WebGL 1 compatibility for 1280x640 / 1440x720!)
      const isPot = (img.width & (img.width - 1)) === 0 && (img.height & (img.height - 1)) === 0;
      if (isPot) {
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      } else {
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      }
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      if (this.anisoExt) {
        gl.texParameterf(gl.TEXTURE_2D, this.anisoExt.TEXTURE_MAX_ANISOTROPY_EXT, this.maxAniso);
      }
      this.loadedFlags.set(key, true);
    };
    img.src = url;
  }

  _preloadTextures() {
    for (const [id, cfg] of Object.entries(PLANET_VISUALS)) {
      this._loadTexture(id, cfg.tex, cfg.fallback);
      if (cfg.nightTex) {
        this._loadTexture(`${id}_night`, cfg.nightTex, '#02050c');
      }
    }
  }

  _updateRingBuffers(innerR, outerR) {
    const key = `${innerR}_${outerR}`;
    if (this._lastRingKey === key) return;
    this._lastRingKey = key;

    const gl = this.gl;
    const count = this.ringUnitPos.length / 3;
    const pos = new Float32Array(this.ringUnitPos.length);
    const rads = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const r = i % 2 === 0 ? innerR : outerR;
      pos[i * 3 + 0] = this.ringUnitPos[i * 3 + 0] * r;
      pos[i * 3 + 1] = 0;
      pos[i * 3 + 2] = this.ringUnitPos[i * 3 + 2] * r;
      rads[i] = r;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ringPosBuf);
    gl.bufferData(gl.ARRAY_BUFFER, pos, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ringRadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, rads, gl.DYNAMIC_DRAW);
  }

  hasBody(id) {
    return this.ready && Boolean(PLANET_VISUALS[id]);
  }

  /**
   * Render a real 3D photographic planet sphere (and 3D rings if Saturn/Uranus) into this.canvas.
   * Returns { canvas, sphereFrac, renderSize } so caller can drawImage the top-left renderSize square at exact sub-pixel radius.
   */
  renderBody({ id, basis, spinAngle = 0, sunWorld = [-0.52, 0.34, 0.78], time = 0, targetPx = 0 }) {
    const cfg = PLANET_VISUALS[id];
    if (!this.ready || !cfg) return null;

    const gl = this.gl;
    const hasRings = Boolean(cfg.hasRings);

    // Choose camera distance so the unit sphere fills an exact fraction of the offscreen canvas:
    // - Ringed planets (Saturn/Uranus): sphereFrac ~0.375 so 2.38x rings never clip!
    // - Non-ringed planets: sphereFrac ~0.775 for ultra-sharp close-up pixel density!
    const camDist = hasRings ? 12.6 : 6.15;
    const halfTan = Math.tan(this.fovRad * 0.5);
    // Exact projected silhouette radius in NDC for a unit sphere at distance camDist:
    const sphereFrac = 1.0 / (Math.sqrt(camDist * camDist - 1.0) * halfTan);

    // Adaptive GPU resolution: crisp 1024px when zoomed into planetary orbit, tiny 128-256px for Solar System overview!
    const desired = targetPx > 0 ? Math.ceil(targetPx) : this.size;
    const renderSize = Math.max(128, Math.min(this.size, Math.ceil(desired / 32) * 32));
    const vy = this.size - renderSize; // WebGL bottom-left origin -> Canvas 2D top-left [0..renderSize]

    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, vy, renderSize, renderSize);
    gl.viewport(0, vy, renderSize, renderSize);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);

    // Build View & Model matrices: tilt planet by authentic axial obliquity, then spin!
    const viewMat = mat4FromBasisAndDist(basis, camDist);
    const tiltRad = cfg.tiltDeg * DEG;
    const tiltMat = mat4RotZ(-tiltRad * 0.65);
    const spinMat = mat4RotY(spinAngle);
    const modelMat = mat4Multiply(tiltMat, spinMat);
    const mvMat = mat4Multiply(viewMat, modelMat);
    const normMat = extractMat3(mvMat);

    // Transform world Sun direction into camera view space
    const sl = Math.hypot(sunWorld[0], sunWorld[1], sunWorld[2]) || 1;
    const sx = sunWorld[0] / sl, sy = sunWorld[1] / sl, sz = sunWorld[2] / sl;
    const sunV = [
      sx * basis.right[0] + sy * basis.right[1] + sz * basis.right[2],
      sx * basis.up[0]    + sy * basis.up[1]    + sz * basis.up[2],
      sx * basis.back[0]  + sy * basis.back[1]  + sz * basis.back[2]
    ];

    // 1. Render 3D Photographic Planet Sphere
    gl.useProgram(this.sphereProg);
    gl.uniformMatrix4fv(this.sphereLoc.uModelView, false, mvMat);
    gl.uniformMatrix4fv(this.sphereLoc.uProj, false, this.projMat);
    gl.uniformMatrix3fv(this.sphereLoc.uNormalMat, false, normMat);
    gl.uniform3fv(this.sphereLoc.uSunDirV, sunV);
    gl.uniform3fv(this.sphereLoc.uAtmoColor, cfg.atmoColor);
    gl.uniform1f(this.sphereLoc.uAtmoStrength, cfg.atmoStrength);
    gl.uniform1f(this.sphereLoc.uIsEarth, cfg.isEarth ? 1.0 : 0.0);
    gl.uniform1f(this.sphereLoc.uIsSun, cfg.isSun ? 1.0 : 0.0);
    gl.uniform1f(this.sphereLoc.uHasNight, cfg.nightTex && this.loadedFlags.get(`${id}_night`) ? 1.0 : 0.0);
    gl.uniform1f(this.sphereLoc.uTime, time);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.textures.get(id));
    gl.uniform1i(this.sphereLoc.uTex, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.textures.get(`${id}_night`) || this.textures.get(id));
    gl.uniform1i(this.sphereLoc.uNightTex, 1);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.spherePosBuf);
    gl.enableVertexAttribArray(this.sphereLoc.aPos);
    gl.vertexAttribPointer(this.sphereLoc.aPos, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.sphereUvBuf);
    gl.enableVertexAttribArray(this.sphereLoc.aUv);
    gl.vertexAttribPointer(this.sphereLoc.aUv, 2, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.sphereIdxBuf);
    gl.drawElements(gl.TRIANGLES, this.sphereIdxCount, gl.UNSIGNED_SHORT, 0);

    gl.disableVertexAttribArray(this.sphereLoc.aPos);
    gl.disableVertexAttribArray(this.sphereLoc.aUv);

    // 2. Render 3D Planetary Rings with real planetary shadow (Saturn & Uranus)
    if (hasRings) {
      this._updateRingBuffers(cfg.ringInner, cfg.ringOuter);
      const ringMV = mat4Multiply(viewMat, tiltMat);

      // Transform sun direction into ring's tilted local space (inverse of tiltMat = rotZ(+tiltRad*0.65))
      const cT = Math.cos(tiltRad * 0.65), sT = Math.sin(tiltRad * 0.65);
      const sunLocal = [
        sx * cT - sy * sT,
        sx * sT + sy * cT,
        sz
      ];

      gl.useProgram(this.ringProg);
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);

      gl.uniformMatrix4fv(this.ringLoc.uModelView, false, ringMV);
      gl.uniformMatrix4fv(this.ringLoc.uProj, false, this.projMat);
      gl.uniform3fv(this.ringLoc.uSunDirLocal, sunLocal);
      gl.uniform1f(this.ringLoc.uRingInner, cfg.ringInner);
      gl.uniform1f(this.ringLoc.uRingOuter, cfg.ringOuter);
      gl.uniform1f(this.ringLoc.uRingStyle, cfg.ringStyle || 1.0);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.ringPosBuf);
      gl.enableVertexAttribArray(this.ringLoc.aPos);
      gl.vertexAttribPointer(this.ringLoc.aPos, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.ringRadBuf);
      gl.enableVertexAttribArray(this.ringLoc.aRad);
      gl.vertexAttribPointer(this.ringLoc.aRad, 1, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ringIdxBuf);
      gl.drawElements(gl.TRIANGLES, this.ringIdxCount, gl.UNSIGNED_SHORT, 0);

      gl.disableVertexAttribArray(this.ringLoc.aPos);
      gl.disableVertexAttribArray(this.ringLoc.aRad);
      gl.depthMask(true);
    }

    gl.disable(gl.SCISSOR_TEST);
    return { canvas: this.canvas, sphereFrac, renderSize };
  }
}

export { PLANET_VISUALS };
