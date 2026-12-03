import { test } from "node:test";
import assert from "node:assert/strict";

import { mergeAniList, pickAuthor } from "./anilist-merge.ts";

const info = {
  id: 1,
  cover: "https://example.com/cover.jpg",
  color: "#e4505d",
  titleEnglish: "SPY x FAMILY",
  titleRomaji: "SPY×FAMILY",
  titleNative: "SPY×FAMILY",
  volumes: null,
  status: "RELEASING",
  author: "Tatsuya Endou",
  siteUrl: "https://anilist.co/manga/1",
};

test("เติมช่องที่ว่างจาก AniList", () => {
  const s = mergeAniList({ id: 1, slug: "spy", title_th: "สปาย", anilist_id: 1 }, info);
  assert.equal(s.cover_url, info.cover);
  assert.equal(s.title_jp, "SPY×FAMILY");
  assert.equal(s.author, "Tatsuya Endou");
  assert.equal(s.jp_volumes, null);
});

test("ข้อมูลที่กรอกเองมาก่อน AniList", () => {
  const s = mergeAniList(
    { id: 1, slug: "spy", title_th: "สปาย", title_en: "Spy x Family", cover_url: "/mine.jpg", jp_volumes: 15 },
    info,
  );
  assert.equal(s.title_en, "Spy x Family");
  assert.equal(s.cover_url, "/mine.jpg");
  assert.equal(s.jp_volumes, 15);
});

test("ไม่มีข้อมูล AniList ก็คืนค่าเดิม", () => {
  const series = { id: 1, slug: "x", title_th: "x" };
  assert.deepEqual(mergeAniList(series, undefined), series);
});

test("เลือกผู้แต่งจากคนเขียนเรื่องก่อนคนวาด", () => {
  const edges = [
    { role: "Art", node: { name: { full: "Artist" } } },
    { role: "Story", node: { name: { full: "Writer" } } },
  ];
  assert.equal(pickAuthor(edges), "Writer");
  assert.equal(pickAuthor([edges[0]]), "Artist");
  assert.equal(pickAuthor([]), null);
});
