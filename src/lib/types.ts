export type Format = "manga" | "ln";
export type EditionStatus = "ongoing" | "completed" | "hiatus" | "cancelled";

export interface Publisher {
  id: number;
  name: string;
  website?: string | null;
}

export interface Series {
  id: number;
  slug: string;
  title_th: string;
  title_en?: string | null;
  title_jp?: string | null;
  author?: string | null;
  cover_url?: string | null;
  jp_volumes?: number | null;
  anilist_id?: number | null;
  /** เติมจาก AniList ตอนแสดงผล ไม่ได้เก็บในฐานข้อมูล */
  anilist_url?: string | null;
}

export interface Volume {
  id: number;
  edition_id: number;
  number: number;
  /** วันที่รูปแบบ YYYY-MM-DD หรือ null ถ้ายังไม่ประกาศ */
  release_date: string | null;
  price?: number | null;
  /** ลิงก์ประกาศต้นทางของสำนักพิมพ์ */
  source_url?: string | null;
}

export interface Edition {
  id: number;
  series_id: number;
  publisher_id: number;
  format: Format;
  status: EditionStatus;
  /**
   * AniList ของฉบับนี้ เมื่อต้นฉบับต่างจากของเรื่อง (เช่นเรื่องผูกกับนิยาย แต่ฉบับนี้เป็นมังงะ)
   * ใส่ไว้แล้วจำนวนเล่มญี่ปุ่นของฉบับนี้มาจาก ID นี้ เว้นว่าง = ใช้ของเรื่อง
   */
  anilist_id?: number | null;
  /** วันที่สำนักพิมพ์ประกาศฉบับไทยนี้ (YYYY-MM-DD) ใช้เรียงในหน้าลิขสิทธิ์ใหม่ ว่าง = ไม่ขึ้นในหน้านั้น */
  announced_on?: string | null;
  /** ลิงก์ประกาศทางการ (มีเสมอเมื่อมี announced_on) */
  announcement_url?: string | null;
}

/** ฉบับไทยพร้อมข้อมูลที่เกี่ยวข้อง ใช้แสดงผลในหน้าเว็บ */
export interface EditionDetail extends Edition {
  series: Series;
  publisher: Publisher;
  volumes: Volume[];
}

/** เล่มที่กำลังจะวางขาย พร้อมข้อมูลเรื่อง ใช้ในหน้าแรกและปฏิทิน */
export interface UpcomingVolume extends Volume {
  series: Series;
  publisher: Publisher;
  format: Format;
  /** AniList ของฉบับที่เล่มนี้อยู่ (ดู Edition.anilist_id) */
  edition_anilist_id?: number | null;
}
