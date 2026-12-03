import type { Volume } from "./types";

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
