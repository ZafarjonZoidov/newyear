"use client";

// Live ASCII fireworks show (background). Every spark, rocket and flash is a text glyph.

type Palette = { primary: string; secondary: string; core: string };

const PALETTES: Palette[] = [
  { primary: "#ff3b9a", secondary: "#a855f7", core: "#ffffff" },
  { primary: "#38bdf8", secondary: "#6366f1", core: "#e0f2fe" },
  { primary: "#fbbf24", secondary: "#f97316", core: "#fef3c7" },
  { primary: "#34d399", secondary: "#10b981", core: "#d1fae5" },
  { primary: "#f43f5e", secondary: "#fb7185", core: "#ffe4e6" },
  { primary: "#c084fc", secondary: "#38bdf8", core: "#ffffff" },
  { primary: "#fde047", secondary: "#ec4899", core: "#ffffff" },
];

const GLYPHS = ["'", ".", ":", "+", "*", "#", "@"];
const TRAIL = [".", ":", "|", "!", "|", "*"];
const RING_CHARS = ["*", "+", ".", "'"];

const rnd = (a: number, b: number) => Math.random() * (b - a) + a;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

interface Spark {
  x: number; y: number; px: number; py: number;
  vx: number; vy: number;
  age: number; life: number;
  color: string;
  glitter: boolean; phase: number;
}

interface Rocket {
  x: number; y: number;
  vx: number; vy: number;
  targetY: number;
  palette: Palette;
  style: "ring" | "chrysanthemum";
  scale: number;
  trail: { x: number; y: number }[];
  age: number;
}

interface Flash {
  x: number; y: number;
  age: number; life: number;
  radius: number;
  palette: Palette;
}

interface PendingLaunch {
  at: number;
  startX: number;
  targetX: number;
  targetY: number;
  scale: number;
  palette: Palette;
  style: "ring" | "chrysanthemum";
}

export interface FireworksController {
  stop(): void;
}

