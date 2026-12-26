"use client";
import { drawAsciiText, fitScale, normalizeText } from "@/lib/asciiFont";

const ASCII_RAMP =
  " .'`^\",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$";
const RAMP_LEN = ASCII_RAMP.length;
const TAU = Math.PI * 2;
const Y0 = 0.42;
const Y1 = 2.55;

interface Pt {
  x: number; y: number; z: number;
  nx: number; ny: number; nz: number;
  r: number; g: number; b: number;
  kind: number;
  t0: number;
  ph: number;
  shine: number;
}

const KIND_GROUND = 0;
const KIND_TRUNK = 1;
const KIND_NEEDLE = 2;
const KIND_SNOWCAP = 3;
const KIND_GARLAND = 4;
const KIND_BALL = 5;
const KIND_LIGHT = 6;
const KIND_STAR = 7;
const KIND_GIFT = 8;
const KIND_RIBBON = 9;

function clamp(v: number, a: number, b: number) {
  return Math.max(a, Math.min(b, v));
}
function easeInOut(t: number) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function randNormal(rng: () => number) {
  let u = 0, v = 0;
  while (u === 0) u = rng();
  while (v === 0) v = rng();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}
function envelope(y: number) {
  const f = Math.max(0, Math.min(1, (y - Y0) / (Y1 - Y0)));
  return 0.03 + 0.84 * Math.pow(1 - f, 1.08);
}
function fibSphere(n: number): number[][] {
  const pts: number[][] = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const idx = i + 0.5;
    const y = 1 - (2 * idx) / n;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const th = golden * idx;
    pts.push([r * Math.cos(th), y, r * Math.sin(th)]);
  }
  return pts;
}

