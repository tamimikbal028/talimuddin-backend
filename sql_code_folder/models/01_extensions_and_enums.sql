-- ========================================================
-- 01. EXTENSIONS, CUSTOM ENUMS & UTILITY FUNCTIONS
-- ========================================================

create extension if not exists pg_trgm;
create extension if not exists pgcrypto;

do $$
begin
  if not exists (select 1 from pg_type where typname = 'account_status') then
    create type public.account_status as enum ('ACTIVE', 'DELETED');
  end if;

  if not exists (select 1 from pg_type where typname = 'user_type') then
    create type public.user_type as enum ('ADMIN', 'USER');
  end if;

  if not exists (select 1 from pg_type where typname = 'branch_type') then
    create type public.branch_type as enum ('MAIN', 'SUB');
  end if;

  if not exists (select 1 from pg_type where typname = 'finance_type') then
    create type public.finance_type as enum ('INCOME', 'EXPENSE');
  end if;
exception when others then null;
end $$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
