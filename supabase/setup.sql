-- สร้างอัตโนมัติจาก supabase/migrations/* + seed.sql (npm run seed:generate) ห้ามแก้ไฟล์นี้โดยตรง
-- สำหรับฐานข้อมูลใหม่เท่านั้น ฐานข้อมูลที่มีตารางแล้วให้รันเฉพาะ migration ที่ยังไม่ได้รัน (npm run check:supabase บอกได้)

-- ===== supabase/migrations/0001_schema.sql =====
-- 0001: ตารางหลักและ Row Level Security
-- ฐานข้อมูลใหม่ไม่ต้องรันไฟล์นี้เอง ใช้ supabase/setup.sql ที่รวมทุก migration ไว้แล้ว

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

-- ตาราง submissions, admins และสิทธิ์แอดมิน อยู่ใน 0002_admin.sql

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

-- ===== supabase/migrations/0002_admin.sql =====
-- 0002: ระบบผู้ใช้ส่งข้อมูลเล่มใหม่ + แอดมินอนุมัติ
-- รันซ้ำได้ ไม่ลบข้อมูลเดิม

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

-- ===== supabase/migrations/0003_account.sql =====
-- 0003: ผู้ใช้ลบบัญชีตัวเอง + ลิงก์ปฏิทินส่วนตัว (.ics)
-- รันซ้ำได้ ไม่ลบข้อมูลเดิม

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

-- ===== supabase/migrations/0004_fix_review_functions.sql =====
-- 0004: แก้ error "column reference "note" is ambiguous" ตอนกดอนุมัติ/ไม่อนุมัติในหน้า /admin
-- สาเหตุ: ฟังก์ชันในฐานข้อมูลจริงเป็นเวอร์ชันที่เขียน note เฉย ๆ ซึ่งชนกับคอลัมน์ submissions.note
-- ไฟล์นี้สร้างฟังก์ชันทั้งสองใหม่ให้ตรงกับ 0002_admin.sql (เขียน approve_submission.note / reject_submission.note ชัดเจน)
-- รันซ้ำได้ ไม่แตะข้อมูลคำขอหรือเล่มใด ๆ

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


-- ===== supabase/migrations/0005_schema_fingerprint.sql =====
-- 0005: ลายนิ้วมือของโครงสร้างฐานข้อมูล ใช้ตรวจว่าฐานข้อมูลจริงตรงกับไฟล์ใน supabase/migrations ไหม
-- npm run check:supabase จะเทียบผลของฟังก์ชันนี้กับฐานข้อมูลจำลองที่สร้างจาก migrations ในเครื่อง
-- แล้วบอกว่าฟังก์ชัน คอลัมน์ policy หรือ constraint ตัวไหนไม่ตรง (เคยมีฟังก์ชันอนุมัติในฐานข้อมูลจริงเป็นรุ่นเก่าโดยไม่มีใครรู้)
-- คืนแค่ชื่อของสิ่งต่าง ๆ กับค่า md5 ไม่มีข้อมูลผู้ใช้ และโค้ด SQL ทั้งหมดอยู่ใน repo อยู่แล้ว จึงให้คนที่ไม่ได้ล็อกอินเรียกได้
-- รันซ้ำได้

create or replace function schema_fingerprint()
returns table (item text, hash text)
language sql stable security definer set search_path = ''
as $$
  -- ฟังก์ชัน: เนื้อโค้ด (ยุบช่องว่างก่อน กันความต่างของการขึ้นบรรทัด) security definer, search_path, ชนิดที่คืน และใครเรียกได้
  select 'function ' || p.proname || '(' || pg_catalog.pg_get_function_identity_arguments(p.oid) || ')',
         md5(concat_ws('|',
           btrim(regexp_replace(p.prosrc, '\s+', ' ', 'g')),
           p.prosecdef,
           array_to_string(p.proconfig, ','),
           pg_catalog.pg_get_function_result(p.oid),
           pg_catalog.has_function_privilege('anon', p.oid, 'execute'),
           pg_catalog.has_function_privilege('authenticated', p.oid, 'execute')))
  from pg_catalog.pg_proc p
  where p.pronamespace = 'public'::regnamespace
  union all
  -- คอลัมน์: ชนิดข้อมูล และห้ามว่างไหม
  select 'column ' || c.relname || '.' || a.attname,
         md5(concat_ws('|', pg_catalog.format_type(a.atttypid, a.atttypmod), a.attnotnull))
  from pg_catalog.pg_class c
  join pg_catalog.pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
  where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
  union all
  -- ตาราง: เปิด Row Level Security ไหม
  select 'table ' || c.relname, md5(concat_ws('|', c.relrowsecurity, c.relforcerowsecurity))
  from pg_catalog.pg_class c
  where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
  union all
  -- policy ของ RLS: ใช้กับใคร คำสั่งไหน และเงื่อนไข
  select 'policy ' || pol.tablename || ' "' || pol.policyname || '"',
         md5(concat_ws('|', pol.permissive, pol.roles::text, pol.cmd, pol.qual, pol.with_check))
  from pg_catalog.pg_policies pol
  where pol.schemaname = 'public'
  union all
  -- constraint: check, unique, foreign key, primary key
  -- (not null ดูจากคอลัมน์แล้ว PostgreSQL 18 ขึ้นไปเก็บเป็น constraint ด้วย จึงข้ามไป ให้เทียบกับรุ่นเก่าได้)
  select 'constraint ' || c.relname || '.' || con.conname, md5(pg_catalog.pg_get_constraintdef(con.oid))
  from pg_catalog.pg_constraint con
  join pg_catalog.pg_class c on c.oid = con.conrelid
  where c.relnamespace = 'public'::regnamespace and con.contype <> 'n'
  union all
  -- trigger ที่สร้างเอง
  select 'trigger ' || c.relname || '.' || t.tgname, md5(pg_catalog.pg_get_triggerdef(t.oid))
  from pg_catalog.pg_trigger t
  join pg_catalog.pg_class c on c.oid = t.tgrelid
  where c.relnamespace = 'public'::regnamespace and not t.tgisinternal
  order by 1
$$;

revoke execute on function schema_fingerprint() from public;
grant execute on function schema_fingerprint() to anon, authenticated;

-- ===== supabase/migrations/0006_volume_owner_counts.sql =====
-- 0006: จำนวนผู้ใช้ที่ติ๊ก "มีแล้ว" แต่ละเล่ม สำหรับปุ่มลบเล่มของแอดมิน (เตือนก่อนลบว่ามีคนติ๊กไว้กี่คน)
-- RLS ให้แต่ละคนเห็นแค่ owned_volumes ของตัวเอง จึงใช้ security definer ที่คืนแค่จำนวน ไม่คืนว่าใครเป็นเจ้าของ
-- คนที่ไม่ใช่แอดมินได้ผลว่างเสมอ
-- รันซ้ำได้

-- ชื่อพารามิเตอร์ไม่ซ้ำกับคอลัมน์ใด ๆ (ดู 0004: พารามิเตอร์ชื่อ note ชนกับคอลัมน์ note)
create or replace function volume_owner_counts(for_edition bigint)
returns table (volume_id bigint, owners integer)
language sql stable security definer set search_path = ''
as $$
  select o.volume_id, count(*)::integer
  from public.owned_volumes o
  join public.volumes v on v.id = o.volume_id
  where v.edition_id = for_edition and public.is_admin()
  group by o.volume_id
$$;

revoke execute on function volume_owner_counts(bigint) from public, anon;
grant execute on function volume_owner_counts(bigint) to authenticated;

-- ===== supabase/migrations/0007_edition_anilist.sql =====
-- 0007: AniList ID ของแต่ละฉบับไทย (เว้นว่างได้)
-- เรื่องเดียวกันอาจมีฉบับมังงะและฉบับนิยาย ซึ่งใน AniList เป็นคนละรายการ (ปกและจำนวนเล่มญี่ปุ่นไม่เท่ากัน)
-- ฉบับที่ใส่ไว้จะใช้ปกและจำนวนเล่มญี่ปุ่นจาก ID นี้ ฉบับที่เว้นว่างใช้ของเรื่องเหมือนเดิม
-- รันซ้ำได้

alter table thai_editions add column if not exists anilist_id integer;

-- ===== supabase/migrations/0008_edition_announcement.sql =====
-- 0008: วันที่สำนักพิมพ์ประกาศฉบับไทย และลิงก์ประกาศทางการ (ใช้ในหน้า "ประกาศใหม่")
-- เว้นว่างได้ทั้งคู่ (ฉบับที่ยังไม่ได้ใส่จะไม่ขึ้นในหน้าประกาศใหม่) แต่ถ้าใส่วันที่ต้องมีลิงก์ประกาศด้วย
-- เพราะข้อมูลทุกอย่างบนเว็บต้องตรวจย้อนกลับไปที่ประกาศของสำนักพิมพ์ได้
-- รันซ้ำได้

alter table thai_editions add column if not exists announced_on date;
alter table thai_editions add column if not exists announcement_url text;

alter table thai_editions drop constraint if exists thai_editions_announcement_check;
alter table thai_editions add constraint thai_editions_announcement_check check (
  (announced_on is null and announcement_url is null)
  -- ต้องเช็ก is not null เอง: check ที่ได้ผลเป็น null (เช่นลิงก์ว่าง) ถือว่าผ่าน
  or (announced_on is not null and announcement_url is not null
      and announcement_url ~ '^https?://' and length(announcement_url) <= 500)
);

create index if not exists thai_editions_announced_on_idx on thai_editions (announced_on desc) where announced_on is not null;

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
