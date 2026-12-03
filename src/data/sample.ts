// ข้อมูลตัวอย่างสำหรับพัฒนา (เรื่อง สำนักพิมพ์ วันที่ และราคาทั้งหมดเป็นข้อมูลสมมติ)
// เว็บจะใช้ข้อมูลชุดนี้เมื่อยังไม่ได้ตั้งค่า Supabase ใน .env.local
// ไฟล์ supabase/seed.sql สร้างจากไฟล์นี้: npm run seed:generate

import type { Edition, Publisher, Series, Volume } from "../lib/types";

export const publishers: Publisher[] = [
  { id: 1, name: "สำนักพิมพ์ดาวเหนือ (ตัวอย่าง)" },
  { id: 2, name: "สำนักพิมพ์จันทร์เพ็ญ (ตัวอย่าง)" },
  { id: 3, name: "สำนักพิมพ์ฟ้าใส (ตัวอย่าง)" },
];

export const series: Series[] = [
  { id: 1, slug: "sword-of-dawn", title_th: "ดาบแห่งรุ่งอรุณ", title_en: "Sword of Dawn", title_jp: "夜明けの剣", author: "ตัวอย่าง A", jp_volumes: 18 },
  { id: 2, slug: "cafe-at-world-end", title_th: "คาเฟ่สุดขอบโลก", title_en: "The Café at World's End", title_jp: "世界の果てのカフェ", author: "ตัวอย่าง B", jp_volumes: 9 },
  { id: 3, slug: "reborn-as-librarian", title_th: "เกิดใหม่เป็นบรรณารักษ์ต่างโลก", title_en: "Reborn as an Otherworld Librarian", title_jp: "異世界司書に転生した件", author: "ตัวอย่าง C", jp_volumes: 14 },
  { id: 4, slug: "star-chef-academy", title_th: "โรงเรียนเชฟดวงดาว", title_en: "Star Chef Academy", title_jp: "星のシェフ学園", author: "ตัวอย่าง D", jp_volumes: 6 },
  { id: 5, slug: "ghost-in-the-lantern", title_th: "วิญญาณในโคมไฟ", title_en: "Ghost in the Lantern", title_jp: "灯籠の幽霊", author: "ตัวอย่าง E", jp_volumes: 12 },
];

export const editions: Edition[] = [
  { id: 1, series_id: 1, publisher_id: 1, format: "manga", status: "ongoing" },
  { id: 2, series_id: 2, publisher_id: 2, format: "manga", status: "ongoing" },
  { id: 3, series_id: 3, publisher_id: 3, format: "ln", status: "ongoing" },
  { id: 4, series_id: 3, publisher_id: 1, format: "manga", status: "ongoing" },
  { id: 5, series_id: 4, publisher_id: 2, format: "manga", status: "completed" },
  { id: 6, series_id: 5, publisher_id: 3, format: "ln", status: "ongoing" },
];

// สร้างรายการเล่มจากวันที่ที่กำหนด (null = ยังไม่ประกาศวัน)
let nextVolumeId = 1;
function vols(editionId: number, price: number, dates: (string | null)[]): Volume[] {
  return dates.map((release_date, i) => ({
    id: nextVolumeId++,
    edition_id: editionId,
    number: i + 1,
    release_date,
    price,
  }));
}

export const volumes: Volume[] = [
  // ออกสม่ำเสมอ ประมาณทุก 3 เดือน และมีเล่มใหม่ในเดือนธันวาคม
  ...vols(1, 85, ["2024-09-15", "2024-12-10", "2025-03-12", "2025-06-15", "2025-09-10", "2025-12-12", "2026-03-14", "2026-06-12", "2026-09-15", "2026-12-12"]),
  // ออกทุก 4 เดือน และเล่มถัดไปยังไม่ประกาศวัน
  ...vols(2, 95, ["2025-04-01", "2025-08-01", "2025-12-05", "2026-04-03", "2026-08-07", null]),
  // ไลท์โนเวลที่เงียบไปนาน (ตัวอย่างเรื่องที่อาจโดนดอง)
  ...vols(3, 289, ["2024-01-20", "2024-05-18", "2024-09-21", "2025-01-25"]),
  // มังงะของเรื่องเดียวกัน คนละสำนักพิมพ์
  ...vols(4, 90, ["2026-02-20", "2026-06-19", "2026-10-16", "2027-02-19"]),
  // จบแล้ว
  ...vols(5, 85, ["2024-02-10", "2024-05-10", "2024-08-09", "2024-11-08", "2025-02-07", "2025-05-09"]),
  ...vols(6, 299, ["2025-10-25", "2026-03-28", "2026-08-22", "2026-12-26"]),
];
