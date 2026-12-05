import { test } from "node:test";
import assert from "node:assert/strict";
import { buildIcs, escapeText, foldLine, releaseEvents } from "./ics.ts";
import type { EditionDetail } from "./types.ts";

test("escapeText escape อักขระพิเศษตาม RFC 5545", () => {
  assert.equal(escapeText("a,b;c\\d\ne"), "a\\,b\\;c\\\\d\\ne");
});

test("foldLine พับที่ 75 ไบต์ และไม่ตัดกลางอักขระไทย", () => {
  const line = "SUMMARY:" + "ก".repeat(60); // 8 + 180 ไบต์
  const folded = foldLine(line);
  const enc = new TextEncoder();
  const parts = folded.split("\r\n");
  assert.ok(parts.length > 1);
  parts.forEach((p, i) => {
    assert.ok(enc.encode(p).length <= 75, `บรรทัด ${i} ยาวเกิน`);
    if (i > 0) assert.ok(p.startsWith(" "));
  });
  // ต่อกลับแล้วต้องได้ข้อความเดิม (ไม่มีอักขระเสีย)
  assert.equal(parts.map((p, i) => (i ? p.slice(1) : p)).join(""), line);
});

test("foldLine ไม่แตะบรรทัดสั้น", () => {
  assert.equal(foldLine("VERSION:2.0"), "VERSION:2.0");
});

test("buildIcs เป็นกิจกรรมทั้งวัน ใช้ CRLF และจบวันถัดไป", () => {
  const ics = buildIcs([{ uid: "volume-1@nextvol", date: "2026-12-31", summary: "เรื่อง, เล่ม 1" }], {
    name: "NextVol",
    now: new Date("2026-12-05T03:04:05.678Z"),
  });
  assert.ok(ics.startsWith("BEGIN:VCALENDAR\r\n"));
  assert.ok(ics.endsWith("END:VCALENDAR\r\n"));
  assert.ok(!/[^\r]\n/.test(ics), "ทุกบรรทัดต้องจบด้วย CRLF");
  assert.match(ics, /DTSTART;VALUE=DATE:20261231\r\n/);
  assert.match(ics, /DTEND;VALUE=DATE:20270101\r\n/);
  assert.match(ics, /DTSTAMP:20261205T030405Z\r\n/);
  assert.match(ics, /SUMMARY:เรื่อง\\, เล่ม 1\r\n/);
});

test("releaseEvents ข้ามเล่มที่ไม่มีวันและเล่มที่ออกนานแล้ว เรียงตามวัน", () => {
  const edition = {
    id: 1,
    series_id: 1,
    publisher_id: 1,
    format: "manga",
    status: "ongoing",
    series: { id: 1, slug: "abc", title_th: "เรื่องทดสอบ" },
    publisher: { id: 1, name: "สนพ." },
    volumes: [
      { id: 10, edition_id: 1, number: 1, release_date: "2026-01-01", price: 100 },
      { id: 12, edition_id: 1, number: 3, release_date: "2027-01-10", price: 120 },
      { id: 11, edition_id: 1, number: 2, release_date: "2026-11-20", price: null },
      { id: 13, edition_id: 1, number: 4, release_date: null, price: null },
    ],
  } as unknown as EditionDetail;

  const events = releaseEvents([edition], { today: "2026-12-05", origin: "https://example.com" });
  assert.deepEqual(
    events.map((e) => e.uid),
    ["volume-11@nextvol", "volume-12@nextvol"],
  );
  assert.equal(events[1].summary, "เรื่องทดสอบ เล่ม 3");
  assert.equal(events[1].url, "https://example.com/series/abc");
  assert.match(events[1].description!, /120 บาท/);
});

test("releaseEvents ติดป้ายเล่มของสำนักพิมพ์ตัวอย่างว่าเป็นข้อมูลสมมติ", () => {
  const edition = {
    id: 2,
    format: "ln",
    series: { id: 2, slug: "xyz", title_th: "เรื่องสมมติ" },
    publisher: { id: 2, name: "สำนักพิมพ์ดาวเหนือ (ตัวอย่าง)" },
    volumes: [{ id: 20, edition_id: 2, number: 1, release_date: "2026-12-20", price: 250 }],
  } as unknown as EditionDetail;

  const [event] = releaseEvents([edition], { today: "2026-12-05", origin: "https://example.com" });
  assert.equal(event.summary, "เรื่องสมมติ เล่ม 1 (ตัวอย่าง)");
  assert.match(event.description!, /^ไลท์โนเวล · สำนักพิมพ์ดาวเหนือ · /);
  assert.match(event.description!, /ข้อมูลสมมติ/);
});
