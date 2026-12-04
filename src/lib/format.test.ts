import { test } from "node:test";
import assert from "node:assert/strict";
import { countdownLabel, daysUntil } from "./format.ts";

test("daysUntil นับข้ามเดือนและปีได้", () => {
  assert.equal(daysUntil("2026-12-04", "2026-12-04"), 0);
  assert.equal(daysUntil("2026-12-05", "2026-12-04"), 1);
  assert.equal(daysUntil("2027-01-01", "2026-12-30"), 2);
  assert.equal(daysUntil("2026-12-01", "2026-12-04"), -3);
});

test("countdownLabel", () => {
  assert.equal(countdownLabel(-1), null);
  assert.equal(countdownLabel(0), "ออกวันนี้!");
  assert.equal(countdownLabel(1), "พรุ่งนี้");
  assert.equal(countdownLabel(12), "อีก 12 วัน");
});
