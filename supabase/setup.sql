-- สร้างอัตโนมัติจาก schema.sql + admin.sql + account.sql + seed.sql (npm run seed:generate) ห้ามแก้ไฟล์นี้โดยตรง

-- ตารางฐานข้อมูลสำหรับ Supabase (PostgreSQL)
-- วิธีใช้: เปิด Supabase Dashboard > SQL Editor แล้ววางไฟล์นี้ทั้งไฟล์ กด Run
-- จากนั้นรัน seed.sql เพื่อใส่ข้อมูลเริ่มต้น

create table publishers (
  id          bigint generated always as identity primary key,
  name        text not null unique,
  website     text,
  facebook_url text
);

-- ชื่อเรื่อง (ข้อมูลต้นฉบับ ใช้ร่วมกันทุกฉบับ)
create table series (
  id          bigint generated always as identity primary key,
  slug        text not null unique,          -- ใช้ใน URL เช่น /series/sword-of-dawn
  anilist_id  integer,                       -- ไว้ดึงข้อมูลต้นฉบับจาก AniList ภายหลัง
  title_th    text not null,
  title_en    text,
  title_jp    text,
  author      text,
  cover_url   text,
  jp_volumes  integer                        -- ต้นฉบับญี่ปุ่นออกถึงเล่มไหน
);

-- ฉบับแปลไทย: เรื่องเดียวอาจมีทั้งฉบับมังงะและไลท์โนเวล หรือเปลี่ยนสำนักพิมพ์
create table thai_editions (
  id           bigint generated always as identity primary key,
  series_id    bigint not null references series(id) on delete cascade,
  publisher_id bigint not null references publishers(id),
  format       text not null check (format in ('manga', 'ln')),
  status       text not null default 'ongoing'
               check (status in ('ongoing', 'completed', 'hiatus', 'cancelled'))
);

create table volumes (
  id           bigint generated always as identity primary key,
  edition_id   bigint not null references thai_editions(id) on delete cascade,
  number       integer not null,
  release_date date,                         -- null = ยังไม่ประกาศวัน
  price        numeric(8,2),
  isbn         text,
  cover_url    text,
  source_url   text,                         -- ลิงก์ประกาศหรือหน้าสินค้าต้นทาง
  unique (edition_id, number)
);

create index volumes_release_date_idx on volumes (release_date);

-- ข้อมูลของผู้ใช้ (ใช้ระบบ auth.users ของ Supabase)
create table follows (
  user_id    uuid not null references auth.users(id) on delete cascade,
  edition_id bigint not null references thai_editions(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, edition_id)
);

create table owned_volumes (
  user_id   uuid not null references auth.users(id) on delete cascade,
  volume_id bigint not null references volumes(id) on delete cascade,
  primary key (user_id, volume_id)
);

-- ตาราง submissions, admins และสิทธิ์แอดมิน อยู่ในไฟล์ admin.sql

-- Row Level Security: ทุกคนอ่านข้อมูลหนังสือได้ แต่ข้อมูลส่วนตัวเห็นเฉพาะเจ้าของ
alter table publishers    enable row level security;
alter table series        enable row level security;
alter table thai_editions enable row level security;
alter table volumes       enable row level security;
alter table follows       enable row level security;
alter table owned_volumes enable row level security;

create policy "public read" on publishers    for select using (true);
create policy "public read" on series        for select using (true);
create policy "public read" on thai_editions for select using (true);
create policy "public read" on volumes       for select using (true);

create policy "own follows" on follows
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own volumes" on owned_volumes
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- สิทธิ์ให้ Supabase API เข้าถึงตาราง (RLS ข้างบนยังคุมอีกชั้นว่าแต่ละคนเห็นแถวไหน)
-- ใส่ไว้ชัด ๆ เพราะโปรเจกต์ Supabase รุ่นใหม่อาจไม่เปิดสิทธิ์ให้ตารางใหม่อัตโนมัติ
grant usage on schema public to anon, authenticated;
grant select on publishers, series, thai_editions, volumes to anon, authenticated;
grant select, insert, update, delete on follows, owned_volumes to authenticated;

