"use client";

const PALETTE = " .,:;i1tfLCG08@#$%&MW";
const EXTRA = "*+xoO#@%&/\\|-_";
const CHARS = PALETTE + EXTRA;

function clamp(v: number, a: number, b: number) {
  return Math.max(a, Math.min(b, v));
}

function easeInOut(t: number) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function easeOut(t: number) {
  return 1 - Math.pow(1 - t, 3);
}

export function createController(canvas: HTMLCanvasElement, name: string, width: number, height: number, onEnd?: () => void) {
  const ctx = canvas.getContext("2d")!;
  canvas.width = width;
  canvas.height = height;

  const off = document.createElement("canvas");
  off.width = width;
  off.height = height;
  const octx = off.getContext("2d", { willReadFrequently: true })!;

  const CELL_W = Math.max(8, Math.floor(width / 150));
  const CELL_H = Math.max(12, Math.floor(height / 60));
  const COLS = Math.floor(width / CELL_W);
  const ROWS = Math.floor(height / CELL_H);
  const FONT_SIZE = Math.floor(CELL_H * 0.95);

  // snow particles
  const snow: { x: number; y: number; v: number; s: number }[] = [];
  for (let i = 0; i < 180; i++) {
    snow.push({ x: Math.random() * width, y: Math.random() * height, v: 20 + Math.random() * 40, s: 0.5 + Math.random() * 1.5 });
  }
  // stars
  const stars: { x: number; y: number; p: number }[] = [];
  for (let i = 0; i < 60; i++) stars.push({ x: Math.random() * width, y: Math.random() * height * 0.6, p: Math.random() * Math.PI * 2 });

  const DURATION = 34;
  let playing = false;
  let startTime = 0;
  let raf = 0;
  let seekT = 0;
  let isSeeking = false;
  let currentTime = 0;

  function cameraAt(t: number) {
    // returns {zoom, panX, panY}
    let zoom = 1;
    let panX = 0;
    let panY = 0;
    if (t < 5) {
      zoom = 0.85 + (t / 5) * 0.15;
    } else if (t < 12) {
      const u = (t - 5) / 7;
      zoom = 1 + easeInOut(u) * 0.25;
      panX = easeInOut(u) * 40;
    } else if (t < 18) {
      const u = (t - 12) / 6;
      zoom = 1.25 + Math.sin(u * Math.PI) * 0.1;
      panX = 40 - easeInOut(u) * 80;
      panY = Math.sin(u * Math.PI * 2) * 15;
    } else if (t < 24) {
      const u = (t - 18) / 6;
      zoom = 1.25 + easeInOut(u) * 0.9;
      panX = -40 + easeInOut(u) * 40;
      panY = -20 * easeInOut(u);
    } else {
      const u = clamp((t - 24) / 4, 0, 1);
      zoom = 2.15 - easeInOut(u) * 1.15;
      panX = 0;
      panY = 0;
    }
    return { zoom, panX, panY };
  }

  function drawScene(t: number) {
    const W = width, H = height;
    octx.setTransform(1, 0, 0, 1, 0, 0);
    // background
    const bg = octx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#0a1a3a");
    bg.addColorStop(0.5, "#0d2040");
    bg.addColorStop(1, "#050d1f");
    octx.fillStyle = bg;
    octx.fillRect(0, 0, W, H);

    const cam = cameraAt(t);
    octx.save();
    octx.translate(W / 2 + cam.panX, H / 2 + cam.panY);
    octx.scale(cam.zoom, cam.zoom);
    octx.translate(-W / 2, -H / 2);

    // stars
    for (const s of stars) {
      const a = 0.3 + 0.7 * Math.abs(Math.sin(t * 1.5 + s.p));
      octx.fillStyle = `rgba(255,240,180,${a})`;
      octx.fillRect(s.x, s.y, 2, 2);
    }

    // window (right side) with snowy outside
    const wx = W * 0.62, wy = H * 0.18, ww = W * 0.28, wh = H * 0.42;
    octx.fillStyle = "#1a2a4a";
    octx.fillRect(wx - 8, wy - 8, ww + 16, wh + 16);
    const wbg = octx.createLinearGradient(wx, wy, wx, wy + wh);
    wbg.addColorStop(0, "#2a4a7a");
    wbg.addColorStop(1, "#0a1a3a");
    octx.fillStyle = wbg;
    octx.fillRect(wx, wy, ww, wh);
    // snow outside
    octx.fillStyle = "rgba(255,255,255,0.7)";
    for (let i = 0; i < 40; i++) {
      const sx = wx + ((i * 37 + t * 10) % ww);
      const sy = wy + ((i * 53 + t * 25) % wh);
      octx.fillRect(sx, sy, 2, 2);
    }
    // window frame
    octx.strokeStyle = "#5a4a3a";
    octx.lineWidth = 6;
    octx.strokeRect(wx, wy, ww, wh);
    octx.beginPath();
    octx.moveTo(wx + ww / 2, wy); octx.lineTo(wx + ww / 2, wy + wh);
    octx.moveTo(wx, wy + wh / 2); octx.lineTo(wx + ww, wy + wh / 2);
    octx.stroke();

    // wall (left) warm
    const wallg = octx.createLinearGradient(0, 0, W * 0.6, 0);
    wallg.addColorStop(0, "#2a1f15");
    wallg.addColorStop(1, "#1a1510");
    octx.fillStyle = wallg;
    octx.fillRect(0, 0, W * 0.6, H);
    // floor
    octx.fillStyle = "#1a1208";
    octx.fillRect(0, H * 0.78, W, H * 0.22);
    // floor line
    octx.strokeStyle = "#3a2a18";
    octx.lineWidth = 2;
    octx.beginPath();
    octx.moveTo(0, H * 0.78); octx.lineTo(W, H * 0.78);
    octx.stroke();

    // fireplace (left)
    const fx = W * 0.12, fy = H * 0.45, fw = W * 0.18, fh = H * 0.33;
    octx.fillStyle = "#2a1a10";
    octx.fillRect(fx, fy, fw, fh);
    octx.fillStyle = "#ff6a20";
    const flick = 0.7 + 0.3 * Math.sin(t * 8);
    octx.globalAlpha = flick;
    octx.beginPath();
    octx.ellipse(fx + fw / 2, fy + fh * 0.7, fw * 0.25, fh * 0.2, 0, 0, Math.PI * 2);
    octx.fillStyle = "#ffaa30";
    octx.fill();
    octx.globalAlpha = 1;
    // mantel
    octx.fillStyle = "#3a2a18";
    octx.fillRect(fx - 10, fy - 12, fw + 20, 12);

    // christmas tree
    const treeGrow = clamp(t / 4, 0, 1);
    const ts = easeOut(treeGrow);
    const tcx = W * 0.42, tcy = H * 0.78;
    const treeH = H * 0.55 * ts;
    const treeW = W * 0.32 * ts;
    // layers
    for (let i = 0; i < 3; i++) {
      const ly = tcy - treeH * (0.3 + i * 0.28);
      const lw = treeW * (1 - i * 0.22);
      const lh = treeH * 0.32;
      const tg = octx.createLinearGradient(tcx - lw / 2, ly, tcx + lw / 2, ly + lh);
      tg.addColorStop(0, "#0a3a18");
      tg.addColorStop(0.5, "#1a6a2a");
      tg.addColorStop(1, "#0a3a18");
      octx.fillStyle = tg;
      octx.beginPath();
      octx.moveTo(tcx, ly - lh * 0.3);
      octx.lineTo(tcx - lw / 2, ly + lh);
      octx.lineTo(tcx + lw / 2, ly + lh);
      octx.closePath();
      octx.fill();
    }
    // trunk
    octx.fillStyle = "#3a2010";
    octx.fillRect(tcx - W * 0.02, tcy, W * 0.04, H * 0.06);
    // star on top
    if (ts > 0.9) {
      octx.fillStyle = "#ffd700";
      octx.beginPath();
      octx.arc(tcx, tcy - treeH - H * 0.02, 8, 0, Math.PI * 2);
      octx.fill();
    }

    // ornaments (blinking)
    const ornaments = [
      { x: -0.08, y: 0.55, c: "#e03030" },
      { x: 0.06, y: 0.4, c: "#ffd700" },
      { x: -0.02, y: 0.25, c: "#3060e0" },
      { x: 0.1, y: 0.65, c: "#e030a0" },
      { x: -0.12, y: 0.7, c: "#ffd700" },
    ];
    for (let i = 0; i < ornaments.length; i++) {
      const o = ornaments[i];
      const blink = 0.6 + 0.4 * Math.sin(t * 3 + i);
      octx.globalAlpha = blink;
      octx.fillStyle = o.c;
      octx.beginPath();
      octx.arc(tcx + treeW * o.x, tcy - treeH * o.y, 7, 0, Math.PI * 2);
      octx.fill();
      octx.globalAlpha = 1;
    }

    // lights (strings)
    octx.fillStyle = "#fff";
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2 + t * 0.5;
      const r = treeW * 0.35;
      const lx = tcx + Math.cos(a) * r * 0.6;
      const ly = tcy - treeH * 0.3 - Math.sin(a) * treeH * 0.25;
      const lightBlink = 0.5 + 0.5 * Math.sin(t * 5 + i);
      octx.globalAlpha = lightBlink;
      octx.fillStyle = i % 2 === 0 ? "#ffdd66" : "#66ddff";
      octx.fillRect(lx, ly, 3, 3);
      octx.globalAlpha = 1;
    }

    // gifts at base
    const gifts = [{ x: -0.18, c: "#c03030" }, { x: 0, c: "#30a030" }, { x: 0.16, c: "#c0a030" }];
    for (const g of gifts) {
      octx.fillStyle = g.c;
      octx.fillRect(tcx + treeW * g.x - 18, tcy + 5, 36, 28);
      octx.fillStyle = "#ffd700";
      octx.fillRect(tcx + treeW * g.x - 2, tcy + 5, 4, 28);
      octx.fillRect(tcx + treeW * g.x - 18, tcy + 17, 36, 4);
    }

    // snow falling
    for (const p of snow) {
      const yy = (p.y + t * p.v) % H;
      octx.fillStyle = `rgba(255,255,255,${0.5 + p.s * 0.3})`;
      octx.fillRect(p.x, yy, p.s * 2, p.s * 2);
    }

    // name reveal in ornament (phase D)
    if (t >= 18 && t < 24) {
      const u = easeInOut(clamp((t - 18) / 6, 0, 1));
      const focusOrn = ornaments[2];
      const ox = tcx + treeW * focusOrn.x;
      const oy = tcy - treeH * focusOrn.y;
      octx.save();
      octx.translate(ox, oy);
      octx.scale(1 + u * 3, 1 + u * 3);
      octx.globalAlpha = u;
      octx.fillStyle = "rgba(0,0,0,0.6)";
      octx.beginPath();
      octx.arc(0, 0, 40, 0, Math.PI * 2);
      octx.fill();
      octx.fillStyle = "#ffd700";
      octx.font = "bold 14px monospace";
      octx.textAlign = "center";
      octx.textBaseline = "middle";
      // wrap name
      octx.fillText(name, 0, 0);
      octx.globalAlpha = 1;
      octx.restore();
    }

    // dim background in phase D
    if (t >= 18 && t < 24) {
      const u = easeInOut(clamp((t - 18) / 6, 0, 1));
      octx.fillStyle = `rgba(0,0,0,${u * 0.55})`;
      octx.fillRect(0, 0, W, H);
    }

    // final greeting scene (phase E)
    if (t >= 24) {
      const u = easeInOut(clamp((t - 24) / 3, 0, 1));
      // darken
      octx.fillStyle = "rgba(0,0,0,0.4)";
      octx.fillRect(0, 0, W, H);
      octx.globalAlpha = u;
      octx.fillStyle = "#ffd700";
      octx.font = "bold 48px monospace";
      octx.textAlign = "center";
      octx.textBaseline = "middle";
      octx.fillText("YANGI YILINGIZ", W / 2, H * 0.28);
      octx.font = "bold 72px monospace";
      octx.fillStyle = "#ffffff";
      octx.fillText(name.toUpperCase(), W / 2, H / 2);
      octx.font = "bold 36px monospace";
      octx.fillStyle = "#ffd700";
      octx.fillText("YANGI YILINGIZ MUBORAK BO'LSIN!", W / 2, H * 0.75);
      octx.globalAlpha = 1;
    }

    octx.restore();
  }

  function toAscii() {
    const img = octx.getImageData(0, 0, width, height);
    const data = img.data;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#050d1f";
    ctx.fillRect(0, 0, width, height);
    ctx.font = `${FONT_SIZE}px monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const x0 = c * CELL_W;
        const y0 = r * CELL_H;
        let rsum = 0, gsum = 0, bsum = 0, n = 0;
        for (let yy = 0; yy < CELL_H; yy += 2) {
          for (let xx = 0; xx < CELL_W; xx += 2) {
            const idx = ((y0 + yy) * width + (x0 + xx)) * 4;
            rsum += data[idx];
            gsum += data[idx + 1];
            bsum += data[idx + 2];
            n++;
          }
        }
        const rr = rsum / n, gg = gsum / n, bb = bsum / n;
        const lum = 0.299 * rr + 0.587 * gg + 0.114 * bb;
        if (lum < 18) continue;
        const ci = Math.floor((lum / 255) * (CHARS.length - 1));
        const ch = CHARS[ci];
        if (ch === " ") continue;
        ctx.fillStyle = `rgb(${Math.round(rr)},${Math.round(gg)},${Math.round(bb)})`;
        ctx.fillText(ch, x0 + CELL_W / 2, y0 + CELL_H / 2);
      }
    }
  }

  function render(t: number) {
    drawScene(t);
    toAscii();
  }

  function loop(now: number) {
    if (!playing) return;
    if (!startTime) startTime = now;
    const t = isSeeking ? seekT : (now - startTime) / 1000;
    if (t >= DURATION) {
      playing = false;
      currentTime = DURATION;
      render(DURATION);
      if (onEnd) onEnd();
      return;
    }
    currentTime = t;
    render(t);
    raf = requestAnimationFrame(loop);
  }

  return {
    duration: DURATION,
    get time() { return currentTime; },
    get playing() { return playing; },
    play() {
      playing = true;
      startTime = 0;
      isSeeking = false;
      raf = requestAnimationFrame(loop);
    },
    pause() {
      playing = false;
      if (raf) cancelAnimationFrame(raf);
    },
    seek(time: number) {
      isSeeking = true;
      seekT = clamp(time, 0, DURATION);
      currentTime = seekT;
      render(seekT);
    },
    stop() {
      playing = false;
      if (raf) cancelAnimationFrame(raf);
    },
  };
}
