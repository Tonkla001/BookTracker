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
