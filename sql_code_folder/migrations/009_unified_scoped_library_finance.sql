-- ========================================================
-- MIGRATION 009: Unified Scoped Branch & Library Finance
-- ========================================================
-- Adds scope ('MAIN' | 'LIBRARY') and system-lock support to
-- branch_finance_categories and branch_finances, auto-seeds
-- 3 permanent locked LIBRARY categories for all existing and
-- future branches, safely migrates any rows from
-- public.branch_library_finances, and drops that temporary table.

-- 1. Add scope & is_locked to branch_finance_categories
alter table public.branch_finance_categories
  add column if not exists scope text not null default 'MAIN'
  check (scope in ('MAIN', 'LIBRARY'));

alter table public.branch_finance_categories
  add column if not exists is_locked boolean not null default false;

alter table public.branch_finance_categories
  drop constraint if exists branch_finance_categories_branch_name_type_unique;

alter table public.branch_finance_categories
  drop constraint if exists branch_finance_categories_branch_name_type_scope_unique;

alter table public.branch_finance_categories
  add constraint branch_finance_categories_branch_name_type_scope_unique
  unique (branch_id, name, type, scope);

create index if not exists idx_branch_finance_categories_branch_scope_type
  on public.branch_finance_categories (branch_id, scope, type);

-- 2. Add scope, is_system_locked & library_issue_id to branch_finances
alter table public.branch_finances
  add column if not exists scope text not null default 'MAIN'
  check (scope in ('MAIN', 'LIBRARY'));

alter table public.branch_finances
  add column if not exists is_system_locked boolean not null default false;

alter table public.branch_finances
  add column if not exists library_issue_id uuid references public.branch_library_issues(id) on delete set null;

create index if not exists idx_branch_finances_branch_scope_date
  on public.branch_finances (branch_id, scope, date desc, created_at desc);

create index if not exists idx_branch_finances_library_issue_id
  on public.branch_finances (library_issue_id)
  where library_issue_id is not null;

-- 3. Helper function + trigger to auto-create the 3 locked LIBRARY categories
create or replace function public.seed_branch_library_finance_categories(p_branch_id uuid)
returns void
language plpgsql
as $$
begin
  insert into public.branch_finance_categories (branch_id, name, type, scope, is_locked)
  values
    (p_branch_id, 'জরিমানা আদায়', 'INCOME'::public.finance_type, 'LIBRARY', true),
    (p_branch_id, 'ডোনেশন', 'INCOME'::public.finance_type, 'LIBRARY', true),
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

-- 4. Seed the 3 locked LIBRARY categories for every existing branch
select public.seed_branch_library_finance_categories(id)
from public.branches;

-- 5. Migrate any existing branch_library_finances rows into branch_finances (scope = 'LIBRARY')
do $$
begin
  if to_regclass('public.branch_library_finances') is not null then
    execute $sql$
      insert into public.branch_finance_categories (branch_id, name, type, scope, is_locked)
      select distinct
        lf.branch_id,
        case lf.category
          when 'BOOK_PURCHASE' then 'বই ক্রয়'
          when 'OTHER_INCOME' then 'অন্যান্য আয়'
          when 'OTHER_EXPENSE' then 'অন্যান্য ব্যয়'
          else 'অন্যান্য আয়'
        end,
        lf.type::public.finance_type,
        'LIBRARY',
        false
      from public.branch_library_finances lf
      where lf.category in ('BOOK_PURCHASE', 'OTHER_INCOME', 'OTHER_EXPENSE')
      on conflict on constraint branch_finance_categories_branch_name_type_scope_unique
      do nothing
    $sql$;

    execute $sql$
      insert into public.branch_finances (
        id,
        branch_id,
        type,
        scope,
        is_system_locked,
        library_issue_id,
        amount,
        total_amount,
        paid_amount,
        due_amount,
        payment_status,
        category_id,
        note,
        date,
        recorded_by,
        person_name,
        person_phone,
        member_id,
        details,
        created_at,
        updated_at
      )
      select
        lf.id,
        lf.branch_id,
        lf.type::public.finance_type,
        'LIBRARY',
        lf.is_auto,
        lf.issue_id,
        lf.amount,
        lf.amount,
        lf.amount,
        0,
        'PAID',
        cat.id,
        coalesce(lf.note, ''),
        (lf.transaction_date::timestamp at time zone 'UTC'),
        coalesce(lf.recorded_by, (select id from public.users order by created_at asc limit 1)),
        coalesce(lf.person_name, ''),
        coalesce(lf.person_phone, ''),
        lf.member_id,
        '[]'::jsonb,
        lf.created_at,
        lf.updated_at
      from public.branch_library_finances lf
      join public.branch_finance_categories cat
        on cat.branch_id = lf.branch_id
       and cat.scope = 'LIBRARY'
       and cat.type = lf.type::public.finance_type
       and cat.name = case lf.category
         when 'FINE_INCOME' then 'জরিমানা আদায়'
         when 'DONATION' then 'ডোনেশন'
         when 'FINE_REFUND' then 'জরিমানা ফেরত'
         when 'BOOK_PURCHASE' then 'বই ক্রয়'
         when 'OTHER_INCOME' then 'অন্যান্য আয়'
         when 'OTHER_EXPENSE' then 'অন্যান্য ব্যয়'
         else 'অন্যান্য আয়'
       end
      where coalesce(lf.recorded_by, (select id from public.users order by created_at asc limit 1)) is not null
      on conflict (id) do nothing
    $sql$;
  end if;
end $$;

-- 6. Drop the temporary branch_library_finances table (cascades its triggers/indexes)
drop table if exists public.branch_library_finances cascade;
