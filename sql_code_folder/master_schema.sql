-- ========================================================
-- TALIMUDDIN / BIDDA — MASTER DATABASE SCHEMA (COMBINED)
-- Fresh Database Setup: Run this once on a new database.
-- For existing databases, use files inside ./migrations/
-- ========================================================

-- 1. Extensions, Enums & Utility Function
create extension if not exists pg_trgm;
create extension if not exists pgcrypto;

do $$
begin
  if not exists (select 1 from pg_type where typname = 'account_status') then
    create type public.account_status as enum ('ACTIVE', 'DELETED');
  end if;

  if not exists (select 1 from pg_type where typname = 'user_type') then
    create type public.user_type as enum ('ADMIN', 'USER');
  end if;

  if not exists (select 1 from pg_type where typname = 'branch_type') then
    create type public.branch_type as enum ('MAIN', 'SUB');
  end if;

  if not exists (select 1 from pg_type where typname = 'finance_type') then
    create type public.finance_type as enum ('INCOME', 'EXPENSE');
  end if;
exception when others then null;
end $$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 2. Users Table & Auth Trigger
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null unique,
  password_changed_at timestamptz,
  user_name text not null unique check (user_name ~* '^[a-z0-9_.]+$'),
  avatar text default null,
  user_type public.user_type not null default 'USER',
  account_status public.account_status not null default 'ACTIVE',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists users_user_name_trgm_idx
  on public.users using gin (user_name gin_trgm_ops);

drop trigger if exists set_users_updated_at on public.users;
create trigger set_users_updated_at
  before update on public.users
  for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  base_username text;
  final_username text;
