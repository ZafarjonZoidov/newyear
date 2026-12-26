export interface AnimState {
  width: number;
  height: number;
  name: string;
  stars: { x: number; y: number; size: number; phase: number; speed: number }[];
  snow: { x: number; y: number; r: number; speed: number; drift: number; phase: number }[];
  ornaments: { x: number; y: number; phase: number }[];
  particles: { x: number; y: number; vx: number; vy: number; life: number; maxLife: number }[];
  fireworks: { cx: number; cy: number; t0: number; color: string; particles: { x: number; y: number; vx: number; vy: number; life: number }[] }[];
}

export function createAnimState(width: number, height: number, name: string): AnimState {
  const stars = Array.from({ length: 120 }, () => ({
    x: Math.random() * width,
    y: Math.random() * height * 0.7,
    size: 0.5 + Math.random() * 1.8,
    phase: Math.random() * Math.PI * 2,
    speed: 0.5 + Math.random() * 1.5,
  }));
  const snow = Array.from({ length: 90 }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    r: 1 + Math.random() * 2.5,
    speed: 20 + Math.random() * 40,
    drift: (Math.random() - 0.5) * 30,
    phase: Math.random() * Math.PI * 2,
  }));
  // ornaments positions relative to tree center; filled later scaled
  const ornaments: { x: number; y: number; phase: number }[] = [];
  const cx = width / 2;
  const cy = height * 0.42;
  const treeH = height * 0.45;
  for (let i = 0; i < 28; i++) {
    const row = Math.floor(Math.random() * 7) + 1;
    const frac = row / 8;
    const halfW = (treeH * frac * 0.5) * (0.3 + Math.random() * 0.7);
    ornaments.push({
      x: cx + (Math.random() - 0.5) * halfW * 2,
      y: cy - treeH * 0.5 + frac * treeH + (Math.random() - 0.5) * 8,
      phase: Math.random() * Math.PI * 2,
    });
  }
  const particles = Array.from({ length: 60 }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    vx: (Math.random() - 0.5) * 20,
    vy: (Math.random() - 0.5) * 20,
    life: Math.random(),
    maxLife: 4 + Math.random() * 6,
  }));

  const fireworks: AnimState["fireworks"] = [];
  const colors = ["#ffd700", "#ff6b6b", "#5cffb0", "#6bc5ff", "#ff9ff3", "#ffeaa7"];
  const triggers = [8, 12, 18, 24, 26, 28, 30, 32, 33, 34.5];
  for (const t0 of triggers) {
    const fws = Array.from({ length: 1 }, () => {
      const cx2 = width * (0.15 + Math.random() * 0.7);
      const cy2 = height * (0.15 + Math.random() * 0.45);
      const col = colors[Math.floor(Math.random() * colors.length)];
      const parts = Array.from({ length: 48 }, (_, i) => {
        const ang = (i / 48) * Math.PI * 2 + Math.random() * 0.3;
        const spd = 80 + Math.random() * 120;
        return { x: cx2, y: cy2, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, life: 1 };
      });
      return { cx: cx2, cy: cy2, t0, color: col, particles: parts };
    });
    fireworks.push(...fws);
  }

  return { width, height, name, stars, snow, ornaments, particles, fireworks };
}

const DURATION = 36;

export function getDuration() { return DURATION; }



function sceneAlpha(t: number, start: number, end: number, fade = 0.6) {
  if (t < start || t > end) return 0;
  const inF = Math.min(1, (t - start) / fade);
  const outF = Math.min(1, (end - t) / fade);
  return Math.min(inF, outF);
}

