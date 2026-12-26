"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ASPECT_DIMENSIONS, type AspectRatio } from "@/lib/types";
import { createController } from "@/lib/animation";

export default function Home() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [ratio, setRatio] = useState<AspectRatio>("9_16");
  const [error, setError] = useState("");
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let ctrl: ReturnType<typeof createController> | null = null;
    let raf = 0;
    let time = 0;
    let last = 0;
    let disposed = false;

    function setup() {
      const cw = canvas!.clientWidth || window.innerWidth;
      const ch = canvas!.clientHeight || window.innerHeight;
      const w = Math.max(320, Math.floor(cw * 0.5));
      const h = Math.max(180, Math.floor(ch * 0.5));
      if (w < 10 || h < 10) return;
      ctrl = createController(canvas!, "2026", w, h);
      time = 0;
      last = performance.now();
    }
    setup();

    function loop(now: number) {
      if (disposed) return;
      if (!ctrl) { raf = requestAnimationFrame(loop); return; }
      const dt = (now - last) / 1000;
      last = now;
      time += dt;
      if (time >= ctrl.duration) time = 0;
      ctrl.seek(time);
      raf = requestAnimationFrame(loop);
    }
    raf = requestAnimationFrame(loop);

    function onResize() {
      // recreate on significant resize
      if (ctrl) ctrl.stop();
      setup();
    }
    window.addEventListener("resize", onResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      if (ctrl) ctrl.stop();
    };
  }, []);

  function handleGenerate() {
    const trimmed = name.trim();
    if (!trimmed) { setError("Iltimos, ismingizni kiriting."); return; }
    if (trimmed.length > 40) { setError("Ism 40 belgidan oshmasin."); return; }
    setError("");
    router.push(`/video?ism=${encodeURIComponent(trimmed)}&size=${ratio}`);
  }

  return (
    <main className="min-h-screen relative overflow-hidden bg-[#050d24] text-white">
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full opacity-40" />
      <div className="absolute inset-0 bg-gradient-to-b from-[#0a1a3a]/60 via-[#050d24]/40 to-[#020611]/80 pointer-events-none" />
      <div className="relative z-10 max-w-5xl mx-auto px-4 py-12 flex flex-col items-center gap-8">
        <h1 className="text-3xl md:text-5xl font-bold text-center bg-gradient-to-r from-[#ffd700] via-[#ffeaa7] to-[#ffd700] bg-clip-text text-transparent drop-shadow-[0_0_20px_rgba(255,215,0,0.4)]">
          YANGI YILNI O&apos;ZGACHA TABRIKLANG! 🎄
        </h1>
        <p className="text-center text-lg text-blue-100/80 max-w-2xl">
          Ismingiz bilan maxsus yaratilgan sehrli Yangi yil videosini yarating va yaqinlaringiz bilan ulashing.
        </p>

        <div className="w-full max-w-md glass rounded-2xl p-6 flex flex-col gap-5">
          <div>
            <label className="block mb-2 text-sm text-blue-100">Ismingizni kiriting</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Masalan: Azizbek"
              maxLength={40}
              className="w-full px-4 py-3 rounded-xl bg-white/5 border border-[#ffd700]/30 focus:border-[#ffd700] outline-none text-white placeholder-blue-200/40"
            />
            {error && <p className="text-red-400 text-sm mt-2">{error}</p>}
          </div>

          <div>
            <label className="block mb-2 text-sm text-blue-100">Video formati</label>
            <div className="grid grid-cols-3 gap-3">
              {(["9_16", "16_9", "1_1"] as AspectRatio[]).map((r) => (
                <button
                  key={r}
                  onClick={() => setRatio(r)}
                  className={`p-3 rounded-xl border text-sm transition ${ratio === r ? "border-[#ffd700] bg-[#ffd700]/10 text-[#ffd700]" : "border-white/10 bg-white/5 hover:border-white/30"}`}
                >
                  {r.replace("_", ":")}
                  <div className="text-xs opacity-60 mt-1">{ASPECT_DIMENSIONS[r].width}×{ASPECT_DIMENSIONS[r].height}</div>
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={handleGenerate}
            className="w-full py-4 rounded-xl bg-gradient-to-r from-[#ffd700] to-[#ffae00] text-black font-bold text-lg shadow-[0_0_24px_rgba(255,215,0,0.5)] hover:shadow-[0_0_32px_rgba(255,215,0,0.7)] transition"
          >
            TABRIK VIDEOSINI YARATISH
          </button>
        </div>

        <style jsx global>{`
          .glass { background: rgba(255,255,255,0.05); backdrop-filter: blur(12px); border: 1px solid rgba(255,215,0,0.15); }
        `}</style>
      </div>
    </main>
  );
}