begin
  base_username := lower(split_part(new.email, '@', 1));
  base_username := regexp_replace(base_username, '[^a-z0-9]', '', 'g');
  final_username := base_username;

  while exists (select 1 from public.users where user_name = final_username) loop
    final_username := base_username || floor(random() * 10000)::text;
  end loop;

  insert into public.users (id, full_name, email, user_name, user_type)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', 'New User'),
    new.email,
    final_username,
    coalesce((new.raw_user_meta_data->>'user_type')::public.user_type, 'USER')
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 3. Branches & Branch Memberships
create table if not exists public.branches (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text default null,
  location_name text default null,
  location_url text default null,
  admin_info jsonb default '[]'::jsonb,
  cover_image text default null,
  branch_type public.branch_type not null default 'MAIN',
  parent_branch_id uuid references public.branches(id) on delete set null,
  is_deleted boolean not null default false,
  members_count integer not null default 0 check (members_count >= 0),
  finance_action_code text not null default '1234',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.branch_memberships (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches(id) on delete cascade,
  user_id uuid references public.users(id) on delete cascade,
  serial_no integer,
  name text,
  phone text,
  address text,
  blood_group text,
  email text,
  note text,
  is_admin boolean not null default false,
  is_moderator boolean not null default false,
  allowed_category_ids jsonb default null,
  is_deleted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists branch_memberships_branch_user_unique_idx
  on public.branch_memberships (branch_id, user_id)
  where user_id is not null;

create index if not exists idx_branch_memberships_moderator
  on public.branch_memberships (branch_id, is_moderator)
  where is_moderator = true;

-- 4. Branch Finance (Categories, Entries & Payments)
create table if not exists public.branch_finance_categories (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches(id) on delete cascade,
  name text not null,
  type public.finance_type not null,
  scope text not null default 'MAIN' check (scope in ('MAIN', 'LIBRARY')),
  is_locked boolean not null default false,
  created_at timestamptz not null default now(),
  constraint branch_finance_categories_branch_name_type_scope_unique unique (branch_id, name, type, scope)
);

create table if not exists public.branch_finances (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches(id) on delete cascade,
  type public.finance_type not null,
  scope text not null default 'MAIN' check (scope in ('MAIN', 'LIBRARY')),
  is_system_locked boolean not null default false,
  library_issue_id uuid references public.branch_library_issues(id) on delete set null,
  amount numeric(12, 2) not null check (amount >= 0),
  total_amount numeric(12, 2) not null default 0 check (total_amount >= 0),
  paid_amount numeric(12, 2) not null default 0 check (paid_amount >= 0),
  due_amount numeric(12, 2) not null default 0 check (due_amount >= 0),
  payment_status text not null default 'PAID' check (payment_status in ('PAID', 'PARTIAL', 'DUE')),
  category_id uuid not null references public.branch_finance_categories(id) on delete restrict,
  note text default '',
  date timestamptz not null default now(),
  recorded_by uuid not null references public.users(id) on delete restrict,
  person_name text default '',
  person_phone text default '',
  member_id uuid references public.branch_memberships(id) on delete set null,
  salary_month text check (salary_month is null or salary_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  details jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.branch_finance_payments (
  id uuid primary key default gen_random_uuid(),
  finance_id uuid not null references public.branch_finances(id) on delete cascade,
  branch_id uuid not null references public.branches(id) on delete cascade,
  amount numeric(12, 2) not null check (amount > 0),
  payment_date timestamptz not null default now(),
  note text default '',
  recorded_by uuid not null references public.users(id),
  created_at timestamptz not null default now()
);

create index if not exists branch_finance_categories_branch_id_idx
  on public.branch_finance_categories (branch_id);

create index if not exists idx_branch_finance_categories_branch_scope_type
  on public.branch_finance_categories (branch_id, scope, type);

create index if not exists branch_finances_branch_id_idx
  on public.branch_finances (branch_id);

create index if not exists idx_branch_finances_branch_scope_date
  on public.branch_finances (branch_id, scope, date desc, created_at desc);

create index if not exists branch_finances_date_idx
  on public.branch_finances (date);

create index if not exists idx_branch_finances_member_id
  on public.branch_finances (member_id);

create index if not exists idx_branch_finances_library_issue_id
  on public.branch_finances (library_issue_id)
  where library_issue_id is not null;

create index if not exists idx_branch_finance_payments_finance_id
  on public.branch_finance_payments (finance_id);

create index if not exists idx_branch_finance_payments_branch_id
  on public.branch_finance_payments (branch_id);

create index if not exists idx_branch_finance_payments_date
  on public.branch_finance_payments (payment_date);

create or replace function public.seed_branch_library_finance_categories(p_branch_id uuid)
returns void
language plpgsql
as $$
begin
  insert into public.branch_finance_categories (branch_id, name, type, scope, is_locked)
  values
    (p_branch_id, 'জরিমানা আদায়', 'INCOME'::public.finance_type, 'LIBRARY', true),
    (p_branch_id, 'ডোনেশন', 'INCOME'::public.finance_type, 'LIBRARY', true),
    (p_branch_id, 'বই বিক্রি', 'INCOME'::public.finance_type, 'LIBRARY', true),
    (p_branch_id, 'বই ক্রয়', 'EXPENSE'::public.finance_type, 'LIBRARY', true),
    (p_branch_id, 'জরিমানা ফেরত', 'EXPENSE'::public.finance_type, 'LIBRARY', true)
  on conflict on constraint branch_finance_categories_branch_name_type_scope_unique
  do update set is_locked = true;
end;
$$;

create or replace function public.handle_new_branch_library_finance_categories()
returns trigger
language plpgsql
as $$
begin
  perform public.seed_branch_library_finance_categories(new.id);
  return new;
end;
$$;

drop trigger if exists on_branch_created_seed_library_categories on public.branches;
create trigger on_branch_created_seed_library_categories
  after insert on public.branches
  for each row execute function public.handle_new_branch_library_finance_categories();

-- 5. Notices
create table if not exists public.notices (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) > 0),
  content text not null check (char_length(trim(content)) > 0),
  is_pinned boolean not null default false,
  is_active boolean not null default true,
  is_deleted boolean not null default false,
  created_by uuid not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_notices_status_created
  on public.notices (is_active, is_deleted, created_at desc);

create index if not exists idx_notices_pinned
  on public.notices (is_pinned)
  where is_pinned = true and is_active = true and is_deleted = false;

create index if not exists idx_notices_created_by
  on public.notices (created_by);

drop trigger if exists set_notices_updated_at on public.notices;
create trigger set_notices_updated_at
  before update on public.notices
  for each row execute function public.set_updated_at();

-- 6. Branch Library Categories, Authors & Books
create table if not exists public.branch_library_categories (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches(id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  created_by uuid not null references public.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists branch_library_categories_branch_name_unique_idx
  on public.branch_library_categories (branch_id, lower(trim(name)));

create index if not exists idx_branch_library_categories_branch_id
  on public.branch_library_categories (branch_id, name asc);

drop trigger if exists set_branch_library_categories_updated_at on public.branch_library_categories;
create trigger set_branch_library_categories_updated_at
  before update on public.branch_library_categories
  for each row execute function public.set_updated_at();

create table if not exists public.branch_library_authors (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches(id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  created_by uuid not null references public.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists branch_library_authors_branch_name_unique_idx
  on public.branch_library_authors (branch_id, lower(trim(name)));

create index if not exists idx_branch_library_authors_branch_id
  on public.branch_library_authors (branch_id, name asc);

drop trigger if exists set_branch_library_authors_updated_at on public.branch_library_authors;
create trigger set_branch_library_authors_updated_at
  before update on public.branch_library_authors
  for each row execute function public.set_updated_at();

create table if not exists public.branch_library_books (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches(id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  book_code text not null default '',
  shelf_location text not null default '',
  price numeric(10, 2) not null default 0 check (price >= 0),
  total_copies integer not null default 1 check (total_copies >= 0),
  available_copies integer not null default 1 check (available_copies >= 0 and available_copies <= total_copies),
  lost_copies integer not null default 0 check (lost_copies >= 0 and lost_copies <= total_copies),
  author_id uuid references public.branch_library_authors(id) on delete set null,
  author text not null default '',
  category_id uuid references public.branch_library_categories(id) on delete set null,
  category text not null default '',
  description text not null default '',
  is_active boolean not null default true,
  created_by uuid not null references public.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists branch_library_books_branch_title_unique_idx
  on public.branch_library_books (branch_id, lower(trim(title)));

create unique index if not exists branch_library_books_branch_code_unique_idx
  on public.branch_library_books (branch_id, lower(trim(book_code)))
  where trim(book_code) <> '';

create index if not exists idx_branch_library_books_branch_id
  on public.branch_library_books (branch_id, created_at desc);

create index if not exists idx_branch_library_books_category_id
  on public.branch_library_books (category_id);

create index if not exists idx_branch_library_books_author_id
  on public.branch_library_books (author_id);

drop trigger if exists set_branch_library_books_updated_at on public.branch_library_books;
create trigger set_branch_library_books_updated_at
  before update on public.branch_library_books
  for each row execute function public.set_updated_at();

create table if not exists public.branch_library_issues (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches(id) on delete cascade,
  serial_no integer not null,
  book_id uuid not null references public.branch_library_books(id) on delete cascade,
  member_id uuid references public.branch_memberships(id) on delete set null,
  borrower_name text not null default '',
  borrower_phone text not null default '',
  copies_count integer not null default 1 check (copies_count >= 1),
  issue_date date not null default current_date,
  due_date date not null,
  returned_at timestamptz default null,
  lost_at timestamptz default null,
  status text not null default 'ISSUED' check (status in ('ISSUED', 'RETURNED', 'LOST')),
  fine_amount numeric(10, 2) not null default 0 check (fine_amount >= 0),
  fine_status text not null default 'NONE' check (fine_status in ('NONE', 'UNPAID', 'PAID', 'WAIVED', 'REFUNDED')),
  fine_paid_at timestamptz default null,
  notes text not null default '',
  issued_by uuid references public.users(id) on delete set null,
  returned_by uuid references public.users(id) on delete set null,
  is_deleted boolean not null default false,
  deleted_at timestamptz default null,
  deleted_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_branch_library_issues_branch_serial_unique
  on public.branch_library_issues (branch_id, serial_no)
  where serial_no is not null;

create index if not exists idx_branch_library_issues_branch_deleted_created
  on public.branch_library_issues (branch_id, is_deleted, created_at desc);

create index if not exists idx_branch_library_issues_branch_status_due
  on public.branch_library_issues (branch_id, status, due_date asc);

create index if not exists idx_branch_library_issues_branch_book
  on public.branch_library_issues (branch_id, book_id, status);

create index if not exists idx_branch_library_issues_branch_member
  on public.branch_library_issues (branch_id, member_id, created_at desc);

drop trigger if exists set_branch_library_issues_updated_at on public.branch_library_issues;
create trigger set_branch_library_issues_updated_at
  before update on public.branch_library_issues
  for each row execute function public.set_updated_at();

create or replace function public.assign_branch_library_issue_serial_no()
returns trigger
language plpgsql
as $$
begin
  if new.serial_no is null then
    perform pg_advisory_xact_lock(hashtext('branch_library_issues:' || new.branch_id::text));
    select coalesce(max(serial_no), 0) + 1
      into new.serial_no
      from public.branch_library_issues
     where branch_id = new.branch_id;
  end if;
  return new;
end;
$$;

drop trigger if exists set_branch_library_issue_serial_no on public.branch_library_issues;
create trigger set_branch_library_issue_serial_no
  before insert on public.branch_library_issues
  for each row execute function public.assign_branch_library_issue_serial_no();

-- 7. Branch Student Monthly Reports & Branch-wise Levels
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

-- 8. Row Level Security (RLS) & Grants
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
