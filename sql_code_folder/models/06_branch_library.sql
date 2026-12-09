-- ========================================================
-- 06. BRANCH LIBRARY BOOKS MODEL
-- ========================================================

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
