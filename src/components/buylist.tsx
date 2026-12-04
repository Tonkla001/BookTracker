"use client";

import { createContext, use, useMemo, useState, useTransition } from "react";
import { toggleOwned } from "@/app/actions";
import type { VolumeState } from "@/lib/buylist";

// ---------- ปุ่ม "ซื้อแล้ว" + แถบยกเลิก ----------
// กดแล้วเล่มจะย้ายเข้าชั้นหนังสือและหายจากรายการทันที เผื่อกดพลาดตอนยืนในร้าน จึงมีแถบให้ยกเลิกได้

interface Ticked {
  volumeId: number;
  label: string;
}

const BuyContext = createContext<{ tick: (t: Ticked) => void; pending: boolean } | null>(null);

function setOwned(volumeId: number, on: boolean) {
  const fd = new FormData();
  fd.set("volumeId", String(volumeId));
  fd.set("on", on ? "1" : "0");
  return toggleOwned(fd);
}

export function BuylistProvider({ children }: { children: React.ReactNode }) {
  const [recent, setRecent] = useState<Ticked[]>([]);
  const [pending, startTransition] = useTransition();

  const tick = (t: Ticked) => {
    setRecent((r) => [t, ...r.filter((x) => x.volumeId !== t.volumeId)].slice(0, 5));
    startTransition(() => setOwned(t.volumeId, true));
  };
  const undo = (t: Ticked) => {
    setRecent((r) => r.filter((x) => x.volumeId !== t.volumeId));
    startTransition(() => setOwned(t.volumeId, false));
  };

  return (
    <BuyContext value={{ tick, pending }}>
      {children}
      {recent.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-700 bg-slate-900/95 backdrop-blur">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 py-3 text-sm">
            <span className="text-slate-400">ย้ายเข้าชั้นหนังสือแล้ว:</span>
            {recent.map((t) => (
              <span key={t.volumeId} className="flex items-center gap-1 rounded-lg bg-emerald-500/15 py-1 pl-2.5 pr-1 text-emerald-300">
                {t.label}
                <button
                  type="button"
                  onClick={() => undo(t)}
                  className="rounded px-1.5 text-xs text-slate-300 hover:bg-slate-700"
                  aria-label={`ยกเลิก ${t.label}`}
                >
                  ยกเลิก
                </button>
              </span>
            ))}
            <button type="button" onClick={() => setRecent([])} className="ml-auto text-xs text-slate-500 hover:text-slate-300">
              ปิด
            </button>
          </div>
        </div>
      )}
    </BuyContext>
  );
}

export function BuyButton({ volumeId, label, upcoming = false }: { volumeId: number; label: string; upcoming?: boolean }) {
  const ctx = use(BuyContext);
  if (!ctx) throw new Error("BuyButton ต้องอยู่ใน BuylistProvider");
  return (
    <button
      type="button"
      onClick={() => ctx.tick({ volumeId, label })}
      className="min-h-10 rounded-lg border border-emerald-600/60 px-3 text-sm font-medium text-emerald-300 hover:bg-emerald-500/15 active:bg-emerald-500/25"
    >
      {upcoming ? "จองแล้ว" : "ซื้อแล้ว"}
    </button>
  );
}

// ---------- ช่อง "มีเล่มนี้หรือยัง?" ----------

export interface LookupSeries {
  id: number;
  title: string;
  /** ชื่ออื่นที่ใช้ค้นได้ (อังกฤษ ญี่ปุ่น) */
  alt: string;
  detail: string;
  volumes: { number: number; state: VolumeState }[];
}

function normalize(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

const STATE_STYLE: Record<VolumeState, string> = {
  owned: "bg-emerald-500 text-black font-bold",
  missing: "border-2 border-amber-400 text-amber-300 font-bold",
  upcoming: "border border-slate-700 text-slate-500",
  unannounced: "border border-dashed border-slate-700 text-slate-600",
};

export function OwnedLookup({ series }: { series: LookupSeries[] }) {
  const [query, setQuery] = useState("");
  const results = useMemo(() => {
    const q = normalize(query);
    if (!q) return [];
    return series.filter((s) => normalize(`${s.title} ${s.alt}`).includes(q)).slice(0, 5);
  }, [query, series]);

  return (
    <div className="flex flex-col gap-3">
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="พิมพ์ชื่อเรื่อง เช่น วันพีซ หรือ frieren"
        aria-label="ค้นหาเรื่องในชั้นหนังสือ"
        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-4 py-3 text-lg outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30"
      />
      {query && results.length === 0 && (
        <p className="text-sm text-slate-400">ไม่พบในชั้นหนังสือ: แปลว่ายังไม่มีเล่มไหนของเรื่องนี้ (หรือยังไม่ได้กดติดตาม)</p>
      )}
      {results.map((s) => {
        const owned = s.volumes.filter((v) => v.state === "owned").length;
        return (
          <div key={s.id} className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
            <div className="flex flex-wrap items-baseline gap-x-2">
              <span className="font-semibold">{s.title}</span>
              <span className="text-xs text-slate-400">{s.detail}</span>
              <span className="ml-auto text-sm text-emerald-400">มี {owned} เล่ม</span>
            </div>
            <ol className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-1.5" aria-label={`เล่มของ ${s.title}`}>
              {s.volumes.map((v) => (
                <li
                  key={v.number}
                  title={{ owned: "มีแล้ว", missing: "ยังไม่มี (ออกแล้ว)", upcoming: "ยังไม่ออก", unannounced: "ยังไม่ประกาศวัน" }[v.state]}
                  className={`flex h-11 items-center justify-center rounded-lg text-base ${STATE_STYLE[v.state]}`}
                >
                  {v.number}
                </li>
              ))}
            </ol>
          </div>
        );
      })}
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400">
        <Legend className={STATE_STYLE.owned} label="มีแล้ว" />
        <Legend className={STATE_STYLE.missing} label="ออกแล้ว ยังไม่มี" />
        <Legend className={STATE_STYLE.upcoming} label="ยังไม่ออก" />
      </p>
    </div>
  );
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`inline-block h-3.5 w-3.5 rounded ${className}`} />
      {label}
    </span>
  );
}