export function createFireworks(canvas: HTMLCanvasElement): FireworksController {
  const ctx = canvas.getContext("2d");
  if (!ctx) return { stop() {} };

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return { stop() {} };
  }

  let W = 0, H = 0, dpr = 1;
  let cellW = 8, cellH = 12, fontSize = 11;
  let S = 1;

  const sparks: Spark[] = [];
  const rockets: Rocket[] = [];
  const flashes: Flash[] = [];
  const pending: PendingLaunch[] = [];

  function resize() {
    const cw = canvas.clientWidth || window.innerWidth;
    const ch = canvas.clientHeight || window.innerHeight;
    W = Math.max(320, cw);
    H = Math.max(180, ch);
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    S = Math.min(W, H) / 800;
    fontSize = clamp(Math.min(W, H) / 72, 9, 14);
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx!.font = `600 ${fontSize.toFixed(1)}px "JetBrains Mono", "Fira Code", monospace`;
    ctx!.textAlign = "left";
    ctx!.textBaseline = "top";
    cellW = Math.max(5, ctx!.measureText("M").width);
    cellH = fontSize * 1.15;
  }
  resize();
  window.addEventListener("resize", resize);

  function addRocket(startX: number, targetX: number, targetY: number, scale: number, palette: Palette, style: "ring" | "chrysanthemum") {
    const frames = rnd(46, 58);
    const T = frames / 60;
    const g = 0.14 * 3600 * S;
    const dy = targetY - H;
    const vx = (targetX - startX) / T;
    const vy = (dy - 0.5 * g * T * T) / T;
    rockets.push({ x: startX, y: H, vx, vy, targetY, palette, style, scale, trail: [], age: 0 });
  }

  function launchSingle(customX: number | null = null, customY: number | null = null, delay = 0) {
    const startX = customX !== null ? customX + rnd(-40, 40) : rnd(W * 0.15, W * 0.85);
    const targetX = customX !== null ? customX : startX + rnd(-60, 60);
    const targetY = customY !== null ? customY : rnd(H * 0.18, H * 0.46);
    const scale = rnd(0.95, 1.25);
    const style: "ring" | "chrysanthemum" = Math.random() < 0.25 ? "ring" : "chrysanthemum";
    const palette = PALETTES[Math.floor(Math.random() * PALETTES.length)];
    pending.push({ at: nowSec + delay, startX, targetX, targetY, scale, palette, style });
  }

  function launchGrandWave(delay = 0) {
    const count = W < 600 ? 4 : 6;
    const margin = W * 0.12;
    const step = (W - margin * 2) / (count - 1);
    for (let i = 0; i < count; i++) {
      const x = margin + step * i + rnd(-15, 15);
      const y = rnd(H * 0.2, H * 0.42);
      const palette = PALETTES[(i + Math.floor(Math.random() * PALETTES.length)) % PALETTES.length];
      pending.push({
        at: nowSec + delay + i * 0.07,
        startX: x,
        targetX: x + rnd(-25, 25),
        targetY: y,
        scale: rnd(0.95, 1.15),
        palette,
        style: "chrysanthemum",
      });
    }
  }

  function burst(x: number, y: number, scale: number, palette: Palette, style: "ring" | "chrysanthemum") {
    const baseRadius = Math.min(W, H) * 0.4 * scale;
    const maxSpeed = baseRadius * 0.058 * 60;
    flashes.push({ x, y, age: 0, life: 0.32, radius: baseRadius * 0.85, palette });

    const spawn = (angle: number, speed: number, color: string, life: number, glitter: boolean) => {
      sparks.push({
        x, y, px: x, py: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        age: 0,
        life,
        color,
        glitter,
        phase: rnd(0, Math.PI * 2),
      });
    };

    if (style === "ring") {
      const outer = Math.min(72, Math.max(36, Math.round(W / 16)));
      for (let i = 0; i < outer; i++) {
        const a = (Math.PI * 2 * i) / outer + rnd(-0.015, 0.015);
        spawn(a, maxSpeed * rnd(0.95, 1.03), palette.primary, rnd(0.9, 1.25), true);
      }
      const inner = Math.round(outer * 0.45);
      for (let i = 0; i < inner; i++) {
        const a = (Math.PI * 2 * i) / inner;
        spawn(a, maxSpeed * 0.52 * rnd(0.95, 1.05), palette.core, rnd(0.8, 1.05), false);
      }
    } else {
      const total = Math.min(170, Math.round(140 * scale));
      for (let i = 0; i < total; i++) {
        const a = rnd(0, Math.PI * 2);
        const rf = Math.pow(Math.random(), 0.42);
        const speed = maxSpeed * rf;
        const color = rf < 0.35 ? palette.core : rf < 0.72 ? palette.secondary : palette.primary;
        spawn(a, speed, color, rnd(0.95, 1.6), true);
      }
    }
    // safety cap
    if (sparks.length > 3000) sparks.splice(0, sparks.length - 3000);
  }

  const dragPerSec = 3.4;
  const strokeAlpha = 1;

  let raf = 0;
  let last = 0;
  let nowSec = performance.now() / 1000;
  let started = false;
  let nextLaunch = 0;
  let sequenceStep = 0;

  function step(now: number) {
    raf = requestAnimationFrame(step);
    const dt = last ? clamp((now - last) / 1000, 0, 0.05) : 0.016;
    last = now;
    nowSec = now / 1000;

    // choreography
    if (!started) {
      started = true;
      nextLaunch = nowSec + 0.3;
      sequenceStep = 0;
    }
    if (nowSec >= nextLaunch) {
      if (sequenceStep % 4 === 2) {
        launchGrandWave();
        nextLaunch = nowSec + 2.9;
      } else if (sequenceStep % 4 === 3) {
        launchSingle(null, null, 0);
        launchSingle(null, null, 0.25);
        nextLaunch = nowSec + 2.1;
      } else {
        launchSingle();
        nextLaunch = nowSec + 1.7;
      }
      sequenceStep++;
    }
    for (let i = pending.length - 1; i >= 0; i--) {
      if (pending[i].at <= nowSec) {
        const p = pending[i];
        addRocket(p.startX, p.targetX, p.targetY, p.scale, p.palette, p.style);
        pending.splice(i, 1);
      }
    }

    const gSpark = 0.055 * 3600 * S;
    const gRocket = 0.14 * 3600 * S;
    const burstVy = -0.6 * 60 * S;
    const drag = Math.exp(-dragPerSec * dt);

    // update
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.trail.push({ x: r.x, y: r.y });
      if (r.trail.length > 9) r.trail.shift();
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.vy += gRocket * dt;
      r.age += dt;
      if (r.vy >= burstVy) {
        burst(r.x, r.y, r.scale, r.palette, r.style);
        rockets.splice(i, 1);
      }
    }
    for (let i = flashes.length - 1; i >= 0; i--) {
      flashes[i].age += dt;
      if (flashes[i].age >= flashes[i].life) flashes.splice(i, 1);
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.px = s.x;
      s.py = s.y;
      s.vx *= drag;
      s.vy = s.vy * drag + gSpark * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.age += dt;
      s.phase += 0.45 * 60 * dt;
      if (s.age >= s.life) sparks.splice(i, 1);
    }

    // draw
    ctx!.clearRect(0, 0, W, H);
    ctx!.font = `600 ${fontSize.toFixed(1)}px "JetBrains Mono", "Fira Code", monospace`;
    ctx!.textAlign = "left";
    ctx!.textBaseline = "top";

    // flashes: expanding ASCII ring
    for (const f of flashes) {
      const u = 1 - f.age / f.life; // 1 -> 0
      const rad = f.radius * (1 - u * u);
      const n = Math.max(10, Math.round((Math.PI * 2 * rad) / (cellW * 1.6)));
      for (let i = 0; i < n; i++) {
        const a = (Math.PI * 2 * i) / n + f.age * 2;
        const gx = Math.round((f.x + Math.cos(a) * rad) / cellW) * cellW;
        const gy = Math.round((f.y + Math.sin(a) * rad) / cellH) * cellH;
        ctx!.globalAlpha = clamp(u * 0.75 * strokeAlpha, 0, 1);
        ctx!.fillStyle = i % 3 === 0 ? f.palette.core : f.palette.primary;
        ctx!.fillText(RING_CHARS[(i + Math.floor(f.age * 30)) % RING_CHARS.length], gx, gy);
      }
      if (f.age < f.life * 0.45) {
        ctx!.globalAlpha = clamp(u, 0, 1);
        ctx!.fillStyle = f.palette.core;
        ctx!.fillText("@", Math.round(f.x / cellW) * cellW, Math.round(f.y / cellH) * cellH);
      }
    }
    ctx!.globalAlpha = 1;

    // rockets with ASCII trails
    for (const r of rockets) {
      for (let i = 0; i < r.trail.length; i++) {
        const p = r.trail[i];
        const ratio = (i + 1) / r.trail.length;
        ctx!.globalAlpha = ratio * ratio * 0.85;
        ctx!.fillStyle = ratio > 0.75 ? r.palette.core : r.palette.primary;
        const ch = TRAIL[Math.min(TRAIL.length - 1, Math.floor(ratio * TRAIL.length))];
        ctx!.fillText(ch, Math.round(p.x / cellW) * cellW, Math.round(p.y / cellH) * cellH);
      }
      ctx!.globalAlpha = 1;
      ctx!.fillStyle = r.palette.core;
      ctx!.fillText("*", Math.round(r.x / cellW) * cellW, Math.round(r.y / cellH) * cellH);
    }

    // sparks
    for (const s of sparks) {
      const u = 1 - s.age / s.life; // 1 fresh -> 0 dead
      const lvl = clamp(Math.floor(u * GLYPHS.length), 0, GLYPHS.length - 1);
      const ch = GLYPHS[lvl];
      let alpha = 0.25 + 0.75 * u;
      if (s.glitter && u < 0.65) alpha *= Math.sin(s.phase) > 0 ? 1 : 0.25;
      const gx = Math.round(s.x / cellW) * cellW;
      const gy = Math.round(s.y / cellH) * cellH;
      if (gx < -cellW || gx > W || gy < -cellH || gy > H) continue;
      ctx!.globalAlpha = clamp(alpha, 0, 1);
      ctx!.fillStyle = s.color;
      // short ASCII streak from the previous cell for fast sparks
      const pgx = Math.round(s.px / cellW) * cellW;
      const pgy = Math.round(s.py / cellH) * cellH;
      if ((pgx !== gx || pgy !== gy) && lvl < GLYPHS.length - 1) {
        ctx!.globalAlpha = clamp(alpha * 0.45, 0, 1);
        ctx!.fillText(".", pgx, pgy);
        ctx!.globalAlpha = clamp(alpha, 0, 1);
      }
      ctx!.fillText(ch, gx, gy);
    }
    ctx!.globalAlpha = 1;
  }

  raf = requestAnimationFrame(step);

  return {
    stop() {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      sparks.length = 0;
      rockets.length = 0;
      flashes.length = 0;
      pending.length = 0;
    },
  };
}
