"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createFireworks } from "@/lib/fireworks";

export default function Home() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const fw = createFireworks(canvas);
    return () => fw.stop();
  }, []);

  function handleGenerate() {
    const trimmed = name.trim();
    if (!trimmed) { setError("Iltimos, ismingizni kiriting."); return; }
    if (trimmed.length > 40) { setError("Ism 40 belgidan oshmasin."); return; }
    setError("");
    router.push(`/video?ism=${encodeURIComponent(trimmed)}`);
  }

  return (
    <main className="min-h-screen relative overflow-hidden bg-[#05070c] text-white">
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full opacity-70" />
      <div className="absolute inset-0 bg-gradient-to-b from-[#05070c]/30 via-[#05070c]/20 to-[#05070c]/60 pointer-events-none" />
      <div className="relative z-10 max-w-5xl mx-auto px-4 py-12 flex flex-col items-center justify-center min-h-screen gap-8">
        <h1 className="text-3xl md:text-5xl font-bold text-center bg-gradient-to-r from-[#ffd700] via-[#ffeaa7] to-[#ffd700] bg-clip-text text-transparent drop-shadow-[0_0_20px_rgba(255,215,0,0.4)]">
          YANGI YIL TABRIGI
        </h1>

        <div className="w-full max-w-md rounded-2xl p-6 flex flex-col gap-5 bg-white/5 backdrop-blur-md border border-[#ffd700]/20">
          <div>
            <label className="block mb-2 text-sm text-blue-100">Ismingizni kiriting</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ismingizni kiriting..."
              maxLength={40}
              className="w-full px-4 py-3 rounded-xl bg-white/5 border border-[#ffd700]/30 focus:border-[#ffd700] outline-none text-white placeholder-blue-200/40"
              onKeyDown={(e) => { if (e.key === "Enter") handleGenerate(); }}
            />
            {error && <p className="text-red-400 text-sm mt-2">{error}</p>}
          </div>

          <button
            onClick={handleGenerate}
            className="w-full py-4 rounded-xl bg-gradient-to-r from-[#ffd700] to-[#ffae00] text-black font-bold text-lg shadow-[0_0_24px_rgba(255,215,0,0.5)] hover:shadow-[0_0_32px_rgba(255,215,0,0.7)] transition"
          >
            Sehrni boshlash ✨
          </button>
        </div>
      </div>
    </main>
  );
}