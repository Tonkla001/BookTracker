import { test } from "node:test";
import assert from "node:assert/strict";
import { pickGuestSample } from "./guest.ts";
import type { EditionDetail, Volume } from "./types.ts";

const today = "2026-12-04";

/** ฉบับที่ออกแล้ว n เล่ม และมีเล่มถัดไปที่ยังไม่ออกอีก 1 เล่ม */
function edition(id: number, n: number): EditionDetail {
  const volumes: Volume[] = Array.from({ length: n + 1 }, (_, i) => ({
    id: id * 100 + i + 1,
    edition_id: id,
    number: i + 1,
    release_date: i < n ? "2026-01-01" : "2027-01-01",
    price: 100,
  }));
  return {
    id,
    series_id: id,
    publisher_id: 1,
    format: "manga",
    status: "ongoing",
    series: { id, slug: `s${id}`, title_th: `เรื่อง ${id}` },
    publisher: { id: 1, name: "P" },
    volumes,
  };
}

test("เลือกเรื่องที่ออกมาแล้วเยอะที่สุด 3 เรื่อง และข้ามเรื่องที่ออกไม่ถึง 3 เล่ม", () => {
  const s = pickGuestSample([edition(1, 2), edition(2, 5), edition(3, 4), edition(4, 6), edition(5, 4)], today);
  assert.deepEqual(s.follow, [4, 2, 3]);
});

test("ติ๊กเล่มที่มีแล้วต่างกัน 3 แบบ และไม่ติ๊กเล่มที่ยังไม่ออก", () => {
  const s = pickGuestSample([edition(1, 6), edition(2, 5), edition(3, 4)], today);
  const nums = (id: number) => s.owned.filter((v) => Math.floor(v / 100) === id).map((v) => v % 100);
  assert.deepEqual(nums(1), [1, 2, 3, 4]); // ขาด 5, 6
  assert.deepEqual(nums(2), [1, 2, 4, 5]); // ขาด 3
  assert.deepEqual(nums(3), [1, 2, 3, 4]); // ครบ (เล่ม 5 ยังไม่ออก)
});

test("ไม่มีเรื่องที่เหมาะ ได้รายการว่าง", () => {
  assert.deepEqual(pickGuestSample([edition(1, 1)], today), { follow: [], owned: [] });
});
