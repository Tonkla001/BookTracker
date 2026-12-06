// สีของปกที่เว็บสร้างเอง (ไม่ใช้ภาพปกจริง เพราะปกเป็นลิขสิทธิ์ของสำนักพิมพ์/นักวาด)
// สีคำนวณจาก slug ของเรื่อง เรื่องเดิมได้สีเดิมทุกครั้ง ฉบับมังงะกับนิยายของเรื่องเดียวกันใช้โทนใกล้กันแต่ไม่ซ้ำกัน
// ฟังก์ชันล้วน ใช้ได้ทั้งในหน้าเว็บและรูปแชร์ชั้นหนังสือ (ImageResponse) จึงคืนสีเป็น hex

import type { Format } from "./types.ts";

/**
 * โทนสีที่เลือกไว้ 12 โทน ห่างกันพอให้ปกวางเรียงกันแล้วแยกออก (ถ้าสุ่ม 0–359 ตรง ๆ หลายเรื่องจะได้สีม่วงใกล้กัน)
 */
const HUES = [0, 22, 40, 95, 145, 168, 190, 210, 232, 262, 290, 322];

/** โทนสีของข้อความ: hash แบบ FNV-1a แล้วคลุกบิตอีกรอบ (murmur3 fmix) ให้ slug ที่คล้ายกันได้โทนต่างกัน */
export function hueOf(text: string): number {
  let h = 0x811c9dc5;
  for (const c of text) {
    h ^= c.codePointAt(0)!;
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return HUES[(h >>> 0) % HUES.length];
}

/** HSL → "#rrggbb" (s, l เป็น 0–100) */
export function hslToHex(h: number, s: number, l: number): string {
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const c = l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(c * 255)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

export interface CoverPalette {
  /** สีเน้นของเรื่อง ใช้กับแสงการ์ด สันหนังสือ และหัวหน้าเรื่อง */
  accent: string;
  /** สีบนและล่างของพื้นปก */
  from: string;
  to: string;
}

/** สีปกของเรื่อง ใส่ format เพื่อให้ฉบับนิยายเลื่อนโทนไปจากฉบับมังงะเล็กน้อย */
export function coverPalette(slug: string, format?: Format): CoverPalette {
  const hue = (hueOf(slug) + (format === "ln" ? 40 : 0)) % 360;
  return {
    accent: hslToHex(hue, 75, 60),
    from: hslToHex(hue, 60, 42),
    to: hslToHex((hue + 35) % 360, 65, 18),
  };
}
