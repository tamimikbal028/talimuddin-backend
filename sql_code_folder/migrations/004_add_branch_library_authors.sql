-- ========================================================
-- MIGRATION 004: Add Branch Library Authors & Link Books
-- ========================================================

-- 1. Create branch_library_authors table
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

-- 2. Add author_id to branch_library_books
alter table public.branch_library_books
  add column if not exists author_id uuid references public.branch_library_authors(id) on delete set null;

create index if not exists idx_branch_library_books_author_id
  on public.branch_library_books (author_id);

-- 3. Backfill existing book authors into branch_library_authors & link author_id
insert into public.branch_library_authors (branch_id, name, created_by)
select distinct on (b.branch_id, lower(trim(b.author)))
  b.branch_id,
  trim(b.author) as name,
  b.created_by
from public.branch_library_books b
where trim(b.author) <> ''
on conflict do nothing;

update public.branch_library_books b
set author_id = a.id
from public.branch_library_authors a
where b.branch_id = a.branch_id
  and lower(trim(b.author)) = lower(trim(a.name))
  and b.author_id is null;

-- 4. RLS & Grants
alter table public.branch_library_authors enable row level security;
grant select, insert, update, delete on public.branch_library_authors to service_role;
grant select on public.branch_library_authors to authenticated;
