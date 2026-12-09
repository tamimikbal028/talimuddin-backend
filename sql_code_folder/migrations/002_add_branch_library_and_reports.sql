-- ========================================================
-- MIGRATION 002: Add Branch Library Books & Student Monthly Reports
-- Cleans up deprecated branch_monthly_reports / branch_monthly_report_entries tables
-- ========================================================

-- 0. Drop deprecated 2-table report structure (replaced by branch_student_reports)
drop table if exists public.branch_monthly_report_entries cascade;
drop table if exists public.branch_monthly_reports cascade;

-- 1. Branch Library Books table
create table if not exists public.branch_library_books (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches(id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  author text not null default '',
  category text not null default '',
  description text not null default '',
  is_active boolean not null default true,
  created_by uuid not null references public.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists branch_library_books_branch_title_unique_idx
  on public.branch_library_books (branch_id, lower(trim(title)));

create index if not exists idx_branch_library_books_branch_id
  on public.branch_library_books (branch_id, created_at desc);

drop trigger if exists set_branch_library_books_updated_at on public.branch_library_books;
create trigger set_branch_library_books_updated_at
  before update on public.branch_library_books
  for each row execute function public.set_updated_at();

-- 2. Branch Student Monthly Reports table (Single clean table per student/month)
create table if not exists public.branch_student_reports (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches(id) on delete cascade,
  member_id uuid not null references public.branch_memberships(id) on delete cascade,
  report_year integer not null check (report_year >= 2000 and report_year <= 2100),
  report_month integer not null check (report_month >= 1 and report_month <= 12),
  attendance text not null default '',
  qaida_quran text not null default '',
  surah_memorized text not null default '',
  dua text not null default '',
  book_id uuid references public.branch_library_books(id) on delete set null,
  book_reading text not null default '',
  remarks text not null default '',
  created_by uuid not null references public.users(id) on delete restrict,
  updated_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint branch_student_reports_unique_period unique (branch_id, member_id, report_year, report_month)
);

create index if not exists idx_branch_student_reports_member_period
  on public.branch_student_reports (branch_id, member_id, report_year desc, report_month desc);

drop trigger if exists set_branch_student_reports_updated_at on public.branch_student_reports;
create trigger set_branch_student_reports_updated_at
  before update on public.branch_student_reports
  for each row execute function public.set_updated_at();

-- 3. RLS & Grants
alter table public.branch_library_books enable row level security;
alter table public.branch_student_reports enable row level security;

grant select, insert, update, delete on public.branch_library_books to service_role;
grant select, insert, update, delete on public.branch_student_reports to service_role;

grant select on public.branch_library_books to authenticated;
grant select on public.branch_student_reports to authenticated;
