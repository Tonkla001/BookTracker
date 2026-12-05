// สร้างไฟล์ปฏิทิน iCalendar (.ics, RFC 5545) จากวันวางขายของเรื่องที่ติดตาม
// ใช้ได้ทั้งแบบดาวน์โหลดไปนำเข้าครั้งเดียว และแบบลิงก์สมัครรับ (Google Calendar / Apple Calendar ดึงซ้ำเอง)

import { isSamplePublisher, publisherLabel } from "./sample-data.ts";
import type { EditionDetail } from "./types.ts";

export interface IcsEvent {
  uid: string;
  /** YYYY-MM-DD วันวางขาย (เป็นกิจกรรมทั้งวัน) */
  date: string;
  summary: string;
  description?: string;
  url?: string;
}

/** ย้อนหลังกี่วันที่ยังใส่ในปฏิทิน (เล่มที่เพิ่งออกยังเห็นอยู่ เล่มเก่ามากไม่ต้องรก) */
export const ICS_PAST_DAYS = 60;

const compactDate = (d: string) => d.replaceAll("-", "");

function nextDay(d: string): string {
  const t = new Date(`${d}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + 1);
  return t.toISOString().slice(0, 10);
}

/** อักขระพิเศษในข้อความต้อง escape ตาม RFC 5545 */
export function escapeText(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/**
 * บรรทัดยาวเกิน 75 ไบต์ต้องพับ (ขึ้นบรรทัดใหม่แล้วเว้นวรรคหนึ่งช่อง)
 * ภาษาไทยใน UTF-8 ใช้ 3 ไบต์ต่ออักขระ จึงนับเป็นไบต์และตัดตรงรอยต่ออักขระเท่านั้น
 */
export function foldLine(line: string): string {
  const enc = new TextEncoder();
  const parts: string[] = [];
  let current = "";
  let bytes = 0;
  for (const ch of line) {
    const size = enc.encode(ch).length;
    // บรรทัดแรกได้ 75 ไบต์ บรรทัดต่อ ๆ ไปได้ 74 เพราะมีช่องว่างนำหน้าอีก 1
    const limit = parts.length === 0 ? 75 : 74;
    if (bytes + size > limit) {
      parts.push(current);
      current = "";
      bytes = 0;
    }
    current += ch;
    bytes += size;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

function stamp(now: Date): string {
  return now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

export function buildIcs(events: IcsEvent[], { name, now = new Date() }: { name: string; now?: Date }): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//NextVol//Thai manga release calendar//TH",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeText(name)}`,
    "X-WR-TIMEZONE:Asia/Bangkok",
    // บอกแอปปฏิทินให้ดึงใหม่ทุก 6 ชั่วโมง (บางแอปไม่สนใจค่านี้และใช้รอบของตัวเอง)
    "REFRESH-INTERVAL;VALUE=DURATION:PT6H",
    "X-PUBLISHED-TTL:PT6H",
  ];
  const dtstamp = stamp(now);
  for (const e of events) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${e.uid}`,
      `DTSTAMP:${dtstamp}`,
      `DTSTART;VALUE=DATE:${compactDate(e.date)}`,
      `DTEND;VALUE=DATE:${compactDate(nextDay(e.date))}`,
      `SUMMARY:${escapeText(e.summary)}`,
      "TRANSP:TRANSPARENT",
    );
    if (e.description) lines.push(`DESCRIPTION:${escapeText(e.description)}`);
    if (e.url) lines.push(`URL:${e.url}`);
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(foldLine).join("\r\n") + "\r\n";
}

/** แปลงเล่มของเรื่องที่ติดตามเป็นกิจกรรมในปฏิทิน (ข้ามเล่มที่ยังไม่ประกาศวัน และเล่มที่ออกนานแล้ว) */
export function releaseEvents(editions: EditionDetail[], { today, origin }: { today: string; origin: string }): IcsEvent[] {
  const since = new Date(`${today}T00:00:00Z`);
  since.setUTCDate(since.getUTCDate() - ICS_PAST_DAYS);
  const from = since.toISOString().slice(0, 10);

  const events: IcsEvent[] = [];
  for (const e of editions) {
    const format = e.format === "ln" ? "ไลท์โนเวล" : "มังงะ";
    const sample = isSamplePublisher(e.publisher);
    for (const v of e.volumes) {
      if (!v.release_date || v.release_date < from) continue;
      const price = v.price ? ` · ${v.price.toLocaleString("th-TH")} บาท` : "";
      events.push({
        uid: `volume-${v.id}@nextvol`,
        date: v.release_date,
        summary: `${e.series.title_th} เล่ม ${v.number}${sample ? " (ตัวอย่าง)" : ""}`,
        description: sample
          ? `${format} · ${publisherLabel(e.publisher)}${price}\nข้อมูลตัวอย่าง: สำนักพิมพ์ วันที่ และราคาเป็นข้อมูลสมมติ`
          : `${format} · ${e.publisher.name}${price}\nวันวางขายอาจเปลี่ยนได้ ตรวจสอบกับประกาศของสำนักพิมพ์`,
        url: `${origin}/series/${e.series.slug}`,
      });
    }
  }
  return events.sort((a, b) => a.date.localeCompare(b.date) || a.uid.localeCompare(b.uid));
}