-- ระบบผู้ใช้ส่งข้อมูลเล่มใหม่ + แอดมินอนุมัติ
-- ใช้กับฐานข้อมูลที่รัน setup.sql ไปแล้ว: เปิด Supabase > SQL Editor วางไฟล์นี้ทั้งไฟล์ แล้วกด Run (รันซ้ำได้)
-- (ถ้าสร้างฐานข้อมูลใหม่จาก setup.sql ล่าสุด ไฟล์นั้นรวมส่วนนี้ไว้แล้ว ไม่ต้องรันอีก)

-- 1) ลิงก์ประกาศต้นทางของแต่ละเล่ม (เช่นโพสต์ของสำนักพิมพ์) ให้ผู้ใช้กดไปตรวจสอบเองได้
alter table volumes add column if not exists source_url text;

-- 2) รายชื่อแอดมิน: เพิ่มด้วยมือใน SQL Editor เท่านั้น เว็บไม่มีทางเพิ่มแอดมินเองได้
create table if not exists admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table admins enable row level security;

-- security definer: ฟังก์ชันอ่านตาราง admins ได้แม้ผู้ใช้ไม่มีสิทธิ์อ่านตารางนั้นโดยตรง
create or replace function is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.admins where user_id = auth.uid()) $$;

-- 3) ข้อมูลที่ผู้ใช้ส่ง
-- ตาราง submissions รุ่นแรก (คอลัมน์ type/payload) ไม่เคยใช้งาน ถ้ายังเป็นรุ่นนั้นอยู่ให้ลบทิ้งแล้วสร้างใหม่
-- ถ้าเป็นรุ่นใหม่แล้ว ข้อมูลที่ผู้ใช้ส่งไว้จะไม่ถูกลบเวลารันไฟล์นี้ซ้ำ
do $$ begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'submissions' and column_name = 'payload') then
    drop table public.submissions;
  end if;
end $$;
create table if not exists submissions (
  id            bigint generated always as identity primary key,
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  edition_id    bigint not null references thai_editions(id) on delete cascade,
  volume_number integer not null check (volume_number between 1 and 999),
  release_date  date,
  price         numeric(8,2) check (price >= 0 and price <= 100000),
  source_url    text not null check (source_url ~ '^https?://'),
  note          text check (char_length(note) <= 500),
  status        text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  review_note   text,
  reviewed_at   timestamptz,
  created_at    timestamptz not null default now()
);
create index if not exists submissions_pending_idx on submissions (created_at) where status = 'pending';

alter table submissions enable row level security;
-- ผู้ใช้ส่งได้เฉพาะในชื่อตัวเอง และต้องเป็นสถานะรออนุมัติเท่านั้น (ส่งมาเป็น approved เองไม่ได้)
drop policy if exists "submit own" on submissions;
drop policy if exists "read own or admin" on submissions;
-- บัญชีทดลอง (anonymous sign-in จากปุ่ม "ลองใช้เลย") ส่งไม่ได้ กันสแปม
create policy "submit own" on submissions for insert to authenticated
  with check (
    user_id = auth.uid() and status = 'pending' and reviewed_at is null and review_note is null
    and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
  );
-- ผู้ใช้เห็นของตัวเอง แอดมินเห็นทั้งหมด
create policy "read own or admin" on submissions for select to authenticated
  using (user_id = auth.uid() or (select is_admin()));
grant select, insert on submissions to authenticated;

-- 4) อนุมัติ: เพิ่มเล่มใหม่ หรืออัปเดตวันที่/ราคาของเล่มเดิม แล้วปิดคำขอ ทั้งหมดในธุรกรรมเดียว
create or replace function approve_submission(submission_id bigint, note text default null)
returns void language plpgsql security definer set search_path = ''
as $$
declare s public.submissions;
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  select * into s from public.submissions where id = submission_id and status = 'pending' for update;
  if not found then raise exception 'submission % is not pending', submission_id; end if;

  insert into public.volumes (edition_id, number, release_date, price, source_url)
  values (s.edition_id, s.volume_number, s.release_date, s.price, s.source_url)
  on conflict (edition_id, number) do update
    set release_date = coalesce(excluded.release_date, public.volumes.release_date),
        price        = coalesce(excluded.price, public.volumes.price),
        source_url   = excluded.source_url;

  update public.submissions
    set status = 'approved', reviewed_at = now(), review_note = nullif(trim(approve_submission.note), '')
    where id = submission_id;
