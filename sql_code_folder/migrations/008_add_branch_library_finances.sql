-- ========================================================
-- MIGRATION 008: Add Dedicated Branch Library Finances
-- ========================================================

-- 1. Create branch_library_finances table
create table if not exists public.branch_library_finances (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches(id) on delete cascade,
  type text not null check (type in ('INCOME', 'EXPENSE')),
  category text not null check (
    category in (
      'FINE_INCOME',
      'FINE_REFUND',
      'DONATION',
      'BOOK_PURCHASE',
      'OTHER_INCOME',
      'OTHER_EXPENSE'
    )
  ),
  amount numeric(12, 2) not null check (amount > 0),
  transaction_date date not null default current_date,
  person_name text not null default '',
  person_phone text not null default '',
  note text not null default '',
  issue_id uuid references public.branch_library_issues(id) on delete set null,
  member_id uuid references public.branch_memberships(id) on delete set null,
  is_auto boolean not null default false,
  recorded_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_branch_library_finances_branch_date
  on public.branch_library_finances (branch_id, transaction_date desc, created_at desc);

create index if not exists idx_branch_library_finances_branch_category
  on public.branch_library_finances (branch_id, category);

create index if not exists idx_branch_library_finances_issue_id
  on public.branch_library_finances (issue_id);

drop trigger if exists set_branch_library_finances_updated_at on public.branch_library_finances;
create trigger set_branch_library_finances_updated_at
  before update on public.branch_library_finances
  for each row execute function public.set_updated_at();

-- 2. Backfill existing PAID / REFUNDED library fines idempotently
insert into public.branch_library_finances (
  branch_id,
  type,
  category,
  amount,
  transaction_date,
  person_name,
  person_phone,
  note,
  issue_id,
  member_id,
  is_auto,
  recorded_by
)
select
  i.branch_id,
  'INCOME',
  'FINE_INCOME',
  i.fine_amount,
  coalesce(i.fine_paid_at::date, i.updated_at::date, current_date),
  i.borrower_name,
  i.borrower_phone,
  concat('জরিমানা আদায়: ', coalesce(b.title, 'বই')),
  i.id,
  i.member_id,
  true,
  i.issued_by
from public.branch_library_issues i
left join public.branch_library_books b on b.id = i.book_id
where i.fine_status in ('PAID', 'REFUNDED')
  and i.fine_amount > 0
  and not exists (
    select 1
    from public.branch_library_finances f
    where f.issue_id = i.id and f.category = 'FINE_INCOME'
  );

insert into public.branch_library_finances (
  branch_id,
  type,
  category,
  amount,
  transaction_date,
  person_name,
  person_phone,
  note,
  issue_id,
  member_id,
  is_auto,
  recorded_by
)
select
  i.branch_id,
  'EXPENSE',
  'FINE_REFUND',
  i.fine_amount,
  coalesce(i.returned_at::date, i.updated_at::date, current_date),
  i.borrower_name,
  i.borrower_phone,
  concat('বই ফেরত পাওয়ায় জরিমানা রিফান্ড: ', coalesce(b.title, 'বই')),
  i.id,
  i.member_id,
  true,
  i.returned_by
from public.branch_library_issues i
left join public.branch_library_books b on b.id = i.book_id
where i.fine_status = 'REFUNDED'
  and i.fine_amount > 0
  and not exists (
    select 1
    from public.branch_library_finances f
    where f.issue_id = i.id and f.category = 'FINE_REFUND'
  );

-- 3. RLS & Grants
alter table public.branch_library_finances enable row level security;
grant select, insert, update, delete on public.branch_library_finances to service_role;
grant select on public.branch_library_finances to authenticated;
