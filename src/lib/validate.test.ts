import { test } from "node:test";
import assert from "node:assert/strict";
import { isHttpUrl, parseNewEdition, parseVolumeSubmission, slugify } from "./validate.ts";

// เหมือน reader(): ช่องว่างเปล่าถือเป็น null
const from = (o: Record<string, string>) => (k: string) => o[k]?.trim() || null;

const good = {
  editionId: "3",
  volumeNumber: "14",
  releaseDate: "2027-01-15",
  price: "90",
  sourceUrl: "https://www.facebook.com/somepublisher/posts/123",
};

test("ข้อมูลเล่มครบถูกต้อง ผ่าน", () => {
  const r = parseVolumeSubmission(from(good));
  assert.deepEqual(r, {
    ok: true,
    data: { edition_id: 3, volume_number: 14, release_date: "2027-01-15", price: 90, source_url: good.sourceUrl, note: null },
  });
});

test("ไม่ใส่วันที่และราคาได้ (สำนักพิมพ์ประกาศเล่มแต่ยังไม่บอกวัน)", () => {
  const r = parseVolumeSubmission(from({ ...good, releaseDate: "", price: "" }));
  assert.equal(r.ok, true);
  if (r.ok) assert.equal(r.data.release_date, null);
});

test("ต้องมีลิงก์แหล่งที่มา และต้องเป็น http(s)", () => {
  const noUrl = parseVolumeSubmission(from({ ...good, sourceUrl: "" }));
  assert.equal(noUrl.ok, false);
  if (!noUrl.ok) assert.ok(noUrl.errors.sourceUrl);

  const js = parseVolumeSubmission(from({ ...good, sourceUrl: "javascript:alert(1)" }));
  assert.equal(js.ok, false);
});

test("วันที่ที่ไม่มีจริงและเลขเล่มผิดช่วง ไม่ผ่าน", () => {
  const r = parseVolumeSubmission(from({ ...good, releaseDate: "2027-02-30", volumeNumber: "0", price: "-5" }));
  assert.equal(r.ok, false);
  if (!r.ok) assert.deepEqual(Object.keys(r.errors).sort(), ["price", "releaseDate", "volumeNumber"]);
});

test("isHttpUrl", () => {
  assert.equal(isHttpUrl("https://example.com/a"), true);
  assert.equal(isHttpUrl("ftp://example.com"), false);
  assert.equal(isHttpUrl("not a url"), false);
});

test("slugify ทำชื่อเป็นลิงก์", () => {
  assert.equal(slugify("Spy x Family"), "spy-x-family");
  assert.equal(slugify("  Café du Monde!! "), "cafe-du-monde");
  assert.equal(slugify("คำอธิษฐาน"), "");
});

test("เพิ่มฉบับไทยของเรื่องใหม่ + สำนักพิมพ์ใหม่", () => {
  const r = parseNewEdition(
    from({ seriesId: "new", titleTh: "ฟรีเรน", titleEn: "Frieren", anilistId: "118586", publisherId: "new", newPublisher: "สำนักพิมพ์ A", format: "manga" }),
  );
  assert.deepEqual(r, {
    ok: true,
    data: {
      series_id: null,
      new_series: { slug: "frieren", title_th: "ฟรีเรน", title_en: "Frieren", anilist_id: 118586 },
      publisher_id: null,
      new_publisher: "สำนักพิมพ์ A",
      format: "manga",
      status: "ongoing",
    },
  });
});

test("เรื่องใหม่ที่ไม่มีชื่ออังกฤษ ใช้ AniList ID เป็น slug", () => {
  const r = parseNewEdition(from({ titleTh: "เรื่องไทย", anilistId: "42", publisherId: "2", format: "ln" }));
  assert.equal(r.ok, true);
  if (r.ok) assert.equal(r.data.new_series?.slug, "anilist-42");
});

test("ขาดชื่อไทย สำนักพิมพ์ และประเภท ไม่ผ่าน", () => {
  const r = parseNewEdition(from({ seriesId: "new", titleEn: "X", publisherId: "new" }));
  assert.equal(r.ok, false);
  if (!r.ok) assert.deepEqual(Object.keys(r.errors).sort(), ["format", "newPublisher", "titleTh"]);
});
