import { coverPalette } from "./cover.ts";
import type { EditionDetail, Volume } from "./types";

export interface ShelfStatus {
  released: number;
  owned: number;
  /** เลขเล่มที่วางขายแล้วแต่ยังไม่มี */
  missing: number[];
  /** ราคารวมของเล่มที่มี */
  ownedValue: number;
  /** เล่มถัดไปที่ยังไม่วางขาย */
  next: Volume | null;
}

/** สรุปสถานะชั้นหนังสือของฉบับแปลหนึ่งฉบับ */
export function shelfStatus(volumes: Volume[], owned: Set<number>, today: string): ShelfStatus {
  const sorted = [...volumes].sort((a, b) => a.number - b.number);
  const released = sorted.filter((v) => v.release_date !== null && v.release_date <= today);
  const mine = sorted.filter((v) => owned.has(v.id));
  return {
    released: released.length,
    owned: mine.length,
    missing: released.filter((v) => !owned.has(v.id)).map((v) => v.number),
    ownedValue: mine.reduce((sum, v) => sum + (v.price ?? 0), 0),
    next: sorted.find((v) => v.release_date === null || v.release_date > today) ?? null,
  };
}

/** ย่อเลขเล่มให้อ่านง่าย: [1,2,3,5,7,8] → "1–3, 5, 7–8" */
export function compressRanges(numbers: number[]): string {
  const sorted = [...new Set(numbers)].sort((a, b) => a - b);
  const parts: string[] = [];
  for (let i = 0; i < sorted.length; i++) {
    const start = sorted[i];
    while (sorted[i + 1] === sorted[i] + 1) i++;
    parts.push(start === sorted[i] ? `${start}` : `${start}–${sorted[i]}`);
  }
  return parts.join(", ");
}

export interface CollectionSummary {
  ownedVolumes: number;
  value: number;
  /** จำนวนเรื่องที่มีอย่างน้อยหนึ่งเล่ม */
  series: number;
  /** จำนวนเรื่องที่เก็บครบทุกเล่มที่ออกแล้ว */
  complete: number;
  /** เรื่องที่มีมากที่สุด เรียงจากมากไปน้อย */
  /** cover = ปกที่ได้รับอนุญาต (ถ้ามี) ไม่อย่างนั้นใช้สี from/to วาดปกเอง */
  top: { title: string; cover: string | null; from: string; to: string; owned: number }[];
}

/** สรุปคอลเลกชันสำหรับการ์ดแชร์ */
export function collectionSummary(editions: EditionDetail[], owned: Set<number>, today: string, topCount = 4): CollectionSummary {
  const rows = editions
    .map((e) => ({ e, s: shelfStatus(e.volumes, owned, today) }))
    .filter((r) => r.s.owned > 0);
  return {
    ownedVolumes: rows.reduce((n, r) => n + r.s.owned, 0),
    value: rows.reduce((n, r) => n + r.s.ownedValue, 0),
    series: rows.length,
    complete: rows.filter((r) => r.s.released > 0 && r.s.missing.length === 0).length,
    top: [...rows]
      .sort((a, b) => b.s.owned - a.s.owned || a.e.series.title_th.localeCompare(b.e.series.title_th, "th"))
      .slice(0, topCount)
      .map((r) => {
        const p = coverPalette(r.e.series.slug, r.e.format);
        return { title: r.e.series.title_th, cover: r.e.series.cover_url ?? null, from: p.from, to: p.to, owned: r.s.owned };
      }),
  };
}