export function drawFrame(ctx: CanvasRenderingContext2D, t: number, s: AnimState) {
  const { width: W, height: H } = s;
  ctx.clearRect(0, 0, W, H);

  // background gradient
  const bg = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * 0.8);
  bg.addColorStop(0, "#0a1a3a");
  bg.addColorStop(0.5, "#050d24");
  bg.addColorStop(1, "#020611");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // vignette
  const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
  vg.addColorStop(0, "rgba(0,0,0,0)");
  vg.addColorStop(1, "rgba(0,0,0,0.55)");
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);

  // stars
  for (const st of s.stars) {
    const tw = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * st.speed + st.phase));
    ctx.globalAlpha = tw;
    ctx.fillStyle = "#cfe8ff";
    ctx.beginPath();
    ctx.arc(st.x, st.y, st.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // tree intensity based on scene
  const treeReveal = Math.min(1, Math.max(0, (t - 1) / 4)); // 1-5s
  const treeBright = 0.6 + 0.4 * Math.sin(t * 2);

  // ASCII tree
  drawTree(ctx, s, t, treeReveal, treeBright);

  // ornaments lights
  if (treeReveal > 0) {
    for (const o of s.ornaments) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 3 + o.phase);
      const colors = ["#ffd700", "#ff5c5c", "#5cffb0", "#6bc5ff"];
      const col = colors[Math.floor((t * 2 + o.phase) % colors.length)];
      ctx.globalAlpha = treeReveal * (0.6 + 0.4 * pulse);
      ctx.fillStyle = col;
      ctx.shadowColor = col;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(o.x, o.y, 3 + pulse * 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }

  // particles (golden drift)
  for (const p of s.particles) {
    const px = (p.x + p.vx * t * 0.5 + W) % W;
    const py = (p.y + p.vy * t * 0.5 + H) % H;
    const a = 0.15 + 0.25 * (0.5 + 0.5 * Math.sin(t + p.life));
    ctx.globalAlpha = a;
    ctx.fillStyle = "#ffd700";
    ctx.beginPath();
    ctx.arc(px, py, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // snow
  for (const fl of s.snow) {
    const y = (fl.y + fl.speed * t) % (H + 20);
    const x = fl.x + Math.sin(t * 0.8 + fl.phase) * fl.drift;
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(x, y, fl.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // fireworks
  drawFireworks(ctx, s, t);

  // text scenes
  drawTextScenes(ctx, s, t);
}

function drawTree(ctx: CanvasRenderingContext2D, s: AnimState, t: number, reveal: number, bright: number) {
  const { width: W, height: H } = s;
  const cx = W / 2;
  const cy = H * 0.42;
  const lines = [
    "        *",
    "       /\\",
    "      /**\\",
    "     /****\\",
    "    /******\\",
    "   /********\\",
    "  /**********\\",
    " /************\\",
    "       ||",
    "       ||",
  ];
  // scale font based on height
  const fontSize = Math.max(10, Math.round(H / 46));
  ctx.font = `${fontSize}px "Geist Mono", "Courier New", monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const lineH = fontSize * 1.15;
  const totalH = lines.length * lineH;
  const startY = cy - totalH / 2;
  ctx.globalAlpha = reveal;
  for (let i = 0; i < lines.length; i++) {
    const y = startY + i * lineH;
    // glow
    ctx.shadowColor = `rgba(255, 215, 0, ${0.4 + 0.3 * bright})`;
    ctx.shadowBlur = 18 * bright;
    ctx.fillStyle = i === 0 ? "#ffeaa7" : "#5cffb0";
    // slight color shift on branches
    if (i > 1 && i < 8) ctx.fillStyle = "#7dffb3";
    ctx.fillText(lines[i], cx, y);
  }
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
}

function drawFireworks(ctx: CanvasRenderingContext2D, s: AnimState, t: number) {
  for (const fw of s.fireworks) {
    const dt = t - fw.t0;
    if (dt < 0 || dt > 1.6) continue;
    const progress = dt / 1.6;
    const fade = 1 - progress;
    ctx.globalAlpha = fade;
    ctx.shadowColor = fw.color;
    ctx.shadowBlur = 10;
    for (const p of fw.particles) {
      const x = p.x + p.vx * dt * 0.6;
      const y = p.y + p.vy * dt * 0.6 + 60 * dt * dt; // gravity
      ctx.fillStyle = fw.color;
      ctx.beginPath();
      ctx.arc(x, y, 2.2 * fade + 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // core flash
    if (dt < 0.15) {
      ctx.globalAlpha = 1 - dt / 0.15;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(fw.cx, fw.cy, 12 * (1 - dt / 0.15) + 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }
}

function textWithGlow(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string, glow: string, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `bold ${size}px "Geist", system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = glow;
  ctx.shadowBlur = 24;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  // second pass for crisp
  ctx.shadowBlur = 0;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function drawTextScenes(ctx: CanvasRenderingContext2D, s: AnimState, t: number) {
  const { width: W, height: H } = s;
  const cx = W / 2;
  const cy = H / 2;
  const name = s.name.toUpperCase();

  // Scene 3: name reveal 10-16
  const scene3 = sceneAlpha(t, 10, 16, 0.7);
  if (scene3 > 0) {
    // letter by letter
    const localT = Math.max(0, t - 10);
    const shown = name.slice(0, Math.min(name.length, Math.ceil((localT / 2.5) * name.length)));
    const size = Math.round(H / 9);
    // glow backdrop
    textWithGlow(ctx, shown, cx, cy - H * 0.05, size, "#ffd700", "#ffae00", scene3);
    // subtitle
    if (localT > 2.8) {
      const subAlpha = Math.min(1, (localT - 2.8) / 0.8);
      textWithGlow(ctx, "YANGI YILINGIZ MUBORAK!", cx, cy + H * 0.08, Math.round(H / 16), "#ffffff", "#5cffb0", scene3 * subAlpha);
    }
  }

  // Scene 4: greeting 16-25
  const scene4 = sceneAlpha(t, 16, 25, 0.7);
  if (scene4 > 0) {
    const messages = [
      `${s.name}, kirib kelayotgan Yangi yil muborak bo'lsin!`,
      "Yangi yil sizga cheksiz baxt olib kelsin!",
      "Har bir kuningiz quvonch va omadga to'lsin!",
      "Orzularingiz amalga oshsin!",
      "Xonadoningizdan fayz-u baraka arimasin!",
    ];
    const localT = t - 16;
    const segDur = 9 / messages.length;
    const idx = Math.min(messages.length - 1, Math.floor(localT / segDur));
    const segT = (localT - idx * segDur) / segDur;
    const msgAlpha = Math.min(1, segT * 2) * (segT > 0.85 ? (1 - segT) / 0.15 : 1);
    const size = Math.round(H / 20);
    textWithGlow(ctx, messages[idx], cx, cy, size, "#ffeaa7", "#ffd700", scene4 * Math.max(0.2, msgAlpha));
  }

  // Scene 5: fireworks celebration 25-32, name again
  const scene5 = sceneAlpha(t, 25, 32, 0.7);
  if (scene5 > 0) {
    const size = Math.round(H / 10);
    textWithGlow(ctx, name, cx, cy - H * 0.05, size, "#ffd700", "#ff6b6b", scene5);
    const subAlpha = scene5 * (0.5 + 0.5 * Math.sin(t * 4));
    textWithGlow(ctx, "🎉 BAYRAM MUBORAK! 🎉", cx, cy + H * 0.08, Math.round(H / 18), "#ffffff", "#6bc5ff", subAlpha);
  }

  // Scene 6: final 32-36
  const scene6 = sceneAlpha(t, 32, 36.5, 0.6);
  if (scene6 > 0) {
    const localT = t - 32;
    textWithGlow(ctx, "🎄 YANGI YIL MUBORAK!", cx, cy - H * 0.12, Math.round(H / 11), "#ffd700", "#ffae00", scene6);
    if (localT > 0.6) {
      const a = Math.min(1, (localT - 0.6) / 0.6);
      textWithGlow(ctx, "Eng ezgu tilaklar bilan!", cx, cy + H * 0.02, Math.round(H / 20), "#ffffff", "#5cffb0", scene6 * a);
    }
    if (localT > 1.2) {
      const a = Math.min(1, (localT - 1.2) / 0.6);
      textWithGlow(ctx, name, cx, cy + H * 0.16, Math.round(H / 14), "#ffeaa7", "#ffd700", scene6 * a);
    }
  }

  // Scene 1/2 intro text maybe
  const intro = sceneAlpha(t, 0, 5, 0.8);
  if (intro > 0 && t < 4) {
    const a = intro * (t > 1 ? 1 : t);
    textWithGlow(ctx, "Yangi yilni o'zgacha tabriklang", cx, H * 0.82, Math.round(H / 26), "#cfe8ff", "#6bc5ff", a * 0.7);
  }
}
