import Link from "next/link";
import { accentColor } from "@/components/ui";
import type { EditionDetail } from "@/lib/types";

/** สีตัวหนังสือที่อ่านออกบนพื้นสีนั้น (ขาวหรือดำ) */
function textOn(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? "#0f172a" : "#f8fafc";
}

const ROW = 200; // ความสูงแต่ละชั้น (px) รวมแผ่นไม้
const PLANK = 14;

/**
 * มุมมองชั้นวางจริง: เล่มที่มีเป็นสันหนังสือสีตามปก เล่มที่ขาดเป็นช่องว่างเส้นประ
 * แต่ละสันเป็น flex item ของตัวเอง เรื่องยาว ๆ จึงต่อขึ้นชั้นถัดไปได้ ส่วนแผ่นไม้วาดเป็นพื้นหลังซ้ำทุก ROW px
 */
export function Bookshelf({ editions, owned, today }: { editions: EditionDetail[]; owned: Set<number>; today: string }) {
  const groups = editions
    .map((e) => ({ edition: e, volumes: e.volumes.filter((v) => v.release_date !== null && v.release_date <= today) }))
    .filter((g) => g.volumes.length > 0);

  if (groups.length === 0) {
    return <p className="rounded-xl border border-dashed border-slate-700 p-8 text-center text-slate-400">ยังไม่มีเล่มที่วางขายแล้วในชั้นหนังสือ</p>;
  }

  return (
    <div
      className="rounded-2xl border border-amber-900/40 px-4 shadow-inner"
      style={{
        backgroundColor: "#1a120b",
        backgroundImage: `linear-gradient(to bottom, transparent ${ROW - PLANK}px, #8a5a2b ${ROW - PLANK}px, #5c3a1a ${ROW - 2}px, #2a1a0c ${ROW - 2}px)`,
        backgroundSize: `100% ${ROW}px`,
      }}
    >
      <ul className="flex flex-wrap items-end" aria-label="ชั้นหนังสือ">
        {groups.flatMap(({ edition, volumes }, gi) => {
          const accent = accentColor(edition.series);
          const ink = textOn(accent);
          const items = volumes.map((v, i) => {
            const mine = owned.has(v.id);
            const height = 128 + ((v.number * 37) % 5) * 9;
            const label = `${edition.series.title_th} เล่ม ${v.number} · ${mine ? "มีแล้ว" : "ยังขาด"}`;
            return (
              <li key={v.id} className="flex items-end" style={{ height: ROW, paddingBottom: PLANK }}>
                <Link
                  href={`/series/${edition.series.slug}`}
                  title={label}
                  aria-label={label}
                  className={`flex w-[26px] animate-rise flex-col items-center justify-between overflow-hidden rounded-t-[3px] py-2 transition-transform duration-200 hover:-translate-y-3 ${
                    mine ? "shadow-[2px_0_4px_rgb(0_0_0/0.5)]" : "border border-dashed border-amber-200/25"
                  }`}
                  style={{
                    height,
                    animationDelay: `${Math.min(gi * 4 + i, 80) * 12}ms`,
                    ...(mine
                      ? {
                          color: ink,
                          background: `linear-gradient(90deg, rgb(0 0 0 / 0.35), transparent 25%, rgb(255 255 255 / 0.12) 50%, transparent 75%, rgb(0 0 0 / 0.35)), ${accent}`,
                        }
                      : { color: "rgb(253 230 138 / 0.4)" }),
                  }}
                >
                  <span className="max-h-[80%] overflow-hidden text-[10px] font-semibold leading-none [writing-mode:vertical-rl]">
                    {mine ? edition.series.title_th : ""}
                  </span>
                  <span className="text-[10px] font-bold">{v.number}</span>
                </Link>
              </li>
            );
          });
          // ที่คั่นหนังสือระหว่างเรื่อง
          return gi < groups.length - 1
            ? [...items, <li key={`gap-${edition.id}`} aria-hidden="true" className="w-3" style={{ height: ROW }} />]
            : items;
        })}
      </ul>
    </div>
  );
}
