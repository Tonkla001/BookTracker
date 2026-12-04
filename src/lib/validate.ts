// ตรวจข้อมูลจากฟอร์มก่อนส่งเข้าฐานข้อมูล (ฐานข้อมูลมี check constraint ซ้ำอีกชั้น)
// แยกเป็นฟังก์ชันล้วน ไม่แตะ Next.js หรือ Supabase เพื่อให้เขียนเทสต์ได้ง่าย

import type { EditionStatus, Format } from "./types";

type Get = (key: string) => string | null;
export type Result<T> = { ok: true; data: T } | { ok: false; errors: Record<string, string> };

/** แปลง FormData เป็นฟังก์ชันอ่านค่า (ตัดช่องว่างหัวท้าย ช่องว่างเปล่า = null) */
export function reader(form: FormData): Get {
  return (key) => {
    const v = form.get(key);
    const s = typeof v === "string" ? v.trim() : "";
    return s === "" ? null : s;
  };
}

function isRealDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** ลิงก์ต้องเป็น http(s) เท่านั้น กันลิงก์แบบ javascript: ที่จะกลายเป็นช่องโหว่ตอนแสดงผล */
export function isHttpUrl(s: string): boolean {
  try {
    const u = new URL(s);
    return (u.protocol === "https:" || u.protocol === "http:") && s.length <= 500;
  } catch {
    return false;
  }
}

function int(get: Get, key: string, min: number, max: number, errors: Record<string, string>, label: string) {
  const raw = get(key);
  const n = Number(raw);
  if (raw === null || !Number.isInteger(n) || n < min || n > max) {
    errors[key] = `${label}ต้องเป็นตัวเลข ${min}–${max}`;
    return 0;
  }
  return n;
}

export interface VolumeSubmission {
  edition_id: number;
  volume_number: number;
  release_date: string | null;
  price: number | null;
  source_url: string;
  note: string | null;
}

/** ข้อมูลเล่มที่ผู้ใช้ส่งมา: เล่มใหม่ หรือแก้วันวางขาย/ราคาของเล่มเดิม */
export function parseVolumeSubmission(get: Get): Result<VolumeSubmission> {
  const errors: Record<string, string> = {};
  const edition_id = int(get, "editionId", 1, Number.MAX_SAFE_INTEGER, errors, "เรื่อง");
  if (errors.editionId) errors.editionId = "กรุณาเลือกเรื่อง";
  const volume_number = int(get, "volumeNumber", 1, 999, errors, "เลขเล่ม");

  const release_date = get("releaseDate");
  if (release_date && !isRealDate(release_date)) errors.releaseDate = "วันที่ไม่ถูกต้อง";

  const priceRaw = get("price");
  const price = priceRaw === null ? null : Number(priceRaw);
  if (price !== null && (!Number.isFinite(price) || price < 0 || price > 100000)) errors.price = "ราคาไม่ถูกต้อง";

  const source_url = get("sourceUrl") ?? "";
  if (!source_url) errors.sourceUrl = "กรุณาใส่ลิงก์ประกาศของสำนักพิมพ์";
  else if (!isHttpUrl(source_url)) errors.sourceUrl = "ลิงก์ต้องขึ้นต้นด้วย https://";

  const note = get("note");
  if (note && note.length > 500) errors.note = "หมายเหตุยาวเกิน 500 ตัวอักษร";

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, data: { edition_id, volume_number, release_date, price, source_url, note } };
}

/** ทำ slug สำหรับ URL จากชื่ออังกฤษ เช่น "Spy x Family" → "spy-x-family" */
export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export interface NewEdition {
  /** เลือกเรื่องที่มีอยู่แล้ว หรือ null ถ้าเพิ่มเรื่องใหม่ */
  series_id: number | null;
  new_series: { slug: string; title_th: string; title_en: string | null; anilist_id: number | null } | null;
  /** เลือกสำนักพิมพ์ที่มีอยู่แล้ว หรือ null ถ้าเพิ่มสำนักพิมพ์ใหม่ */
  publisher_id: number | null;
  new_publisher: string | null;
  format: Format;
  status: EditionStatus;
}

const FORMATS: Format[] = ["manga", "ln"];
const STATUSES: EditionStatus[] = ["ongoing", "completed", "hiatus", "cancelled"];

/** ฟอร์มแอดมิน: เพิ่มฉบับแปลไทย (พร้อมเพิ่มเรื่องหรือสำนักพิมพ์ใหม่ได้ในฟอร์มเดียว) */
export function parseNewEdition(get: Get): Result<NewEdition> {
  const errors: Record<string, string> = {};

  const seriesChoice = get("seriesId");
  let series_id: number | null = null;
  let new_series: NewEdition["new_series"] = null;
  if (seriesChoice && seriesChoice !== "new") {
    series_id = int(get, "seriesId", 1, Number.MAX_SAFE_INTEGER, errors, "เรื่อง");
  } else {
    const title_th = get("titleTh");
    const title_en = get("titleEn");
    const anilistRaw = get("anilistId");
    const anilist_id = anilistRaw === null ? null : Number(anilistRaw);
    if (!title_th) errors.titleTh = "กรุณาใส่ชื่อภาษาไทย";
    if (anilist_id !== null && (!Number.isInteger(anilist_id) || anilist_id <= 0)) errors.anilistId = "AniList ID ต้องเป็นตัวเลข";
    const slug = slugify(get("slug") ?? title_en ?? "") || (anilist_id ? `anilist-${anilist_id}` : "");
    if (!slug) errors.slug = "ใส่ชื่ออังกฤษหรือ slug (ใช้เป็นลิงก์ของหน้าเรื่อง)";
    new_series = { slug, title_th: title_th ?? "", title_en, anilist_id };
  }

  const publisherChoice = get("publisherId");
  let publisher_id: number | null = null;
  let new_publisher: string | null = null;
  if (publisherChoice && publisherChoice !== "new") {
    publisher_id = int(get, "publisherId", 1, Number.MAX_SAFE_INTEGER, errors, "สำนักพิมพ์");
  } else {
    new_publisher = get("newPublisher");
    if (!new_publisher) errors.newPublisher = "กรุณาใส่ชื่อสำนักพิมพ์";
  }

  const format = get("format") as Format;
  if (!FORMATS.includes(format)) errors.format = "กรุณาเลือกประเภท";
  const status = (get("status") ?? "ongoing") as EditionStatus;
  if (!STATUSES.includes(status)) errors.status = "สถานะไม่ถูกต้อง";

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, data: { series_id, new_series, publisher_id, new_publisher, format, status } };
}
