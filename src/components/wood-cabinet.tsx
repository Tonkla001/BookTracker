"use client";

import { useSyncExternalStore } from "react";

const WOODS = [
  { id: "walnut", label: "วอลนัท", swatch: "#6a3f21" },
  { id: "oak", label: "โอ๊ก", swatch: "#c0905a" },
  { id: "maple", label: "เมเปิลขาว", swatch: "#e6d3b5" },
  { id: "cherry", label: "เชอร์รี่", swatch: "#8e3b2b" },
  { id: "ebony", label: "ไม้ดำ", swatch: "#2c2c2c" },
] as const;

const GRAINS = [
  { id: "planks", label: "แผ่นไม้" },
  { id: "slats", label: "ระแนง" },
  { id: "cathedral", label: "ลายภูเขา" },
  { id: "knotty", label: "ไม้มีตา" },
  { id: "smooth", label: "เรียบ" },
] as const;

// ค่าที่เลือกเก็บไว้ในเบราว์เซอร์ อ่านผ่าน useSyncExternalStore จะได้ไม่เพี้ยนตอน hydrate (เซิร์ฟเวอร์ใช้ค่าแรกของรายการเสมอ)
const EVENT = "nextvol:wood";

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function usePref<T extends string>(key: string, options: readonly { id: T }[]): [T, (id: T) => void] {
  const fallback = options[0].id;
  const read = (): T => {
    try {
      const v = localStorage.getItem(key);
      return options.some((o) => o.id === v) ? (v as T) : fallback;
    } catch {
      return fallback;
    }
  };
  const value = useSyncExternalStore(subscribe, read, () => fallback);
  const choose = (id: T) => {
    try {
      localStorage.setItem(key, id);
    } catch {
      // โหมดส่วนตัวบางเบราว์เซอร์เขียน localStorage ไม่ได้ ก็แค่จำไม่ได้
    }
    window.dispatchEvent(new Event(EVENT));
  };
  return [value, choose];
}

/** ตู้ไม้ของชั้นหนังสือ 3 มิติ พร้อมปุ่มเลือกสีไม้และลายไม้ */
export function WoodCabinet({ info, row, board, children }: { info: React.ReactNode; row: number; board: number; children: React.ReactNode }) {
  const [wood, setWood] = usePref("nextvol:wood", WOODS);
  const [grain, setGrain] = usePref("nextvol:grain", GRAINS);

  return (
    <div
      className="wood flex flex-col gap-3"
      data-wood={wood}
      data-grain={grain}
      style={{ "--row": `${row}px`, "--board": `${board}px` } as React.CSSProperties}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        {info}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex rounded-full border border-white/10 bg-white/5 p-0.5 text-xs" role="radiogroup" aria-label="ลายไม้ของชั้นหนังสือ">
            {GRAINS.map((g) => (
              <button
                key={g.id}
                type="button"
                role="radio"
                aria-checked={grain === g.id}
                onClick={() => setGrain(g.id)}
                className={`rounded-full px-2.5 py-1 transition-colors ${
                  grain === g.id ? "bg-amber-200/90 font-medium text-stone-900" : "text-zinc-400 hover:text-zinc-100"
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5" role="radiogroup" aria-label="สีไม้ของชั้นหนังสือ">
            {WOODS.map((w) => (
              <button
                key={w.id}
                type="button"
                role="radio"
                aria-checked={wood === w.id}
                title={w.label}
                onClick={() => setWood(w.id)}
                className={`h-6 w-6 rounded-full border-2 transition-transform hover:scale-110 ${
                  wood === w.id ? "scale-110 border-white" : "border-white/20"
                }`}
                style={{ background: `linear-gradient(135deg, ${w.swatch}, color-mix(in oklab, ${w.swatch} 60%, black))` }}
              >
                <span className="sr-only">{w.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
      <div
        className="overflow-hidden rounded-2xl border-[10px] shadow-[0_30px_60px_-25px_rgb(0_0_0/0.9),inset_0_0_0_1px_rgb(255_255_255/0.04),0_0_80px_-30px_rgb(255_170_90/0.35)] transition-colors"
        style={{ borderColor: "var(--frame)" }}
      >
        <div className="shelf-stage">{children}</div>
      </div>
    </div>
  );
}
