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
