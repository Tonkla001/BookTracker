import { test } from "node:test";
import assert from "node:assert/strict";
import { compressRanges, shelfStatus } from "./shelf.ts";

const vol = (id: number, number: number, release_date: string | null, price = 100) => ({
  id,
  edition_id: 1,
  number,
  release_date,
  price,
});

test("ย่อเลขเล่มที่ติดกันเป็นช่วง", () => {
  assert.equal(compressRanges([1, 2, 3, 5, 7, 8]), "1–3, 5, 7–8");
  assert.equal(compressRanges([4]), "4");
  assert.equal(compressRanges([]), "");
  assert.equal(compressRanges([3, 1, 2, 2]), "1–3");
});

test("สรุปเล่มที่ขาด มูลค่า และเล่มถัดไป", () => {
  const volumes = [
    vol(11, 1, "2026-01-01", 85),
    vol(12, 2, "2026-04-01", 85),
    vol(13, 3, "2026-07-01", 90),
    vol(14, 4, "2026-12-20"),
    vol(15, 5, null),
  ];
  const s = shelfStatus(volumes, new Set([11, 13]), "2026-12-03");
  assert.equal(s.released, 3);
  assert.equal(s.owned, 2);
  assert.deepEqual(s.missing, [2]);
  assert.equal(s.ownedValue, 175);
  assert.equal(s.next?.number, 4);
});

test("เล่มที่วางขายวันนี้นับว่าออกแล้ว", () => {
  const s = shelfStatus([vol(1, 1, "2026-12-03")], new Set(), "2026-12-03");
  assert.equal(s.released, 1);
  assert.deepEqual(s.missing, [1]);
  assert.equal(s.next, null);
});
