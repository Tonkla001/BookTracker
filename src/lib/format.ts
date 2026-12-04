import type { EditionStatus, Format } from "./types";

/** แสดงวันที่แบบไทย เช่น 12 ธ.ค. 2569 */
export function thaiDate(date: string | null, withYear = true): string {
  if (!date) return "ยังไม่ประกาศ";
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("th-TH", {
    day: "numeric",
    month: "short",
    year: withYear ? "numeric" : undefined,
    timeZone: "UTC",
  });
}

export const formatLabel: Record<Format, string> = {
  manga: "มังงะ",
  ln: "ไลท์โนเวล",
};

export const statusLabel: Record<EditionStatus, string> = {
  ongoing: "กำลังออก",
  completed: "จบแล้ว",
  hiatus: "พักการตีพิมพ์",
  cancelled: "ยกเลิก",
};

export function baht(price: number | null | undefined): string {
  return price == null ? "-" : `${price.toLocaleString("th-TH")} บาท`;
}

/** จำนวนวันจาก today ถึง date (วันที่ YYYY-MM-DD ทั้งคู่) ค่าติดลบ = ผ่านมาแล้ว */
export function daysUntil(date: string, today: string): number {
  return Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
}

/** ข้อความนับถอยหลัง เช่น "ออกวันนี้!", "พรุ่งนี้", "อีก 5 วัน" (ผ่านไปแล้ว = null) */
export function countdownLabel(days: number): string | null {
  if (days < 0) return null;
  if (days === 0) return "ออกวันนี้!";
  if (days === 1) return "พรุ่งนี้";
  return `อีก ${days} วัน`;
}
