import { createAnimState, drawFrame, getDuration } from "./animation";
import type { AnimState } from "./animation";

export interface AnimController {
  state: AnimState;
  canvas: HTMLCanvasElement;
  duration: number;
  time: number;
  playing: boolean;
  play: () => void;
  pause: () => void;
  seek: (t: number) => void;
  stop: () => void;
  onEnd?: () => void;
}

export function createController(canvas: HTMLCanvasElement, name: string, width: number, height: number): AnimController {
  const state = createAnimState(width, height, name);
  const ctx = canvas.getContext("2d")!;
  canvas.width = width;
  canvas.height = height;
  const ctrl: AnimController = {
    state,
    canvas,
    duration: getDuration(),
    time: 0,
    playing: false,
    play: () => {},
    pause: () => {},
    seek: () => {},
    stop: () => {},
  };
  let raf: number | null = null;
  let lastTs: number | null = null;
  let running = false;

  function draw(t: number) {
    ctrl.time = Math.max(0, Math.min(ctrl.duration, t));
    drawFrame(ctx, ctrl.time, state);
  }

  function loop(ts: number) {
    if (!running) return;
    if (lastTs === null) lastTs = ts;
    const dt = (ts - lastTs) / 1000;
    lastTs = ts;
    ctrl.time += dt;
    if (ctrl.time >= ctrl.duration) {
      ctrl.time = ctrl.duration;
      draw(ctrl.time);
      running = false;
      ctrl.playing = false;
      if (raf) cancelAnimationFrame(raf);
      raf = null;
      ctrl.onEnd?.();
      return;
    }
    draw(ctrl.time);
    raf = requestAnimationFrame(loop);
  }

  ctrl.play = () => {
    if (running) return;
    if (ctrl.time >= ctrl.duration) ctrl.time = 0;
    running = true;
    ctrl.playing = true;
    lastTs = null;
    raf = requestAnimationFrame(loop);
  };
  ctrl.pause = () => {
    running = false;
    ctrl.playing = false;
    if (raf) cancelAnimationFrame(raf);
    raf = null;
    lastTs = null;
  };
  ctrl.seek = (t: number) => {
    const wasRunning = running;
    if (running) ctrl.pause();
    draw(t);
    if (wasRunning) ctrl.play();
  };
  ctrl.stop = () => {
    running = false;
    ctrl.playing = false;
    if (raf) cancelAnimationFrame(raf);
    raf = null;
  };

  // initial frame
  draw(0);
  return ctrl;
}
