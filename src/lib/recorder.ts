export async function recordCanvas(canvas: HTMLCanvasElement, duration: number, onProgress?: (p: number) => void): Promise<Blob> {
  // Build an audio stream with a gentle festive chime (best-effort).
  let audioStream: MediaStream | null = null;
  let audioCtx: AudioContext | null = null;
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    audioCtx = new AC();
    if (audioCtx.state === "suspended") await audioCtx.resume().catch(() => {});
    const dest = audioCtx.createMediaStreamDestination();
    const gain = audioCtx.createGain();
    gain.gain.value = 0.06;
    gain.connect(dest);
    const notes = [523.25, 659.25, 783.99, 1046.5];
    let idx = 0;
    const playNote = () => {
      if (!audioCtx) return;
      const osc = audioCtx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = notes[idx % notes.length];
      idx++;
      const g = audioCtx.createGain();
      g.gain.setValueAtTime(0.0001, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.8, audioCtx.currentTime + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.45);
      osc.connect(g).connect(gain);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.5);
    };
    const timer = window.setInterval(playNote, 700);
    playNote();
    audioStream = dest.stream;
    // store timer to clear later
    (audioStream as unknown as { _timer: number })._timer = timer;
  } catch {
    audioStream = null;
  }

  const videoStream = canvas.captureStream(30);
  const combined = new MediaStream();
  videoStream.getVideoTracks().forEach((t) => combined.addTrack(t));
  if (audioStream) audioStream.getAudioTracks().forEach((t) => combined.addTrack(t));

  const mimeCandidates = [
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm;codecs=vp9",
    "video/webm",
  ];
  let mimeType = "video/webm";
  for (const c of mimeCandidates) {
    if (MediaRecorder.isTypeSupported(c)) { mimeType = c; break; }
  }
  // if no audio, prefer video-only codec
  if (!audioStream) {
    if (MediaRecorder.isTypeSupported("video/webm;codecs=vp9")) mimeType = "video/webm;codecs=vp9";
    else if (MediaRecorder.isTypeSupported("video/webm;codecs=vp8")) mimeType = "video/webm;codecs=vp8";
    else mimeType = "video/webm";
  }

  const recorder = new MediaRecorder(combined, { mimeType, videoBitsPerSecond: 4_000_000 });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => { if (e.data && e.data.size > 0) chunks.push(e.data); };
  recorder.start(200);

  const start = performance.now();
  await new Promise<void>((resolve) => {
    const tick = () => {
      const elapsed = (performance.now() - start) / 1000;
      onProgress?.(Math.min(1, elapsed / duration));
      if (elapsed >= duration) resolve();
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

  await new Promise((r) => setTimeout(r, 400));
  recorder.stop();
  await new Promise<void>((resolve) => { recorder.onstop = () => resolve(); });

  videoStream.getTracks().forEach((t) => t.stop());
  if (audioStream) {
    audioStream.getTracks().forEach((t) => t.stop());
    const timer = (audioStream as unknown as { _timer?: number })._timer;
    if (timer) clearInterval(timer);
  }
  if (audioCtx) audioCtx.close().catch(() => {});
  combined.getTracks().forEach((t) => t.stop());

  return new Blob(chunks, { type: mimeType });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let ffmpegInstance: any = null;
export async function loadFfmpeg(onProgress?: (p: number) => void) {
  if (ffmpegInstance) return ffmpegInstance;
  const { FFmpeg } = await import("@ffmpeg/ffmpeg");
  const { toBlobURL } = await import("@ffmpeg/util");
  const ffmpeg = new FFmpeg();
  ffmpeg.on("progress", ({ progress }: { progress: number }) => onProgress?.(progress));
  const base = "https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.13.0/dist/umd";
  await ffmpeg.load({
    coreURL: await toBlobURL(`${base}/ffmpeg-core.js`, "text/javascript"),
    wasmURL: await toBlobURL(`${base}/ffmpeg-core.wasm`, "application/wasm"),
  });
  ffmpegInstance = ffmpeg;
  return ffmpeg;
}

export async function toMp4(webmBlob: Blob, onProgress?: (p: number) => void): Promise<Blob> {
  const ffmpeg = await loadFfmpeg(onProgress);
  const { fetchFile } = await import("@ffmpeg/util");
  await ffmpeg.writeFile("input.webm", await fetchFile(webmBlob));
  onProgress?.(0.1);
  await ffmpeg.exec(["-i", "input.webm", "-c:v", "libx264", "-preset", "ultrafast", "-crf", "26", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", "output.mp4"]);
  const data = await ffmpeg.readFile("output.mp4");
  onProgress?.(1);
  return new Blob([data], { type: "video/mp4" });
}
