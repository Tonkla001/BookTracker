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
