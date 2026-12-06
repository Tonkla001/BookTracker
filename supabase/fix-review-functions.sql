-- แก้ error "column reference "note" is ambiguous" ตอนกดอนุมัติ/ไม่อนุมัติในหน้า /admin
-- สาเหตุ: ฟังก์ชันในฐานข้อมูลจริงเป็นเวอร์ชันที่เขียน note เฉย ๆ ซึ่งชนกับคอลัมน์ submissions.note
-- ไฟล์นี้สร้างฟังก์ชันทั้งสองใหม่ให้ตรงกับ setup.sql (เขียน approve_submission.note / reject_submission.note ชัดเจน)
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

-- ตรวจผล: ทั้งสองแถวต้องขึ้น fixed = true
select p.proname as function_name,
       pg_get_functiondef(p.oid) ~ (p.proname || '\.note') as fixed
from pg_proc p
where p.pronamespace = 'public'::regnamespace and p.proname in ('approve_submission', 'reject_submission');