function buildTreeScene(density: number): { points: Pt[]; totalLights: number; target: { x: number; y: number; z: number } } {
  const rng = mulberry32(7);
  const points: Pt[] = [];
  const tips: { x: number; y: number; z: number; fracY: number; ang: number }[] = [];
  let lightCount = 0;
  const ornamentCenters: { x: number; y: number; z: number }[] = [];

  function addPoint(
    x: number, y: number, z: number,
    nx: number, ny: number, nz: number,
    r: number, g: number, b: number,
    kind: number, t0: number, ph = 0, shine = 0
  ) {
    const len = Math.hypot(nx, ny, nz) || 1;
    points.push({ x, y, z, nx: nx / len, ny: ny / len, nz: nz / len, r, g, b, kind, t0, ph, shine });
  }

  // 1. ground mound
  const maxGroundR = 1.48;
  const groundRings = Math.floor(46 * density);
  for (let ri = 0; ri <= groundRings; ri++) {
    const rad = (ri / groundRings) * maxGroundR;
    const count = Math.max(1, Math.floor(rad * 96 * density));
    for (let ci = 0; ci < count; ci++) {
      const ang = (ci / count) * TAU + ri * 0.21;
      const gx = rad * Math.cos(ang);
      const gz = rad * Math.sin(ang);
      const dome = 0.24 * Math.exp(-(rad * rad) / 0.85);
      const wave = 0.014 * Math.sin(gx * 5.2 + gz * 3.1) * Math.cos(gz * 4.8);
      const rimLip = rad > 1.25 ? 0.028 * Math.sin(((rad - 1.25) / 0.23) * Math.PI) : 0;
      const gy = dome + wave + rimLip - 0.04;
      const treeAO = rad < 0.72 ? 0.42 + 0.58 * (rad / 0.72) : 1.0;
      const giftDist = Math.hypot(gx - 0.52, gz - 0.34);
      const giftAO = giftDist < 0.36 ? 0.55 + 0.45 * (giftDist / 0.36) : 1.0;
      const shade = Math.min(1.05, (0.86 + 0.18 * (1 - rad / maxGroundR)) * treeAO * giftAO);
      const t0 = 0.02 + (rad / maxGroundR) * 1.05 + rng() * 0.08;
      addPoint(gx, gy, gz, gx * 0.34, 1.0, gz * 0.34, 0.86 * shade, 0.91 * shade, 1.0 * shade, KIND_GROUND, t0, rad * 4.0, 0.22);
    }
  }

  // 2. trunk
  for (let hi = 0; hi < 46; hi++) {
    const h = (hi / 45) * 0.58;
    for (let ai = 0; ai < 44; ai++) {
      const a = (ai / 44) * TAU;
      const rad = 0.088;
      const bark = 0.74 + 0.26 * Math.sin(h * 90 + a * 3);
      const t0 = 0.45 + (h / 0.58) * 0.72;
      addPoint(rad * Math.cos(a), h, rad * Math.sin(a), Math.cos(a), 0.06, Math.sin(a), 0.48 * bark, 0.29 * bark, 0.15 * bark, KIND_TRUNK, t0, 0, 0.05);
    }
  }

  // 3. needles
  const numTiers = 24;
  for (let i = 0; i < numTiers; i++) {
    const fracY = i / (numTiers - 1);
    const y = (Y0 + 0.02) + fracY * ((Y1 - 0.04) - (Y0 + 0.02));
    const R = envelope(y);
    const nb = Math.floor((8 + 12 * (1 - fracY)) * density);
    for (let b = 0; b < nb; b++) {
      const a = (TAU * b) / nb + i * 0.618 * TAU + randNormal(rng) * 0.08;
      const L = R * (0.84 + rng() * 0.24);
      const n = Math.floor((175 + 720 * L) * density);
      const dx = Math.cos(a), dz = Math.sin(a);
      const sx = -Math.sin(a), sz = Math.cos(a);
      for (let k = 0; k < n; k++) {
        const s = Math.pow(rng(), 0.64);
        const spread = (0.036 + 0.115 * s) * randNormal(rng);
        const sl = s * L;
        const yy = y + 0.072 * sl - 0.22 * (sl * sl) + 0.026 * randNormal(rng);
        const px = dx * sl + sx * spread;
        const pz = dz * sl + sz * spread;
        const nrmX = dx * 0.76 + randNormal(rng) * 0.22;
        const nrmY = 0.58 + randNormal(rng) * 0.22;
        const nrmZ = dz * 0.76 + randNormal(rng) * 0.22;
        const ao = 0.36 + 0.64 * Math.pow(s, 1.25);
        const tone = ao * (0.76 + rng() * 0.38);
        const t0 = 1.20 + 3.85 * fracY + 0.18 * s;
        const snowProb = (0.055 + 0.065 * fracY) * s;
        const isSnow = s > 0.44 && rng() < snowProb && nrmY > 0.34;
        if (isSnow) {
          addPoint(px, yy + 0.012, pz, 0, 1.0, 0, 0.92, 0.96, 1.0, KIND_SNOWCAP, t0 + 0.12, 0, 0.35);
        } else {
          const cr = (0.06 + 0.20 * tone) * ao;
          const cg = (0.28 + 0.58 * tone) * ao;
          const cb = (0.12 + 0.26 * tone) * ao;
          addPoint(px, yy, pz, nrmX, nrmY, nrmZ, cr, cg, cb, KIND_NEEDLE, t0, 0, 0.08);
        }
      }
      const tipL = L * 0.94;
      const tipY = y + 0.072 * tipL - 0.22 * tipL * tipL;
      tips.push({ x: dx * tipL, y: tipY, z: dz * tipL, fracY, ang: a });
    }
  }

  // 4. garland
  const garlandSteps = Math.floor(2200 * density);
  const turns = 3.6;
  for (let gi = 0; gi < garlandSteps; gi++) {
    const u = gi / (garlandSteps - 1);
    const yg = Y0 + 0.15 + (Y1 - Y0 - 0.44) * u;
    const ag = TAU * turns * u + 0.9;
    const swag = -0.062 * Math.abs(Math.sin(ag * 3.5));
    const rg = envelope(yg) * 0.985 + 0.034;
    const bx = rg * Math.cos(ag);
    const by = yg + swag;
    const bz = rg * Math.sin(ag);
    const t0 = 5.20 + 1.58 * u;
    for (let strand = 0; strand < 5; strand++) {
      const ox = bx + randNormal(rng) * 0.015;
      const oy = by + randNormal(rng) * 0.015;
      const oz = bz + randNormal(rng) * 0.015;
      addPoint(ox, oy, oz, Math.cos(ag), 0.58, Math.sin(ag), 1.0, 0.82, 0.22, KIND_GARLAND, t0, u * 16 + strand, 0.95);
    }
  }

  // 5. balls
  const ballSphere = fibSphere(56);
  const ballPalette: number[][] = [
    [0.95, 0.16, 0.20],
    [0.20, 0.48, 0.98],
    [0.98, 0.78, 0.14],
  ];
  for (let ti = 0; ti < tips.length; ti++) {
    const tip = tips[ti];
    if (tip.fracY > 0.91) continue;
    if (ti % 4 === 1) {
      const bCol = ballPalette[(ti >> 2) % ballPalette.length];
      const bRad = 0.049;
      const bx = tip.x * 0.965;
      const by = tip.y - 0.035;
      const bz = tip.z * 0.965;
      const t0 = 6.80 + tip.fracY * 1.38;
      for (const sp of ballSphere) {
        addPoint(bx + sp[0] * bRad, by + sp[1] * bRad, bz + sp[2] * bRad, sp[0], sp[1], sp[2], bCol[0], bCol[1], bCol[2], KIND_BALL, t0, ti * 0.45, 1.0);
      }
      ornamentCenters.push({ x: bx, y: by, z: bz });
    }
  }

  // 6. lights
  const lightPalette: number[][] = [
    [1.0, 0.93, 0.72],
    [1.0, 0.78, 0.22],
    [1.0, 0.28, 0.28],
    [0.28, 0.92, 1.0],
    [0.32, 0.98, 0.54],
  ];
  const stepStride = Math.max(1, Math.floor(tips.length / 170));
  for (let i = 0; i < tips.length && lightCount < 170; i += stepStride) {
    const tip = tips[i];
    const lCol = lightPalette[lightCount % lightPalette.length];
    const t0 = 8.20 + (lightCount / 170) * 1.35;
    addPoint(tip.x * 1.018, tip.y + 0.006, tip.z * 1.018, tip.x, 0.35, tip.z, lCol[0], lCol[1], lCol[2], KIND_LIGHT, t0, lightCount * 0.73, 1.0);
    lightCount++;
  }
  for (let i = 1; i < tips.length && lightCount < 170; i += 2) {
    const tip = tips[i];
    const lCol = lightPalette[lightCount % lightPalette.length];
    const t0 = 8.20 + (lightCount / 170) * 1.35;
    addPoint(tip.x * 1.012, tip.y + 0.004, tip.z * 1.012, tip.x, 0.35, tip.z, lCol[0], lCol[1], lCol[2], KIND_LIGHT, t0, lightCount * 0.73, 1.0);
    lightCount++;
  }

  // 7. star
  const starY = 2.63;
  for (let s = 0; s < 340; s++) {
    const ang = (s / 340) * TAU;
    const innerOuter = Math.cos(5 * ang);
    const rMax = 0.16 * (0.46 + 0.54 * Math.pow(Math.max(0, innerOuter), 1.45) + 0.10 * Math.abs(innerOuter));
    const fill = Math.sqrt(rng());
    const rad = rMax * fill;
    const sx = rad * Math.sin(ang);
    const sy = starY + rad * Math.cos(ang);
    const sz = (rng() - 0.5) * 0.045 * (1 - fill * 0.45);
    addPoint(sx, sy, sz, 0, 0.3, 1, 1.0, 0.95, 0.50, KIND_STAR, 8.70, s * 0.08, 1.0);
    addPoint(sz, sy, sx, 1, 0.3, 0, 1.0, 0.92, 0.42, KIND_STAR, 8.70, s * 0.08, 1.0);
  }

  // 8. gifts
  const gifts = [
    { x: 0.46, z: 0.44, w: 0.30, h: 0.23, d: 0.28, rot: -0.28, box: [0.13, 0.35, 0.88], rib: [0.99, 0.83, 0.14], bowAccent: [1.0, 0.92, 0.35], t0: 9.60 },
    { x: 0.73, z: 0.18, w: 0.24, h: 0.19, d: 0.23, rot: 0.30, box: [0.90, 0.16, 0.18], rib: [0.98, 0.96, 0.88], bowAccent: [1.0, 0.86, 0.30], t0: 10.25 },
  ];
  for (const g of gifts) {
    const cosR = Math.cos(g.rot), sinR = Math.sin(g.rot);
    const hw = g.w / 2, hd = g.d / 2;
    const step = 0.017;
    const baseY = 0.11;
    for (let u = -hw; u <= hw; u += step) {
      for (let v = -hd; v <= hd; v += step) {
        const isRib = Math.abs(u) < 0.025 || Math.abs(v) < 0.025;
        const col = isRib ? g.rib : g.box;
        const rx = u * cosR - v * sinR + g.x;
        const rz = u * sinR + v * cosR + g.z;
        addPoint(rx, baseY + g.h, rz, 0, 1, 0, col[0], col[1], col[2], isRib ? KIND_RIBBON : KIND_GIFT, g.t0, 0, 0.5);
      }
    }
    const bowCol = g.bowAccent || g.rib;
    for (let ba = 0; ba < TAU; ba += 0.14) {
      const loopR = 0.065 * Math.abs(Math.sin(2 * ba));
      const bu = loopR * Math.cos(ba);
      const bv = loopR * Math.sin(ba);
      const by = baseY + g.h + 0.02 + 0.026 * Math.abs(Math.sin(2 * ba));
      const rx = bu * cosR - bv * sinR + g.x;
      const rz = bu * sinR + bv * cosR + g.z;
      addPoint(rx, by, rz, 0, 1, 0, bowCol[0], bowCol[1], bowCol[2], KIND_RIBBON, g.t0 + 0.25, 0, 0.9);
    }
    for (let u = -hw; u <= hw; u += step) {
      for (let y = 0; y <= g.h; y += step) {
        const isRib = Math.abs(u) < 0.025 || Math.abs(y - g.h * 0.5) < 0.02;
        const col = isRib ? g.rib : g.box;
        for (const sgn of [-1, 1]) {
          const lx = u, lz = sgn * hd;
          const rx = lx * cosR - lz * sinR + g.x;
          const rz = lx * sinR + lz * cosR + g.z;
          const nx = -sgn * sinR, nz = sgn * cosR;
          addPoint(rx, baseY + y, rz, nx, 0.12, nz, col[0], col[1], col[2], isRib ? KIND_RIBBON : KIND_GIFT, g.t0, 0, 0.4);
        }
      }
    }
    for (let v = -hd; v <= hd; v += step) {
      for (let y = 0; y <= g.h; y += step) {
        const isRib = Math.abs(v) < 0.025 || Math.abs(y - g.h * 0.5) < 0.02;
        const col = isRib ? g.rib : g.box;
        for (const sgn of [-1, 1]) {
          const lx = sgn * hw, lz = v;
          const rx = lx * cosR - lz * sinR + g.x;
          const rz = lx * sinR + lz * cosR + g.z;
          const nx = sgn * cosR, nz = sgn * sinR;
          addPoint(rx, baseY + y, rz, nx, 0.12, nz, col[0], col[1], col[2], isRib ? KIND_RIBBON : KIND_GIFT, g.t0, 0, 0.4);
        }
      }
    }
  }

  // pick a target ornament (red-ish ball center) for camera zoom
  const target = ornamentCenters.length
    ? ornamentCenters[Math.floor(ornamentCenters.length / 3)]
    : { x: 0, y: 1.2, z: 0 };

  return { points, totalLights: lightCount, target };
}

