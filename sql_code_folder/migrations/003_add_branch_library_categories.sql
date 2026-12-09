-- ========================================================
-- MIGRATION 003: Add Branch Library Categories & Link Books
-- ========================================================

-- 1. Create branch_library_categories table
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

-- 2. Add category_id to branch_library_books
alter table public.branch_library_books
  add column if not exists category_id uuid references public.branch_library_categories(id) on delete set null;

create index if not exists idx_branch_library_books_category_id
  on public.branch_library_books (category_id);

-- 3. Backfill existing book categories into branch_library_categories & link category_id
insert into public.branch_library_categories (branch_id, name, created_by)
select distinct on (b.branch_id, lower(trim(b.category)))
  b.branch_id,
  trim(b.category) as name,
  b.created_by
from public.branch_library_books b
where trim(b.category) <> ''
on conflict do nothing;

update public.branch_library_books b
set category_id = c.id
from public.branch_library_categories c
where b.branch_id = c.branch_id
  and lower(trim(b.category)) = lower(trim(c.name))
  and b.category_id is null;

-- 4. RLS & Grants
alter table public.branch_library_categories enable row level security;
grant select, insert, update, delete on public.branch_library_categories to service_role;
grant select on public.branch_library_categories to authenticated;
