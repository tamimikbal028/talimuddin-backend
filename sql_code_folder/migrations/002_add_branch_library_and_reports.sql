-- ========================================================
-- MIGRATION 002: Add Branch Library Books & Monthly Student Reports
-- Safe to run on existing databases (idempotent)
-- ========================================================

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

-- 2. Branch Monthly Reports & Entries tables
create table if not exists public.branch_monthly_reports (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches(id) on delete cascade,
  report_year integer not null check (report_year >= 2000 and report_year <= 2100),
  report_month integer not null check (report_month >= 1 and report_month <= 12),
  group_name text not null default '',
  total_teaching_days integer not null default 0 check (total_teaching_days >= 0 and total_teaching_days <= 31),
  teacher_name text not null default '',
  report_date text not null default '',
  supervisor_name text not null default '',
  created_by uuid not null references public.users(id) on delete restrict,
  updated_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint branch_monthly_reports_branch_year_month_unique unique (branch_id, report_year, report_month)
);

create table if not exists public.branch_monthly_report_entries (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.branch_monthly_reports(id) on delete cascade,
  branch_id uuid not null references public.branches(id) on delete cascade,
  member_id uuid references public.branch_memberships(id) on delete set null,
  row_order integer not null default 1 check (row_order >= 1),
  admission_no text not null default '',
  student_name text not null default '',
  attendance text not null default '',
  qaida_quran text not null default '',
  surah_memorized text not null default '',
  dua text not null default '',
  other_lessons text not null default '',
  book_id uuid references public.branch_library_books(id) on delete set null,
  book_reading text not null default '',
  remarks text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.branch_monthly_report_entries
  add column if not exists book_id uuid references public.branch_library_books(id) on delete set null;

create index if not exists idx_branch_monthly_reports_branch_period
  on public.branch_monthly_reports (branch_id, report_year desc, report_month desc);

create index if not exists idx_branch_monthly_report_entries_report_id
  on public.branch_monthly_report_entries (report_id, row_order asc);

create index if not exists idx_branch_monthly_report_entries_member_id
  on public.branch_monthly_report_entries (member_id, created_at desc);

create unique index if not exists idx_branch_monthly_report_entries_report_member_unique
  on public.branch_monthly_report_entries (report_id, member_id)
  where member_id is not null;

drop trigger if exists set_branch_monthly_reports_updated_at on public.branch_monthly_reports;
create trigger set_branch_monthly_reports_updated_at
  before update on public.branch_monthly_reports
  for each row execute function public.set_updated_at();

drop trigger if exists set_branch_monthly_report_entries_updated_at on public.branch_monthly_report_entries;
create trigger set_branch_monthly_report_entries_updated_at
  before update on public.branch_monthly_report_entries
  for each row execute function public.set_updated_at();

-- 3. RLS & Grants for new tables
alter table public.branch_library_books enable row level security;
alter table public.branch_monthly_reports enable row level security;
alter table public.branch_monthly_report_entries enable row level security;

grant select, insert, update, delete on public.branch_library_books to service_role;
grant select, insert, update, delete on public.branch_monthly_reports to service_role;
grant select, insert, update, delete on public.branch_monthly_report_entries to service_role;

grant select on public.branch_library_books to authenticated;
grant select on public.branch_monthly_reports to authenticated;
grant select on public.branch_monthly_report_entries to authenticated;
