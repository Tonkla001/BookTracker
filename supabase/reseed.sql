-- สร้างอัตโนมัติ (npm run seed:generate) ห้ามแก้ไฟล์นี้โดยตรง
-- ⚠️ ลบข้อมูลหนังสือ ข้อมูลติดตาม และเล่มที่ผู้ใช้มี ทั้งหมด แล้วใส่ข้อมูลตัวอย่างใหม่ (บัญชีผู้ใช้ไม่ถูกลบ)
truncate follows, owned_volumes, submissions, volumes, thai_editions, series, publishers restart identity cascade;

-- สร้างอัตโนมัติจาก src/data/sample.ts ห้ามแก้ไฟล์นี้โดยตรง
insert into publishers (id, name, website) overriding system value values
  (1, 'สำนักพิมพ์ดาวเหนือ (ตัวอย่าง)', null),
  (2, 'สำนักพิมพ์จันทร์เพ็ญ (ตัวอย่าง)', null),
  (3, 'สำนักพิมพ์ฟ้าใส (ตัวอย่าง)', null);

insert into series (id, slug, anilist_id, title_th, title_en, title_jp, author, cover_url, jp_volumes) overriding system value values
  (1, 'one-piece', 30013, 'วันพีซ', 'One Piece', null, null, null, null),
  (2, 'spy-x-family', 108556, 'สปาย x แฟมิลี', 'Spy x Family', null, null, null, null),
  (3, 'apothecary-diaries', 99026, 'สืบคดีปริศนา หมอยาตำรับโคมแดง', 'The Apothecary Diaries', null, null, null, null),
  (4, 'kimetsu-no-yaiba', 87216, 'ดาบพิฆาตอสูร', 'Demon Slayer', null, null, null, null),
  (5, 're-zero', 85737, 'รีเซทชีวิต ฝ่าวิกฤตต่างโลก', 'Re:Zero', null, null, null, null),
  (6, 'frieren', 118586, 'คำอธิษฐานในวันที่จากลา Frieren', 'Frieren', null, null, null, null);

insert into thai_editions (id, series_id, publisher_id, format, status, announced_on, announcement_url) overriding system value values
  (1, 1, 1, 'manga', 'ongoing', null, null),
  (2, 2, 2, 'manga', 'ongoing', null, null),
  (3, 3, 3, 'ln', 'ongoing', '2023-11-10', 'https://example.com/sample-announcement/3'),
  (4, 3, 1, 'manga', 'ongoing', '2025-12-18', 'https://example.com/sample-announcement/4'),
  (5, 4, 2, 'manga', 'completed', null, null),
  (6, 5, 3, 'ln', 'ongoing', null, null),
  (7, 6, 1, 'manga', 'ongoing', null, null),
  (8, 5, 2, 'manga', 'ongoing', '2026-11-28', 'https://example.com/sample-announcement/8');

insert into volumes (id, edition_id, number, release_date, price) overriding system value values
  (1, 1, 101, '2024-09-15', 85),
  (2, 1, 102, '2024-12-10', 85),
  (3, 1, 103, '2025-03-12', 85),
  (4, 1, 104, '2025-06-15', 85),
  (5, 1, 105, '2025-09-10', 85),
  (6, 1, 106, '2025-12-12', 85),
  (7, 1, 107, '2026-03-14', 85),
  (8, 1, 108, '2026-06-12', 85),
  (9, 1, 109, '2026-09-15', 85),
  (10, 1, 110, '2026-12-12', 85),
  (11, 2, 9, '2025-04-01', 95),
  (12, 2, 10, '2025-08-01', 95),
  (13, 2, 11, '2025-12-05', 95),
  (14, 2, 12, '2026-04-03', 95),
  (15, 2, 13, '2026-08-07', 95),
  (16, 2, 14, null, 95),
  (17, 3, 1, '2024-01-20', 289),
  (18, 3, 2, '2024-05-18', 289),
  (19, 3, 3, '2024-09-21', 289),
  (20, 3, 4, '2025-01-25', 289),
  (21, 4, 1, '2026-02-20', 90),
  (22, 4, 2, '2026-06-19', 90),
  (23, 4, 3, '2026-10-16', 90),
  (24, 4, 4, '2027-02-19', 90),
  (25, 5, 1, '2021-01-15', 85),
  (26, 5, 2, '2021-03-15', 85),
  (27, 5, 3, '2021-05-15', 85),
  (28, 5, 4, '2021-07-15', 85),
  (29, 5, 5, '2021-09-15', 85),
  (30, 5, 6, '2021-11-15', 85),
  (31, 5, 7, '2022-01-15', 85),
  (32, 5, 8, '2022-03-15', 85),
  (33, 5, 9, '2022-05-15', 85),
  (34, 5, 10, '2022-07-15', 85),
  (35, 5, 11, '2022-09-15', 85),
  (36, 5, 12, '2022-11-15', 85),
  (37, 5, 13, '2023-01-15', 85),
  (38, 5, 14, '2023-03-15', 85),
  (39, 5, 15, '2023-05-15', 85),
  (40, 5, 16, '2023-07-15', 85),
  (41, 5, 17, '2023-09-15', 85),
  (42, 5, 18, '2023-11-15', 85),
  (43, 5, 19, '2024-01-15', 85),
  (44, 5, 20, '2024-03-15', 85),
  (45, 5, 21, '2024-05-15', 85),
  (46, 5, 22, '2024-07-15', 85),
  (47, 5, 23, '2024-09-15', 85),
  (48, 6, 20, '2025-10-25', 299),
  (49, 6, 21, '2026-03-28', 299),
  (50, 6, 22, '2026-08-22', 299),
  (51, 6, 23, '2026-12-26', 299),
  (52, 7, 8, '2025-07-18', 90),
  (53, 7, 9, '2025-10-17', 90),
  (54, 7, 10, '2026-01-16', 90),
  (55, 7, 11, '2026-04-17', 90),
  (56, 7, 12, '2026-07-17', 90),
  (57, 7, 13, '2026-10-16', 90),
  (58, 7, 14, '2027-01-15', 90),
  (59, 8, 1, '2027-01-22', 95),
  (60, 8, 2, null, 95);

select setval(pg_get_serial_sequence('publishers', 'id'), (select max(id) from publishers));
select setval(pg_get_serial_sequence('series', 'id'), (select max(id) from series));
select setval(pg_get_serial_sequence('thai_editions', 'id'), (select max(id) from thai_editions));
select setval(pg_get_serial_sequence('volumes', 'id'), (select max(id) from volumes));
