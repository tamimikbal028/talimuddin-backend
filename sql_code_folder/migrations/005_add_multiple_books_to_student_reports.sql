-- ========================================================
-- MIGRATION 005: Support Multiple Books in Student Reports
-- ========================================================

alter table public.branch_student_reports
  add column if not exists book_ids jsonb not null default '[]'::jsonb;

update public.branch_student_reports
set book_ids = jsonb_build_array(book_id)
where book_id is not null
  and jsonb_array_length(book_ids) = 0;
