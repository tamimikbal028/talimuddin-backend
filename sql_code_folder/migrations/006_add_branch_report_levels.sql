-- ========================================================
-- MIGRATION 006: Add Branch-Wise Kaida/Quran & Dua Levels
-- ========================================================

-- 1. Create branch_qaida_quran_levels table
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

-- 2. Create branch_dua_levels table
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

-- 3. Add FK columns to branch_student_reports & clear legacy unlinked entries
alter table public.branch_student_reports
  add column if not exists qaida_quran_level_id uuid references public.branch_qaida_quran_levels(id) on delete set null,
  add column if not exists dua_level_id uuid references public.branch_dua_levels(id) on delete set null;

create index if not exists idx_branch_student_reports_qaida_quran_level_id
  on public.branch_student_reports (qaida_quran_level_id);

create index if not exists idx_branch_student_reports_dua_level_id
  on public.branch_student_reports (dua_level_id);

delete from public.branch_student_reports
where qaida_quran_level_id is null
  and dua_level_id is null;

-- 4. Seed 7 distinct Kaida/Quran levels & 7 distinct Dua levels per active branch
with active_branches as (
  select
    id as branch_id,
    ((row_number() over (order by created_at asc, id asc) - 1) % 3) as variant_idx
  from public.branches
  where is_deleted = false
),
qaida_templates (variant_idx, name) as (
  values
    (0, 'লেভেল ১ (হুরুফ পরিচিতি)'),
    (0, 'লেভেল ২ (হুরুফ সংযোগ ও হরকত)'),
    (0, 'লেভেল ৩ (তানভীন ও মাদ্দ)'),
    (0, 'লেভেল ৪ (সুকূন ও তাশদীদ)'),
    (0, 'লেভেল ৫ (কায়দা সমাপ্তি ও নাযেরা শুরু)'),
    (0, 'লেভেল ৬ (নাযেরা — আম্মাপারা / ১-১৫ পারা)'),
    (0, 'লেভেল ৭ (সম্পূর্ণ কুরআন নাযেরা ও তাজবীদ)'),
    (1, 'ধাপ ১: আরবি বর্ণমালা ও মাখরাজ'),
    (1, 'ধাপ ২: মুরাক্কাব ও হরকত অনুশীলন'),
    (1, 'ধাপ ৩: তানভীন, জযম ও তাশদীদ'),
    (1, 'ধাপ ৪: মাদ্দ ও গুন্নাহর নিয়ম'),
    (1, 'ধাপ ৫: আম্মাপারা প্রথমার্ধ (নাযেরা)'),
    (1, 'ধাপ ৬: আম্মাপারা ও সূরা ইয়াসীন/মুলক নাযেরা'),
    (1, 'ধাপ ৭: পূর্ণ কুরআন তাজবীদসহ তিলাওয়াত'),
    (2, 'স্তর ১: নূরানী কায়দা (প্রাথমিক হরফ)'),
    (2, 'স্তর ২: নূরানী কায়দা (যের-যবর-পেশ)'),
    (2, 'স্তর ৩: নূরানী কায়দা (সুকূন ও তাশদীদ)'),
    (2, 'স্তর ৪: কায়দা পুনরাবৃত্তি ও বানান পরীক্ষা'),
    (2, 'স্তর ৫: প্রথম পারা ও সহজ সূরা নাযেরা'),
    (2, 'স্তর ৬: ১ম থেকে ১৫তম পারা নাযেরা'),
    (2, 'স্তর ৭: ১৬তম থেকে ৩০তম পারা খতম ও মশক')
)
insert into public.branch_qaida_quran_levels (branch_id, name)
select b.branch_id, q.name
from active_branches b
join qaida_templates q on q.variant_idx = b.variant_idx
on conflict do nothing;

with active_branches as (
  select
    id as branch_id,
    ((row_number() over (order by created_at asc, id asc) - 1) % 3) as variant_idx
  from public.branches
  where is_deleted = false
),
dua_templates (variant_idx, name) as (
  values
    (0, 'লেভেল ১ (দৈনন্দিন প্রাথমিক দুআ)'),
    (0, 'লেভেল ২ (ঘুম ও জাগরণের দুআ)'),
    (0, 'লেভেল ৩ (ওযু ও মসজিদের দুআ)'),
    (0, 'লেভেল ৪ (খাবার ও পানীয়ের দুআ)'),
    (0, 'লেভেল ৫ (নামাযের মাসনূন দুআ)'),
    (0, 'লেভেল ৬ (সফর ও বিপদের দুআ)'),
    (0, 'লেভেল ৭ (সকাল-সন্ধ্যার মাসনূন যিকর ও দুআ)'),
    (1, 'ধাপ ১: কালিমা ও ইসলামের মূল দুআ'),
    (1, 'ধাপ ২: পবিত্রতা ও ইস্তিঞ্জার দুআ'),
    (1, 'ধাপ ৩: আযান ও নামাযের পরবর্তী যিকর'),
    (1, 'ধাপ ৪: খাওয়া-দাওয়া ও মেহমানদারির দুআ'),
    (1, 'ধাপ ৫: ঘরে প্রবেশ ও বের হওয়ার দুআ'),
    (1, 'ধাপ ৬: রোগী দেখা ও শোকের দুআ'),
    (1, 'ধাপ ৭: কুনূত ও সায়্যিদুল ইস্তিগফার'),
    (2, 'স্তর ১: পাঁচ কালিমা ও তাআওউয-তাসমিয়া'),
    (2, 'স্তর ২: ঘুম, ওযু ও গোসলের মাসনূন দুআ'),
    (2, 'স্তর ৩: মসজিদ ও সালামের আদব-দুআ'),
    (2, 'স্তর ৪: মাতা-পিতা ও ইলম বৃদ্ধির দুআ'),
    (2, 'স্তর ৫: সানা, তাশাহহুদ ও দরূদ শরীফ'),
    (2, 'স্তর ৬: দুআয়ে মাসূরা ও জানাজার দুআ'),
    (2, 'স্তর ৭: রাব্বানা ও কুরআনিক দুআসমূহ')
)
insert into public.branch_dua_levels (branch_id, name)
select b.branch_id, d.name
from active_branches b
join dua_templates d on d.variant_idx = b.variant_idx
on conflict do nothing;

-- 5. RLS & Grants
alter table public.branch_qaida_quran_levels enable row level security;
alter table public.branch_dua_levels enable row level security;

grant select, insert, update, delete on public.branch_qaida_quran_levels to service_role;
grant select, insert, update, delete on public.branch_dua_levels to service_role;

grant select on public.branch_qaida_quran_levels to authenticated;
grant select on public.branch_dua_levels to authenticated;
