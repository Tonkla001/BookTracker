-- ลบข้อมูลตัวอย่าง (สำนักพิมพ์สมมติที่มีคำว่า "(ตัวอย่าง)" และฉบับไทย/เล่มของสำนักพิมพ์เหล่านั้น)
-- ใช้หลังรัน real-data.sql แล้ว
-- ⚠️ ลบถาวร: ข้อมูลติดตามและเล่มที่ผู้ใช้ติ๊กไว้ของฉบับตัวอย่างจะหายไปด้วย
-- เรื่อง (series) ที่ยังมีฉบับไทยจริงไม่ถูกลบ ลบเฉพาะเรื่องตัวอย่างที่ไม่เหลือฉบับไทยเลย

begin;

delete from thai_editions
where publisher_id in (select id from publishers where name like '%(ตัวอย่าง)%');

delete from publishers
where name like '%(ตัวอย่าง)%';

-- เรื่องที่มีแค่ฉบับตัวอย่าง (ยังไม่มีข้อมูลฉบับไทยจริง)
delete from series s
where s.slug in ('one-piece', 're-zero')
  and not exists (select 1 from thai_editions e where e.series_id = s.id);

commit;

-- ตรวจผล: ควรเหลือเฉพาะสำนักพิมพ์จริง
select name from publishers order by name;
