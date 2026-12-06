// ส่วนดึงข้อมูลทั้งหมดของเว็บ หน้าเว็บเรียกใช้เฉพาะฟังก์ชันในไฟล์นี้
// - ถ้าตั้งค่า NEXT_PUBLIC_SUPABASE_URL และ NEXT_PUBLIC_SUPABASE_ANON_KEY ไว้ จะดึงจาก Supabase
// - ถ้ายังไม่ได้ตั้งค่า จะใช้ข้อมูลตัวอย่างใน src/data/sample.ts แทน (รันได้ทันทีโดยไม่ต้องมีฐานข้อมูล)

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import * as sample from "@/data/sample";
import { getAniListInfo, mergeAniList, mergeEditionAniList } from "./anilist";
import { isSamplePublisher } from "./sample-data";
import type { EditionDetail, Series, UpcomingVolume } from "./types";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null;

export const usingSampleData = supabase === null;

/**
 * เว็บจริง (ต่อ Supabase แล้ว) ซ่อนฉบับที่ใช้สำนักพิมพ์สมมติ "(ตัวอย่าง)" ทุกหน้า
 * เพราะคนที่เปิดเว็บจริง (รวมถึงสำนักพิมพ์) อาจเข้าใจว่าเป็นข้อมูลจริง ถึงจะมีป้ายบอกก็ตาม
 * โหมดทดลอง (ไม่มี Supabase ใช้ใน CI และ e2e) ยังแสดงตามเดิม
 * ตั้ง SHOW_SAMPLE_DATA=1 ถ้าอยากให้เว็บจริงแสดงข้อมูลตัวอย่างอีกครั้ง (ข้อมูลไม่ได้ถูกลบ แค่ไม่แสดง)
 */
export const hideSampleData = supabase !== null && process.env.SHOW_SAMPLE_DATA !== "1";

function real<T extends { publisher: { name: string } }>(items: T[]): T[] {
  return hideSampleData ? items.filter((x) => !isSamplePublisher(x.publisher)) : items;
}

