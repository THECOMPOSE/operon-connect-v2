import { useEffect, useState } from "react";
import operonIcon from "../assets/images/server_operon_icon_1797713048720.jpg";
import { playStartupSound } from "../lib/sounds.ts";

interface StartupSplashProps {
  playSound: boolean;
  volume: number;
  onFinish: () => void;
}

export function StartupSplash({ playSound, volume, onFinish }: StartupSplashProps) {
  const [progress, setProgress] = useState(12);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (playSound) {
      try {
        playStartupSound(volume);
      } catch {
        // Audio autoplay may be blocked until user interaction
      }
    }
    const t1 = window.setTimeout(() => setProgress(54), 260);
    const t2 = window.setTimeout(() => setProgress(88), 820);
    const t3 = window.setTimeout(() => {
      setProgress(100);
      setFading(true);
    }, 1450);
    const t4 = window.setTimeout(() => onFinish(), 1820);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
    };
  }, [playSound, volume, onFinish]);

  return (
    <div
      role="status"
      aria-label="Loading OPERON Connect"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#0d0f14] text-[#eef1f7] transition-opacity duration-300 ${
        fading ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
    >
      <div className="flex flex-col items-center px-6 text-center">
        <div className="relative mb-6">
          <div
            className="absolute -inset-3 rounded-[26px] opacity-40 blur-xl"
            style={{ background: "radial-gradient(circle, #5b73e8 0%, transparent 70%)" }}
          />
          <img
            src={operonIcon}
            alt="OPERON CONNECT"
            className="relative h-20 w-20 rounded-2xl border border-[#2c3446] object-cover shadow-2xl"
          />
        </div>

        <h1 className="text-xl font-semibold tracking-[0.14em] text-[#eef1f7]">
          OPERON CONNECT
        </h1>

        <div className="mt-7 h-[2px] w-52 overflow-hidden rounded-full bg-[#1e2432]">
          <div
            className="h-full rounded-full bg-[#5b73e8] transition-all duration-500 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>

        <button
          type="button"
          onClick={() => onFinish()}
          className="mt-8 rounded-lg border border-[#252c3b] bg-[#141821] px-4 py-1.5 text-xs font-medium text-[#adb6c8] transition hover:border-[#3b455b] hover:text-white"
        >
          Skip intro
        </button>
      </div>
    </div>
  );
}
