import { test } from "node:test";
import assert from "node:assert/strict";
import { checkStalled } from "./stalled.ts";

const today = new Date("2026-12-03T00:00:00Z");
const v = (...dates: (string | null)[]) => dates.map((release_date) => ({ release_date }));

test("มีเล่มประกาศวันวางขายในอนาคต ถือว่าปกติ", () => {
  const r = checkStalled(v("2026-03-01", "2026-06-01", "2026-09-01", "2026-12-20"), "ongoing", today);
  assert.equal(r.level, "on-track");
});

test("ยังไม่เลยรอบที่ควรออก ถือว่าปกติ", () => {
  const r = checkStalled(v("2026-06-01", "2026-10-01", null), "ongoing", today);
  assert.equal(r.level, "on-track");
  assert.equal(r.averageGapDays, 122);
  assert.equal(r.expectedNext, "2027-01-31");
  assert.equal(r.daysOverdue, 0);
});

test("เลยรอบไปเล็กน้อย ถือว่าช้ากว่าปกติ", () => {
  const r = checkStalled(v("2026-01-01", "2026-04-01", "2026-07-01"), "ongoing", today);
  assert.equal(r.level, "late");
});

test("เงียบไปเกินหนึ่งรอบและเกิน 180 วัน ถือว่ายังไม่มีข่าวเล่มต่อไป", () => {
  const r = checkStalled(v("2024-01-20", "2024-05-18", "2024-09-21", "2025-01-25"), "ongoing", today);
  assert.equal(r.level, "stalled");
  assert.ok(r.daysOverdue > 180);
});

test("เรื่องที่จบแล้วไม่ต้องตรวจ", () => {
  const r = checkStalled(v("2020-01-01", "2020-04-01"), "completed", today);
  assert.equal(r.level, "unknown");
});

test("มีเล่มเดียว ยังสรุปไม่ได้", () => {
  assert.equal(checkStalled(v("2026-01-01"), "ongoing", today).level, "unknown");
});
