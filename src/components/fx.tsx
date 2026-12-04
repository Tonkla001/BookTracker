"use client";

import { useEffect, useOptimistic, useRef } from "react";
import { toggleOwned } from "@/app/actions";
import { fireConfetti } from "@/lib/confetti";
import { baht } from "@/lib/format";
import { toast } from "./toast";

function reducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function formatCount(n: number, kind: "plain" | "baht", suffix: string) {
  return kind === "baht" ? baht(n) : `${n.toLocaleString("th-TH")}${suffix}`;
}

/**
 * ตัวเลขที่วิ่งจาก 0 ขึ้นไปถึงค่าจริงตอนเปิดหน้า
 * เซิร์ฟเวอร์ส่งค่าจริงมาตั้งแต่แรก ถ้า JavaScript ไม่ทำงานก็ยังเห็นตัวเลขถูกต้อง
 */
export function CountUp({ value, kind = "plain", suffix = "" }: { value: number; kind?: "plain" | "baht"; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || value === 0 || reducedMotion()) return;
    const format = (n: number) => formatCount(n, kind, suffix);
    const start = performance.now();
    const duration = 900;
    let id = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - (1 - p) ** 3;
      el.textContent = format(Math.round(value * eased));
      if (p < 1) id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(id);
      el.textContent = format(value);
    };
  }, [value, kind, suffix]);

  return <span ref={ref}>{formatCount(value, kind, suffix)}</span>;
}

/** ปุ่ม "มีแล้ว / ยังไม่มี" ที่เปลี่ยนทันทีที่กด แล้วค่อยบันทึกเบื้องหลัง */
export function OwnedToggle({ volumeId, owned }: { volumeId: number; owned: boolean }) {
  const [state, setState] = useOptimistic({ owned, touched: false });

  return (
    <form
      action={async (formData) => {
        setState({ owned: formData.get("on") === "1", touched: true });
        await toggleOwned(formData);
      }}
    >
      <input type="hidden" name="volumeId" value={volumeId} />
      <input type="hidden" name="on" value={state.owned ? "0" : "1"} />
      <button
        type="submit"
        title={state.owned ? "กดเพื่อเอาออก" : "กดเมื่อซื้อเล่มนี้แล้ว"}
        className={`rounded-md px-2 py-0.5 text-xs font-medium transition-colors ${
          state.owned ? "bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25" : "border border-slate-700 text-slate-400 hover:bg-slate-800"
        }`}
      >
        <span key={String(state.owned)} className={`inline-block ${state.touched ? "animate-pop" : ""}`}>
          {state.owned ? "✓ มีแล้ว" : "ยังไม่มี"}
        </span>
      </button>
    </form>
  );
}

/**
 * จุดพลุเมื่อเรื่องนี้เพิ่งเก็บครบทุกเล่มที่ออกแล้ว
 * จำสถานะครั้งก่อนไว้ในเบราว์เซอร์ จึงฉลองเฉพาะตอนเปลี่ยนจากยังไม่ครบเป็นครบ ไม่ใช่ทุกครั้งที่เปิดหน้า
 */
export function CompletionWatcher({
  editionId,
  complete,
  color,
  title,
}: {
  editionId: number;
  complete: boolean;
  color?: string;
  title: string;
}) {
  useEffect(() => {
    const key = `nextvol:complete:${editionId}`;
    let before: string | null = null;
    try {
      before = localStorage.getItem(key);
      localStorage.setItem(key, complete ? "1" : "0");
    } catch {
      return; // โหมดส่วนตัวบางเบราว์เซอร์ใช้ localStorage ไม่ได้
    }
    if (complete && before === "0") {
      fireConfetti(color);
      toast(`เก็บ ${title} ครบทุกเล่มที่ออกแล้ว 🎉`);
    }
  }, [editionId, complete, color, title]);
  return null;
}
