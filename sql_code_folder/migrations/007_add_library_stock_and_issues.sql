-- ========================================================
-- MIGRATION 007: Add Library Book Stock, Code, Location, Price & Issues
-- ========================================================

-- 1. Add stock, code, shelf location & price columns to branch_library_books
alter table public.branch_library_books
  add column if not exists book_code text not null default '',
  add column if not exists shelf_location text not null default '',
  add column if not exists price numeric(10, 2) not null default 0 check (price >= 0),
  add column if not exists total_copies integer not null default 1 check (total_copies >= 0),
  add column if not exists available_copies integer not null default 1 check (available_copies >= 0 and available_copies <= total_copies),
  add column if not exists lost_copies integer not null default 0 check (lost_copies >= 0 and lost_copies <= total_copies);

create unique index if not exists branch_library_books_branch_code_unique_idx
  on public.branch_library_books (branch_id, lower(trim(book_code)))
  where trim(book_code) <> '';

-- 2. Create branch_library_issues table
create table if not exists public.branch_library_issues (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches(id) on delete cascade,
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
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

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

-- 3. RLS & Grants
alter table public.branch_library_issues enable row level security;
grant select, insert, update, delete on public.branch_library_issues to service_role;
grant select on public.branch_library_issues to authenticated;
