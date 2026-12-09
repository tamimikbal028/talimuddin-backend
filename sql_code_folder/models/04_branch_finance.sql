-- ========================================================
-- 04. BRANCH FINANCE (CATEGORIES, ENTRIES & PAYMENTS)
-- ========================================================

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

-- Auto-seed 5 permanent locked Library finance categories per branch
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
