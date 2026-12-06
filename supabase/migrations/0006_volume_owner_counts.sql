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
