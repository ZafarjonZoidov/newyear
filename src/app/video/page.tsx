"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { ASPECT_DIMENSIONS, sizeToAspect, sizeLabel, type AspectRatio } from "@/lib/types";
import { createController } from "@/lib/animController";
import { recordCanvas, toMp4 } from "@/lib/recorder";

const LOADING_MSGS = [
  "Sehrli yangi yil atmosferasi yaratilmoqda...",
  "Qor parchalari tayyorlanmoqda...",
  "Ismingiz yulduzlar orasida yozilmoqda...",
  "Mushakbozlik tayyorlanmoqda...",
  "Yangi yil mo'jizasi yakunlanmoqda...",
];

function parseName(raw: string | null): string {
  if (!raw) return "";
  try { return decodeURIComponent(raw).trim(); } catch { return raw.trim(); }
}

async function uploadVideo(blob: Blob, name: string, size: string): Promise<{ id: string; videoUrl: string }> {
  const form = new FormData();
  form.append("video", blob, "video.mp4");
  form.append("name", name);
  form.append("size", size);
  const res = await fetch("/api/videos", { method: "POST", body: form });
  if (!res.ok) throw new Error("Yuklash amalga oshmadi.");
  const data = await res.json();
  return { id: data.id, videoUrl: `/api/videos/file?id=${data.id}` };
}

