// ดึงข้อมูลต้นฉบับ (ชื่อญี่ปุ่น ผู้แต่ง จำนวนเล่ม ไม่ดึงภาพปก) จาก AniList GraphQL API ซึ่งใช้ฟรีไม่ต้องมี key
// https://docs.anilist.co  (จำกัดประมาณ 30–90 คำขอต่อนาที จึงต้อง cache)

import { cacheLife } from "next/cache";
import { pickAuthor, type AniListInfo, type StaffEdge } from "./anilist-merge";

export { mergeAniList, mergeEditionAniList } from "./anilist-merge";

const QUERY = `query ($ids: [Int]) {
  Page(perPage: 50) {
    media(id_in: $ids) {
      id status volumes siteUrl
      title { romaji english native }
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
  staff: { edges: StaffEdge[] };
}

/**
 * ข้อมูล AniList ของหลายเรื่องในคำขอเดียว ได้ผลแล้ว cache ไว้ 1 วัน
 * ถ้า AniList ล่มหรือติด rate limit (ช่วงนี้จำกัด 30 คำขอต่อนาที) จะคืนค่าว่าง เว็บยังใช้งานได้ แค่ไม่มีชื่อญี่ปุ่นและผู้แต่ง
 * ผลที่ล้มเหลว cache ไว้แค่ราวนาทีเดียว (cacheLife "minutes") แล้วลองใหม่
 * เคยเก็บผลว่างไว้ทั้งวัน ทำให้ข้อมูลต้นฉบับหายทั้งเว็บหลัง AniList สะดุดแค่ครู่เดียว
 */
export async function getAniListInfo(ids: number[]): Promise<Record<number, AniListInfo>> {
  "use cache";
  if (ids.length === 0) {
    cacheLife("days");
    return {};
  }

  try {
    const res = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ query: QUERY, variables: { ids } }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = (await res.json()) as { data?: { Page: { media: RawMedia[] } }; errors?: { message: string }[] };
    if (!json.data) throw new Error(json.errors?.map((e) => e.message).join("; ") || "ไม่มีข้อมูลในผลลัพธ์");
    const result: Record<number, AniListInfo> = {};
    for (const m of json.data.Page.media) {
      result[m.id] = {
        id: m.id,
        titleEnglish: m.title.english,
        titleRomaji: m.title.romaji,
        titleNative: m.title.native,
        volumes: m.volumes,
        status: m.status,
        author: pickAuthor(m.staff.edges),
        siteUrl: m.siteUrl,
      };
    }
    cacheLife("days");
    return result;
  } catch (error) {
    console.error("[anilist] ดึงข้อมูลไม่สำเร็จ:", error);
    cacheLife("minutes");
    return {};
  }
}