end $$;

create or replace function reject_submission(submission_id bigint, note text default null)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  update public.submissions
    set status = 'rejected', reviewed_at = now(), review_note = nullif(trim(reject_submission.note), '')
    where id = submission_id and status = 'pending';
  if not found then raise exception 'submission % is not pending', submission_id; end if;
end $$;

-- ฟังก์ชันเหล่านี้เรียกจากเว็บได้เฉพาะคนที่ล็อกอิน (ข้างในเช็กอีกชั้นว่าเป็นแอดมิน)
revoke execute on function is_admin(), approve_submission(bigint, text), reject_submission(bigint, text) from public, anon;
grant execute on function is_admin(), approve_submission(bigint, text), reject_submission(bigint, text) to authenticated;

-- 5) แอดมินเพิ่ม/แก้ สำนักพิมพ์ เรื่อง และฉบับไทยได้จากหน้า /admin
drop policy if exists "admin write" on publishers;
drop policy if exists "admin write" on series;
drop policy if exists "admin write" on thai_editions;
drop policy if exists "admin write" on volumes;
create policy "admin write" on publishers    for all to authenticated using ((select is_admin())) with check ((select is_admin()));
create policy "admin write" on series        for all to authenticated using ((select is_admin())) with check ((select is_admin()));
create policy "admin write" on thai_editions for all to authenticated using ((select is_admin())) with check ((select is_admin()));
create policy "admin write" on volumes       for all to authenticated using ((select is_admin())) with check ((select is_admin()));
grant insert, update, delete on publishers, series, thai_editions, volumes to authenticated;
grant usage on all sequences in schema public to authenticated;

-- ผู้ใช้ลบบัญชีตัวเอง + ลิงก์ปฏิทินส่วนตัว (.ics)
-- ใช้กับฐานข้อมูลที่รัน setup.sql ไปแล้ว: เปิด Supabase > SQL Editor วางไฟล์นี้ทั้งไฟล์ แล้วกด Run (รันซ้ำได้ ไม่ลบข้อมูลเดิม)
-- (ถ้าสร้างฐานข้อมูลใหม่จาก setup.sql ล่าสุด ไฟล์นั้นรวมส่วนนี้ไว้แล้ว ไม่ต้องรันอีก)

-- 1) ลบบัญชีของตัวเอง
-- เว็บไม่มีคีย์ service_role จึงลบแถวใน auth.users เองไม่ได้ ใช้ฟังก์ชัน security definer ที่ลบได้เฉพาะบัญชีของคนที่เรียกเท่านั้น
-- follows, owned_volumes, submissions และ calendar_feeds ของบัญชีนั้นหายตามไปด้วย (on delete cascade)
create or replace function delete_my_account()
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  delete from auth.users where id = auth.uid();
end $$;

revoke execute on function delete_my_account() from public, anon;
grant execute on function delete_my_account() to authenticated;

-- 2) ลิงก์ปฏิทินส่วนตัว: แอปปฏิทินดึงลิงก์นี้เองโดยไม่มี cookie จึงใช้ token ลับแทนการล็อกอิน
-- ใครได้ลิงก์ไปจะเห็นแค่วันวางขายของเรื่องที่ติดตาม (ไม่เห็นอีเมล) และเจ้าของสร้างลิงก์ใหม่เพื่อยกเลิกอันเก่าได้
create table if not exists calendar_feeds (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  token      uuid not null unique default gen_random_uuid(),
  created_at timestamptz not null default now()
);
alter table calendar_feeds enable row level security;
drop policy if exists "own feed" on calendar_feeds;
create policy "own feed" on calendar_feeds
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on calendar_feeds to authenticated;

