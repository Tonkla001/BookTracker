// ดึงข้อมูลต้นฉบับ (ปก ชื่อญี่ปุ่น ผู้แต่ง จำนวนเล่ม) จาก AniList GraphQL API ซึ่งใช้ฟรีไม่ต้องมี key
// https://docs.anilist.co  (จำกัดประมาณ 30–90 คำขอต่อนาที จึงต้อง cache)

import { cacheLife } from "next/cache";
import { pickAuthor, type AniListInfo, type StaffEdge } from "./anilist-merge";

export { mergeAniList, mergeEditionAniList } from "./anilist-merge";

const QUERY = `query ($ids: [Int]) {
  Page(perPage: 50) {
    media(id_in: $ids) {
      id status volumes siteUrl
      title { romaji english native }
      coverImage { large color }
      staff(perPage: 4, sort: [RELEVANCE]) { edges { role node { name { full } } } }
    }
  }
}`;

interface RawMedia {
  id: number;
  status: string | null;
  volumes: number | null;
  siteUrl: string;
  title: { romaji: string | null; english: string | null; native: string | null };
  coverImage: { large: string | null; color: string | null };
  staff: { edges: StaffEdge[] };
}

/**
 * ข้อมูล AniList ของหลายเรื่องในคำขอเดียว cache ไว้ 1 วัน
 * ถ้า AniList ล่มหรือติด rate limit จะคืนค่าว่าง เว็บยังใช้งานได้ แค่ไม่มีปก
 */
export async function getAniListInfo(ids: number[]): Promise<Record<number, AniListInfo>> {
  "use cache";
  cacheLife("days");
  if (ids.length === 0) return {};

  try {
    const res = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ query: QUERY, variables: { ids } }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = (await res.json()) as { data?: { Page: { media: RawMedia[] } } };
    const result: Record<number, AniListInfo> = {};
    for (const m of json.data?.Page.media ?? []) {
      result[m.id] = {
        id: m.id,
        cover: m.coverImage.large,
        color: m.coverImage.color,
        titleEnglish: m.title.english,
        titleRomaji: m.title.romaji,
        titleNative: m.title.native,
        volumes: m.volumes,
        status: m.status,
        author: pickAuthor(m.staff.edges),
        siteUrl: m.siteUrl,
      };
    }
    return result;
  } catch (error) {
    console.error("[anilist] ดึงข้อมูลไม่สำเร็จ:", error);
    return {};
  }
}

