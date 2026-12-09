-- ========================================================
-- 06. BRANCH LIBRARY CATEGORIES, AUTHORS & BOOKS MODEL
-- ========================================================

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
