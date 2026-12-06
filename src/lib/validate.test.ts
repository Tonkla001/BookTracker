import { test } from "node:test";
import assert from "node:assert/strict";
import {
  isHttpUrl,
  parseIdList,
  safeNextPath,
  parseNewEdition,
  parseEditionAniList,
  parseEditionAnnouncement,
  parseVolumeEdit,
  parseVolumeSubmission,
  slugify,
  parseFlexibleDate,
  parseVolumeBatch,
} from "./validate.ts";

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
      anilist_id: null,
      announced_on: null,
      announcement_url: null,
    },
  });
});

test("วันประกาศของฉบับ: ต้องมีลิงก์ประกาศคู่กันเสมอ หรือว่างทั้งคู่", () => {
  const url = "https://www.phoenixnext.com/news/1";
  assert.deepEqual(parseEditionAnnouncement(from({ editionId: "3", announcedOn: "15 ธ.ค. 2569", announcementUrl: url })), {
    ok: true,
    data: { id: 3, announced_on: "2026-12-15", announcement_url: url },
  });
  assert.deepEqual(parseEditionAnnouncement(from({ editionId: "3" })), {
    ok: true,
    data: { id: 3, announced_on: null, announcement_url: null },
  });
  const errorsOf = (o: Record<string, string>) => {
    const r = parseEditionAnnouncement(from({ editionId: "3", ...o }));
    return r.ok ? [] : Object.keys(r.errors).sort();
  };
  // ปุ่มเอาออกจากหน้าประกาศ: ล้างทั้งคู่ แม้ในช่องจะมีค่าค้างหรือค่าผิดอยู่
  assert.deepEqual(parseEditionAnnouncement(from({ editionId: "3", clear: "1", announcedOn: "xx", announcementUrl: url })), {
    ok: true,
    data: { id: 3, announced_on: null, announcement_url: null },
  });
  assert.deepEqual(errorsOf({ announcedOn: "2026-12-15" }), ["announcementUrl"]);
  assert.deepEqual(errorsOf({ announcementUrl: url }), ["announcedOn"]);
  assert.deepEqual(errorsOf({ announcedOn: "31/02/2026", announcementUrl: url }), ["announcedOn"]);
  assert.deepEqual(errorsOf({ announcedOn: "2026-12-15", announcementUrl: "javascript:alert(1)" }), ["announcementUrl"]);

  // ฟอร์มเพิ่มฉบับใช้กฎเดียวกัน
  const added = parseNewEdition(from({ seriesId: "5", publisherId: "2", format: "manga", announcedOn: "2026-12-01", announcementUrl: url }));
  assert.equal(added.ok, true);
  if (added.ok) assert.deepEqual([added.data.announced_on, added.data.announcement_url], ["2026-12-01", url]);
  assert.equal(parseNewEdition(from({ seriesId: "5", publisherId: "2", format: "manga", announcedOn: "2026-12-01" })).ok, false);
});

test("ฉบับไทยใส่ AniList ของตัวเองได้ (เช่นมังงะของเรื่องที่ผูกกับนิยาย)", () => {
  const ok = parseNewEdition(from({ seriesId: "5", publisherId: "2", format: "manga", editionAnilistId: "148082" }));
  assert.equal(ok.ok, true);
  if (ok.ok) assert.equal(ok.data.anilist_id, 148082);

  const bad = parseNewEdition(from({ seriesId: "5", publisherId: "2", format: "manga", editionAnilistId: "abc" }));
  assert.equal(bad.ok, false);
  if (!bad.ok) assert.deepEqual(Object.keys(bad.errors), ["editionAnilistId"]);
});

