// ส่วนดึงข้อมูลทั้งหมดของเว็บ หน้าเว็บเรียกใช้เฉพาะฟังก์ชันในไฟล์นี้
// - ถ้าตั้งค่า NEXT_PUBLIC_SUPABASE_URL และ NEXT_PUBLIC_SUPABASE_ANON_KEY ไว้ จะดึงจาก Supabase
// - ถ้ายังไม่ได้ตั้งค่า จะใช้ข้อมูลตัวอย่างใน src/data/sample.ts แทน (รันได้ทันทีโดยไม่ต้องมีฐานข้อมูล)

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import * as sample from "@/data/sample";
import type { EditionDetail, Series, UpcomingVolume } from "./types";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null;

export const usingSampleData = supabase === null;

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
export async function searchEditions(query = ""): Promise<EditionDetail[]> {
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
export async function getEditionsByIds(ids: number[]): Promise<EditionDetail[]> {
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
export async function getSeriesBySlug(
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

/** เล่มที่วางขายตั้งแต่วันที่ from ไปอีก days วัน เรียงตามวันวางขาย */
export async function getUpcomingVolumes(from: string, days = 60): Promise<UpcomingVolume[]> {
  const to = addDays(from, days);

  if (!supabase) {
    return sample.volumes
      .filter((v) => v.release_date && v.release_date >= from && v.release_date <= to)
      .sort((a, b) => a.release_date!.localeCompare(b.release_date!))
      .map((v) => {
        const e = sampleEdition(v.edition_id);
        return { ...v, series: e.series, publisher: e.publisher, format: e.format };
      });
  }

  const { data, error } = await supabase
    .from("volumes")
    .select("*, edition:thai_editions(format, series(*), publisher:publishers(*))")
    .gte("release_date", from)
    .lte("release_date", to)
    .order("release_date");
  if (error) throw error;
  return data.map(({ edition, ...v }) => ({
    ...v,
    series: edition.series,
    publisher: edition.publisher,
    format: edition.format,
  })) as UpcomingVolume[];
}
