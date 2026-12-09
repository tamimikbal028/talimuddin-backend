-- ========================================================
-- 03. BRANCHES & BRANCH MEMBERSHIPS (STUDENTS / STAFF)
-- ========================================================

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
