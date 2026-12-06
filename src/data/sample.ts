// ข้อมูลตัวอย่างสำหรับพัฒนา
// - ชื่อเรื่องเป็นเรื่องจริง และผูกกับ AniList (anilist_id) เพื่อดึงชื่อญี่ปุ่น ผู้แต่ง (ปกเว็บวาดเอง ไม่ดึงภาพ)
// - สำนักพิมพ์ไทย เลขเล่ม วันวางขาย และราคา เป็นข้อมูลสมมติทั้งหมด ไม่ใช่ข้อมูลฉบับไทยจริง
// เว็บใช้ข้อมูลชุดนี้เมื่อยังไม่ได้ตั้งค่า Supabase
// ไฟล์ supabase/seed.sql, setup.sql และ reseed.sql สร้างจากไฟล์นี้: npm run seed:generate

import type { Edition, Publisher, Series, Volume } from "../lib/types";

export const publishers: Publisher[] = [
  { id: 1, name: "สำนักพิมพ์ดาวเหนือ (ตัวอย่าง)" },
  { id: 2, name: "สำนักพิมพ์จันทร์เพ็ญ (ตัวอย่าง)" },
  { id: 3, name: "สำนักพิมพ์ฟ้าใส (ตัวอย่าง)" },
];

// title_en, title_jp, author, jp_volumes เว้นว่างได้ เว็บจะเติมจาก AniList ให้ (cover_url ใส่เฉพาะปกที่สำนักพิมพ์อนุญาต)
export const series: Series[] = [
  { id: 1, slug: "one-piece", anilist_id: 30013, title_th: "วันพีซ", title_en: "One Piece" },
  { id: 2, slug: "spy-x-family", anilist_id: 108556, title_th: "สปาย x แฟมิลี", title_en: "Spy x Family" },
  { id: 3, slug: "apothecary-diaries", anilist_id: 99026, title_th: "สืบคดีปริศนา หมอยาตำรับโคมแดง", title_en: "The Apothecary Diaries" },
  { id: 4, slug: "kimetsu-no-yaiba", anilist_id: 87216, title_th: "ดาบพิฆาตอสูร", title_en: "Demon Slayer" },
  { id: 5, slug: "re-zero", anilist_id: 85737, title_th: "รีเซทชีวิต ฝ่าวิกฤตต่างโลก", title_en: "Re:Zero" },
  { id: 6, slug: "frieren", anilist_id: 118586, title_th: "คำอธิษฐานในวันที่จากลา Frieren", title_en: "Frieren" },
];

// announced_on: วันที่ประกาศฉบับไทย (สมมติ) ใช้ในหน้าลิขสิทธิ์ใหม่ ลิงก์ประกาศของข้อมูลตัวอย่างชี้ไป example.com
const announced = (id: number, date: string) => ({ announced_on: date, announcement_url: `https://example.com/sample-announcement/${id}` });

export const editions: Edition[] = [
  { id: 1, series_id: 1, publisher_id: 1, format: "manga", status: "ongoing" },
  { id: 2, series_id: 2, publisher_id: 2, format: "manga", status: "ongoing" },
  { id: 3, series_id: 3, publisher_id: 3, format: "ln", status: "ongoing", ...announced(3, "2023-11-10") },
  { id: 4, series_id: 3, publisher_id: 1, format: "manga", status: "ongoing", ...announced(4, "2025-12-18") },
  { id: 5, series_id: 4, publisher_id: 2, format: "manga", status: "completed" },
  { id: 6, series_id: 5, publisher_id: 3, format: "ln", status: "ongoing" },
  { id: 7, series_id: 6, publisher_id: 1, format: "manga", status: "ongoing" },
  // เรื่องที่เพิ่งประกาศ เล่ม 1 ยังไม่วางขาย
  { id: 8, series_id: 5, publisher_id: 2, format: "manga", status: "ongoing", ...announced(8, "2026-11-28") },
];

// สร้างรายการเล่มจากวันที่ที่กำหนด (null = ยังไม่ประกาศวัน) เลขเล่มเริ่มจาก first
let nextVolumeId = 1;
function vols(editionId: number, price: number, dates: (string | null)[], first = 1): Volume[] {
  return dates.map((release_date, i) => ({
    id: nextVolumeId++,
    edition_id: editionId,
    number: first + i,
    release_date,
    price,
  }));
}

/** วันที่ทุก ๆ stepMonths เดือน เริ่มจาก start จำนวน count ครั้ง */
function every(start: string, stepMonths: number, count: number): string[] {
  const [y, m, d] = start.split("-").map(Number);
  return Array.from({ length: count }, (_, i) => new Date(Date.UTC(y, m - 1 + i * stepMonths, d)).toISOString().slice(0, 10));
}

export const volumes: Volume[] = [
  // ออกสม่ำเสมอทุก 3 เดือน และมีเล่มใหม่ในเดือนธันวาคม (ตัวอย่างเรื่องยาว เลขเล่มเริ่มที่ 101)
  ...vols(1, 85, ["2024-09-15", "2024-12-10", "2025-03-12", "2025-06-15", "2025-09-10", "2025-12-12", "2026-03-14", "2026-06-12", "2026-09-15", "2026-12-12"], 101),
  // ออกทุก 4 เดือน และเล่มถัดไปยังไม่ประกาศวัน
  ...vols(2, 95, ["2025-04-01", "2025-08-01", "2025-12-05", "2026-04-03", "2026-08-07", null], 9),
  // ไลท์โนเวลที่เงียบไปนาน (ตัวอย่างเรื่องที่ยังไม่มีข่าวเล่มต่อไป)
  ...vols(3, 289, ["2024-01-20", "2024-05-18", "2024-09-21", "2025-01-25"]),
  // มังงะของเรื่องเดียวกัน คนละสำนักพิมพ์
  ...vols(4, 90, ["2026-02-20", "2026-06-19", "2026-10-16", "2027-02-19"]),
  // จบแล้ว ครบ 23 เล่มเท่าต้นฉบับ
  ...vols(5, 85, every("2021-01-15", 2, 23)),
  ...vols(6, 299, ["2025-10-25", "2026-03-28", "2026-08-22", "2026-12-26"], 20),
  ...vols(7, 90, ["2025-07-18", "2025-10-17", "2026-01-16", "2026-04-17", "2026-07-17", "2026-10-16", "2027-01-15"], 8),
  // เรื่องที่เพิ่งประกาศ (ต่อท้ายไว้ id เล่มเดิมจะได้ไม่เลื่อน)
  ...vols(8, 95, ["2027-01-22", null]),
];
