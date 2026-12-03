// คำนวณตารางปฏิทินรายเดือน (ไม่ขึ้นกับ timezone เพราะใช้ UTC ล้วน)

export interface Month {
  year: number;
  /** 1–12 */
  month: number;
}

const pad = (n: number) => String(n).padStart(2, "0");

export function monthKey({ year, month }: Month): string {
  return `${year}-${pad(month)}`;
}

/** อ่านค่า ?m=2026-12 ถ้าไม่ถูกต้องให้ใช้เดือนของวันนี้ */
export function parseMonth(value: string | undefined, today: string): Month {
  const match = value?.match(/^(\d{4})-(\d{2})$/);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    if (year >= 2000 && year <= 2100 && month >= 1 && month <= 12) return { year, month };
  }
  return { year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) };
}

export function shiftMonth({ year, month }: Month, delta: number): Month {
  const index = year * 12 + (month - 1) + delta;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

export function daysInMonth({ year, month }: Month): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** วันแรกและวันสุดท้ายของเดือน (YYYY-MM-DD) */
export function monthRange(m: Month): { from: string; to: string } {
  return { from: `${monthKey(m)}-01`, to: `${monthKey(m)}-${pad(daysInMonth(m))}` };
}

/**
 * ตารางปฏิทินเป็นสัปดาห์ เริ่มวันอาทิตย์ตามแบบปฏิทินไทย
 * ช่องที่ไม่ใช่วันของเดือนนี้เป็น null
 */
export function monthGrid(m: Month): (string | null)[][] {
  const firstWeekday = new Date(Date.UTC(m.year, m.month - 1, 1)).getUTCDay(); // 0 = อาทิตย์
  const cells: (string | null)[] = Array(firstWeekday).fill(null);
  for (let d = 1; d <= daysInMonth(m); d++) cells.push(`${monthKey(m)}-${pad(d)}`);
  while (cells.length % 7 !== 0) cells.push(null);

  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** ชื่อเดือนภาษาไทยพร้อมปี พ.ศ. เช่น "ธันวาคม 2569" */
export function thaiMonthName({ year, month }: Month): string {
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString("th-TH", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}
