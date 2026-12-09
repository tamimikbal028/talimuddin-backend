-- ========================================================
-- 07. BRANCH STUDENT MONTHLY REPORTS & LEVEL MODELS
-- ========================================================

create table if not exists public.branch_qaida_quran_levels (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches(id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists branch_qaida_quran_levels_branch_name_unique_idx
  on public.branch_qaida_quran_levels (branch_id, lower(trim(name)));

create index if not exists idx_branch_qaida_quran_levels_branch_id
  on public.branch_qaida_quran_levels (branch_id, name asc);

drop trigger if exists set_branch_qaida_quran_levels_updated_at on public.branch_qaida_quran_levels;
create trigger set_branch_qaida_quran_levels_updated_at
  before update on public.branch_qaida_quran_levels
  for each row execute function public.set_updated_at();

create table if not exists public.branch_dua_levels (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches(id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists branch_dua_levels_branch_name_unique_idx
  on public.branch_dua_levels (branch_id, lower(trim(name)));

create index if not exists idx_branch_dua_levels_branch_id
  on public.branch_dua_levels (branch_id, name asc);

drop trigger if exists set_branch_dua_levels_updated_at on public.branch_dua_levels;
create trigger set_branch_dua_levels_updated_at
  before update on public.branch_dua_levels
  for each row execute function public.set_updated_at();

create table if not exists public.branch_student_reports (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches(id) on delete cascade,
  member_id uuid not null references public.branch_memberships(id) on delete cascade,
  report_year integer not null check (report_year >= 2000 and report_year <= 2100),
  report_month integer not null check (report_month >= 1 and report_month <= 12),
  attendance text not null default '',
  qaida_quran_level_id uuid references public.branch_qaida_quran_levels(id) on delete set null,
  qaida_quran text not null default '',
  surah_memorized text not null default '',
  dua_level_id uuid references public.branch_dua_levels(id) on delete set null,
  dua text not null default '',
  book_id uuid references public.branch_library_books(id) on delete set null,
  book_ids jsonb not null default '[]'::jsonb,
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

create index if not exists idx_branch_student_reports_qaida_quran_level_id
  on public.branch_student_reports (qaida_quran_level_id);

create index if not exists idx_branch_student_reports_dua_level_id
  on public.branch_student_reports (dua_level_id);

drop trigger if exists set_branch_student_reports_updated_at on public.branch_student_reports;
create trigger set_branch_student_reports_updated_at
  before update on public.branch_student_reports
  for each row execute function public.set_updated_at();
