-- สร้างอัตโนมัติจาก src/data/sample.ts (npm run seed:generate) ห้ามแก้ไฟล์นี้โดยตรง
-- เพิ่มหรืออัปเดตข้อมูลฉบับไทยจริงในฐานข้อมูลที่ใช้งานอยู่ ไม่ลบข้อมูลใด ๆ รันซ้ำได้
-- (ข้อมูลตัวอย่างเดิมยังอยู่ ถ้าจะลบให้รัน clear-sample.sql แยกต่างหาก)

begin;

insert into publishers (name, website) values
  ('Phoenix Next', 'https://www.phoenixnext.com'),
  ('Siam Inter Comics', 'https://www.yaakz.com')
on conflict (name) do update set website = coalesce(excluded.website, publishers.website);

insert into series (slug, anilist_id, title_th, title_en) values
  ('apothecary-diaries', 99026, 'สืบคดีปริศนา หมอยาตำรับโคมแดง', 'The Apothecary Diaries'),
  ('alya-sometimes-hides-her-feelings-in-russian', 130687, 'คุณอาเรียโต๊ะข้างๆพูดรัสเซียหวานใส่ซะหัวใจจะวาย', 'Alya Sometimes Hides Her Feelings in Russian'),
  ('86-eighty-six', 98610, '86 -เอทตี้ซิกซ์-', '86—EIGHTY-SIX'),
  ('the-eminence-in-shadow', 106758, 'ชีวิตไม่ต้องเด่น ขอแค่เป็นเทพในเงา', 'The Eminence in Shadow'),
  ('lycoris-recoil', 151808, 'ไลโคริส รีคอยล์', 'Lycoris Recoil'),
  ('kimetsu-no-yaiba', 87216, 'ดาบพิฆาตอสูร', 'Demon Slayer'),
  ('spy-x-family', 108556, 'SPY x FAMILY', 'Spy x Family'),
  ('frieren', 118586, 'คำอธิษฐานในวันที่จากลา Frieren', 'Frieren'),
  ('the-summer-hikaru-died', 138603, 'หน้าร้อนที่ฮิคารุจากไป', 'The Summer Hikaru Died')
on conflict (slug) do update set
  anilist_id = excluded.anilist_id,
  title_th   = excluded.title_th,
  title_en   = coalesce(excluded.title_en, series.title_en);

-- ฉบับไทย: เรื่อง + สำนักพิมพ์ + รูปแบบ ถือเป็นฉบับเดียวกัน
update thai_editions e set status = v.status
from (values
  ('apothecary-diaries', 'Phoenix Next', 'ln', 'ongoing'),
  ('alya-sometimes-hides-her-feelings-in-russian', 'Phoenix Next', 'ln', 'ongoing'),
  ('86-eighty-six', 'Phoenix Next', 'ln', 'ongoing'),
  ('the-eminence-in-shadow', 'Phoenix Next', 'manga', 'ongoing'),
  ('the-eminence-in-shadow', 'Phoenix Next', 'ln', 'ongoing'),
  ('lycoris-recoil', 'Phoenix Next', 'manga', 'ongoing'),
  ('kimetsu-no-yaiba', 'Siam Inter Comics', 'manga', 'ongoing'),
  ('spy-x-family', 'Siam Inter Comics', 'manga', 'ongoing'),
  ('frieren', 'Siam Inter Comics', 'manga', 'ongoing'),
  ('the-summer-hikaru-died', 'Phoenix Next', 'manga', 'ongoing')
) v(slug, publisher, format, status)
join series s on s.slug = v.slug
join publishers p on p.name = v.publisher
where e.series_id = s.id and e.publisher_id = p.id and e.format = v.format;

