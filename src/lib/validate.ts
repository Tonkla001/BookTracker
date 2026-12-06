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

export interface VolumeEdit {
  id: number;
  release_date: string | null;
  price: number | null;
  source_url: string;
}

/** แอดมินแก้เล่มที่มีอยู่: วันวางขาย ราคา และลิงก์ที่มา (ทุกเล่มต้องมีที่มา จึงเว้นลิงก์ว่างไม่ได้) */
export function parseVolumeEdit(get: Get): Result<VolumeEdit> {
  const errors: Record<string, string> = {};
  const id = int(get, "id", 1, Number.MAX_SAFE_INTEGER, errors, "เล่ม");

  const release_date = get("releaseDate");
  if (release_date && !isRealDate(release_date)) errors.releaseDate = "วันที่ไม่ถูกต้อง";

  const priceRaw = get("price");
  const price = priceRaw === null ? null : Number(priceRaw);
  if (price !== null && (!Number.isFinite(price) || price < 0 || price > 100000)) errors.price = "ราคาไม่ถูกต้อง";

  const source_url = get("sourceUrl") ?? "";
  if (!source_url) errors.sourceUrl = "กรุณาใส่ลิงก์ประกาศของสำนักพิมพ์";
  else if (!isHttpUrl(source_url)) errors.sourceUrl = "ลิงก์ต้องขึ้นต้นด้วย https://";

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, data: { id, release_date, price, source_url } };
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
  /** AniList ของฉบับนี้ ถ้าต้นฉบับต่างจากของเรื่อง (null = ใช้ของเรื่อง) */
  anilist_id: number | null;
  /** วันที่สำนักพิมพ์ประกาศฉบับนี้ และลิงก์ประกาศ (ว่างทั้งคู่ หรือมีทั้งคู่) */
  announced_on: string | null;
  announcement_url: string | null;
}

/** อ่าน AniList ID ที่เว้นว่างได้: ได้ตัวเลข, null ถ้าว่าง หรือใส่ข้อความใน errors ถ้าไม่ใช่ตัวเลข */
function optionalAniListId(get: Get, field: string, errors: Record<string, string>): number | null {
  const raw = get(field);
  if (raw === null) return null;
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    errors[field] = "AniList ID ต้องเป็นตัวเลข";
    return null;
  }
  return id;
}

/** แอดมินตั้ง AniList ของฉบับที่มีอยู่แล้ว (ช่องว่าง = กลับไปใช้ของเรื่อง) */
export function parseEditionAniList(get: Get): Result<{ id: number; anilist_id: number | null }> {
  const errors: Record<string, string> = {};
  const id = int(get, "editionId", 1, Number.MAX_SAFE_INTEGER, errors, "ฉบับ");
  const anilist_id = optionalAniListId(get, "anilistId", errors);
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, data: { id, anilist_id } };
}

export interface EditionAnnouncement {
  announced_on: string | null;
  announcement_url: string | null;
}

/**
 * วันประกาศกับลิงก์ประกาศของฉบับ: ว่างทั้งคู่ = ยังไม่ขึ้นหน้าลิขสิทธิ์ใหม่, มีวันที่ต้องมีลิงก์ทางการด้วย (ฐานข้อมูลเช็กซ้ำ)
 * วันที่รับหลายรูปแบบเหมือนช่องใส่หลายเล่ม เช่น 2026-12-15 หรือ 15 ธ.ค. 2569
 */
function announcement(get: Get, errors: Record<string, string>): EditionAnnouncement {
  const rawDate = get("announcedOn");
  const announcement_url = get("announcementUrl");
  let announced_on: string | null = null;
  if (rawDate) {
    announced_on = parseFlexibleDate(rawDate);
    if (!announced_on) errors.announcedOn = "วันที่ไม่ถูกต้อง";
  }
  if (announcement_url && !isHttpUrl(announcement_url)) errors.announcementUrl = "ลิงก์ต้องขึ้นต้นด้วย https://";
  if (rawDate && !announcement_url) errors.announcementUrl = "กรุณาใส่ลิงก์ประกาศของสำนักพิมพ์";
  if (announcement_url && !rawDate) errors.announcedOn = "กรุณาใส่วันที่ประกาศ";
  return { announced_on, announcement_url };
}

/**
 * แอดมินตั้งวันประกาศและลิงก์ประกาศของฉบับที่มีอยู่แล้ว (ว่างทั้งคู่ = เอาออกจากหน้าลิขสิทธิ์ใหม่)
 * ปุ่ม "เอาออกจากหน้าประกาศ" ส่ง clear=1 มา: ล้างทั้งคู่โดยไม่สนค่าที่ค้างอยู่ในช่อง
 */
