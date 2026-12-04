import type { EditionStatus, Volume } from "./types";

const DAY = 24 * 60 * 60 * 1000;

export type StalledLevel = "on-track" | "late" | "stalled" | "unknown";

export interface StalledResult {
  level: StalledLevel;
  /** ระยะห่างเฉลี่ยระหว่างเล่ม (วัน) */
  averageGapDays: number | null;
  /** วันที่เล่มถัดไปควรออก ถ้าออกตามรอบเดิม (YYYY-MM-DD) */
  expectedNext: string | null;
  /** เลยวันที่ควรออกมาแล้วกี่วัน */
  daysOverdue: number;
}

/**
 * ตรวจว่าฉบับแปลไทยเรื่องนี้ออกตามรอบปกติหรือไม่
 *
 * หลักการ: ดูระยะห่างระหว่างเล่มล่าสุด (สูงสุด 5 ช่วง) แล้วคาดการณ์วันที่เล่มถัดไปควรออก
 * - มีเล่มที่ประกาศวันวางขายไว้แล้วในอนาคต → ปกติ
 * - เลยวันที่คาดไว้ไม่เกิน 1 รอบ → "late" (ช้ากว่าปกติ)
 * - เลยเกิน 1 รอบ และเกิน 180 วัน → "stalled" (หน้าเว็บแสดงว่า "ยังไม่มีข่าวเล่มต่อไป")
 */
export function checkStalled(
  volumes: Pick<Volume, "release_date">[],
  status: EditionStatus,
  today: Date = new Date(),
): StalledResult {
  const empty: StalledResult = { level: "unknown", averageGapDays: null, expectedNext: null, daysOverdue: 0 };
  if (status === "completed" || status === "cancelled") return empty;

  const dates = volumes
    .map((v) => v.release_date)
    .filter((d): d is string => d !== null)
    .map((d) => new Date(`${d}T00:00:00Z`).getTime())
    .sort((a, b) => a - b);

  const now = today.getTime();
  const released = dates.filter((d) => d <= now);
  const hasAnnouncedUpcoming = dates.some((d) => d > now);
  if (released.length < 2) {
    return { ...empty, level: hasAnnouncedUpcoming ? "on-track" : "unknown" };
  }

  const recent = released.slice(-6);
  const gaps = recent.slice(1).map((d, i) => d - recent[i]);
  const averageGap = gaps.reduce((a, b) => a + b, 0) / gaps.length;
  const expectedNext = released[released.length - 1] + averageGap;
  const daysOverdue = Math.max(0, Math.floor((now - expectedNext) / DAY));

  const result: StalledResult = {
    level: "on-track",
    averageGapDays: Math.round(averageGap / DAY),
    expectedNext: new Date(expectedNext).toISOString().slice(0, 10),
    daysOverdue: hasAnnouncedUpcoming ? 0 : daysOverdue,
  };

  if (hasAnnouncedUpcoming || daysOverdue === 0) return result;
  if (daysOverdue * DAY > averageGap && daysOverdue > 180) return { ...result, level: "stalled" };
  return { ...result, level: "late" };
}
