// ข้อมูลตั้งต้นของบัญชีทดลอง ("ลองใช้เลย")
// ชั้นหนังสือที่ว่างเปล่าไม่ได้โชว์อะไร จึงติดตามให้ 3 เรื่อง และติ๊กเล่มที่มีแล้วไว้ให้ดูต่างกัน 3 แบบ

import type { EditionDetail } from "./types.ts";

export interface GuestSample {
  follow: number[];
  owned: number[];
}

/**
 * เลือกเรื่องที่ออกมาแล้วหลายเล่มที่สุด 3 เรื่อง แล้วติ๊กเล่มที่มีแล้วดังนี้
 * - เรื่องแรก: ขาด 2 เล่มล่าสุด (หน้าต้องซื้อจะมีปุ่ม "ซื้อครบ 2 เล่ม")
 * - เรื่องที่สอง: ขาดเล่มตรงกลาง 1 เล่ม (แบบที่คนลืมซื้อบ่อย)
 * - เรื่องที่สาม: มีครบทุกเล่มที่ออกแล้ว
 */
export function pickGuestSample(editions: EditionDetail[], today: string, count = 3): GuestSample {
  const released = (e: EditionDetail) =>
    e.volumes.filter((v) => v.release_date && v.release_date <= today).sort((a, b) => a.number - b.number);

  const picked = editions
    .map((e) => ({ e, vols: released(e) }))
    .filter((x) => x.vols.length >= 3)
    .sort((a, b) => b.vols.length - a.vols.length || a.e.id - b.e.id)
    .slice(0, count);

  const owned: number[] = [];
  picked.forEach(({ vols }, i) => {
    let keep = vols;
    if (i === 0) keep = vols.slice(0, -2);
    else if (i === 1) {
      const gap = Math.floor(vols.length / 2);
      keep = vols.filter((_, j) => j !== gap);
    }
    owned.push(...keep.map((v) => v.id));
  });

  return { follow: picked.map((x) => x.e.id), owned };
}