export function parseEditionAnnouncement(get: Get): Result<{ id: number } & EditionAnnouncement> {
  const errors: Record<string, string> = {};
  const id = int(get, "editionId", 1, Number.MAX_SAFE_INTEGER, errors, "ฉบับ");
  const data = get("clear") === "1" ? { announced_on: null, announcement_url: null } : announcement(get, errors);
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, data: { id, ...data } };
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
    const anilist_id = optionalAniListId(get, "anilistId", errors);
    if (!title_th) errors.titleTh = "กรุณาใส่ชื่อภาษาไทย";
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
  const anilist_id = optionalAniListId(get, "editionAnilistId", errors);
  const { announced_on, announcement_url } = announcement(get, errors);

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    data: { series_id, new_series, publisher_id, new_publisher, format, status, anilist_id, announced_on, announcement_url },
  };
}

// ---------- ใส่ข้อมูลหลายเล่มพร้อมกัน (แอดมิน) ----------

export interface BatchRow {
  /** บรรทัดที่เท่าไรในช่องที่วาง (นับจาก 1) */
  line: number;
  number: number;
  release_date: string | null;
  price: number | null;
  /** ลิงก์ที่มาของเล่มนี้ ถ้าไม่ใส่ใช้ลิงก์รวมของชุด */
  source_url: string | null;
}

export interface BatchError {
  line: number;
  text: string;
  message: string;
}

const THAI_MONTHS = [
  ["ม.ค.", "มกราคม"],
  ["ก.พ.", "กุมภาพันธ์"],
  ["มี.ค.", "มีนาคม"],
  ["เม.ย.", "เมษายน"],
  ["พ.ค.", "พฤษภาคม"],
  ["มิ.ย.", "มิถุนายน"],
  ["ก.ค.", "กรกฎาคม"],
  ["ส.ค.", "สิงหาคม"],
  ["ก.ย.", "กันยายน"],
  ["ต.ค.", "ตุลาคม"],
  ["พ.ย.", "พฤศจิกายน"],
  ["ธ.ค.", "ธันวาคม"],
];

/**
 * อ่านวันที่หลายรูปแบบที่เจอในประกาศของสำนักพิมพ์ แล้วคืนเป็น YYYY-MM-DD
 * - 2026-12-15, 15/12/2026, 15-12-2026, 15.12.2026
 * - ปี พ.ศ. ก็ได้ เช่น 15/12/2569 (ปีที่เกิน 2400 ถือเป็น พ.ศ.)
 * - ชื่อเดือนไทย เช่น 15 ธ.ค. 2569 หรือ 15 ธันวาคม 2569
 * อ่านไม่ได้หรือเป็นวันที่ไม่มีจริง (เช่น 31/02) คืน null
 */
