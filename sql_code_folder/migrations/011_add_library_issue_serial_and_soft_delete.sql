-- ========================================================
-- MIGRATION 011: Add Branch-wise Serial Number & Soft Delete to Library Issues
-- ========================================================

-- 1. Add serial_no and soft-delete columns to branch_library_issues
alter table public.branch_library_issues
  add column if not exists serial_no integer,
  add column if not exists is_deleted boolean not null default false,
  add column if not exists deleted_at timestamptz default null,
  add column if not exists deleted_by uuid references public.users(id) on delete set null;

create unique index if not exists idx_branch_library_issues_branch_serial_unique
  on public.branch_library_issues (branch_id, serial_no)
  where serial_no is not null;

create index if not exists idx_branch_library_issues_branch_deleted_created
  on public.branch_library_issues (branch_id, is_deleted, created_at desc);

-- 2. Backfill serial_no for existing issues (oldest created = 1, per branch)
with ranked as (
  select
    i.id,
    coalesce(max_existing.max_serial, 0)
      + row_number() over (
        partition by i.branch_id
        order by i.created_at asc, i.id asc
      ) as next_serial
  from public.branch_library_issues i
  left join (
    select branch_id, max(serial_no) as max_serial
    from public.branch_library_issues
    where serial_no is not null
    group by branch_id
  ) max_existing on max_existing.branch_id = i.branch_id
  where i.serial_no is null
)
update public.branch_library_issues t
   set serial_no = ranked.next_serial
  from ranked
 where t.id = ranked.id;

-- 3. Enforce NOT NULL after backfill & auto-assign permanent branch-scoped serial_no on new inserts
alter table public.branch_library_issues
  alter column serial_no set not null;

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