test("parseEditionAniList: ใส่ตัวเลข หรือเว้นว่างเพื่อกลับไปใช้ของเรื่อง", () => {
  assert.deepEqual(parseEditionAniList(from({ editionId: "3", anilistId: "148082" })), { ok: true, data: { id: 3, anilist_id: 148082 } });
  assert.deepEqual(parseEditionAniList(from({ editionId: "3", anilistId: "" })), { ok: true, data: { id: 3, anilist_id: null } });
  const bad = parseEditionAniList(from({ editionId: "x", anilistId: "-1" }));
  assert.equal(bad.ok, false);
  if (!bad.ok) assert.deepEqual(Object.keys(bad.errors).sort(), ["anilistId", "editionId"]);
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

test("parseFlexibleDate อ่านได้ทั้ง ค.ศ. พ.ศ. และชื่อเดือนไทย", () => {
  assert.equal(parseFlexibleDate("2026-12-15"), "2026-12-15");
  assert.equal(parseFlexibleDate("15/12/2569"), "2026-12-15");
  assert.equal(parseFlexibleDate("5-1-2027"), "2027-01-05");
  assert.equal(parseFlexibleDate("15 ธ.ค. 2569"), "2026-12-15");
  assert.equal(parseFlexibleDate("3 มีนาคม 2570"), "2027-03-03");
  assert.equal(parseFlexibleDate("31/02/2569"), null);
  assert.equal(parseFlexibleDate("ธันวาคม"), null);
});

test("parseVolumeBatch: วางจาก Google Sheets (แท็บ) พร้อมหัวตาราง", () => {
  const r = parseVolumeBatch("เล่ม\tวันวางขาย\tราคา\n1\t15/03/2567\t245 บาท\n\n2\t\t\n3\t2026-12-15\t฿1,250");
  assert.deepEqual(r.errors, []);
  assert.deepEqual(
    r.rows.map(({ number, release_date, price }) => [number, release_date, price]),
    [
      [1, "2024-03-15", 245],
      [2, null, null],
      [3, "2026-12-15", 1250],
    ],
  );
});

test("parseVolumeBatch: คั่นด้วยจุลภาค และบอกบรรทัดที่ผิด", () => {
  const r = parseVolumeBatch("1, 2026-01-10, 95\n2, 2026-13-01, 95\nx, 2026-01-01\n1, 2026-02-01, 95\n4, 2026-03-01, 1,250");
  assert.deepEqual(r.rows.map((x) => x.number), [1]);
  assert.deepEqual(
    r.errors.map((e) => e.line),
    [2, 3, 4, 5],
  );
  assert.match(r.errors[2].message, /ซ้ำกับบรรทัดที่ 1/);
});

test("parseVolumeBatch: คั่นด้วยเว้นวรรค (รวมวันที่ที่มีเว้นวรรคในตัว)", () => {
  const r = parseVolumeBatch("1 19-11-2021 275\n2 15 ธ.ค. 2569\n3 15 ธ.ค. 2569 265\n4  275\n5");
  assert.deepEqual(r.errors, []);
  assert.deepEqual(
    r.rows.map(({ number, release_date, price }) => [number, release_date, price]),
    [
      [1, "2021-11-19", 275],
      [2, "2026-12-15", null],
      [3, "2026-12-15", 265],
      [4, null, 275],
      [5, null, null],
    ],
  );
});

test("parseVolumeBatch: ลิงก์ที่มาท้ายบรรทัด ใส่หรือไม่ใส่ก็ได้", () => {
  const r = parseVolumeBatch(
    [
      "1 19-11-2021 275 https://example.com/vol-1",
      "2, 09-02-2022, 275, https://example.com/a,b",
      "3\t16-06-2022\t\thttps://example.com/c",
      "4,,,https://example.com/d",
      "5 15 ธ.ค. 2569 265 บาท",
      "6 2026-01-01 99 ftp://x",
    ].join("\n"),
  );
  assert.deepEqual(
    r.rows.map(({ number, release_date, price, source_url }) => [number, release_date, price, source_url]),
    [
      [1, "2021-11-19", 275, "https://example.com/vol-1"],
      [2, "2022-02-09", 275, "https://example.com/a,b"],
      [3, "2022-06-16", null, "https://example.com/c"],
      [4, null, null, "https://example.com/d"],
      [5, "2026-12-15", 265, null],
    ],
  );
  assert.deepEqual(r.errors.map((e) => e.line), [6]);
});

test("parseIdList เก็บเฉพาะจำนวนเต็มบวก ตัดตัวซ้ำ และจำกัดจำนวน", () => {
  assert.deepEqual(parseIdList(["3", "1", "3", "0", "-2", "1.5", "abc", "", "7"]), [3, 1, 7]);
  assert.deepEqual(parseIdList(["1", "2", "3", "4"], 2), [1, 2]);
  assert.deepEqual(parseIdList([new Blob(["5"]), "5"]), [5]);
  assert.deepEqual(parseIdList([]), []);
});

test("parseVolumeEdit: แก้วันที่ ราคา ลิงก์ และล้างวันที่/ราคาได้ แต่ต้องมีลิงก์ที่มา", () => {
  assert.deepEqual(parseVolumeEdit(from({ id: "7", releaseDate: "2026-12-31", price: "265", sourceUrl: "https://example.com/p" })), {
    ok: true,
    data: { id: 7, release_date: "2026-12-31", price: 265, source_url: "https://example.com/p" },
  });
  assert.deepEqual(parseVolumeEdit(from({ id: "7", sourceUrl: "https://example.com/p" })), {
    ok: true,
    data: { id: 7, release_date: null, price: null, source_url: "https://example.com/p" },
  });
  const bad = parseVolumeEdit(from({ id: "0", releaseDate: "2026-02-30", price: "-1", sourceUrl: "" }));
  assert.equal(bad.ok, false);
  if (!bad.ok) assert.deepEqual(Object.keys(bad.errors).sort(), ["id", "price", "releaseDate", "sourceUrl"]);
});

test("safeNextPath รับเฉพาะ path ภายในเว็บ", () => {
  assert.equal(safeNextPath("/submit?edition=3"), "/submit?edition=3");
  assert.equal(safeNextPath("/shelf"), "/shelf");
  for (const bad of ["//evil.com", String.raw`/\evil.com`, "https://evil.com", "shelf", "/login", "/auth/finish", "/a\nb", "", null, 5]) {
    assert.equal(safeNextPath(bad), null, String(bad));
  }
});