function generateStarfield(count: number) {
  const rng = mulberry32(2026);
  const stars: { nx: number; ny: number; glyph: string; isIceBlue: boolean; phase: number; speed: number; baseAlpha: number }[] = [];
  for (let i = 0; i < count; i++) {
    const isIceBlue = rng() < 0.42;
    const isAsterisk = rng() < 0.24;
    stars.push({
      nx: rng(),
      ny: rng() * 0.88,
      glyph: isAsterisk ? "*" : ".",
      isIceBlue,
      phase: rng() * TAU,
      speed: 1.5 + rng() * 2.6,
      baseAlpha: 0.28 + rng() * 0.65,
    });
  }
  return stars;
}

export function createController(
  canvas: HTMLCanvasElement,
  name: string,
  width: number,
  height: number,
  onEnd?: () => void
) {
  const ctx = canvas.getContext("2d")!;
  const isMobile = typeof window !== "undefined" && window.innerWidth < 768;
  const density = isMobile ? 0.5 : 1.0;
  const scene = buildTreeScene(density);
  const pts = scene.points;
  const target = scene.target;

  let resScale = width / Math.max(1, canvas.clientWidth || width);
  if (!isFinite(resScale) || resScale <= 0) resScale = 1;

  const reducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let W = 0, H = 0, dpr = 1;
  let cols = 0, rows = 0;
  let cellW = 8, cellH = 14;
  let zBuffer: Float32Array = new Float32Array(0);
  let charBuffer: (string | null)[] = [];
  let colorBuffer: string[] = [];
  let glowTypeBuffer: Uint8Array = new Uint8Array(0);
  let glowColorBuffer: string[] = [];

  let stars = generateStarfield(isMobile ? 80 : 145);
  let finalCache: HTMLCanvasElement | null = null;
  let nameCache: HTMLCanvasElement | null = null;
  const snow: { x: number; y: number; v: number; s: number; drift: number; phase: number }[] = [];
  function rebuildSnow() {
    snow.length = 0;
    const n = isMobile ? 60 : 105;
    for (let i = 0; i < n; i++) {
      snow.push({
        x: Math.random() * (W || width),
        y: Math.random() * (H || height),
        v: 0.25 + Math.random() * 0.9,
        s: 0.4 + Math.random() * 1.4,
        drift: -0.3 + Math.random() * 0.6,
        phase: Math.random() * TAU,
      });
    }
  }

  let simTime = 0;
  let playing = false;
  let isPaused = false;
  let autoRotAngle = 0;
  let lastFrameTime = 0;
  let fpsSmooth = 30;
  let raf = 0;

  const LDX = 0.44, LDY = 0.72, LDZ = 0.54;
  const lLen = Math.hypot(LDX, LDY, LDZ);
  const NLX = LDX / lLen, NLY = LDY / lLen, NLZ = LDZ / lLen;

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const clientW = Math.max(320, rect.width || window.innerWidth || width);
    const clientH = Math.max(240, rect.height || window.innerHeight || height);
    const cssW = Math.max(320, clientW * resScale);
    const cssH = Math.max(240, clientH * resScale);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(cssW * dpr);
    canvas.height = Math.floor(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const targetCols = cssW > 550 ? Math.floor(cssW / 4.2) : 90;
    cellW = cssW / targetCols;
    cellH = cellW * 1.78;
    cols = Math.max(60, Math.floor(cssW / cellW));
    rows = Math.max(40, Math.floor(cssH / cellH));
    W = cssW;
    H = cssH;
    const total = cols * rows;
    zBuffer = new Float32Array(total);
    charBuffer = new Array(total).fill(null);
    colorBuffer = new Array(total).fill("");
    glowTypeBuffer = new Uint8Array(total);
    glowColorBuffer = new Array(total).fill("");
    stars = generateStarfield(isMobile ? 80 : 145);
    finalCache = null;
    nameCache = null;
    rebuildSnow();
  }

  resizeCanvas();
  const onResize = () => resizeCanvas();
  window.addEventListener("resize", onResize);

  const DURATION = 34;

  function renderAt(t: number) {
    simTime = t;

    zBuffer.fill(-9999);
    charBuffer.fill(null);
    glowTypeBuffer.fill(0);

    // sky gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, H);
    skyGrad.addColorStop(0, "#05070c");
    skyGrad.addColorStop(0.65, "#070a12");
    skyGrad.addColorStop(1, "#090d16");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, H);

    const fontSize = Math.max(7.2, Math.min(9.5, cellH * 0.98));
    ctx.font = `600 ${fontSize.toFixed(1)}px "JetBrains Mono", "Fira Code", monospace`;
    ctx.textBaseline = "top";

    // stars
    for (let i = 0; i < stars.length; i++) {
      const st = stars[i];
      const twinkle = 0.42 + 0.58 * Math.sin(simTime * st.speed + st.phase);
      const alpha = (st.baseAlpha * twinkle).toFixed(2);
      ctx.fillStyle = st.isIceBlue
        ? `rgba(147, 197, 253, ${alpha})`
        : `rgba(241, 245, 249, ${alpha})`;
      ctx.fillText(st.glyph, st.nx * W, st.ny * H);
    }

    // house interior (static ASCII background)
    drawHouse(simTime);

    // phase logic
    let focusStrength = 0;
    let zoomScale = 1.0;
    let dim = 0;
    let showName = false;
    let nameProgress = 0;
    let showFinal = false;
    let finalProgress = 0;

    if (t >= 16 && t < 21) {
      const u = easeInOut(clamp((t - 16) / 5, 0, 1));
      focusStrength = u;
      zoomScale = 1.0 + u * 1.6;
      dim = u * 0.55;
      showName = t >= 18;
      nameProgress = showName ? easeInOut(clamp((t - 18) / 3, 0, 1)) : 0;
    } else if (t >= 21 && t < 24) {
      focusStrength = 1.0;
      zoomScale = 2.6;
      dim = 0.55;
      showName = true;
      nameProgress = easeInOut(clamp((t - 18) / 3, 0, 1));
    } else if (t >= 24) {
      const u = easeInOut(clamp((t - 24) / 4, 0, 1));
      focusStrength = 1 - u;
      zoomScale = 2.6 - u * 1.6;
      dim = 0.55 - u * 0.15;
      showFinal = true;
      finalProgress = easeInOut(clamp((t - 24) / 3, 0, 1));
      showName = t < 26.5;
      nameProgress = showName ? 1 : 0;
    }

    // dim overlay (dims background before tree)
    if (dim > 0) {
      ctx.fillStyle = `rgba(0,0,0,${dim * 0.6})`;
      ctx.fillRect(0, 0, W, H);
    }

    const totalYaw = autoRotAngle;
    const cosY = Math.cos(totalYaw);
    const sinY = Math.sin(totalYaw);
    const userPitch = 0.14;
    const cosP = Math.cos(userPitch);
    const sinP = Math.sin(userPitch);

    const charAspect = cellH / cellW;
    const baseScale = Math.min(rows * 0.345, (cols / charAspect) * 0.415) * zoomScale;
    const centerX = cols * 0.5;
    const centerY = rows * (0.875 - 0.375 * focusStrength);
    const camDist = 4.65;

    const fx = target.x * focusStrength;
    const fy = target.y * focusStrength;
    const fz = target.z * focusStrength;


    for (let i = 0; i < pts.length; i++) {
      const pt = pts[i];
      if (pt.t0 > simTime) continue;
      const age = simTime - pt.t0;
      const appear = age < 0.24 ? age / 0.24 : 1.0;

      const px = pt.x - fx;
      const py = pt.y - fy;
      const pz = pt.z - fz;

      const rx = px * cosY - pz * sinY;
      const rz1 = px * sinY + pz * cosY;
      const ry1 = py;
      const ry = ry1 * cosP - rz1 * sinP;
      const rz = ry1 * sinP + rz1 * cosP;

      const zCam = camDist - rz;
      if (zCam <= 0.5) continue;
      const persp = camDist / zCam;

      const sx = Math.round(centerX + rx * baseScale * charAspect * persp);
      const sy = Math.round(centerY - ry * baseScale * persp);
      if (sx < 0 || sx >= cols || sy < 0 || sy >= rows) continue;

      const cellIdx = sy * cols + sx;
      const zBias = (pt.kind === KIND_LIGHT || pt.kind === KIND_STAR) ? 0.06 : 0;
      const depth = rz + zBias;
      if (depth <= zBuffer[cellIdx]) continue;
      zBuffer[cellIdx] = depth;

      const rnx = (pt.nx) * cosY - (pt.nz) * sinY;
      const rnz1 = (pt.nx) * sinY + (pt.nz) * cosY;
      const rny = (pt.ny) * cosP - rnz1 * sinP;
      const rnz = (pt.ny) * sinP + rnz1 * cosP;

      const ndotl = Math.max(0, rnx * NLX + rny * NLY + rnz * NLZ);
      const halfX = NLX, halfY = NLY, halfZ = NLZ + 1;
      const hLen = Math.hypot(halfX, halfY, halfZ) || 1;
      const ndoth = Math.max(0, (rnx * halfX + rny * halfY + rnz * halfZ) / hLen);
      const spec = pt.shine * Math.pow(ndoth, 18);

      const lum = (0.30 + 0.70 * ndotl + spec * 0.85) * appear;
      const rampIdx = Math.min(RAMP_LEN - 1, Math.max(1, Math.floor(lum * (RAMP_LEN - 1))));
      let glyph = ASCII_RAMP[rampIdx];

      let cr = pt.r * lum;
      let cg = pt.g * lum;
      let cb = pt.b * lum;
      let gType = 0;

      switch (pt.kind) {
        case KIND_GROUND: {
          const waveLum = Math.min(1, lum * (0.88 + 0.14 * Math.sin(pt.ph)));
          const gIdx = Math.min(RAMP_LEN - 1, Math.max(1, Math.floor(waveLum * (RAMP_LEN - 4))));
          glyph = ASCII_RAMP[gIdx];
          break;
        }
        case KIND_NEEDLE: {
          const nIdx = Math.min(RAMP_LEN - 3, Math.max(4, Math.floor(lum * (RAMP_LEN - 4))));
          glyph = ASCII_RAMP[nIdx];
          break;
        }
        case KIND_SNOWCAP: {
          glyph = lum > 0.65 ? "#" : "*";
          cr = Math.min(1, pt.r * (0.82 + 0.25 * ndotl));
          cg = Math.min(1, pt.g * (0.86 + 0.25 * ndotl));
          cb = 1.0;
          break;
        }
        case KIND_GARLAND: {
          const shimmer = 0.84 + 0.24 * Math.sin(simTime * 5.0 + pt.ph);
          glyph = shimmer > 0.96 ? "@" : (shimmer > 0.82 ? "#" : "*");
          cr = Math.min(1, pt.r * shimmer * (0.76 + 0.45 * ndotl));
          cg = Math.min(1, pt.g * shimmer * (0.76 + 0.45 * ndotl));
          cb = Math.min(1, pt.b * shimmer);
          break;
        }
        case KIND_BALL: {
          if (spec > 0.36) {
            glyph = "@";
            cr = Math.min(1, cr + 0.68);
            cg = Math.min(1, cg + 0.68);
            cb = Math.min(1, cb + 0.68);
            gType = 3;
          } else {
            const bIdx = Math.min(RAMP_LEN - 2, Math.max(12, Math.floor(lum * (RAMP_LEN - 2))));
            glyph = ASCII_RAMP[bIdx];
          }
          break;
        }
        case KIND_LIGHT: {
          const pulse = 0.40 + 0.60 * Math.sin(simTime * 4.8 + pt.ph);
          glyph = pulse > 0.72 ? "@" : (pulse > 0.42 ? "$" : "*");
          const boost = 0.68 + 0.75 * pulse;
          cr = Math.min(1, pt.r * boost + (pulse > 0.80 ? 0.35 : 0));
          cg = Math.min(1, pt.g * boost + (pulse > 0.80 ? 0.35 : 0));
          cb = Math.min(1, pt.b * boost + (pulse > 0.80 ? 0.35 : 0));
          if (pulse > 0.52) gType = 1;
          break;
        }
        case KIND_STAR: {
          const gleam = 0.82 + 0.18 * Math.sin(simTime * 6.2 + pt.ph);
          glyph = gleam > 0.90 ? "@" : "$";
          cr = 1.0;
          cg = Math.min(1, 0.92 * gleam + 0.10);
          cb = Math.min(1, 0.48 * gleam + 0.16);
          gType = 2;
          break;
        }
        case KIND_GIFT: {
          const giftChars = ["*", "+", "#", "$", "%", "@", "&", "=", "/", "\\", "|", "."];
          const gi = Math.abs(Math.floor(pt.x * 13 + pt.y * 7 + pt.z * 11 + pt.ph * 3)) % giftChars.length;
          glyph = giftChars[gi];
          const gIdx = Math.min(RAMP_LEN - 3, Math.max(10, Math.floor(lum * (RAMP_LEN - 4))));
          if (lum > 0.82) glyph = giftChars[(gi + 3) % giftChars.length];
          break;
        }
        case KIND_RIBBON: {
          const ribChars = ["@", "#", "$", "%", "&", "=", "+", "*"];
          const ri = Math.abs(Math.floor(pt.x * 9 + pt.y * 5 + pt.z * 13 + pt.ph * 2)) % ribChars.length;
          glyph = ribChars[ri];
          cr = Math.min(1, pt.r * (0.80 + 0.32 * ndotl));
          cg = Math.min(1, pt.g * (0.80 + 0.32 * ndotl));
          cb = Math.min(1, pt.b * (0.80 + 0.32 * ndotl));
          break;
        }
      }

      const R255 = Math.min(255, Math.max(0, (cr * 255) | 0));
      const G255 = Math.min(255, Math.max(0, (cg * 255) | 0));
      const B255 = Math.min(255, Math.max(0, (cb * 255) | 0));

      charBuffer[cellIdx] = glyph;
      colorBuffer[cellIdx] = `rgb(${R255},${G255},${B255})`;
      glowTypeBuffer[cellIdx] = gType;
      if (gType > 0) glowColorBuffer[cellIdx] = `rgba(${R255},${G255},${B255},`;
    }

    // bloom
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let r = 0; r < rows; r++) {
      const rowOffset = r * cols;
      const py = r * cellH + cellH * 0.5;
      for (let c = 0; c < cols; c++) {
        const idx = rowOffset + c;
        const gType = glowTypeBuffer[idx];
        if (gType > 0) {
          const px = c * cellW + cellW * 0.5;
          const rad = gType === 2 ? cellH * 2.1 : (gType === 1 ? cellH * 1.45 : cellH * 0.95);
          const baseCol = glowColorBuffer[idx];
          const grad = ctx.createRadialGradient(px, py, 0, px, py, rad);
          if (gType === 2) {
            grad.addColorStop(0, "rgba(254, 240, 138, 0.34)");
            grad.addColorStop(0.5, "rgba(250, 204, 21, 0.12)");
            grad.addColorStop(1, "rgba(250, 204, 21, 0)");
          } else if (gType === 1) {
            grad.addColorStop(0, `${baseCol}0.32)`);
            grad.addColorStop(0.55, `${baseCol}0.10)`);
            grad.addColorStop(1, `${baseCol}0)`);
          } else {
            grad.addColorStop(0, "rgba(255, 255, 255, 0.22)");
            grad.addColorStop(1, "rgba(255, 255, 255, 0)");
          }
          ctx.fillStyle = grad;
          ctx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
        }
      }
    }
    ctx.restore();

    // render glyphs
    for (let r = 0; r < rows; r++) {
      const rowOffset = r * cols;
      const py = r * cellH;
      for (let c = 0; c < cols; c++) {
        const idx = rowOffset + c;
        const ch = charBuffer[idx];
        if (ch !== null) {
          ctx.fillStyle = colorBuffer[idx];
          ctx.fillText(ch, c * cellW, py);
        }
      }
    }

    // star cross-flare
    if (simTime >= 8.70) {
      const starAge = Math.min(1, (simTime - 8.70) / 0.45);
      // place flare at top center of canvas
      const flareX = W * 0.5;
      const flareY = H * 0.12;
      const pulse = (0.78 + 0.22 * Math.sin(simTime * 5.8)) * starAge * (1 - focusStrength * 0.6);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const coreGlow = ctx.createRadialGradient(flareX, flareY, 0, flareX, flareY, cellH * 4.2);
      coreGlow.addColorStop(0, `rgba(254, 249, 195, ${(0.55 * pulse).toFixed(2)})`);
      coreGlow.addColorStop(0.45, `rgba(250, 204, 21, ${(0.20 * pulse).toFixed(2)})`);
      coreGlow.addColorStop(1, "rgba(250, 204, 21, 0)");
      ctx.fillStyle = coreGlow;
      ctx.beginPath();
      ctx.arc(flareX, flareY, cellH * 4.2, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = `rgba(254, 240, 138, ${(0.38 * pulse).toFixed(2)})`;
      ctx.lineWidth = 1.1;
      const rayLen = cellH * 3.1 * pulse;
      ctx.beginPath();
      ctx.moveTo(flareX - rayLen, flareY);
      ctx.lineTo(flareX + rayLen, flareY);
      ctx.moveTo(flareX, flareY - rayLen);
      ctx.lineTo(flareX, flareY + rayLen);
      ctx.stroke();
      ctx.restore();
    }

    // snow
    ctx.fillStyle = "#e6f0ff";
    for (const s of snow) {
      const yy = (s.y + simTime * 12 * s.v) % H;
      const xx = (s.x + Math.sin(simTime * 0.8 + s.phase) * s.drift * 20 + simTime * 3 * s.drift) % W;
      const a = 0.4 + s.s * 0.3;
      ctx.globalAlpha = a;
      ctx.font = `${Math.max(8, s.s * 4)}px monospace`;
      ctx.fillText(s.s > 1.0 ? "*" : ".", (xx + W) % W, (yy + H) % H);
    }
    ctx.globalAlpha = 1;

    // name reveal inside an ASCII ornament
    if (showName) {
      const R = Math.min(W * 0.40, H * 0.36) * (0.6 + 0.4 * nameProgress);
      const ox = W / 2;
      const oy = H / 2;
      // hanging string
      ctx.save();
      ctx.strokeStyle = "rgba(200,180,120,0.8)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(ox, oy - R - cellH * 4);
      ctx.lineTo(ox, oy - R);
      ctx.stroke();
      // ornament ring made of ASCII glyphs
      const ringChars = ["@", "#", "*", "+", "$", "%"];
      const ringCount = Math.max(24, Math.floor(R * 0.8));
      ctx.font = `bold ${Math.max(9, Math.floor(cellH * 0.95))}px monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (let i = 0; i < ringCount; i++) {
        const a = (i / ringCount) * TAU + simTime * 0.6;
        const rx = ox + Math.cos(a) * R;
        const ry = oy + Math.sin(a) * R;
        const shimmer = 0.7 + 0.3 * Math.sin(simTime * 3.2 + i * 0.4);
        ctx.globalAlpha = 0.85 * nameProgress;
        ctx.fillStyle = i % 3 === 0 ? "#ff4d4d" : (i % 2 === 0 ? "#ffd700" : "#ffffff");
        ctx.shadowColor = "#ffd700";
        ctx.shadowBlur = 12 * shimmer;
        ctx.fillText(ringChars[i % ringChars.length], rx, ry);
      }
      // dark fill so the name reads clearly over the tree
      ctx.globalAlpha = 0.82 * nameProgress;
      ctx.fillStyle = "#140a0c";
      ctx.beginPath();
      ctx.arc(ox, oy, R - cellH * 0.6, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 0.10 * nameProgress;
      ctx.fillStyle = "#ff4d4d";
      ctx.beginPath();
      ctx.arc(ox, oy, R - cellH * 0.6, 0, TAU);
      ctx.fill();
      ctx.restore();

      // name as ASCII art inside ornament
      const maxW = W * 0.82;
      const maxScale = Math.max(8, Math.floor(H * 0.06));
      const scale = fitScale(name, maxW, maxScale);
      const colorFn = (ci: number, r: number, c: number, t: number) => {
        const mid = Math.floor(name.length / 2);
        if (ci === mid) return "#ff4d4d";
        return ci % 2 === 0 ? "#ffd700" : "#ffffff";
      };
      const chars = ["@", "#", "*", "+", "$"];
      ctx.save();
      ctx.shadowColor = "#ffd700";
      ctx.shadowBlur = 18 * nameProgress;
      if (nameProgress >= 0.99) {
        if (!nameCache) {
          nameCache = document.createElement('canvas');
          nameCache.width = W;
          nameCache.height = H;
          const nctx = nameCache.getContext('2d')!;
          nctx.shadowColor = "#ffd700";
          nctx.shadowBlur = 18;
          drawAsciiText(nctx, name, ox, oy, scale, 0, 1, colorFn, chars, "center");
        }
        ctx.globalAlpha = Math.min(1, nameProgress * 1.6);
        ctx.drawImage(nameCache, 0, 0);
      } else {
        drawAsciiText(ctx, name, ox, oy, scale, simTime, nameProgress, colorFn, chars, "center");
      }
      ctx.restore();
    }

    // final greeting (ASCII art) — cached to offscreen canvas for performance
    if (showFinal) {
      if (!finalCache) {
        finalCache = document.createElement('canvas');
        finalCache.width = W;
        finalCache.height = H;
        const fctx = finalCache.getContext('2d')!;
        fctx.fillStyle = `rgba(5,7,12,0.55)`;
        fctx.fillRect(W * 0.06, H * 0.12, W * 0.88, H * 0.76);
        const gold = (ci: number, r: number, c: number, t: number) => "#ffd700";
        const topText = "YANGI YILINGIZ";
        const bottomText = "YANGI YILINGIZ MUBORAK BO'LSIN!";
        const nameText = normalizeText(name);
        fctx.shadowColor = "#ffd700";
        fctx.shadowBlur = 20;
        const topScale = fitScale(topText, W * 0.86, Math.max(4, Math.floor(H * 0.05)));
        drawAsciiText(fctx, topText, W / 2, H * 0.22, topScale, 0, 1, gold, ["@", "#", "*"], "center");
        fctx.shadowColor = "#ffffff";
        fctx.shadowBlur = 26;
        const nameScale = fitScale(nameText, W * 0.9, Math.max(6, Math.floor(H * 0.09)));
        const nameColorFn = (ci: number, r: number, c: number, t: number) => {
          const mid = Math.floor(nameText.length / 2);
          if (ci === mid) return "#ff4d4d";
          return ci % 2 === 0 ? "#ffd700" : "#ffffff";
        };
        drawAsciiText(fctx, nameText, W / 2, H / 2, nameScale, 0, 1, nameColorFn, ["@", "#", "*", "+", "$"], "center");
        fctx.shadowColor = "#ffd700";
        fctx.shadowBlur = 16;
        const bottomScale = fitScale(bottomText, W * 0.92, Math.max(3, Math.floor(H * 0.035)));
        drawAsciiText(fctx, bottomText, W / 2, H * 0.78, bottomScale, 0, 1, gold, ["@", "#", "*"], "center");
      }
      ctx.save();
      ctx.globalAlpha = finalProgress * (0.85 + 0.15 * Math.sin(simTime * 2.4));
      ctx.drawImage(finalCache, 0, 0);
      ctx.restore();
      return;
    }
  }

  function drawHouse(t: number) {
    // floor band
    ctx.fillStyle = "#3a2a18";
    const floorY = Math.floor(H * 0.78);
    ctx.font = `${Math.max(8, cellH * 0.9)}px monospace`;
    ctx.textBaseline = "top";
    for (let y = floorY; y < H; y += cellH) {
      let row = "";
      for (let x = 0; x < W; x += cellW) {
        const i = (x / cellW + y / cellH) | 0;
        row += i % 7 === 0 ? "_" : (i % 3 === 0 ? "-" : ".");
      }
      ctx.fillStyle = `rgba(90,60,30,${0.5 + 0.1 * Math.sin(t + y)})`;
      ctx.fillText(row, 0, y);
    }

    // left wall texture
    ctx.fillStyle = "rgba(60,45,30,0.35)";
    for (let y = 0; y < floorY; y += cellH) {
      let row = "";
      for (let x = 0; x < W * 0.32; x += cellW) {
        const i = (x / cellW + y / cellH) | 0;
        row += i % 5 === 0 ? "#" : (i % 2 === 0 ? ":" : ".");
      }
      ctx.fillText(row, 0, y);
    }

    // right wall texture
    ctx.fillStyle = "rgba(60,45,30,0.35)";
    for (let y = 0; y < floorY; y += cellH) {
      let row = "";
      for (let x = W * 0.68; x < W; x += cellW) {
        const i = (x / cellW + y / cellH) | 0;
        row += i % 5 === 0 ? "#" : (i % 2 === 0 ? ":" : ".");
      }
      ctx.fillText(row, W * 0.68, y);
    }

    // window (right) as ASCII art
    const wx = W * 0.72, wy = H * 0.2, ww = W * 0.2, wh = H * 0.35;
    const wCols = Math.max(6, Math.floor(ww / cellW));
    const wRows = Math.max(4, Math.floor(wh / (cellH * 0.9)));
    ctx.font = `${Math.max(8, cellH * 0.9)}px monospace`;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    for (let r = 0; r < wRows; r++) {
      for (let c = 0; c < wCols; c++) {
        const x = wx + c * cellW;
        const y = wy + r * cellH * 0.9;
        const isFrame = r === 0 || r === wRows - 1 || c === 0 || c === wCols - 1 || c === Math.floor(wCols / 2) || r === Math.floor(wRows / 2);
        let ch = ".";
        if (isFrame) ch = (r === 0 || r === wRows - 1) ? "-" : (c === 0 || c === wCols - 1 || c === Math.floor(wCols / 2) || r === Math.floor(wRows / 2) ? "|" : "-");
        if (r === 0 && (c === 0 || c === wCols - 1)) ch = "+";
        if (r === wRows - 1 && (c === 0 || c === wCols - 1)) ch = "+";
        if (r === Math.floor(wRows / 2) && (c === 0 || c === wCols - 1 || c === Math.floor(wCols / 2))) ch = "+";
        ctx.fillStyle = isFrame ? "rgba(90,70,50,0.9)" : "rgba(100,140,200,0.5)";
        if (!isFrame) {
          const si = (c * 7 + r * 13) % 25;
          const sx = wx + ((si * 37 + t * 8) % ww);
          const sy = wy + ((si * 53 + t * 18) % wh);
          if (Math.abs(x - sx) < cellW && Math.abs(y - sy) < cellH * 0.9) ch = (si % 3 === 0 ? "*" : ".");
          ctx.fillStyle = "rgba(220,235,255,0.8)";
        }
        ctx.fillText(ch, x, y);
      }
    }

    // fireplace (left) as ASCII art, with a live ASCII flame (same glyph grammar as the tree)
    const fx = W * 0.1, fy = H * 0.5, fw = W * 0.16, fh = H * 0.26;
    const fCols = Math.max(5, Math.floor(fw / cellW));
    const fRows = Math.max(5, Math.floor(fh / (cellH * 0.9)));
    const rowH = cellH * 0.9;
    ctx.font = `${Math.max(8, rowH)}px monospace`;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    const FIRE_RAMP = " .'^~+*#%@";
    const fireTopRow = 1;
    const logRow = fRows - 2;
    for (let r = 0; r < fRows; r++) {
      for (let c = 0; c < fCols; c++) {
        const x = fx + c * cellW;
        const y = fy + r * rowH;
        const isFrame = r === 0 || r === fRows - 1 || c === 0 || c === fCols - 1;
        if (isFrame) {
          const ch = r === 0 ? "=" : c === 0 || c === fCols - 1 ? "|" : "_";
          ctx.fillStyle = "rgba(90,65,40,0.95)";
          ctx.fillText(ch, x, y);
          continue;
        }
        if (r === logRow) {
          // logs with glowing embers
          const ember = 0.55 + 0.45 * Math.sin(t * 7.5 + c * 1.9 + (c % 2) * 0.8);
          const ch = c % 4 === 2 ? "#" : c % 2 === 0 ? "=" : "-";
          ctx.globalAlpha = 0.55 + 0.45 * ember;
          ctx.fillStyle = ember > 0.35 ? "#ff8a2a" : "#c2571a";
          ctx.fillText(ch, x, y);
          ctx.globalAlpha = 1;
          continue;
        }
        // flame cell: heat field with sway and turbulence, glyph picked from the fire ramp
        const u = ((c - 1) / Math.max(1, fCols - 3)) * 2 - 1;
        const alt = 1 - (r - fireTopRow) / Math.max(1, logRow - fireTopRow); // 0 at flame base .. 1 at top
        const sway = Math.sin(t * 3.1 + alt * 4.2) * 0.24 * alt + Math.sin(t * 5.7 - alt * 6.0 + 1.7) * 0.11 * alt;
        const uu = u - sway;
        const reach = 0.95 - 0.5 * alt; // wide at the base, narrows upward
        const lateral = Math.abs(uu) / reach;
        let heat = 1.0 - alt * 0.95 - lateral * 1.08;
        heat += Math.sin(uu * 5.5 + t * 4.6 + alt * 3.0) * 0.17;
        heat += Math.sin(uu * 9.0 - t * 7.3 + alt * 7.0 + 1.3) * 0.11;
        heat += Math.sin(t * 10.4 + alt * 12.0 - uu * 2.5) * 0.09;
        heat += Math.sin(uu * 14.0 + alt * 9.0 - t * 5.2) * 0.07;
        heat = clamp(heat, 0, 1);
        const ri = Math.floor(heat * (FIRE_RAMP.length - 1) + 0.35);
        if (ri <= 0) continue;
        const ch = FIRE_RAMP[ri];
        ctx.fillStyle =
          heat > 0.82 ? "#fff6c8" :
          heat > 0.64 ? "#ffd84a" :
          heat > 0.48 ? "#ffab2e" :
          heat > 0.32 ? "#ff7a16" :
          heat > 0.18 ? "#e0450f" : "#8f2408";
        ctx.globalAlpha = 0.55 + 0.45 * clamp(heat * 1.5, 0, 1);
        ctx.fillText(ch, x, y);
        ctx.globalAlpha = 1;
      }
    }
    // rising sparks and embers
    const baseY = fy + logRow * rowH;
    const sparkTop = fy + fireTopRow * rowH;
    const sparkCount = Math.max(8, Math.min(24, Math.round(fCols * 1.4)));
    for (let i = 0; i < sparkCount; i++) {
      const h1 = Math.abs(Math.sin(i * 12.9898 + 0.3) * 43758.5453) % 1;
      const h2 = Math.abs(Math.sin(i * 78.233 + 1.7) * 24634.6345) % 1;
      const h3 = Math.abs(Math.sin(i * 37.719 + 4.2) * 15731.743) % 1;
      const period = 1.4 + h1 * 1.8;
      const age = (((t / period + h2) % 1) + 1) % 1;
      if (age > 0.86) continue;
      const lt = age / 0.86;
      const sx = fx + cellW * 1.4 + h3 * (fw - cellW * 2.8) + Math.sin(t * 2.4 + i * 1.9) * cellW * 1.3 * lt + (h1 - 0.5) * cellW * 2 * lt;
      const sy = baseY - lt * (baseY - sparkTop) * (0.75 + h2 * 0.3);
      const flick = 0.6 + 0.4 * Math.sin(t * 13.0 + i * 2.1);
      ctx.globalAlpha = clamp((1 - lt) * flick, 0, 1);
      ctx.fillStyle = age < 0.4 ? "#ffe08a" : "#ff8a2a";
      ctx.fillText(lt < 0.3 ? "*" : lt < 0.65 ? "+" : ".", sx, sy);
      ctx.globalAlpha = 1;
    }
    // mantel
    ctx.fillStyle = "rgba(70,50,30,0.9)";
    ctx.font = `${Math.max(8, cellH * 0.9)}px monospace`;
    for (let c = 0; c < fCols + 2; c++) {
      ctx.fillText("=", fx - cellW + c * cellW, fy - cellH * 0.9);
    }

    // top garland
    ctx.fillStyle = "rgba(220,180,70,0.7)";
    ctx.font = `${Math.max(8, cellH * 0.9)}px monospace`;
    for (let x = 0; x < W; x += cellW * 3) {
      const gy = H * 0.12 + Math.sin(x * 0.02 + t) * 6;
      ctx.fillText(x % (cellW * 9) === 0 ? "*" : "~", x, gy);
    }

    // gifts near base (real ASCII art)
    const giftArt: string[][] = [
      [
        "   .-.   ",
        "  /   \\  ",
        " |  *  | ",
        "  \\   /  ",
        "   '-'   ",
        "#########",
        "#=======#",
        "#===+===#",
        "#=======#",
        "#########",
      ],
      [
        "   .-.   ",
        "  /   \\  ",
        " |  @  | ",
        "  \\   /  ",
        "   '-'   ",
        "#########",
        "#=======#",
        "#===+===#",
        "#=======#",
        "#########",
      ],
      [
        "   .-.   ",
        "  /   \\  ",
        " |  $  | ",
        "  \\   /  ",
        "   '-'   ",
        "#########",
        "#=======#",
        "#===+===#",
        "#=======#",
        "#########",
      ],
    ];
    const giftColors = ["#c03030", "#30a030", "#c0a030"];
    const giftPositions = [W * 0.3, W * 0.42, W * 0.56];
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    for (let gi = 0; gi < giftPositions.length; gi++) {
      const gx = giftPositions[gi];
      const gy = floorY - giftArt[gi].length * cellH * 0.9;
      const boxColor = giftColors[gi];
      ctx.font = `${Math.max(8, cellH * 0.9)}px monospace`;
      for (let r = 0; r < giftArt[gi].length; r++) {
        const row = giftArt[gi][r];
        for (let c = 0; c < row.length; c++) {
          const ch = row[c];
          if (ch === " ") continue;
          const isRibbon = ch === "+" || ch === "-" || ch === "|";
          const isBow = ch === "." || ch === "-" || ch === "/" || ch === "\\" || ch === "*" || ch === "@" || ch === "$";
          let color = boxColor;
          if (ch === "#") color = boxColor;
          else if (ch === "=") color = "rgba(255,255,255,0.55)";
          else if (isRibbon) color = "#ffd700";
          else if (isBow) color = gi % 2 === 0 ? "#ffd700" : "#ffffff";
          ctx.fillStyle = color;
          ctx.fillText(ch, gx - (row.length * cellW) / 2 + c * cellW, gy + r * cellH * 0.9);
        }
      }
    }
  }

  function loop(now: number) {
    if (!playing) return;
    if (!lastFrameTime) lastFrameTime = now;
    const rawDt = (now - lastFrameTime) / 1000;
    lastFrameTime = now;
    const dt = clamp(rawDt, 0.001, 0.05);
    if (!isPaused) {
      simTime += dt;
      autoRotAngle += dt * (18.0 * Math.PI / 180);
    }
    const instFps = 1 / Math.max(0.001, rawDt);
    fpsSmooth = fpsSmooth * 0.9 + instFps * 0.1;

    renderAt(simTime);

    if (simTime >= DURATION) {
      playing = false;
      if (onEnd) onEnd();
      return;
    }
    raf = requestAnimationFrame(loop);
  }

  // reduced motion: jump to final
  if (reducedMotion) {
    simTime = DURATION;
    renderAt(DURATION);
  }

  return {
    duration: DURATION,
    get time() { return simTime; },
    get playing() { return playing; },
    play() {
      playing = true;
      isPaused = false;
      simTime = 0;
      autoRotAngle = 0;
      lastFrameTime = 0;
      raf = requestAnimationFrame(loop);
    },
    pause() {
      isPaused = !isPaused;
    },
    seek(time: number) {
      simTime = clamp(time, 0, DURATION);
      lastFrameTime = performance.now();
      renderAt(simTime);
    },
    stop() {
      playing = false;
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
    },
  };
}