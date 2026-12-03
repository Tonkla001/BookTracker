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
