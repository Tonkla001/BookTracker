import { test } from "node:test";
import assert from "node:assert/strict";

import { mergeAniList, mergeEditionAniList, pickAuthor } from "./anilist-merge.ts";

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

test("ฉบับที่มี AniList ของตัวเองใช้ปกและจำนวนเล่มของฉบับนั้น แต่ชื่อเรื่องยังเป็นของเรื่อง", () => {
  const novel = mergeAniList(
    { id: 1, slug: "x", title_th: "เรื่องไทย", anilist_id: 2 },
    { ...info, id: 2, cover: "/novel.jpg", color: "#111111", volumes: 11, titleEnglish: "Novel", siteUrl: "https://anilist.co/manga/2" },
  );
  const manga = mergeEditionAniList(novel, { ...info, id: 3, cover: "/manga.jpg", color: "#222222", volumes: null, siteUrl: "https://anilist.co/manga/3" });
  assert.equal(manga.cover_url, "/manga.jpg");
  assert.equal(manga.cover_color, "#222222");
  // มังงะญี่ปุ่นยังออกไม่จบ (AniList ไม่ให้จำนวนเล่ม) ต้องไม่เอา 11 เล่มของนิยายมาแสดง
  assert.equal(manga.jp_volumes, null);
  assert.equal(manga.anilist_url, "https://anilist.co/manga/3");
  assert.equal(manga.title_en, "Novel");
  assert.equal(mergeEditionAniList(novel, undefined), novel);
});
