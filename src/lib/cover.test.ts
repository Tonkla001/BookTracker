import { test } from "node:test";
import assert from "node:assert/strict";

import { coverPalette, hslToHex, hueOf } from "./cover.ts";

test("hslToHex แปลงสีพื้นฐานถูก", () => {
  assert.equal(hslToHex(0, 100, 50), "#ff0000");
  assert.equal(hslToHex(120, 100, 50), "#00ff00");
  assert.equal(hslToHex(240, 100, 50), "#0000ff");
  assert.equal(hslToHex(0, 0, 100), "#ffffff");
});

test("สีปกคงที่ต่อเรื่อง ฉบับนิยายกับมังงะของเรื่องเดียวกันสีไม่ซ้ำกัน", () => {
  assert.deepEqual(coverPalette("frieren", "manga"), coverPalette("frieren", "manga"));
  assert.notEqual(coverPalette("frieren", "manga").from, coverPalette("frieren", "ln").from);
  assert.notEqual(hueOf("one-piece"), hueOf("one-piecf"));
  for (const c of Object.values(coverPalette("solo-leveling"))) assert.match(c, /^#[0-9a-f]{6}$/);
});
