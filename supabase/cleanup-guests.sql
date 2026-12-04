-- ลบบัญชีทดลอง (จากปุ่ม "ลองใช้เลย") ที่สร้างไว้เกิน 7 วัน
-- บัญชีทดลองไม่มีอีเมล ออกจากระบบแล้วกลับเข้ามาไม่ได้อีก จึงค้างอยู่ใน auth.users ไปเรื่อย ๆ
-- ลบแล้ว follows และ owned_volumes ของบัญชีนั้นหายตามไปด้วย (on delete cascade) และกู้คืนไม่ได้
-- ไม่แตะบัญชีที่ล็อกอินด้วยอีเมล (is_anonymous = false)

delete from auth.users
where is_anonymous
  and created_at < now() - interval '7 days';

-- ถ้าอยากให้ลบเองทุกวัน: เปิด extension pg_cron (Database → Extensions) แล้วรันคำสั่งนี้ครั้งเดียว
-- select cron.schedule('cleanup-guests', '0 4 * * *',
--   $$delete from auth.users where is_anonymous and created_at < now() - interval '7 days'$$);
