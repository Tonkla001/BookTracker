-- ลบข้อมูลตัวอย่าง (สำนักพิมพ์สมมติที่มีคำว่า "(ตัวอย่าง)" และฉบับไทย/เล่มของสำนักพิมพ์เหล่านั้น)
-- ใช้เมื่อเริ่มใส่ข้อมูลจริงผ่านหน้า /admin แล้ว
-- ⚠️ ลบถาวร: ข้อมูลติดตามและเล่มที่ผู้ใช้ติ๊กไว้ของฉบับตัวอย่างจะหายไปด้วย
-- ส่วนเรื่อง (series) ไม่ถูกลบ เพราะเป็นข้อมูลจริงจาก AniList เอาไปผูกกับฉบับไทยจริงในหน้า /admin ได้เลย

begin;

delete from thai_editions
where publisher_id in (select id from publishers where name like '%(ตัวอย่าง)%');

delete from publishers
where name like '%(ตัวอย่าง)%';

commit;

-- ตรวจผล: ควรเหลือเฉพาะสำนักพิมพ์จริง
select name from publishers order by name;
