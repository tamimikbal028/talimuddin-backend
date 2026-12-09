-- ========================================================
-- 08. ROW LEVEL SECURITY (RLS) & GRANTS
-- ========================================================

alter table public.users enable row level security;
alter table public.branches enable row level security;
alter table public.branch_memberships enable row level security;
alter table public.branch_finance_categories enable row level security;
alter table public.branch_finances enable row level security;
alter table public.branch_finance_payments enable row level security;
alter table public.notices enable row level security;
alter table public.branch_library_categories enable row level security;
alter table public.branch_library_authors enable row level security;
alter table public.branch_library_books enable row level security;
alter table public.branch_library_issues enable row level security;
alter table public.branch_library_finances enable row level security;
alter table public.branch_qaida_quran_levels enable row level security;
alter table public.branch_dua_levels enable row level security;
alter table public.branch_student_reports enable row level security;

grant usage on schema public to authenticated;
grant usage on schema public to service_role;

grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select, update on all sequences in schema public to service_role;

alter default privileges in schema public
  grant select, insert, update, delete on tables to service_role;
alter default privileges in schema public
  grant usage, select on sequences to service_role;

grant select on all tables in schema public to authenticated;
revoke insert, update on public.users from authenticated;
grant insert (id, full_name, email, user_name, user_type) on public.users to authenticated;
grant update (full_name, avatar) on public.users to authenticated;
