import { test } from "node:test";
import assert from "node:assert/strict";
import { buildBuylist, monthlyBudget, volumeState } from "./buylist.ts";
import type { EditionDetail, Volume } from "./types.ts";

const today = "2026-12-04";

function edition(id: number, title: string, volumes: Partial<Volume>[]): EditionDetail {
  return {
    id,
    series_id: id,
    publisher_id: 1,
    format: "manga",
    status: "ongoing",
    series: { id, slug: `s${id}`, title_th: title },
    publisher: { id: 1, name: "P" },
    volumes: volumes.map((v, i) => ({ id: id * 100 + i, edition_id: id, number: i + 1, release_date: null, price: 100, ...v })),
  };
}

const a = edition(1, "ข", [
  { release_date: "2026-01-01" }, // 100 มีแล้ว
  { release_date: "2026-05-01" }, // 101 ขาด
  { release_date: "2026-12-20", price: 120 }, // 102 จะออกใน 30 วัน
  { release_date: "2027-03-01" }, // 103 ไกลเกิน 30 วัน
  { release_date: null }, // 104 ยังไม่ประกาศ
]);
const b = edition(2, "ก", [{ release_date: "2026-02-01", price: null }, { release_date: "2026-12-10" }]);
const notFollowed = edition(3, "ค", [{ release_date: "2026-01-01" }]);

test("แยกเล่มที่ขาด กับเล่มที่จะออกเร็ว ๆ นี้ และนับเฉพาะเรื่องที่ติดตาม", () => {
  const list = buildBuylist([a, b, notFollowed], new Set([1, 2]), new Set([100]), today);

  assert.deepEqual(
    list.missing.map((g) => [g.edition.series.title_th, g.volumes.map((v) => v.number)]),
    [
      ["ก", [1]],
      ["ข", [2]],
    ],
  );
  assert.deepEqual(
    list.upcoming.map((g) => [g.edition.series.title_th, g.volumes.map((v) => v.number)]),
    [
      ["ก", [2]], // 10 ธ.ค. มาก่อน
      ["ข", [3]], // 20 ธ.ค.
    ],
  );
  assert.deepEqual(list.totals, {
    missingCount: 2,
    missingPrice: 100, // เล่มของ "ก" ไม่รู้ราคา
    upcomingCount: 2,
    upcomingPrice: 220,
    unknownPrice: 1,
  });
});

test("ขยายช่วงเวลาเป็น 120 วัน จะเห็นเล่มที่ไกลกว่านั้นด้วย", () => {
  const list = buildBuylist([a], new Set([1]), new Set(), today, 120);
  assert.deepEqual(list.upcoming[0].volumes.map((v) => v.number), [3, 4]);
});

test("มีครบแล้ว ได้รายการว่าง", () => {
  const all = new Set(a.volumes.map((v) => v.id));
  const list = buildBuylist([a], new Set([1]), all, today);
  assert.equal(list.missing.length + list.upcoming.length, 0);
});

test("volumeState", () => {
  const owned = new Set([100]);
  assert.deepEqual(
    a.volumes.map((v) => volumeState(v, owned, today)),
    ["owned", "missing", "upcoming", "upcoming", "unannounced"],
  );
});

test("monthlyBudget รวมยอดตามเดือน ข้ามเรื่องที่ไม่ได้ติดตามและเล่มที่จองแล้ว", () => {
  const a = edition(1, "A", [
    { release_date: "2026-11-01" }, // ออกแล้ว ไม่นับ
    { release_date: "2026-12-20", price: 120 },
    { release_date: "2027-01-10", price: null },
    { release_date: "2027-01-05", price: 90 },
    { release_date: "2027-09-01" }, // เกิน 6 เดือน
  ]);
  const b = edition(2, "B", [{ release_date: "2026-12-10" }]); // ไม่ได้ติดตาม
  const owned = new Set([a.volumes[3].id]); // จองเล่ม 4 แล้ว
  const months = monthlyBudget([a, b], new Set([1]), owned, today);

  assert.deepEqual(
    months.map((m) => m.month),
    ["2026-12", "2027-01", "2027-02", "2027-03", "2027-04", "2027-05"],
  );
  assert.deepEqual(months[0], { month: "2026-12", total: 120, count: 1, unknownPrice: 0, items: ["A #2"] });
  assert.deepEqual(months[1], { month: "2027-01", total: 0, count: 1, unknownPrice: 1, items: ["A #3"] });
  assert.equal(months[2].count, 0);
});
