"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { createController } from "@/lib/animation";

function parseName(raw: string | null): string {
  if (!raw) return "";
  try { return decodeURIComponent(raw).trim(); } catch { return raw.trim(); }
}

function VideoInner() {
  const params = useSearchParams();
  const router = useRouter();
  const name = parseName(params.get("ism") || params.get("name"));
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ctrlRef = useRef<ReturnType<typeof createController> | null>(null);
  const [started, setStarted] = useState(false);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    if (!name) { router.replace("/"); return; }
    const canvas = canvasRef.current;
    if (!canvas) return;
    let disposed = false;
    function setup() {
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas!.width = w;
      canvas!.height = h;
      try {
        const ctrl = createController(canvas!, name, w, h, () => {
          if (!disposed) setFinished(true);
        });
        ctrlRef.current = ctrl;
        ctrl.play();
        setStarted(true);
      } catch (e) {
        console.error('CREATE ERROR', e);
      }
    }
    setup();
    function onResize() {
      // ignore mid-animation to avoid reset
    }
    window.addEventListener("resize", onResize);
    return () => {
      disposed = true;
      window.removeEventListener("resize", onResize);
      if (ctrlRef.current) ctrlRef.current.stop();
    };
  }, [name, router]);

  function restart() {
    router.push("/");
  }
  function changeName() {
    router.push("/");
  }

  if (!name) {
    return <div className="min-h-screen bg-[#05070c] text-white flex items-center justify-center">Yuklanmoqda...</div>;
  }

  return (
    <main className="fixed inset-0 bg-[#05070c] overflow-hidden">
      <canvas ref={canvasRef} className="block w-full h-full" />
      {finished && (
        <div className="absolute inset-0 flex items-end justify-center pb-10 gap-3 pointer-events-none">
          <button
            onClick={restart}
            className="pointer-events-auto px-6 py-3 rounded-xl bg-gradient-to-r from-[#ffd700] to-[#ffae00] text-black font-bold shadow-[0_0_24px_rgba(255,215,0,0.5)]"
          >
            Qaytadan boshlash
          </button>
          <button
            onClick={changeName}
            className="pointer-events-auto px-6 py-3 rounded-xl bg-white/10 text-white font-bold border border-white/20 backdrop-blur"
          >
            Ismni o&apos;zgartirish
          </button>
        </div>
      )}
      {!started && (
        <div className="absolute inset-0 flex items-center justify-center text-white/70">Yuklanmoqda...</div>
      )}
    </main>
  );
}

export default function VideoPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#05070c] text-white flex items-center justify-center">Yuklanmoqda...</div>}>
      <VideoInner />
    </Suspense>
  );
}