export function parseFlexibleDate(raw: string): string | null {
  const s = raw.trim();
  let y: number, m: number, d: number;
  let match: RegExpMatchArray | null;
  if ((match = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) {
    [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  } else if ((match = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/))) {
    [d, m, y] = [Number(match[1]), Number(match[2]), Number(match[3])];
  } else if ((match = s.match(/^(\d{1,2})\s*(\S+?)\s*(\d{4})$/))) {
    const name = match[2];
    const idx = THAI_MONTHS.findIndex(([short, full]) => name === short || name === full || name === short.replace(/\./g, ""));
    if (idx < 0) return null;
    [d, m, y] = [Number(match[1]), idx + 1, Number(match[3])];
  } else {
    return null;
  }
  if (y > 2400) y -= 543;
  const iso = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  return isRealDate(iso) ? iso : null;
}

/**
 * แยกบรรทัดเป็นช่อง [เลขเล่ม, วันที่, ราคา] และลิงก์ท้ายบรรทัด (ถ้ามี)
 * ลิงก์แยกออกก่อน เพราะในลิงก์อาจมีจุลภาคหรือขีด แล้วที่เหลือ:
 * แท็บหรือจุลภาคแยกตรง ๆ ส่วนเว้นวรรคต้องเดา เพราะวันที่แบบ "15 ธ.ค. 2569" ก็มีเว้นวรรค:
 * ถ้าส่วนที่เหลือหลังเลขเล่มอ่านเป็นวันที่ได้ทั้งหมด = มีแต่วันที่ ไม่งั้นคำสุดท้ายคือราคา
 */
function splitCells(line: string): { cells: string[]; url: string | null } {
  let url: string | null = null;
  const m = line.match(/(?:^|[\s,])(https?:\/\/\S+)$/);
  if (m) {
    url = m[1];
    // ตัดตัวคั่นที่ค้างท้าย (ช่องว่างเปล่าของวันที่/ราคาถือว่าไม่ได้ใส่อยู่แล้ว)
    line = line.slice(0, line.length - url.length).replace(/[\s,]+$/, "");
  }
  if (line.includes("\t")) return { cells: line.split("\t").map((c) => c.trim()), url };
  if (line.includes(",")) return { cells: line.split(",").map((c) => c.trim()), url };
  const [first, ...rest] = line.replace(/\s*บาท$/, "").split(/\s+/);
  if (rest.length === 0) return { cells: [first], url };
  const restText = rest.join(" ");
  if (parseFlexibleDate(restText)) return { cells: [first, restText], url };
  return { cells: [first, rest.slice(0, -1).join(" "), rest[rest.length - 1]], url };
}

/**
 * แยกข้อความที่วางมาเป็นรายการเล่ม บรรทัดละเล่ม: เลขเล่ม, วันวางขาย, ราคา, ลิงก์ที่มา
 * - คั่นด้วยแท็บ (ก๊อปจาก Google Sheets/Excel) จุลภาค หรือเว้นวรรค
 * - วันที่กับราคาเว้นว่างได้ (ถ้าเป็นเล่มที่มีอยู่แล้ว จะคงค่าเดิมไว้)
 * - ลิงก์ท้ายบรรทัดใส่หรือไม่ก็ได้ ไม่ใส่ = ใช้ลิงก์รวมของชุดนี้
 * - ข้ามบรรทัดว่าง และบรรทัดหัวตารางที่ไม่ได้ขึ้นต้นด้วยตัวเลข
 */
export function parseVolumeBatch(text: string, maxRows = 300): { rows: BatchRow[]; errors: BatchError[] } {
  const rows: BatchRow[] = [];
  const errors: BatchError[] = [];
  const seen = new Map<number, number>();

  text.split(/\r?\n/).forEach((rawLine, i) => {
    const line = i + 1;
    const textLine = rawLine.trim();
    if (!textLine) return;
    const { cells, url: source_url } = splitCells(textLine);
    // หัวตาราง เช่น "เล่ม, วันที่, ราคา" (เฉพาะบรรทัดแรกที่มีข้อมูล)
    if (rows.length === 0 && errors.length === 0 && !/^\d/.test(cells[0])) return;

    const fail = (message: string) => errors.push({ line, text: textLine, message });
    const number = Number(cells[0].replace(/^เล่ม\s*/, ""));
    if (!Number.isInteger(number) || number < 1 || number > 999) return fail("เลขเล่มต้องเป็นตัวเลข 1–999");
    if (cells.length > 3) return fail("มีเกิน 3 ช่อง (ราคาที่มีจุลภาค เช่น 1,250 ให้พิมพ์ 1250)");

    let release_date: string | null = null;
    if (cells[1]) {
      release_date = parseFlexibleDate(cells[1]);
      if (!release_date) return fail(`อ่านวันที่ "${cells[1]}" ไม่ได้`);
    }

    let price: number | null = null;
    if (cells[2]) {
      price = Number(cells[2].replace(/[฿,\s]|บาท/g, ""));
      if (!Number.isFinite(price) || price < 0 || price > 100000) return fail(`ราคา "${cells[2]}" ไม่ถูกต้อง`);
    }

    if (source_url && !isHttpUrl(source_url)) return fail("ลิงก์ไม่ถูกต้อง");

    const dup = seen.get(number);
    if (dup) return fail(`เล่ม ${number} ซ้ำกับบรรทัดที่ ${dup}`);
    seen.set(number, line);
    rows.push({ line, number, release_date, price, source_url });
  });

  if (rows.length > maxRows) errors.push({ line: 0, text: "", message: `ใส่ได้ครั้งละไม่เกิน ${maxRows} เล่ม` });
  return { rows, errors };
}

/** ข้อความที่ต้องพิมพ์ยืนยันก่อนลบบัญชี (กันกดพลาด) ใช้ทั้งในฟอร์มและ server action */
export const DELETE_CONFIRM_TEXT = "ลบบัญชี";

/**
 * รายการ id จากฟอร์มที่ติ๊กเลือกหลายรายการ (เช่น name="ids" หลายช่อง)
 * เก็บเฉพาะจำนวนเต็มบวก ตัดตัวซ้ำ และจำกัดจำนวนไม่ให้ส่งมาทีละมาก ๆ
 */
export function parseIdList(values: unknown[], max = 100): number[] {
  const ids = new Set<number>();
  for (const v of values) {
    if (typeof v !== "string" || !/^\d+$/.test(v)) continue;
    const n = Number(v);
    if (Number.isSafeInteger(n) && n > 0) ids.add(n);
    if (ids.size >= max) break;
  }
  return [...ids];
}

/**
 * หน้าที่จะพากลับไปหลังล็อกอิน (?next=) รับเฉพาะ path ภายในเว็บนี้
 * กันการพาไปเว็บอื่น เช่น "//evil.com" หรือ "https://evil.com" (open redirect)
 */
export function safeNextPath(next: unknown): string | null {
  if (typeof next !== "string" || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return null;
  if (next.length > 300 || /[\u0000-\u001f]/.test(next)) return null;
  if (next.startsWith("/login") || next.startsWith("/auth/")) return null;
  return next;
}
