// ฟังก์ชันล้วน (ไม่พึ่ง Next.js) สำหรับรวมข้อมูล AniList เข้ากับข้อมูลในฐานข้อมูล แยกไฟล์ไว้ให้เทสต์ได้ง่าย
import type { Series } from "./types";

export interface AniListInfo {
  id: number;
  cover: string | null;
  /** สีหลักของปก เช่น "#e4505d" ใช้ระหว่างรอรูปโหลด */
  color: string | null;
  titleEnglish: string | null;
  titleRomaji: string | null;
  titleNative: string | null;
  /** จำนวนเล่มญี่ปุ่น AniList ให้ค่าเฉพาะเรื่องที่จบแล้ว */
  volumes: number | null;
  status: string | null;
  author: string | null;
  siteUrl: string;
}

export interface StaffEdge {
  role: string;
  node: { name: { full: string } };
}

/** เลือกผู้แต่งจาก staff: ให้ความสำคัญกับคนเขียนเรื่อง (Story / Original Creator) */
export function pickAuthor(edges: StaffEdge[]): string | null {
  const writer = edges.find((e) => /story|original/i.test(e.role)) ?? edges[0];
  return writer?.node.name.full ?? null;
}

/**
 * เติมข้อมูลจาก AniList ลงใน series ที่มี anilist_id
 * ข้อมูลที่กรอกเองในฐานข้อมูลมาก่อนเสมอ AniList ใช้เติมช่องที่ว่างเท่านั้น
 */
export function mergeAniList(series: Series, info: AniListInfo | undefined): Series {
  if (!info) return series;
  return {
    ...series,
    cover_url: series.cover_url || info.cover,
    cover_color: info.color,
    title_en: series.title_en || info.titleEnglish || info.titleRomaji,
    title_jp: series.title_jp || info.titleNative,
    author: series.author || info.author,
    jp_volumes: series.jp_volumes ?? info.volumes,
    anilist_url: info.siteUrl,
  };
}

/**
 * ข้อมูลเรื่องในมุมของฉบับที่มี AniList ของตัวเอง (เช่นฉบับมังงะของเรื่องที่ผูกกับนิยาย)
 * ปก สีปก จำนวนเล่มญี่ปุ่น และลิงก์ AniList มาจากรายการของฉบับนี้ ชื่อเรื่องและผู้แต่งยังใช้ของเรื่อง
 * จำนวนเล่มญี่ปุ่นไม่ถอยกลับไปใช้ของเรื่อง เพราะเป็นของต้นฉบับอีกตัว (AniList ไม่ให้ค่า = ไม่แสดง)
 */
export function mergeEditionAniList(series: Series, info: AniListInfo | undefined): Series {
  if (!info) return series;
  return {
    ...series,
    cover_url: info.cover ?? series.cover_url,
    cover_color: info.color ?? series.cover_color,
    jp_volumes: info.volumes,
    anilist_url: info.siteUrl,
  };
}
