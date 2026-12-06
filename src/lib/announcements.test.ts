import { test } from "node:test";
import assert from "node:assert/strict";
import { isFresh, parsePublisherFilter, publishersWithCounts } from "./announcements.ts";
import type { EditionDetail } from "./types.ts";

test("ประกาศใหม่: นับเฉพาะ 14 วันที่ผ่านมา", () => {
  assert.equal(isFresh("2026-12-06", "2026-12-06"), true);
  assert.equal(isFresh("2026-11-22", "2026-12-06"), true);
  assert.equal(isFresh("2026-11-21", "2026-12-06"), false);
  // วันที่ในอนาคต (กรอกผิด) และค่าว่างไม่นับ
  assert.equal(isFresh("2026-12-07", "2026-12-06"), false);
  assert.equal(isFresh(null, "2026-12-06"), false);
});

test("สำนักพิมพ์ที่มีประกาศ เรียงจากมากไปน้อย", () => {
  const e = (id: number, publisherId: number, name: string) =>
    ({ id, publisher: { id: publisherId, name } }) as EditionDetail;
  const r = publishersWithCounts([e(1, 2, "ข"), e(2, 1, "ก"), e(3, 2, "ข"), e(4, 3, "ค")]);
  assert.deepEqual(
    r.map((x) => [x.publisher.id, x.count]),
    [[2, 2], [1, 1], [3, 1]],
  );
});

test("ตัวกรองสำนักพิมพ์จาก URL รับเฉพาะตัวเลขบวก", () => {
  assert.equal(parsePublisherFilter("3"), 3);
  for (const bad of [undefined, "", "0", "-1", "1.5", "abc", ["1"], "1 or 1=1"]) assert.equal(parsePublisherFilter(bad), null);
});
