-- ========================================================
-- 06. BRANCH LIBRARY CATEGORIES, AUTHORS, BOOKS & ISSUES MODEL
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
