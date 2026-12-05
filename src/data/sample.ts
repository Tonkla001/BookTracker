// ข้อมูลเริ่มต้นของเว็บ: ฉบับแปลไทยจริง (อัปเดตล่าสุด 5 ธ.ค. 2569)
// - ชื่อเรื่องผูกกับ AniList (anilist_id) เพื่อดึงปก ชื่อญี่ปุ่น ผู้แต่ง
// - Phoenix Next: วันวางจำหน่ายและราคาปกจากหน้าสินค้าบน phoenixnext.com
// - Siam Inter Comics: วันวางขายและราคาปกจากหน้าสินค้าบน naiin.com (เฉพาะเล่มที่ยังมีฉบับพิมพ์ขายอยู่
//   เล่มเก่ากว่านั้นไม่มีวันวางขายที่เชื่อถือได้ จึงเริ่มจากเล่มล่าสุดที่ต่อเนื่องกัน)
// - ทุกเล่มเก็บลิงก์ต้นทางไว้ใน source_url ตรวจย้อนได้จากหน้าเรื่อง
// เว็บใช้ข้อมูลชุดนี้เมื่อยังไม่ได้ตั้งค่า Supabase
// ไฟล์ supabase/seed.sql, setup.sql และ reseed.sql สร้างจากไฟล์นี้: npm run seed:generate

import type { Edition, Publisher, Series, Volume } from "../lib/types";

export const publishers: Publisher[] = [
  { id: 1, name: "Phoenix Next", website: "https://www.phoenixnext.com" },
  { id: 2, name: "Siam Inter Comics", website: "https://www.yaakz.com" },
];

// title_en, title_jp, author, cover_url, jp_volumes เว้นว่างได้ เว็บจะเติมจาก AniList ให้
export const series: Series[] = [
  { id: 1, slug: "apothecary-diaries", anilist_id: 99026, title_th: "สืบคดีปริศนา หมอยาตำรับโคมแดง", title_en: "The Apothecary Diaries" },
  { id: 2, slug: "alya-sometimes-hides-her-feelings-in-russian", anilist_id: 130687, title_th: "คุณอาเรียโต๊ะข้างๆพูดรัสเซียหวานใส่ซะหัวใจจะวาย", title_en: "Alya Sometimes Hides Her Feelings in Russian" },
  { id: 3, slug: "86-eighty-six", anilist_id: 98610, title_th: "86 -เอทตี้ซิกซ์-", title_en: "86—EIGHTY-SIX" },
  { id: 4, slug: "the-eminence-in-shadow", anilist_id: 106758, title_th: "ชีวิตไม่ต้องเด่น ขอแค่เป็นเทพในเงา", title_en: "The Eminence in Shadow" },
  { id: 5, slug: "lycoris-recoil", anilist_id: 151808, title_th: "ไลโคริส รีคอยล์", title_en: "Lycoris Recoil" },
  { id: 6, slug: "kimetsu-no-yaiba", anilist_id: 87216, title_th: "ดาบพิฆาตอสูร", title_en: "Demon Slayer" },
  { id: 7, slug: "spy-x-family", anilist_id: 108556, title_th: "SPY x FAMILY", title_en: "Spy x Family" },
  { id: 8, slug: "frieren", anilist_id: 118586, title_th: "คำอธิษฐานในวันที่จากลา Frieren", title_en: "Frieren" },
  { id: 9, slug: "the-summer-hikaru-died", anilist_id: 138603, title_th: "หน้าร้อนที่ฮิคารุจากไป", title_en: "The Summer Hikaru Died" },
];

export const editions: Edition[] = [
  { id: 1, series_id: 1, publisher_id: 1, format: "ln", status: "ongoing" },
  { id: 2, series_id: 2, publisher_id: 1, format: "ln", status: "ongoing" },
  { id: 3, series_id: 3, publisher_id: 1, format: "ln", status: "ongoing" },
  { id: 4, series_id: 4, publisher_id: 1, format: "manga", status: "ongoing" },
  { id: 5, series_id: 4, publisher_id: 1, format: "ln", status: "ongoing" },
  { id: 6, series_id: 5, publisher_id: 1, format: "manga", status: "ongoing" },
  // ฉบับ NEW EDITION ที่ทยอยออกใหม่ในปี 2569 (ฉบับพิมพ์แรกเลิกขายแล้ว)
  { id: 7, series_id: 6, publisher_id: 2, format: "manga", status: "ongoing" },
  { id: 8, series_id: 7, publisher_id: 2, format: "manga", status: "ongoing" },
  { id: 9, series_id: 8, publisher_id: 2, format: "manga", status: "ongoing" },
  { id: 10, series_id: 9, publisher_id: 1, format: "manga", status: "ongoing" },
];