insert into thai_editions (series_id, publisher_id, format, status)
select s.id, p.id, v.format, v.status
from (values
  ('apothecary-diaries', 'Phoenix Next', 'ln', 'ongoing'),
  ('alya-sometimes-hides-her-feelings-in-russian', 'Phoenix Next', 'ln', 'ongoing'),
  ('86-eighty-six', 'Phoenix Next', 'ln', 'ongoing'),
  ('the-eminence-in-shadow', 'Phoenix Next', 'manga', 'ongoing'),
  ('the-eminence-in-shadow', 'Phoenix Next', 'ln', 'ongoing'),
  ('lycoris-recoil', 'Phoenix Next', 'manga', 'ongoing'),
  ('kimetsu-no-yaiba', 'Siam Inter Comics', 'manga', 'ongoing'),
  ('spy-x-family', 'Siam Inter Comics', 'manga', 'ongoing'),
  ('frieren', 'Siam Inter Comics', 'manga', 'ongoing'),
  ('the-summer-hikaru-died', 'Phoenix Next', 'manga', 'ongoing')
) v(slug, publisher, format, status)
join series s on s.slug = v.slug
join publishers p on p.name = v.publisher
where not exists (
  select 1 from thai_editions e where e.series_id = s.id and e.publisher_id = p.id and e.format = v.format
);

