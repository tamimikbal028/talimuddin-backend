-- ========================================================
-- MIGRATION 010: Add Default Locked Book Purchase & Book Sale Library Categories
-- ========================================================

create or replace function public.seed_branch_library_finance_categories(p_branch_id uuid)
returns void
language plpgsql
as $$
begin
  insert into public.branch_finance_categories (branch_id, name, type, scope, is_locked)
  values
    (p_branch_id, 'জরিমানা আদায়', 'INCOME'::public.finance_type, 'LIBRARY', true),
    (p_branch_id, 'ডোনেশন', 'INCOME'::public.finance_type, 'LIBRARY', true),
    (p_branch_id, 'বই বিক্রি', 'INCOME'::public.finance_type, 'LIBRARY', true),
    (p_branch_id, 'বই ক্রয়', 'EXPENSE'::public.finance_type, 'LIBRARY', true),
    (p_branch_id, 'জরিমানা ফেরত', 'EXPENSE'::public.finance_type, 'LIBRARY', true)
  on conflict on constraint branch_finance_categories_branch_name_type_scope_unique
  do update set is_locked = true;
end;
$$;

-- Seed updated locked LIBRARY categories for every existing branch
select public.seed_branch_library_finance_categories(id)
from public.branches;
