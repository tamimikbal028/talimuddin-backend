-- ========================================================
-- BRANCH MONTHLY STUDENT REPORTS (শিক্ষার্থীদের মাসিক রিপোর্ট)
-- One report per month per branch, with student report rows
-- ========================================================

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
  book_reading text not null default '',
  remarks text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Indexes
create index if not exists idx_branch_monthly_reports_branch_id
  on public.branch_monthly_reports (branch_id);

create index if not exists idx_branch_monthly_reports_branch_period
  on public.branch_monthly_reports (branch_id, report_year desc, report_month desc);

create index if not exists idx_branch_monthly_report_entries_report_id
  on public.branch_monthly_report_entries (report_id, row_order asc);

create index if not exists idx_branch_monthly_report_entries_branch_id
  on public.branch_monthly_report_entries (branch_id);

-- Updated_at triggers (reuses public.set_updated_at from master schema)
drop trigger if exists set_branch_monthly_reports_updated_at on public.branch_monthly_reports;
create trigger set_branch_monthly_reports_updated_at
  before update on public.branch_monthly_reports
  for each row execute function public.set_updated_at();

drop trigger if exists set_branch_monthly_report_entries_updated_at on public.branch_monthly_report_entries;
create trigger set_branch_monthly_report_entries_updated_at
  before update on public.branch_monthly_report_entries
  for each row execute function public.set_updated_at();

-- RLS & Grants
alter table public.branch_monthly_reports enable row level security;
alter table public.branch_monthly_report_entries enable row level security;

grant select, insert, update, delete on public.branch_monthly_reports to service_role;
grant select, insert, update, delete on public.branch_monthly_report_entries to service_role;
grant select on public.branch_monthly_reports to authenticated;
grant select on public.branch_monthly_report_entries to authenticated;