-- ให้ลิงก์ปฏิทิน (ไม่ได้ล็อกอิน) อ่านได้แค่รายการ id ฉบับที่ติดตามของเจ้าของ token เท่านั้น
create or replace function calendar_feed_editions(feed_token uuid)
returns setof bigint language sql stable security definer set search_path = ''
as $$
  select f.edition_id
  from public.follows f
  join public.calendar_feeds c on c.user_id = f.user_id
  where c.token = feed_token
$$;

revoke execute on function calendar_feed_editions(uuid) from public;
grant execute on function calendar_feed_editions(uuid) to anon, authenticated;

-- สร้างอัตโนมัติจาก src/data/sample.ts ห้ามแก้ไฟล์นี้โดยตรง
insert into publishers (id, name, website) overriding system value values
  (1, 'Phoenix Next', 'https://www.phoenixnext.com'),
  (2, 'Siam Inter Comics', 'https://www.yaakz.com');

insert into series (id, slug, anilist_id, title_th, title_en, title_jp, author, cover_url, jp_volumes) overriding system value values
  (1, 'apothecary-diaries', 99026, 'สืบคดีปริศนา หมอยาตำรับโคมแดง', 'The Apothecary Diaries', null, null, null, null),
  (2, 'alya-sometimes-hides-her-feelings-in-russian', 130687, 'คุณอาเรียโต๊ะข้างๆพูดรัสเซียหวานใส่ซะหัวใจจะวาย', 'Alya Sometimes Hides Her Feelings in Russian', null, null, null, null),
  (3, '86-eighty-six', 98610, '86 -เอทตี้ซิกซ์-', '86—EIGHTY-SIX', null, null, null, null),
  (4, 'the-eminence-in-shadow', 106758, 'ชีวิตไม่ต้องเด่น ขอแค่เป็นเทพในเงา', 'The Eminence in Shadow', null, null, null, null),
  (5, 'lycoris-recoil', 151808, 'ไลโคริส รีคอยล์', 'Lycoris Recoil', null, null, null, null),
  (6, 'kimetsu-no-yaiba', 87216, 'ดาบพิฆาตอสูร', 'Demon Slayer', null, null, null, null),
  (7, 'spy-x-family', 108556, 'SPY x FAMILY', 'Spy x Family', null, null, null, null),
  (8, 'frieren', 118586, 'คำอธิษฐานในวันที่จากลา Frieren', 'Frieren', null, null, null, null),
  (9, 'the-summer-hikaru-died', 138603, 'หน้าร้อนที่ฮิคารุจากไป', 'The Summer Hikaru Died', null, null, null, null);

insert into thai_editions (id, series_id, publisher_id, format, status) overriding system value values
  (1, 1, 1, 'ln', 'ongoing'),
  (2, 2, 1, 'ln', 'ongoing'),
  (3, 3, 1, 'ln', 'ongoing'),
  (4, 4, 1, 'manga', 'ongoing'),
  (5, 4, 1, 'ln', 'ongoing'),
  (6, 5, 1, 'manga', 'ongoing'),
  (7, 6, 2, 'manga', 'ongoing'),
  (8, 7, 2, 'manga', 'ongoing'),
  (9, 8, 2, 'manga', 'ongoing'),
  (10, 9, 1, 'manga', 'ongoing');

