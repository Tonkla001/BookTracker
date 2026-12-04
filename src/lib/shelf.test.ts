import { test } from "node:test";
import assert from "node:assert/strict";
import { collectionSummary, compressRanges, shelfStatus } from "./shelf.ts";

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

test("collectionSummary นับเล่ม มูลค่า เรื่องที่ครบ และเรียงเรื่องที่มีมากสุด", () => {
  const ed = (id: number, title: string, volumes: ReturnType<typeof vol>[]) => ({
    id,
    series_id: id,
    publisher_id: 1,
    format: "manga" as const,
    status: "ongoing" as const,
    series: { id, slug: `s${id}`, title_th: title },
    publisher: { id: 1, name: "P" },
    volumes,
  });
  const a = ed(1, "A", [vol(1, 1, "2026-01-01"), vol(2, 2, "2026-02-01")]);
  const b = ed(2, "B", [vol(3, 1, "2026-01-01"), vol(4, 2, "2026-02-01"), vol(5, 3, "2026-03-01", 150)]);
  const c = ed(3, "C", [vol(6, 1, "2026-01-01")]); // ไม่มีสักเล่ม
  const s = collectionSummary([a, b, c], new Set([1, 2, 3, 5]), "2026-12-04");
  assert.equal(s.ownedVolumes, 4);
  assert.equal(s.value, 450);
  assert.equal(s.series, 2);
  assert.equal(s.complete, 1);
  assert.deepEqual(
    s.top.map((t) => [t.title, t.owned]),
    [["A", 2], ["B", 2]],
  );
});
