-- ตารางฐานข้อมูลสำหรับ Supabase (PostgreSQL)
-- วิธีใช้: เปิด Supabase Dashboard > SQL Editor แล้ววางไฟล์นี้ทั้งไฟล์ กด Run
-- จากนั้นรัน seed.sql เพื่อใส่ข้อมูลตัวอย่าง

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

-- ข้อมูลที่ผู้ใช้เสนอเข้ามา รอแอดมินอนุมัติ
create table submissions (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users(id),
  type       text not null,                  -- เช่น 'new_volume', 'edit_series'
  payload    jsonb not null,
  status     text not null default 'pending'
             check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);

-- Row Level Security: ทุกคนอ่านข้อมูลหนังสือได้ แต่ข้อมูลส่วนตัวเห็นเฉพาะเจ้าของ
alter table publishers    enable row level security;
alter table series        enable row level security;
alter table thai_editions enable row level security;
alter table volumes       enable row level security;
alter table follows       enable row level security;
alter table owned_volumes enable row level security;
alter table submissions   enable row level security;

create policy "public read" on publishers    for select using (true);
create policy "public read" on series        for select using (true);
create policy "public read" on thai_editions for select using (true);
create policy "public read" on volumes       for select using (true);

create policy "own follows" on follows
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own volumes" on owned_volumes
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own submissions read" on submissions
  for select using (auth.uid() = user_id);
create policy "submit" on submissions
  for insert with check (auth.uid() = user_id);

-- สิทธิ์ให้ Supabase API เข้าถึงตาราง (RLS ข้างบนยังคุมอีกชั้นว่าแต่ละคนเห็นแถวไหน)
-- ใส่ไว้ชัด ๆ เพราะโปรเจกต์ Supabase รุ่นใหม่อาจไม่เปิดสิทธิ์ให้ตารางใหม่อัตโนมัติ
grant usage on schema public to anon, authenticated;
grant select on publishers, series, thai_editions, volumes to anon, authenticated;
grant select, insert, update, delete on follows, owned_volumes to authenticated;
grant select, insert on submissions to authenticated;
