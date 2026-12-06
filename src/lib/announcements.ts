// ฟังก์ชันล้วนของหน้าลิขสิทธิ์ใหม่ (กรองตามสำนักพิมพ์ ป้าย "ใหม่") แยกไฟล์ไว้ให้เทสต์ได้ง่าย
import { daysUntil } from "./format.ts";
import type { EditionDetail, Publisher } from "./types.ts";

/** ประกาศภายในกี่วันที่นับว่า "ใหม่" */
export const FRESH_DAYS = 14;

/** ประกาศเมื่อไม่เกิน FRESH_DAYS วันก่อน today (วันที่ในอนาคตไม่นับ กันข้อมูลกรอกผิด) */
export function isFresh(announcedOn: string | null | undefined, today: string, days = FRESH_DAYS): boolean {
  if (!announcedOn) return false;
  const ago = -daysUntil(announcedOn, today);
  return ago >= 0 && ago <= days;
}

/** สำนักพิมพ์ที่มีประกาศ พร้อมจำนวน เรียงจากมีประกาศมากไปน้อย (เท่ากันเรียงตามชื่อ) */
export function publishersWithCounts(list: EditionDetail[]): { publisher: Publisher; count: number }[] {
  const map = new Map<number, { publisher: Publisher; count: number }>();
  for (const e of list) {
    const item = map.get(e.publisher.id) ?? { publisher: e.publisher, count: 0 };
    item.count++;
    map.set(e.publisher.id, item);
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.publisher.name.localeCompare(b.publisher.name, "th"));
}

/** อ่าน ?publisher= จาก URL: ได้ id ของสำนักพิมพ์ หรือ null (ทุกสำนักพิมพ์) */
export function parsePublisherFilter(raw: unknown): number | null {
  if (typeof raw !== "string" || !/^\d{1,12}$/.test(raw)) return null;
  const id = Number(raw);
  return id > 0 ? id : null;
}