function VideoInner() {
  const params = useSearchParams();
  const router = useRouter();
  const idParam = params.get("id");
  const nameParam = parseName(params.get("ism") || params.get("name"));
  const sizeParam = sizeToAspect(params.get("size"));

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ctrlRef = useRef<ReturnType<typeof createController> | null>(null);
  const [phase, setPhase] = useState<"loading" | "preparing" | "recording" | "converting" | "uploading" | "ready" | "error">("loading");
  const [progress, setProgress] = useState(0);
  const [msgIdx, setMsgIdx] = useState(0);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoId, setVideoId] = useState<string | null>(idParam);
  const [name, setName] = useState(nameParam);
  const [size, setSize] = useState<AspectRatio>(sizeParam);
  const [error, setError] = useState("");
  const [storyMsg, setStoryMsg] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);

  const dims = ASPECT_DIMENSIONS[size];

  // Load by id
  useEffect(() => {
    if (!idParam) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/videos?id=${idParam}`);
        if (!res.ok) throw new Error("Video topilmadi.");
        const data = await res.json();
        if (cancelled) return;
        setName(data.name);
        setSize(data.size as AspectRatio);
        setVideoUrl(data.videoUrl);
        setVideoId(data.id);
        setPhase("ready");
      } catch {
        if (cancelled) return;
        setError("Video topilmadi.");
        setPhase("error");
      }
    })();
    return () => { cancelled = true; };
  }, [idParam]);

  // Generation mode
  useEffect(() => {
    if (idParam) return;
    if (!nameParam) {
      router.replace("/");
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctrl = createController(canvas, nameParam, ASPECT_DIMENSIONS[sizeParam].width, ASPECT_DIMENSIONS[sizeParam].height);
    ctrlRef.current = ctrl;

    let cancelled = false;
    async function run() {
      try {
        for (let i = 0; i < LOADING_MSGS.length; i++) {
          if (cancelled) return;
          setMsgIdx(i);
          await new Promise((r) => setTimeout(r, 400));
        }
        setPhase("recording");
        ctrl.play();
        const webm = await recordCanvas(canvas!, ctrl.duration, (p) => {
          if (!cancelled) setProgress(p);
        });
        if (cancelled) return;
        ctrl.stop();
        setPhase("converting");
        setProgress(0);
        const mp4 = await toMp4(webm, (p) => {
          if (!cancelled) setProgress(p);
        });
        if (cancelled) return;
        setPhase("uploading");
        setProgress(0);
        const { id, videoUrl: url } = await uploadVideo(mp4, nameParam, sizeParam);
        if (cancelled) return;
        setVideoId(id);
        setVideoUrl(url);
        setSize(sizeParam);
        setName(nameParam);
        setPhase("ready");
        router.replace(`/video?id=${id}`);
      } catch {
        if (cancelled) return;
        setError("Xatolik yuz berdi.");
        setPhase("error");
      }
    }
    setPhase("preparing");
    run();
    return () => {
      cancelled = true;
      ctrl.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idParam, nameParam, sizeParam]);

  async function generateVersion(targetSize: AspectRatio, targetName: string): Promise<{ id: string; videoUrl: string }> {
    // create offscreen canvas
    const d = ASPECT_DIMENSIONS[targetSize];
    const canvas = document.createElement("canvas");
    canvas.width = d.width;
    canvas.height = d.height;
    canvas.style.position = "fixed";
    canvas.style.left = "-9999px";
    document.body.appendChild(canvas);
    const ctrl = createController(canvas, targetName, d.width, d.height);
    try {
      ctrl.play();
      const webm = await recordCanvas(canvas, ctrl.duration, () => {});
      ctrl.stop();
      const mp4 = await toMp4(webm, () => {});
      const { id, videoUrl } = await uploadVideo(mp4, targetName, targetSize);
      return { id, videoUrl };
    } finally {
      document.body.removeChild(canvas);
    }
  }

  async function handleInstagram() {
    setStoryMsg("");
    try {
      const isStorySize = size === "9_16";
      let targetUrl = videoUrl!;
      if (!isStorySize) {
        setStoryMsg("Instagram Story uchun 9:16 versiya yaratilmoqda...");
        const { videoUrl: u } = await generateVersion("9_16", name);
        targetUrl = u;
        setStoryMsg("9:16 versiya tayyor.");
      }
      // fetch blob
      const res = await fetch(targetUrl);
      const blob = await res.blob();
      const file = new File([blob], `${name}-Yangi-Yil-9x16.mp4`, { type: "video/mp4" });
      if (typeof navigator !== "undefined" && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: "Yangi yil tabrigi", text: "Yangi yilingiz muborak!" });
        setStoryMsg("Ulashildi.");
      } else {
        // fallback download
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `${name}-Yangi-Yil-9x16.mp4`;
        a.click();
        if (window.innerWidth >= 768) {
          setStoryMsg("Videoni yuklab oling va Instagram Stories orqali joylang.");
        } else {
          setStoryMsg("Video yuklab olindi. Instagram Stories orqali joylang.");
        }
      }
    } catch {
      setStoryMsg("Instagram ulashish amalga oshmadi.");
    }
  }

  function download() {
    if (!videoUrl) return;
    const a = document.createElement("a");
    a.href = videoUrl;
    a.download = `${name}-Yangi-Yil-${sizeLabel(size)}.mp4`;
    a.click();
  }

  async function copyLink() {
    const shareUrl = `${window.location.origin}/video?id=${videoId}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      alert("Havola nusxalandi!");
    } catch {
      alert("Nusxalash amalga oshmadi.");
    }
  }

  const maxW = 460;
  const scale = Math.min(1, maxW / dims.width);
  const dispW = Math.round(dims.width * scale);
  const dispH = Math.round(dims.height * scale);

  return (
    <main className="min-h-screen bg-[#050d24] text-white flex flex-col items-center px-4 py-8 gap-6">
      <div className="flex flex-col items-center gap-2">
        <div className="text-4xl">🎄</div>
        <h1 className="text-2xl md:text-3xl font-bold bg-gradient-to-r from-[#ffd700] to-[#ffeaa7] bg-clip-text text-transparent">
          YANGI YIL TABRIGI
        </h1>
        {name && <p className="text-blue-100/80">{name} uchun maxsus Yangi yil tabrigi 🎄</p>}
      </div>

      <div className="relative" style={{ width: dispW, height: dispH }}>
        <canvas
          ref={canvasRef}
          style={{ width: dispW, height: dispH, display: phase === "ready" ? "none" : "block" }}
          className="rounded-2xl border border-[#ffd700]/30 shadow-[0_0_30px_rgba(255,215,0,0.25)]"
        />
        {phase === "ready" && videoUrl && (
          <video
            ref={videoRef}
            src={videoUrl}
            controls
            autoPlay
            loop
            playsInline
            className="rounded-2xl border border-[#ffd700]/30 shadow-[0_0_30px_rgba(255,215,0,0.25)]"
            style={{ width: dispW, height: dispH }}
          />
        )}
        {phase !== "ready" && phase !== "error" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/40 rounded-2xl backdrop-blur-sm">
            <div className="text-lg mb-3 text-center px-4">{LOADING_MSGS[msgIdx]}</div>
            <div className="w-3/4 h-2 bg-white/10 rounded-full overflow-hidden">
              <div className="h-full bg-gradient-to-r from-[#ffd700] to-[#ffae00] transition-all" style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
            <div className="text-sm mt-2 text-blue-200/70">{Math.round(progress * 100)}%</div>
            {phase === "uploading" && <div className="text-sm mt-2 text-blue-200/70">Serverga yuklanmoqda...</div>}
          </div>
        )}
        {phase === "error" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 rounded-2xl">
            <p className="text-red-400 mb-3">{error}</p>
            <button onClick={() => router.push("/")} className="px-4 py-2 rounded-lg bg-white/10">Bosh sahifa</button>
          </div>
        )}
      </div>

      {phase === "ready" && (
        <>
          <div className="flex flex-wrap gap-3 justify-center">
            <button
              onClick={download}
              disabled={!videoUrl}
              className="px-5 py-3 rounded-xl bg-gradient-to-r from-[#ffd700] to-[#ffae00] text-black font-semibold shadow-[0_0_16px_rgba(255,215,0,0.4)] disabled:opacity-50"
            >
              ⬇ VIDEONI YUKLAB OLISH
            </button>
            <button
              onClick={handleInstagram}
              className="px-5 py-3 rounded-xl bg-gradient-to-r from-[#e1306c] to-[#fd1d1d] text-white font-semibold shadow-[0_0_16px_rgba(225,48,108,0.4)]"
            >
              📸 INSTAGRAM STORYGA JOYLASH
            </button>
          </div>
          {storyMsg && <p className="text-sm text-blue-200/80">{storyMsg}</p>}

          <div className="w-full max-w-md glass rounded-2xl p-5 flex flex-col gap-3">
            <p className="text-sm text-blue-100">Ulashish</p>
            <div className="flex flex-wrap gap-2">
              <button onClick={copyLink} className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-sm">🔗 Havolani nusxalash</button>
              <a target="_blank" rel="noreferrer" href={`https://t.me/share/url?url=${encodeURIComponent(typeof window !== "undefined" ? window.location.href : "")}&text=${encodeURIComponent("Yangi yilingiz muborak!")}`} className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-sm">Telegram</a>
              <a target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(typeof window !== "undefined" ? window.location.href : "")}`} className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-sm">WhatsApp</a>
            </div>
          </div>
        </>
      )}

      <button onClick={() => router.push("/")} className="text-sm text-blue-200/60 hover:text-white">← Bosh sahifa</button>

      <style jsx global>{`
        .glass { background: rgba(255,255,255,0.05); backdrop-filter: blur(12px); border: 1px solid rgba(255,215,0,0.15); }
      `}</style>
    </main>
  );
}

export default function VideoPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#050d24] text-white flex items-center justify-center">Yuklanmoqda...</div>}>
      <VideoInner />
    </Suspense>
  );
}