insert into volumes (edition_id, number, release_date, price, source_url)
select e.id, v.number, v.release_date::date, v.price, v.source_url
from (values
  ('apothecary-diaries', 'Phoenix Next', 'ln', 1, '2020-08-14', 295, 'https://www.phoenixnext.com/ln0210-01.html'),
  ('apothecary-diaries', 'Phoenix Next', 'ln', 2, '2021-06-04', 315, 'https://www.phoenixnext.com/ln0228-01.html'),
  ('apothecary-diaries', 'Phoenix Next', 'ln', 3, '2021-02-11', 345, 'https://www.phoenixnext.com/ln0259-01.html'),
  ('apothecary-diaries', 'Phoenix Next', 'ln', 4, '2021-07-21', 325, 'https://www.phoenixnext.com/ln0294-01.html'),
  ('apothecary-diaries', 'Phoenix Next', 'ln', 5, '2021-10-29', 325, 'https://www.phoenixnext.com/ln0319-01.html'),
  ('apothecary-diaries', 'Phoenix Next', 'ln', 6, '2022-03-18', 325, 'https://www.phoenixnext.com/ln0360-01.html'),
  ('apothecary-diaries', 'Phoenix Next', 'ln', 7, '2022-11-04', 305, 'https://www.phoenixnext.com/ln0446-01.html'),
  ('apothecary-diaries', 'Phoenix Next', 'ln', 8, '2023-07-11', 325, 'https://www.phoenixnext.com/ln0518-01.html'),
  ('apothecary-diaries', 'Phoenix Next', 'ln', 9, '2023-11-13', 345, 'https://www.phoenixnext.com/ln0591-01.html'),
  ('apothecary-diaries', 'Phoenix Next', 'ln', 10, '2024-09-17', 340, 'https://www.phoenixnext.com/ln0699-01.html'),
  ('apothecary-diaries', 'Phoenix Next', 'ln', 11, '2025-04-22', 360, 'https://www.phoenixnext.com/ln0738-01.html'),
  ('apothecary-diaries', 'Phoenix Next', 'ln', 12, '2025-09-18', 360, 'https://www.phoenixnext.com/ln0768-01.html'),
  ('apothecary-diaries', 'Phoenix Next', 'ln', 13, '2025-12-18', 295, 'https://www.phoenixnext.com/ln0785-01.html'),
  ('apothecary-diaries', 'Phoenix Next', 'ln', 14, '2026-03-18', 360, 'https://www.phoenixnext.com/ln0801-01.html'),
  ('apothecary-diaries', 'Phoenix Next', 'ln', 15, '2026-07-16', 295, 'https://www.phoenixnext.com/ln0825-01.html'),
  ('apothecary-diaries', 'Phoenix Next', 'ln', 16, '2026-09-16', 305, 'https://www.phoenixnext.com/ln0837-01.html'),
  ('alya-sometimes-hides-her-feelings-in-russian', 'Phoenix Next', 'ln', 1, '2021-11-19', 275, 'https://www.phoenixnext.com/ln0327-01.html'),
  ('alya-sometimes-hides-her-feelings-in-russian', 'Phoenix Next', 'ln', 2, '2022-02-09', 295, 'https://www.phoenixnext.com/ln0348-01.html'),
  ('alya-sometimes-hides-her-feelings-in-russian', 'Phoenix Next', 'ln', 3, '2022-06-16', 305, 'https://www.phoenixnext.com/ln0377-01.html'),
  ('alya-sometimes-hides-her-feelings-in-russian', 'Phoenix Next', 'ln', 4, '2022-09-01', 305, 'https://www.phoenixnext.com/ln0421-01.html'),
  ('alya-sometimes-hides-her-feelings-in-russian', 'Phoenix Next', 'ln', 5, '2023-05-17', 305, 'https://www.phoenixnext.com/ln0523-01.html'),
  ('alya-sometimes-hides-her-feelings-in-russian', 'Phoenix Next', 'ln', 6, '2023-09-12', 305, 'https://www.phoenixnext.com/ln0571-01.html'),
  ('alya-sometimes-hides-her-feelings-in-russian', 'Phoenix Next', 'ln', 7, '2024-03-22', 330, 'https://www.phoenixnext.com/ln0646-01.html'),
  ('alya-sometimes-hides-her-feelings-in-russian', 'Phoenix Next', 'ln', 8, '2024-07-17', 330, 'https://www.phoenixnext.com/ln0685-01.html'),
  ('alya-sometimes-hides-her-feelings-in-russian', 'Phoenix Next', 'ln', 9, '2025-03-17', 310, 'https://www.phoenixnext.com/ln0731-01.html'),
  ('alya-sometimes-hides-her-feelings-in-russian', 'Phoenix Next', 'ln', 10, '2025-11-20', 300, 'https://www.phoenixnext.com/ln0780-01.html'),
  ('alya-sometimes-hides-her-feelings-in-russian', 'Phoenix Next', 'ln', 11, '2026-05-15', 320, 'https://www.phoenixnext.com/ln0813-01.html'),
  ('86-eighty-six', 'Phoenix Next', 'ln', 1, '2018-11-14', 300, 'https://www.phoenixnext.com/ln0044-01.html'),
  ('86-eighty-six', 'Phoenix Next', 'ln', 2, '2018-11-27', 275, 'https://www.phoenixnext.com/ln0083-01.html'),
  ('86-eighty-six', 'Phoenix Next', 'ln', 3, '2019-03-25', 295, 'https://www.phoenixnext.com/ln0109-01.html'),
  ('86-eighty-six', 'Phoenix Next', 'ln', 4, '2019-12-19', 295, 'https://www.phoenixnext.com/ln0158-01.html'),
  ('86-eighty-six', 'Phoenix Next', 'ln', 5, '2020-08-05', 315, 'https://www.phoenixnext.com/ln0211-01.html'),
  ('86-eighty-six', 'Phoenix Next', 'ln', 6, '2021-06-02', 315, 'https://www.phoenixnext.com/ln0281-01.html'),
  ('86-eighty-six', 'Phoenix Next', 'ln', 7, '2021-11-19', 295, 'https://www.phoenixnext.com/ln-86-7.html'),
  ('86-eighty-six', 'Phoenix Next', 'ln', 8, '2022-07-04', 315, 'https://www.phoenixnext.com/ln0393-01.html'),
  ('86-eighty-six', 'Phoenix Next', 'ln', 9, '2022-09-06', 325, 'https://www.phoenixnext.com/ln0426-01.html'),
  ('86-eighty-six', 'Phoenix Next', 'ln', 10, '2023-01-17', 315, 'https://www.phoenixnext.com/ln0466-01.html'),
  ('86-eighty-six', 'Phoenix Next', 'ln', 11, '2023-03-16', 315, 'https://www.phoenixnext.com/ln0487-01.html'),
  ('86-eighty-six', 'Phoenix Next', 'ln', 12, '2023-09-12', 315, 'https://www.phoenixnext.com/ln0563-01.html'),
  ('86-eighty-six', 'Phoenix Next', 'ln', 13, '2024-09-17', 350, 'https://www.phoenixnext.com/ln0693-01.html'),
  ('86-eighty-six', 'Phoenix Next', 'ln', 14, '2026-02-18', 330, 'https://www.phoenixnext.com/ln0796-01.html'),
  ('the-eminence-in-shadow', 'Phoenix Next', 'manga', 1, '2022-01-17', 145, 'https://www.phoenixnext.com/mg0319-01.html'),
  ('the-eminence-in-shadow', 'Phoenix Next', 'manga', 2, '2022-04-18', 145, 'https://www.phoenixnext.com/mg0343-01.html'),
  ('the-eminence-in-shadow', 'Phoenix Next', 'manga', 3, '2022-06-07', 145, 'https://www.phoenixnext.com/mg0360-01.html'),
  ('the-eminence-in-shadow', 'Phoenix Next', 'manga', 4, '2022-08-30', 145, 'https://www.phoenixnext.com/mg0393-01.html'),
  ('the-eminence-in-shadow', 'Phoenix Next', 'manga', 5, '2022-10-27', 145, 'https://www.phoenixnext.com/mg0415-01.html'),
  ('the-eminence-in-shadow', 'Phoenix Next', 'manga', 6, '2023-01-24', 145, 'https://www.phoenixnext.com/mg0455-2.html'),
  ('the-eminence-in-shadow', 'Phoenix Next', 'manga', 7, '2023-02-13', 145, 'https://www.phoenixnext.com/mg0470-01.html'),
  ('the-eminence-in-shadow', 'Phoenix Next', 'manga', 8, '2023-03-16', 145, 'https://www.phoenixnext.com/mg0486-01.html'),
  ('the-eminence-in-shadow', 'Phoenix Next', 'manga', 9, '2023-07-11', 145, 'https://www.phoenixnext.com/mg0554-01.html'),
  ('the-eminence-in-shadow', 'Phoenix Next', 'manga', 10, '2023-12-18', 165, 'https://www.phoenixnext.com/mg0647-01.html'),
  ('the-eminence-in-shadow', 'Phoenix Next', 'manga', 11, '2024-03-22', 175, 'https://www.phoenixnext.com/mg0710-01.html'),
  ('the-eminence-in-shadow', 'Phoenix Next', 'manga', 12, '2024-07-17', 175, 'https://www.phoenixnext.com/mg0797-01.html'),
  ('the-eminence-in-shadow', 'Phoenix Next', 'manga', 13, '2025-02-14', 175, 'https://www.phoenixnext.com/mg0978-01.html'),
  ('the-eminence-in-shadow', 'Phoenix Next', 'manga', 14, '2025-06-16', 175, 'https://www.phoenixnext.com/mg1075-01.html'),
  ('the-eminence-in-shadow', 'Phoenix Next', 'manga', 15, '2025-11-20', 175, 'https://www.phoenixnext.com/mg1229-01.html'),
  ('the-eminence-in-shadow', 'Phoenix Next', 'manga', 16, '2026-02-18', 175, 'https://www.phoenixnext.com/mg1324-01.html'),
  ('the-eminence-in-shadow', 'Phoenix Next', 'manga', 17, '2026-04-22', 175, 'https://www.phoenixnext.com/mg1374-01.html'),
  ('the-eminence-in-shadow', 'Phoenix Next', 'manga', 18, '2026-10-16', 175, 'https://www.phoenixnext.com/mg1533-01.html'),
  ('the-eminence-in-shadow', 'Phoenix Next', 'ln', 1, '2019-12-19', 325, 'https://www.phoenixnext.com/ln0156-01.html'),
  ('the-eminence-in-shadow', 'Phoenix Next', 'ln', 2, '2020-03-12', 325, 'https://www.phoenixnext.com/ln0178-01.html'),
  ('the-eminence-in-shadow', 'Phoenix Next', 'ln', 3, '2020-08-27', 325, 'https://www.phoenixnext.com/ln0219-01.html'),
  ('the-eminence-in-shadow', 'Phoenix Next', 'ln', 4, '2021-08-30', 325, 'https://www.phoenixnext.com/ln0307-01.html'),
  ('the-eminence-in-shadow', 'Phoenix Next', 'ln', 5, '2023-08-15', 325, 'https://www.phoenixnext.com/ln0552-01.html'),
  ('the-eminence-in-shadow', 'Phoenix Next', 'ln', 6, '2024-08-20', 340, 'https://www.phoenixnext.com/ln0687-01.html'),
  ('lycoris-recoil', 'Phoenix Next', 'manga', 1, '2024-07-17', 175, 'https://www.phoenixnext.com/mg0761-01.html'),
  ('lycoris-recoil', 'Phoenix Next', 'manga', 2, '2024-09-17', 175, 'https://www.phoenixnext.com/mg0839-01.html'),
  ('lycoris-recoil', 'Phoenix Next', 'manga', 3, '2024-12-18', 175, 'https://www.phoenixnext.com/mg0918-01.html'),
  ('lycoris-recoil', 'Phoenix Next', 'manga', 4, '2025-03-17', 175, 'https://www.phoenixnext.com/mg0998-01.html'),
  ('lycoris-recoil', 'Phoenix Next', 'manga', 5, '2026-03-18', 175, 'https://www.phoenixnext.com/mg1349-01.html'),
  ('lycoris-recoil', 'Phoenix Next', 'manga', 6, '2026-08-19', 175, 'https://www.phoenixnext.com/mg1480-01.html'),
  ('lycoris-recoil', 'Phoenix Next', 'manga', 7, '2026-10-16', 175, 'https://www.phoenixnext.com/mg1535-01.html'),
  ('kimetsu-no-yaiba', 'Siam Inter Comics', 'manga', 1, '2026-01-07', 135, 'https://www.naiin.com/product/detail/692851'),
  ('kimetsu-no-yaiba', 'Siam Inter Comics', 'manga', 2, '2026-01-07', 135, 'https://www.naiin.com/product/detail/692858'),
  ('kimetsu-no-yaiba', 'Siam Inter Comics', 'manga', 3, '2026-01-07', 135, 'https://www.naiin.com/product/detail/692852'),
  ('kimetsu-no-yaiba', 'Siam Inter Comics', 'manga', 4, '2026-02-03', 135, 'https://www.naiin.com/product/detail/694848'),
  ('kimetsu-no-yaiba', 'Siam Inter Comics', 'manga', 5, '2026-02-03', 135, 'https://www.naiin.com/product/detail/694862'),
  ('kimetsu-no-yaiba', 'Siam Inter Comics', 'manga', 6, '2026-02-03', 135, 'https://www.naiin.com/product/detail/694861'),
  ('kimetsu-no-yaiba', 'Siam Inter Comics', 'manga', 7, '2026-03-05', 135, 'https://www.naiin.com/product/detail/696679'),
  ('kimetsu-no-yaiba', 'Siam Inter Comics', 'manga', 8, '2026-03-05', 135, 'https://www.naiin.com/product/detail/696677'),
  ('kimetsu-no-yaiba', 'Siam Inter Comics', 'manga', 9, '2026-03-05', 135, 'https://www.naiin.com/product/detail/696680'),
  ('kimetsu-no-yaiba', 'Siam Inter Comics', 'manga', 10, '2026-03-05', 135, 'https://www.naiin.com/product/detail/697133'),
  ('kimetsu-no-yaiba', 'Siam Inter Comics', 'manga', 11, '2026-03-05', 135, 'https://www.naiin.com/product/detail/697142'),
  ('kimetsu-no-yaiba', 'Siam Inter Comics', 'manga', 12, '2026-03-05', 135, 'https://www.naiin.com/product/detail/697141'),
  ('kimetsu-no-yaiba', 'Siam Inter Comics', 'manga', 13, '2026-03-18', 135, 'https://www.naiin.com/product/detail/698805'),
  ('kimetsu-no-yaiba', 'Siam Inter Comics', 'manga', 14, '2026-03-18', 135, 'https://www.naiin.com/product/detail/698808'),
  ('kimetsu-no-yaiba', 'Siam Inter Comics', 'manga', 15, '2026-03-18', 135, 'https://www.naiin.com/product/detail/698806'),
  ('kimetsu-no-yaiba', 'Siam Inter Comics', 'manga', 16, '2026-03-18', 135, 'https://www.naiin.com/product/detail/698801'),
  ('kimetsu-no-yaiba', 'Siam Inter Comics', 'manga', 17, '2026-03-24', 135, 'https://www.naiin.com/product/detail/699636'),
  ('kimetsu-no-yaiba', 'Siam Inter Comics', 'manga', 18, '2026-03-24', 135, 'https://www.naiin.com/product/detail/699642'),
  ('kimetsu-no-yaiba', 'Siam Inter Comics', 'manga', 19, '2026-04-10', 135, 'https://www.naiin.com/product/detail/701779'),
  ('kimetsu-no-yaiba', 'Siam Inter Comics', 'manga', 20, '2026-04-10', 135, 'https://www.naiin.com/product/detail/701864'),
  ('kimetsu-no-yaiba', 'Siam Inter Comics', 'manga', 21, '2026-04-10', 135, 'https://www.naiin.com/product/detail/701839'),
  ('kimetsu-no-yaiba', 'Siam Inter Comics', 'manga', 22, '2026-04-10', 135, 'https://www.naiin.com/product/detail/701833'),
  ('spy-x-family', 'Siam Inter Comics', 'manga', 14, '2024-10-28', 115, 'https://www.naiin.com/product/detail/627299'),
  ('spy-x-family', 'Siam Inter Comics', 'manga', 15, '2025-04-24', 115, 'https://www.naiin.com/product/detail/643550'),
  ('spy-x-family', 'Siam Inter Comics', 'manga', 16, '2026-03-18', 115, 'https://www.naiin.com/product/detail/697547'),
  ('spy-x-family', 'Siam Inter Comics', 'manga', 17, '2026-09-01', 115, 'https://www.naiin.com/product/detail/714265'),
  ('frieren', 'Siam Inter Comics', 'manga', 14, '2025-07-14', 110, 'https://www.naiin.com/product/detail/664061'),
  ('frieren', 'Siam Inter Comics', 'manga', 15, '2026-07-14', 110, 'https://www.naiin.com/product/detail/710793'),
  ('the-summer-hikaru-died', 'Phoenix Next', 'manga', 3, '2023-12-18', 165, 'https://www.phoenixnext.com/mg0643-01.html'),
  ('the-summer-hikaru-died', 'Phoenix Next', 'manga', 4, '2024-08-20', 175, 'https://www.phoenixnext.com/mg0816-01.html'),
  ('the-summer-hikaru-died', 'Phoenix Next', 'manga', 5, '2025-02-25', 175, 'https://www.phoenixnext.com/mg1013-01p.html'),
  ('the-summer-hikaru-died', 'Phoenix Next', 'manga', 6, '2025-05-20', 175, 'https://www.phoenixnext.com/mg1063-01.html'),
  ('the-summer-hikaru-died', 'Phoenix Next', 'manga', 7, '2026-01-19', 175, 'https://www.phoenixnext.com/mg1290-01.html'),
  ('the-summer-hikaru-died', 'Phoenix Next', 'manga', 8, '2026-04-23', 175, 'https://www.phoenixnext.com/mg1402-01p.html'),
  ('the-summer-hikaru-died', 'Phoenix Next', 'manga', 9, '2026-11-16', 175, 'https://www.phoenixnext.com/mg1549-01.html')
) v(slug, publisher, format, number, release_date, price, source_url)
join series s on s.slug = v.slug
join publishers p on p.name = v.publisher
join thai_editions e on e.series_id = s.id and e.publisher_id = p.id and e.format = v.format
on conflict (edition_id, number) do update set
  release_date = excluded.release_date,
  price        = excluded.price,
  source_url   = excluded.source_url;

commit;

-- ตรวจผล: จำนวนเล่มของแต่ละฉบับ
select s.title_th, p.name as publisher, e.format, count(v.id) as volumes, max(v.release_date) as latest
from thai_editions e
join series s on s.id = e.series_id
join publishers p on p.id = e.publisher_id
left join volumes v on v.edition_id = e.id
group by s.title_th, p.name, e.format
order by p.name, s.title_th;