insert into volumes (id, edition_id, number, release_date, price, source_url) overriding system value values
  (1, 1, 1, '2020-08-14', 295, 'https://www.phoenixnext.com/ln0210-01.html'),
  (2, 1, 2, '2021-06-04', 315, 'https://www.phoenixnext.com/ln0228-01.html'),
  (3, 1, 3, '2021-02-11', 345, 'https://www.phoenixnext.com/ln0259-01.html'),
  (4, 1, 4, '2021-07-21', 325, 'https://www.phoenixnext.com/ln0294-01.html'),
  (5, 1, 5, '2021-10-29', 325, 'https://www.phoenixnext.com/ln0319-01.html'),
  (6, 1, 6, '2022-03-18', 325, 'https://www.phoenixnext.com/ln0360-01.html'),
  (7, 1, 7, '2022-11-04', 305, 'https://www.phoenixnext.com/ln0446-01.html'),
  (8, 1, 8, '2023-07-11', 325, 'https://www.phoenixnext.com/ln0518-01.html'),
  (9, 1, 9, '2023-11-13', 345, 'https://www.phoenixnext.com/ln0591-01.html'),
  (10, 1, 10, '2024-09-17', 340, 'https://www.phoenixnext.com/ln0699-01.html'),
  (11, 1, 11, '2025-04-22', 360, 'https://www.phoenixnext.com/ln0738-01.html'),
  (12, 1, 12, '2025-09-18', 360, 'https://www.phoenixnext.com/ln0768-01.html'),
  (13, 1, 13, '2025-12-18', 295, 'https://www.phoenixnext.com/ln0785-01.html'),
  (14, 1, 14, '2026-03-18', 360, 'https://www.phoenixnext.com/ln0801-01.html'),
  (15, 1, 15, '2026-07-16', 295, 'https://www.phoenixnext.com/ln0825-01.html'),
  (16, 1, 16, '2026-09-16', 305, 'https://www.phoenixnext.com/ln0837-01.html'),
  (17, 2, 1, '2021-11-19', 275, 'https://www.phoenixnext.com/ln0327-01.html'),
  (18, 2, 2, '2022-02-09', 295, 'https://www.phoenixnext.com/ln0348-01.html'),
  (19, 2, 3, '2022-06-16', 305, 'https://www.phoenixnext.com/ln0377-01.html'),
  (20, 2, 4, '2022-09-01', 305, 'https://www.phoenixnext.com/ln0421-01.html'),
  (21, 2, 5, '2023-05-17', 305, 'https://www.phoenixnext.com/ln0523-01.html'),
  (22, 2, 6, '2023-09-12', 305, 'https://www.phoenixnext.com/ln0571-01.html'),
  (23, 2, 7, '2024-03-22', 330, 'https://www.phoenixnext.com/ln0646-01.html'),
  (24, 2, 8, '2024-07-17', 330, 'https://www.phoenixnext.com/ln0685-01.html'),
  (25, 2, 9, '2025-03-17', 310, 'https://www.phoenixnext.com/ln0731-01.html'),
  (26, 2, 10, '2025-11-20', 300, 'https://www.phoenixnext.com/ln0780-01.html'),
  (27, 2, 11, '2026-05-15', 320, 'https://www.phoenixnext.com/ln0813-01.html'),
  (28, 3, 1, '2018-11-14', 300, 'https://www.phoenixnext.com/ln0044-01.html'),
  (29, 3, 2, '2018-11-27', 275, 'https://www.phoenixnext.com/ln0083-01.html'),
  (30, 3, 3, '2019-03-25', 295, 'https://www.phoenixnext.com/ln0109-01.html'),
  (31, 3, 4, '2019-12-19', 295, 'https://www.phoenixnext.com/ln0158-01.html'),
  (32, 3, 5, '2020-08-05', 315, 'https://www.phoenixnext.com/ln0211-01.html'),
  (33, 3, 6, '2021-06-02', 315, 'https://www.phoenixnext.com/ln0281-01.html'),
  (34, 3, 7, '2021-11-19', 295, 'https://www.phoenixnext.com/ln-86-7.html'),
  (35, 3, 8, '2022-07-04', 315, 'https://www.phoenixnext.com/ln0393-01.html'),
  (36, 3, 9, '2022-09-06', 325, 'https://www.phoenixnext.com/ln0426-01.html'),
  (37, 3, 10, '2023-01-17', 315, 'https://www.phoenixnext.com/ln0466-01.html'),
  (38, 3, 11, '2023-03-16', 315, 'https://www.phoenixnext.com/ln0487-01.html'),
  (39, 3, 12, '2023-09-12', 315, 'https://www.phoenixnext.com/ln0563-01.html'),
  (40, 3, 13, '2024-09-17', 350, 'https://www.phoenixnext.com/ln0693-01.html'),
  (41, 3, 14, '2026-02-18', 330, 'https://www.phoenixnext.com/ln0796-01.html'),
  (42, 4, 1, '2022-01-17', 145, 'https://www.phoenixnext.com/mg0319-01.html'),
  (43, 4, 2, '2022-04-18', 145, 'https://www.phoenixnext.com/mg0343-01.html'),
  (44, 4, 3, '2022-06-07', 145, 'https://www.phoenixnext.com/mg0360-01.html'),
  (45, 4, 4, '2022-08-30', 145, 'https://www.phoenixnext.com/mg0393-01.html'),
  (46, 4, 5, '2022-10-27', 145, 'https://www.phoenixnext.com/mg0415-01.html'),
  (47, 4, 6, '2023-01-24', 145, 'https://www.phoenixnext.com/mg0455-2.html'),
  (48, 4, 7, '2023-02-13', 145, 'https://www.phoenixnext.com/mg0470-01.html'),
  (49, 4, 8, '2023-03-16', 145, 'https://www.phoenixnext.com/mg0486-01.html'),
  (50, 4, 9, '2023-07-11', 145, 'https://www.phoenixnext.com/mg0554-01.html'),
  (51, 4, 10, '2023-12-18', 165, 'https://www.phoenixnext.com/mg0647-01.html'),
  (52, 4, 11, '2024-03-22', 175, 'https://www.phoenixnext.com/mg0710-01.html'),
  (53, 4, 12, '2024-07-17', 175, 'https://www.phoenixnext.com/mg0797-01.html'),
  (54, 4, 13, '2025-02-14', 175, 'https://www.phoenixnext.com/mg0978-01.html'),
  (55, 4, 14, '2025-06-16', 175, 'https://www.phoenixnext.com/mg1075-01.html'),
  (56, 4, 15, '2025-11-20', 175, 'https://www.phoenixnext.com/mg1229-01.html'),
  (57, 4, 16, '2026-02-18', 175, 'https://www.phoenixnext.com/mg1324-01.html'),
  (58, 4, 17, '2026-04-22', 175, 'https://www.phoenixnext.com/mg1374-01.html'),
  (59, 4, 18, '2026-10-16', 175, 'https://www.phoenixnext.com/mg1533-01.html'),
  (60, 5, 1, '2019-12-19', 325, 'https://www.phoenixnext.com/ln0156-01.html'),
  (61, 5, 2, '2020-03-12', 325, 'https://www.phoenixnext.com/ln0178-01.html'),
  (62, 5, 3, '2020-08-27', 325, 'https://www.phoenixnext.com/ln0219-01.html'),
  (63, 5, 4, '2021-08-30', 325, 'https://www.phoenixnext.com/ln0307-01.html'),
  (64, 5, 5, '2023-08-15', 325, 'https://www.phoenixnext.com/ln0552-01.html'),
  (65, 5, 6, '2024-08-20', 340, 'https://www.phoenixnext.com/ln0687-01.html'),
  (66, 6, 1, '2024-07-17', 175, 'https://www.phoenixnext.com/mg0761-01.html'),
  (67, 6, 2, '2024-09-17', 175, 'https://www.phoenixnext.com/mg0839-01.html'),
  (68, 6, 3, '2024-12-18', 175, 'https://www.phoenixnext.com/mg0918-01.html'),
  (69, 6, 4, '2025-03-17', 175, 'https://www.phoenixnext.com/mg0998-01.html'),
  (70, 6, 5, '2026-03-18', 175, 'https://www.phoenixnext.com/mg1349-01.html'),
  (71, 6, 6, '2026-08-19', 175, 'https://www.phoenixnext.com/mg1480-01.html'),
  (72, 6, 7, '2026-10-16', 175, 'https://www.phoenixnext.com/mg1535-01.html'),
  (73, 7, 1, '2026-01-07', 135, 'https://www.naiin.com/product/detail/692851'),
  (74, 7, 2, '2026-01-07', 135, 'https://www.naiin.com/product/detail/692858'),
  (75, 7, 3, '2026-01-07', 135, 'https://www.naiin.com/product/detail/692852'),
  (76, 7, 4, '2026-02-03', 135, 'https://www.naiin.com/product/detail/694848'),
  (77, 7, 5, '2026-02-03', 135, 'https://www.naiin.com/product/detail/694862'),
  (78, 7, 6, '2026-02-03', 135, 'https://www.naiin.com/product/detail/694861'),
  (79, 7, 7, '2026-03-05', 135, 'https://www.naiin.com/product/detail/696679'),
  (80, 7, 8, '2026-03-05', 135, 'https://www.naiin.com/product/detail/696677'),
  (81, 7, 9, '2026-03-05', 135, 'https://www.naiin.com/product/detail/696680'),
  (82, 7, 10, '2026-03-05', 135, 'https://www.naiin.com/product/detail/697133'),
  (83, 7, 11, '2026-03-05', 135, 'https://www.naiin.com/product/detail/697142'),
  (84, 7, 12, '2026-03-05', 135, 'https://www.naiin.com/product/detail/697141'),
  (85, 7, 13, '2026-03-18', 135, 'https://www.naiin.com/product/detail/698805'),
  (86, 7, 14, '2026-03-18', 135, 'https://www.naiin.com/product/detail/698808'),
  (87, 7, 15, '2026-03-18', 135, 'https://www.naiin.com/product/detail/698806'),
  (88, 7, 16, '2026-03-18', 135, 'https://www.naiin.com/product/detail/698801'),
  (89, 7, 17, '2026-03-24', 135, 'https://www.naiin.com/product/detail/699636'),
  (90, 7, 18, '2026-03-24', 135, 'https://www.naiin.com/product/detail/699642'),
  (91, 7, 19, '2026-04-10', 135, 'https://www.naiin.com/product/detail/701779'),
  (92, 7, 20, '2026-04-10', 135, 'https://www.naiin.com/product/detail/701864'),
  (93, 7, 21, '2026-04-10', 135, 'https://www.naiin.com/product/detail/701839'),
  (94, 7, 22, '2026-04-10', 135, 'https://www.naiin.com/product/detail/701833'),
  (95, 8, 14, '2024-10-28', 115, 'https://www.naiin.com/product/detail/627299'),
  (96, 8, 15, '2025-04-24', 115, 'https://www.naiin.com/product/detail/643550'),
  (97, 8, 16, '2026-03-18', 115, 'https://www.naiin.com/product/detail/697547'),
  (98, 8, 17, '2026-09-01', 115, 'https://www.naiin.com/product/detail/714265'),
  (99, 9, 14, '2025-07-14', 110, 'https://www.naiin.com/product/detail/664061'),
  (100, 9, 15, '2026-07-14', 110, 'https://www.naiin.com/product/detail/710793'),
  (101, 10, 3, '2023-12-18', 165, 'https://www.phoenixnext.com/mg0643-01.html'),
  (102, 10, 4, '2024-08-20', 175, 'https://www.phoenixnext.com/mg0816-01.html'),
  (103, 10, 5, '2025-02-25', 175, 'https://www.phoenixnext.com/mg1013-01p.html'),
  (104, 10, 6, '2025-05-20', 175, 'https://www.phoenixnext.com/mg1063-01.html'),
  (105, 10, 7, '2026-01-19', 175, 'https://www.phoenixnext.com/mg1290-01.html'),
  (106, 10, 8, '2026-04-23', 175, 'https://www.phoenixnext.com/mg1402-01p.html'),
  (107, 10, 9, '2026-11-16', 175, 'https://www.phoenixnext.com/mg1549-01.html');

select setval(pg_get_serial_sequence('publishers', 'id'), (select max(id) from publishers));
select setval(pg_get_serial_sequence('series', 'id'), (select max(id) from series));
select setval(pg_get_serial_sequence('thai_editions', 'id'), (select max(id) from thai_editions));
select setval(pg_get_serial_sequence('volumes', 'id'), (select max(id) from volumes));
