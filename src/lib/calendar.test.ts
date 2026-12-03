import { test } from "node:test";
import assert from "node:assert/strict";
import { daysInMonth, monthGrid, monthRange, parseMonth, shiftMonth } from "./calendar.ts";

test("อ่านค่าเดือนจาก URL และใช้เดือนปัจจุบันเมื่อค่าผิด", () => {
  assert.deepEqual(parseMonth("2027-02", "2026-12-03"), { year: 2027, month: 2 });
  assert.deepEqual(parseMonth(undefined, "2026-12-03"), { year: 2026, month: 12 });
  assert.deepEqual(parseMonth("2026-13", "2026-12-03"), { year: 2026, month: 12 });
  assert.deepEqual(parseMonth("abc", "2026-12-03"), { year: 2026, month: 12 });
});

test("เลื่อนเดือนข้ามปีได้", () => {
  assert.deepEqual(shiftMonth({ year: 2026, month: 12 }, 1), { year: 2027, month: 1 });
  assert.deepEqual(shiftMonth({ year: 2026, month: 1 }, -1), { year: 2025, month: 12 });
  assert.deepEqual(shiftMonth({ year: 2026, month: 6 }, -18), { year: 2024, month: 12 });
});

test("จำนวนวันในเดือน รวมปีอธิกสุรทิน", () => {
  assert.equal(daysInMonth({ year: 2028, month: 2 }), 29);
  assert.equal(daysInMonth({ year: 2026, month: 2 }), 28);
  assert.deepEqual(monthRange({ year: 2026, month: 12 }), { from: "2026-12-01", to: "2026-12-31" });
});

test("ตารางเดือนธันวาคม 2026 เริ่มวันอังคาร", () => {
  const weeks = monthGrid({ year: 2026, month: 12 });
  assert.equal(weeks[0][0], null); // อาทิตย์
  assert.equal(weeks[0][1], null); // จันทร์
  assert.equal(weeks[0][2], "2026-12-01"); // อังคาร
  assert.ok(weeks.every((w) => w.length === 7));
  assert.equal(weeks.flat().filter(Boolean).length, 31);
});