/** [เลขเล่ม, วันวางขาย, ราคาปก, หน้าสินค้า] */
type Row = [number, string, number, string];

const PHOENIX = "https://www.phoenixnext.com/";
const NAIIN = "https://www.naiin.com/product/detail/";

let nextVolumeId = 1;
function vols(editionId: number, base: string, rows: Row[]): Volume[] {
  return rows.map(([number, release_date, price, path]) => ({
    id: nextVolumeId++,
    edition_id: editionId,
    number,
    release_date,
    price,
    source_url: base + path,
  }));
}

export const volumes: Volume[] = [
  ...vols(1, PHOENIX, [
    [1, "2020-08-14", 295, "ln0210-01.html"],
    [2, "2021-06-04", 315, "ln0228-01.html"],
    [3, "2021-02-11", 345, "ln0259-01.html"],
    [4, "2021-07-21", 325, "ln0294-01.html"],
    [5, "2021-10-29", 325, "ln0319-01.html"],
    [6, "2022-03-18", 325, "ln0360-01.html"],
    [7, "2022-11-04", 305, "ln0446-01.html"],
    [8, "2023-07-11", 325, "ln0518-01.html"],
    [9, "2023-11-13", 345, "ln0591-01.html"],
    [10, "2024-09-17", 340, "ln0699-01.html"],
    [11, "2025-04-22", 360, "ln0738-01.html"],
    [12, "2025-09-18", 360, "ln0768-01.html"],
    [13, "2025-12-18", 295, "ln0785-01.html"],
    [14, "2026-03-18", 360, "ln0801-01.html"],
    [15, "2026-07-16", 295, "ln0825-01.html"],
    [16, "2026-09-16", 305, "ln0837-01.html"],
  ]),
  ...vols(2, PHOENIX, [
    [1, "2021-11-19", 275, "ln0327-01.html"],
    [2, "2022-02-09", 295, "ln0348-01.html"],
    [3, "2022-06-16", 305, "ln0377-01.html"],
    [4, "2022-09-01", 305, "ln0421-01.html"],
    [5, "2023-05-17", 305, "ln0523-01.html"],
    [6, "2023-09-12", 305, "ln0571-01.html"],
    [7, "2024-03-22", 330, "ln0646-01.html"],
    [8, "2024-07-17", 330, "ln0685-01.html"],
    [9, "2025-03-17", 310, "ln0731-01.html"],
    [10, "2025-11-20", 300, "ln0780-01.html"],
    [11, "2026-05-15", 320, "ln0813-01.html"],
  ]),
  ...vols(3, PHOENIX, [
    [1, "2018-11-14", 300, "ln0044-01.html"],
    [2, "2018-11-27", 275, "ln0083-01.html"],
    [3, "2019-03-25", 295, "ln0109-01.html"],
    [4, "2019-12-19", 295, "ln0158-01.html"],
    [5, "2020-08-05", 315, "ln0211-01.html"],
    [6, "2021-06-02", 315, "ln0281-01.html"],
    [7, "2021-11-19", 295, "ln-86-7.html"],
    [8, "2022-07-04", 315, "ln0393-01.html"],
    [9, "2022-09-06", 325, "ln0426-01.html"],
    [10, "2023-01-17", 315, "ln0466-01.html"],
    [11, "2023-03-16", 315, "ln0487-01.html"],
    [12, "2023-09-12", 315, "ln0563-01.html"],
    [13, "2024-09-17", 350, "ln0693-01.html"],
    [14, "2026-02-18", 330, "ln0796-01.html"],
  ]),
  ...vols(4, PHOENIX, [
    [1, "2022-01-17", 145, "mg0319-01.html"],
    [2, "2022-04-18", 145, "mg0343-01.html"],
    [3, "2022-06-07", 145, "mg0360-01.html"],
    [4, "2022-08-30", 145, "mg0393-01.html"],
    [5, "2022-10-27", 145, "mg0415-01.html"],
    [6, "2023-01-24", 145, "mg0455-2.html"],
    [7, "2023-02-13", 145, "mg0470-01.html"],
    [8, "2023-03-16", 145, "mg0486-01.html"],
    [9, "2023-07-11", 145, "mg0554-01.html"],
    [10, "2023-12-18", 165, "mg0647-01.html"],
    [11, "2024-03-22", 175, "mg0710-01.html"],
    [12, "2024-07-17", 175, "mg0797-01.html"],
    [13, "2025-02-14", 175, "mg0978-01.html"],
    [14, "2025-06-16", 175, "mg1075-01.html"],
    [15, "2025-11-20", 175, "mg1229-01.html"],
    [16, "2026-02-18", 175, "mg1324-01.html"],
    [17, "2026-04-22", 175, "mg1374-01.html"],
    [18, "2026-10-16", 175, "mg1533-01.html"],
  ]),
  ...vols(5, PHOENIX, [
    [1, "2019-12-19", 325, "ln0156-01.html"],
    [2, "2020-03-12", 325, "ln0178-01.html"],
    [3, "2020-08-27", 325, "ln0219-01.html"],
    [4, "2021-08-30", 325, "ln0307-01.html"],
    [5, "2023-08-15", 325, "ln0552-01.html"],
    [6, "2024-08-20", 340, "ln0687-01.html"],
  ]),
  ...vols(6, PHOENIX, [
    [1, "2024-07-17", 175, "mg0761-01.html"],
    [2, "2024-09-17", 175, "mg0839-01.html"],
    [3, "2024-12-18", 175, "mg0918-01.html"],
    [4, "2025-03-17", 175, "mg0998-01.html"],
    [5, "2026-03-18", 175, "mg1349-01.html"],
    [6, "2026-08-19", 175, "mg1480-01.html"],
    [7, "2026-10-16", 175, "mg1535-01.html"],
  ]),
  ...vols(7, NAIIN, [
    [1, "2026-01-07", 135, "692851"],
    [2, "2026-01-07", 135, "692858"],
    [3, "2026-01-07", 135, "692852"],
    [4, "2026-02-03", 135, "694848"],
    [5, "2026-02-03", 135, "694862"],
    [6, "2026-02-03", 135, "694861"],
    [7, "2026-03-05", 135, "696679"],
    [8, "2026-03-05", 135, "696677"],
    [9, "2026-03-05", 135, "696680"],
    [10, "2026-03-05", 135, "697133"],
    [11, "2026-03-05", 135, "697142"],
    [12, "2026-03-05", 135, "697141"],
    [13, "2026-03-18", 135, "698805"],
    [14, "2026-03-18", 135, "698808"],
    [15, "2026-03-18", 135, "698806"],
    [16, "2026-03-18", 135, "698801"],
    [17, "2026-03-24", 135, "699636"],
    [18, "2026-03-24", 135, "699642"],
    [19, "2026-04-10", 135, "701779"],
    [20, "2026-04-10", 135, "701864"],
    [21, "2026-04-10", 135, "701839"],
    [22, "2026-04-10", 135, "701833"],
  ]),
  ...vols(8, NAIIN, [
    [14, "2024-10-28", 115, "627299"],
    [15, "2025-04-24", 115, "643550"],
    [16, "2026-03-18", 115, "697547"],
    [17, "2026-09-01", 115, "714265"],
  ]),
  ...vols(9, NAIIN, [
    [14, "2025-07-14", 110, "664061"],
    [15, "2026-07-14", 110, "710793"],
  ]),
  // เล่ม 1-2 พิมพ์ครั้งแรกไม่มีหน้าสินค้าเหลือแล้ว (มีแต่ฉบับปรับปรุงใหม่ที่ออกทีหลัง)
  ...vols(10, PHOENIX, [
    [3, "2023-12-18", 165, "mg0643-01.html"],
    [4, "2024-08-20", 175, "mg0816-01.html"],
    [5, "2025-02-25", 175, "mg1013-01p.html"],
    [6, "2025-05-20", 175, "mg1063-01.html"],
    [7, "2026-01-19", 175, "mg1290-01.html"],
    [8, "2026-04-23", 175, "mg1402-01p.html"],
    [9, "2026-11-16", 175, "mg1549-01.html"],
  ]),
];
