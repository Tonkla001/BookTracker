-- สร้างอัตโนมัติจาก src/data/sample.ts ห้ามแก้ไฟล์นี้โดยตรง
insert into publishers (id, name, website) overriding system value values
  (1, 'สำนักพิมพ์ดาวเหนือ (ตัวอย่าง)', null),
  (2, 'สำนักพิมพ์จันทร์เพ็ญ (ตัวอย่าง)', null),
  (3, 'สำนักพิมพ์ฟ้าใส (ตัวอย่าง)', null);

insert into series (id, slug, title_th, title_en, title_jp, author, cover_url, jp_volumes) overriding system value values
  (1, 'sword-of-dawn', 'ดาบแห่งรุ่งอรุณ', 'Sword of Dawn', '夜明けの剣', 'ตัวอย่าง A', null, 18),
  (2, 'cafe-at-world-end', 'คาเฟ่สุดขอบโลก', 'The Café at World''s End', '世界の果てのカフェ', 'ตัวอย่าง B', null, 9),
  (3, 'reborn-as-librarian', 'เกิดใหม่เป็นบรรณารักษ์ต่างโลก', 'Reborn as an Otherworld Librarian', '異世界司書に転生した件', 'ตัวอย่าง C', null, 14),
  (4, 'star-chef-academy', 'โรงเรียนเชฟดวงดาว', 'Star Chef Academy', '星のシェフ学園', 'ตัวอย่าง D', null, 6),
  (5, 'ghost-in-the-lantern', 'วิญญาณในโคมไฟ', 'Ghost in the Lantern', '灯籠の幽霊', 'ตัวอย่าง E', null, 12);

insert into thai_editions (id, series_id, publisher_id, format, status) overriding system value values
  (1, 1, 1, 'manga', 'ongoing'),
  (2, 2, 2, 'manga', 'ongoing'),
  (3, 3, 3, 'ln', 'ongoing'),
  (4, 3, 1, 'manga', 'ongoing'),
  (5, 4, 2, 'manga', 'completed'),
  (6, 5, 3, 'ln', 'ongoing');

insert into volumes (id, edition_id, number, release_date, price) overriding system value values
  (1, 1, 1, '2024-09-15', 85),
  (2, 1, 2, '2024-12-10', 85),
  (3, 1, 3, '2025-03-12', 85),
  (4, 1, 4, '2025-06-15', 85),
  (5, 1, 5, '2025-09-10', 85),
  (6, 1, 6, '2025-12-12', 85),
  (7, 1, 7, '2026-03-14', 85),
  (8, 1, 8, '2026-06-12', 85),
  (9, 1, 9, '2026-09-15', 85),
  (10, 1, 10, '2026-12-12', 85),
  (11, 2, 1, '2025-04-01', 95),
  (12, 2, 2, '2025-08-01', 95),
  (13, 2, 3, '2025-12-05', 95),
  (14, 2, 4, '2026-04-03', 95),
  (15, 2, 5, '2026-08-07', 95),
  (16, 2, 6, null, 95),
  (17, 3, 1, '2024-01-20', 289),
  (18, 3, 2, '2024-05-18', 289),
  (19, 3, 3, '2024-09-21', 289),
  (20, 3, 4, '2025-01-25', 289),
  (21, 4, 1, '2026-02-20', 90),
  (22, 4, 2, '2026-06-19', 90),
  (23, 4, 3, '2026-10-16', 90),
  (24, 4, 4, '2027-02-19', 90),
  (25, 5, 1, '2024-02-10', 85),
  (26, 5, 2, '2024-05-10', 85),
  (27, 5, 3, '2024-08-09', 85),
  (28, 5, 4, '2024-11-08', 85),
  (29, 5, 5, '2025-02-07', 85),
  (30, 5, 6, '2025-05-09', 85),
  (31, 6, 1, '2025-10-25', 299),
  (32, 6, 2, '2026-03-28', 299),
  (33, 6, 3, '2026-08-22', 299),
  (34, 6, 4, '2026-12-26', 299);

select setval(pg_get_serial_sequence('publishers', 'id'), (select max(id) from publishers));
select setval(pg_get_serial_sequence('series', 'id'), (select max(id) from series));
select setval(pg_get_serial_sequence('thai_editions', 'id'), (select max(id) from thai_editions));
select setval(pg_get_serial_sequence('volumes', 'id'), (select max(id) from volumes));
