"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ASPECT_DIMENSIONS, type AspectRatio } from "@/lib/types";

export default function Home() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [ratio, setRatio] = useState<AspectRatio>("9_16");
  const [error, setError] = useState("");

  function handleGenerate() {
    const trimmed = name.trim();
    if (!trimmed) { setError("Iltimos, ismingizni kiriting."); return; }
    if (trimmed.length > 40) { setError("Ism 40 belgidan oshmasin."); return; }
    setError("");
    router.push(`/video?ism=${encodeURIComponent(trimmed)}&size=${ratio}`);
  }

  return (
    <main className="min-h-screen relative overflow-hidden bg-[#050d24] text-white">
      {/* background */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#0a1a3a] via-[#050d24] to-[#020611]" />
      <SnowBg />
      <div className="relative z-10 max-w-5xl mx-auto px-4 py-12 flex flex-col items-center gap-8">
        <h1 className="text-3xl md:text-5xl font-bold text-center bg-gradient-to-r from-[#ffd700] via-[#ffeaa7] to-[#ffd700] bg-clip-text text-transparent drop-shadow-[0_0_20px_rgba(255,215,0,0.4)]">
          YANGI YILNI O&apos;ZGACHA TABRIKLANG! 🎄
        </h1>
        <p className="text-center text-lg text-blue-100/80 max-w-2xl">
          Ismingiz bilan maxsus yaratilgan sehrli Yangi yil videosini yarating va yaqinlaringiz bilan ulashing.
        </p>

        {/* ASCII tree preview */}
        <pre className="font-mono text-[#5cffb0] text-xs md:text-sm leading-tight drop-shadow-[0_0_12px_rgba(92,255,176,0.6)] select-none">
{`        *
       /\\
      /**\\
     /****\\
    /******\\
   /********\\
  /**********\\
 /************\\
       ||
       ||`}
        </pre>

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
            <p className="mb-2 text-sm text-blue-100">Video formati</p>
            <div className="grid grid-cols-3 gap-3">
              {(Object.keys(ASPECT_DIMENSIONS) as AspectRatio[]).map((r) => {
                const d = ASPECT_DIMENSIONS[r];
                const selected = ratio === r;
                return (
                  <button
                    key={r}
                    onClick={() => setRatio(r)}
                    className={`aspect-card rounded-xl p-3 border transition-all ${selected ? "border-[#ffd700] bg-[#ffd700]/10 shadow-[0_0_16px_rgba(255,215,0,0.4)]" : "border-white/10 bg-white/5 hover:border-white/30"}`}
                  >
                    <div className="flex justify-center mb-2">
                      <div className={`border-2 ${selected ? "border-[#ffd700]" : "border-blue-200/40"} rounded`} style={{ width: r === "16_9" ? 48 : r === "9_16" ? 18 : 30, height: r === "16_9" ? 27 : r === "9_16" ? 32 : 30 }} />
                    </div>
                    <div className="text-xs font-semibold">{d.label.split(" — ")[0]}</div>
                    <div className="text-[10px] text-blue-200/60">{d.width}x{d.height}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            onClick={handleGenerate}
            className="w-full py-4 rounded-xl font-bold text-lg bg-gradient-to-r from-[#ffd700] to-[#ffae00] text-black shadow-[0_0_24px_rgba(255,215,0,0.5)] hover:scale-[1.02] transition-transform"
          >
            ✨ TABRIK VIDEOSINI YARATISH
          </button>
        </div>
      </div>
      <style jsx global>{`
        .glass { background: rgba(255,255,255,0.05); backdrop-filter: blur(12px); border: 1px solid rgba(255,215,0,0.15); }
      `}</style>
    </main>
  );
}

function SnowBg() {
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden">
      {Array.from({ length: 40 }).map((_, i) => {
        const r = (n: number) => (Math.sin(i * 997 + n) + 1) / 2;
        return (
        <span
          key={i}
          className="absolute text-white/60 animate-fall"
          style={{
            left: `${r(1) * 100}%`,
            top: `${r(2) * -20}%`,
            fontSize: `${4 + r(3) * 8}px`,
            animationDuration: `${6 + r(4) * 8}s`,
            animationDelay: `${r(5) * 8}s`,
          }}
        >
          ❄
        </span>
        );
      })}
      <style jsx>{`
        @keyframes fall { 0% { transform: translateY(0); opacity: 0; } 10% { opacity: 1; } 100% { transform: translateY(110vh); opacity: 0; } }
        .animate-fall { animation-name: fall; animation-timing-function: linear; animation-iteration-count: infinite; }
      `}</style>
    </div>
  );
}
