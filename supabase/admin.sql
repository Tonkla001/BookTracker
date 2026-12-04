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
