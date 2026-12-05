import { test } from "node:test";
import assert from "node:assert/strict";
import { isSamplePublisher, publisherLabel, realFirst } from "./sample-data.ts";

test("isSamplePublisher: แยกสำนักพิมพ์สมมติจากชื่อ", () => {
  assert.equal(isSamplePublisher({ name: "สำนักพิมพ์ดาวเหนือ (ตัวอย่าง)" }), true);
  assert.equal(isSamplePublisher({ name: "Phoenix Next" }), false);
});

test("publisherLabel: ตัดคำว่า (ตัวอย่าง) ออก", () => {
  assert.equal(publisherLabel({ name: "สำนักพิมพ์ดาวเหนือ (ตัวอย่าง)" }), "สำนักพิมพ์ดาวเหนือ");
  assert.equal(publisherLabel({ name: "Phoenix Next" }), "Phoenix Next");
});

test("realFirst: ข้อมูลจริงขึ้นก่อน และคงลำดับเดิมในกลุ่ม", () => {
  const items = [
    { id: 1, publisher: { name: "ก (ตัวอย่าง)" } },
    { id: 2, publisher: { name: "Phoenix Next" } },
    { id: 3, publisher: { name: "ข (ตัวอย่าง)" } },
    { id: 4, publisher: { name: "Phoenix Next" } },
  ];
  assert.deepEqual(realFirst(items).map((x) => x.id), [2, 4, 1, 3]);
});
