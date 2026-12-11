-- Saathi Mitra (helper mode): a trained helper (CSC operator, SHG member, volunteer) runs cases for several families.
-- 1) A profile flag so the app can show the helper's family list.
-- 2) family_consents: the family's own consent for the helper to hold their papers and have them read by AI.
--    It is recorded by the helper on the family's behalf (name, relation, how it was given). It can be withdrawn,
--    never edited or deleted, so the history of consent stays intact. Rows go when the case is deleted.
alter table public.profiles add column if not exists helper_mode boolean not null default false;
alter table public.profiles add column if not exists helper_org text not null default '' check (char_length(helper_org) <= 120);

create table if not exists public.family_consents (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  recorded_by uuid not null references public.profiles(id) on delete cascade,
  given_by_name text not null check (char_length(given_by_name) between 1 and 200),
  given_by_relation text not null default '' check (char_length(given_by_relation) <= 100),
  method text not null check (method in ('spoken','signed','thumbprint')),
  language text not null default 'hi' check (language ~ '^[a-z]{2,3}$'),
  notice_version text not null check (char_length(notice_version) between 1 and 40),
  created_at timestamptz not null default now(),
  withdrawn_at timestamptz
);
create index if not exists family_consents_case_idx on public.family_consents(case_id, created_at desc);
alter table public.family_consents enable row level security;
create policy family_consents_select on public.family_consents for select to authenticated using (private.is_case_member(case_id));
create policy family_consents_insert on public.family_consents for insert to authenticated with check (private.is_case_owner(case_id) and recorded_by = (select auth.uid()) and withdrawn_at is null);
create policy family_consents_update on public.family_consents for update to authenticated using (private.is_case_owner(case_id)) with check (private.is_case_owner(case_id));
grant select, insert on public.family_consents to authenticated;
-- Only the withdrawal time can change; who consented, and how, can never be rewritten.
grant update (withdrawn_at) on public.family_consents to authenticated;