/** วันที่วันนี้ตามเวลาประเทศไทย รูปแบบ YYYY-MM-DD */
export function todayInBangkok(now: Date = new Date()): string {
  return now.toLocaleDateString("sv-SE", { timeZone: "Asia/Bangkok" });
}

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** ตัวพิมพ์เล็ก และตัดเครื่องหมายเหนืออักษรละติน (é → e) เพื่อให้ "cafe" เจอ "Café" */
function normalize(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

function matches(s: Series, query: string): boolean {
  const q = normalize(query.trim());
  return [s.title_th, s.title_en, s.title_jp].some((t) => t && normalize(t).includes(q));
}

// ---------- ข้อมูลตัวอย่าง ----------

function sampleEdition(id: number): EditionDetail {
  const e = sample.editions.find((x) => x.id === id)!;
  return {
    ...e,
    series: sample.series.find((s) => s.id === e.series_id)!,
    publisher: sample.publishers.find((p) => p.id === e.publisher_id)!,
    volumes: sample.volumes.filter((v) => v.edition_id === id).sort((a, b) => a.number - b.number),
  };
}

// ---------- Supabase ----------

const EDITION_SELECT = "*, series(*), publisher:publishers(*), volumes(*)";

function sortVolumes(editions: EditionDetail[]): EditionDetail[] {
  for (const e of editions) e.volumes.sort((a, b) => a.number - b.number);
  return editions;
}

// ---------- ฟังก์ชันที่หน้าเว็บเรียกใช้ ----------

/** ค้นหาฉบับแปลไทยจากชื่อเรื่อง (ไทย อังกฤษ หรือญี่ปุ่น) ถ้าไม่ใส่คำค้นจะได้ทั้งหมด */
async function searchEditionsRaw(query = ""): Promise<EditionDetail[]> {
  if (!supabase) {
    return sample.editions
      .map((e) => sampleEdition(e.id))
      .filter((e) => !query || matches(e.series, query));
  }

  let seriesQuery = supabase.from("series").select("id");
  if (query) {
    const q = `%${query.replaceAll(",", " ")}%`;
    seriesQuery = seriesQuery.or(`title_th.ilike.${q},title_en.ilike.${q},title_jp.ilike.${q}`);
  }
  const { data: found, error: e1 } = await seriesQuery.limit(50);
  if (e1) throw e1;

  const { data, error } = await supabase
    .from("thai_editions")
    .select(EDITION_SELECT)
    .in("series_id", found.map((s) => s.id));
  if (error) throw error;
  return sortVolumes(data as EditionDetail[]);
}

/** ฉบับแปลไทยหลายฉบับจาก id (ใช้ในชั้นหนังสือ) */
async function getEditionsByIdsRaw(ids: number[]): Promise<EditionDetail[]> {
  if (ids.length === 0) return [];
  if (!supabase) {
    return sample.editions.filter((e) => ids.includes(e.id)).map((e) => sampleEdition(e.id));
  }
  const { data, error } = await supabase.from("thai_editions").select(EDITION_SELECT).in("id", ids);
  if (error) throw error;
  return sortVolumes(data as EditionDetail[]);
}

/** ฉบับที่ผู้ใช้ติดตาม รวมกับฉบับที่มีเล่มอยู่ในชั้นแม้ไม่ได้กดติดตาม */
export async function getShelfEditions(followed: Set<number>, ownedVolumes: Set<number>): Promise<EditionDetail[]> {
  const ids = new Set(followed);
  if (!supabase) {
    for (const v of sample.volumes) if (ownedVolumes.has(v.id)) ids.add(v.edition_id);
  } else if (ownedVolumes.size > 0) {
    const { data, error } = await supabase.from("volumes").select("edition_id").in("id", [...ownedVolumes]);
    if (error) throw error;
    for (const v of data) ids.add(v.edition_id);
  }
  return getEditionsByIds([...ids]);
}

/** ข้อมูลเรื่องจาก slug พร้อมฉบับแปลไทยทุกฉบับ */
async function getSeriesBySlugRaw(
  slug: string,
): Promise<{ series: Series; editions: EditionDetail[] } | null> {
  if (!supabase) {
    const s = sample.series.find((x) => x.slug === slug);
    if (!s) return null;
    const editions = sample.editions.filter((e) => e.series_id === s.id).map((e) => sampleEdition(e.id));
    return { series: s, editions };
  }

  const { data: s, error: e1 } = await supabase.from("series").select("*").eq("slug", slug).maybeSingle();
  if (e1) throw e1;
  if (!s) return null;
  const { data, error } = await supabase.from("thai_editions").select(EDITION_SELECT).eq("series_id", s.id);
  if (error) throw error;
  return { series: s as Series, editions: sortVolumes(data as EditionDetail[]) };
}

/**
 * ฉบับไทยที่สำนักพิมพ์ประกาศ (มีวันประกาศและลิงก์ประกาศ) เรียงจากประกาศล่าสุด
 * ฐานข้อมูลที่ยังไม่ได้รัน migration 0008 ยังไม่มีคอลัมน์ announced_on: คืนรายการว่าง หน้าเว็บอื่นยังใช้ได้ตามปกติ
 */
async function getAnnouncementsRaw(limit: number): Promise<EditionDetail[]> {
  if (!supabase) {
    return sample.editions
      .filter((e) => e.announced_on)
      .sort((a, b) => b.announced_on!.localeCompare(a.announced_on!) || b.id - a.id)
      .slice(0, limit)
      .map((e) => sampleEdition(e.id));
  }
  const { data, error } = await supabase
    .from("thai_editions")
    .select(EDITION_SELECT)
    .not("announced_on", "is", null)
    .order("announced_on", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit);
  if (error) {
    if (error.code === "42703" || /announced_on/.test(error.message)) {
      console.error("[announcements] ฐานข้อมูลยังไม่มีคอลัมน์ announced_on: รัน supabase/migrations/0008_edition_announcement.sql");
      return [];
    }
    throw error;
  }
  return sortVolumes(data as EditionDetail[]);
}

/** เล่มที่วางขายตั้งแต่วันที่ from ไปอีก days วัน เรียงตามวันวางขาย */
export async function getUpcomingVolumes(from: string, days = 60): Promise<UpcomingVolume[]> {
  return getVolumesBetween(from, addDays(from, days));
}

/** เล่มที่วางขายไปแล้วใน days วันก่อน today เรียงจากใหม่ไปเก่า */
export async function getRecentVolumes(today: string, days = 60): Promise<UpcomingVolume[]> {
  return (await getVolumesBetween(addDays(today, -days), addDays(today, -1))).reverse();
}

/** เล่มที่วางขายระหว่างวันที่ from ถึง to (รวมทั้งสองวัน) เรียงตามวันวางขาย ใช้ในหน้าแรกและปฏิทิน */
async function getVolumesBetweenRaw(from: string, to: string): Promise<UpcomingVolume[]> {

  if (!supabase) {
    return sample.volumes
      .filter((v) => v.release_date && v.release_date >= from && v.release_date <= to)
      .sort((a, b) => a.release_date!.localeCompare(b.release_date!))
      .map((v) => {
        const e = sampleEdition(v.edition_id);
        return { ...v, series: e.series, publisher: e.publisher, format: e.format, edition_anilist_id: e.anilist_id };
      });
  }

  // thai_editions(*) ไม่ระบุคอลัมน์ anilist_id ตรง ๆ ให้ยังทำงานได้บนฐานข้อมูลที่ยังไม่ได้รัน migration 0007
  const { data, error } = await supabase
    .from("volumes")
    .select("*, edition:thai_editions(*, series(*), publisher:publishers(*))")
    .gte("release_date", from)
    .lte("release_date", to)
    .order("release_date");
  if (error) throw error;
  return data.map(({ edition, ...v }) => ({
    ...v,
    series: edition.series,
    publisher: edition.publisher,
    format: edition.format,
    edition_anilist_id: edition.anilist_id ?? null,
  })) as UpcomingVolume[];
}

// ---------- เติมข้อมูลจาก AniList ----------
// ฟังก์ชันด้านบนดึงข้อมูลจากฐานข้อมูลอย่างเดียว ส่วนด้านล่างนี้เติมชื่อญี่ปุ่น ผู้แต่ง และจำนวนเล่มญี่ปุ่น
// จาก AniList ก่อนส่งให้หน้าเว็บ (ดึงทีเดียวหลายเรื่อง และ cache ไว้ 1 วัน)

/** ข้อมูล AniList ของหลาย ID ในคำขอเดียว (เรียง ID ก่อน ให้ชุดเดียวกันใช้ cache เดียวกัน) */
function aniListFor(ids: (number | null | undefined)[]) {
  return getAniListInfo([...new Set(ids.filter((id): id is number => !!id))].sort((a, b) => a - b));
}

/**
 * เติมข้อมูล AniList ให้ series ของแต่ละรายการ
 * editionAniList: AniList ของฉบับ (ถ้ามี) ปกและจำนวนเล่มญี่ปุ่นของรายการนั้นจะมาจาก ID นี้แทนของเรื่อง
 */
async function withAniList<T extends { series: Series }>(
  items: T[],
  editionAniList: (item: T) => number | null | undefined = () => null,
): Promise<T[]> {
  const info = await aniListFor(items.flatMap((i) => [i.series.anilist_id, editionAniList(i)]));
  return items.map((i) => {
    const series = mergeAniList(i.series, info[i.series.anilist_id ?? -1]);
    const own = editionAniList(i);
    return { ...i, series: own ? mergeEditionAniList(series, info[own]) : series };
  });
}

const editionOwnAniList = (e: EditionDetail) => e.anilist_id;

/** ค้นหาฉบับแปลไทยจากชื่อเรื่อง (ไทย อังกฤษ หรือญี่ปุ่น) ถ้าไม่ใส่คำค้นจะได้ทั้งหมด */
export async function searchEditions(query = ""): Promise<EditionDetail[]> {
  return withAniList(real(await searchEditionsRaw(query)), editionOwnAniList);
}

/** ฉบับแปลไทยหลายฉบับจาก id (ใช้ในชั้นหนังสือ) */
export async function getEditionsByIds(ids: number[]): Promise<EditionDetail[]> {
  return withAniList(real(await getEditionsByIdsRaw(ids)), editionOwnAniList);
}

/** ข้อมูลเรื่องจาก slug พร้อมฉบับแปลไทยทุกฉบับ */
export async function getSeriesBySlug(slug: string): Promise<{ series: Series; editions: EditionDetail[] } | null> {
  const raw = await getSeriesBySlugRaw(slug);
  if (!raw) return null;
  // เรื่องที่มีแต่ฉบับตัวอย่าง: บนเว็บจริงถือว่ายังไม่มีหน้านี้ (404) แทนที่จะเป็นหน้าว่าง
  const editions = real(raw.editions);
  if (editions.length === 0 && raw.editions.length > 0) return null;
  // ดึงของเรื่องและของทุกฉบับในคำขอเดียว ส่วนหัวของหน้าใช้ของเรื่อง แต่ละฉบับใช้ของตัวเองถ้ามี
  const info = await aniListFor([raw.series.anilist_id, ...editions.map((e) => e.anilist_id)]);
  const series = mergeAniList(raw.series, info[raw.series.anilist_id ?? -1]);
  return {
    series,
    editions: editions.map((e) => ({ ...e, series: e.anilist_id ? mergeEditionAniList(series, info[e.anilist_id]) : series })),
  };
}

/** ฉบับไทยที่สำนักพิมพ์ประกาศ เรียงจากประกาศล่าสุด (หน้าลิขสิทธิ์ใหม่ และส่วนลิขสิทธิ์ใหม่ล่าสุดในหน้าแรก) */
export async function getAnnouncements(limit = 100): Promise<EditionDetail[]> {
  return withAniList(real(await getAnnouncementsRaw(limit)), editionOwnAniList);
}

/** เล่มที่วางขายระหว่างวันที่ from ถึง to (รวมทั้งสองวัน) เรียงตามวันวางขาย ใช้ในหน้าแรกและปฏิทิน */
export async function getVolumesBetween(from: string, to: string): Promise<UpcomingVolume[]> {
  return withAniList(real(await getVolumesBetweenRaw(from, to)), (v) => v.edition_anilist_id);
}
