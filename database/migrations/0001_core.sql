-- Gram Saathi schema v2 — core normalized model. Forward-only. All timestamps timestamptz.
create schema if not exists private;

create function private.set_updated_at() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text check (full_name is null or char_length(full_name) <= 200),
  preferred_language text not null default 'hi' check (preferred_language ~ '^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$'),
  village text check (village is null or char_length(village) <= 200),
  district text check (district is null or char_length(district) <= 200),
  state_code text check (state_code is null or state_code ~ '^[A-Z]{2}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.cases (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  status text not null default 'draft' check (status in ('draft','active','paused','closed','archived')),
  primary_language text not null default 'hi' check (primary_language ~ '^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$'),
  jurisdiction_state text not null check (jurisdiction_state ~ '^[A-Z]{2}$'),
  applicant_name text not null default '' check (char_length(applicant_name) <= 200),
  applicant_id_name text not null default '' check (char_length(applicant_id_name) <= 200),
  applicant_relation text not null default '' check (char_length(applicant_relation) <= 100),
  applicant_phone text not null default '' check (char_length(applicant_phone) <= 30),
  owner_deceased boolean not null default false,
  deceased_name text not null default '' check (char_length(deceased_name) <= 200),
  death_date date,
  version integer not null default 1,           -- optimistic concurrency
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index cases_owner_idx on public.cases(owner_id);

create table public.case_members (
  case_id uuid not null references public.cases(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('owner','member','advisor')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (case_id, user_id)
);
create index case_members_user_idx on public.case_members(user_id) where is_active;

create table public.land_records (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null unique references public.cases(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- One row per field with provenance, mirroring the UI's Field {value, source, confidence}.
create table public.land_record_fields (
  land_record_id uuid not null references public.land_records(id) on delete cascade,
  key text not null check (key in ('village','tehsil','district','year','khewat','khatauni','khasra','area','unit','owner','share','landUse','remarks')),
  value text not null check (char_length(value) <= 1000),
  source text not null check (source in ('self','extracted','confirmed')),
  confidence numeric(4,3) check (confidence is null or (confidence >= 0 and confidence <= 1)),
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (land_record_id, key)
);

create table public.family_members (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  parent_id uuid references public.family_members(id) on delete set null,
  name text not null check (char_length(name) between 1 and 200),
  relation text not null check (char_length(relation) <= 100),
  alive boolean not null default true,
  away boolean not null default false,
  doc_status text not null default 'missing' check (doc_status in ('missing','have','verified')),
  claimant boolean not null default false,
  phone text not null default '' check (char_length(phone) <= 30),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index family_members_case_idx on public.family_members(case_id);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  uploaded_by uuid not null references public.profiles(id),
  title text not null check (char_length(title) between 1 and 300),
  kind text not null default 'other' check (kind in ('record_of_rights','mutation','sale_deed','death_certificate','legal_heir','identity','income_certificate','encumbrance','construction_estimate','other')),
  storage_key text not null unique check (storage_key ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}$'),
  mime_type text not null check (mime_type in ('application/pdf','image/jpeg','image/png','image/webp')),
  byte_size bigint not null check (byte_size > 0 and byte_size <= 10485760),
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  status text not null default 'uploaded' check (status in ('uploaded','processing','extracted','failed','confirmed','archived')),
  synthetic boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index documents_case_idx on public.documents(case_id);

create table public.document_extractions (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents(id) on delete cascade,
  case_id uuid not null references public.cases(id) on delete cascade,
  status text not null check (status in ('processing','completed','failed')),
  provider text, model text,
  summary text check (summary is null or char_length(summary) <= 4000),
  error_code text,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);
create table public.extraction_fields (
  extraction_id uuid not null references public.document_extractions(id) on delete cascade,
  kind text not null check (kind in ('record','fact')),
  key text not null check (char_length(key) between 1 and 100),
  value text not null check (char_length(value) <= 1000),
  confidence numeric(4,3) check (confidence is null or (confidence >= 0 and confidence <= 1)),
  state text not null default 'proposed' check (state in ('proposed','confirmed','rejected')),
  primary key (extraction_id, kind, key)
);

-- Module inputs without a relational shape yet (housing, pmay, schemeProfile, money, value, consents, checks).
create table public.case_inputs (
  case_id uuid not null references public.cases(id) on delete cascade,
  module text not null check (module in ('housing','pmay','scheme_profile','money','value','consents','checks')),
  schema_version integer not null default 1,
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) <= 65536),
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  primary key (case_id, module)
);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text check (title is null or char_length(title) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index conversations_case_idx on public.conversations(case_id);
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null check (char_length(content) between 1 and 20000),
  degraded boolean not null default false,
  provider text, model text,
  created_at timestamptz not null default now()
);
create index messages_conv_idx on public.messages(conversation_id, created_at);

create table public.ai_usage (
  id bigserial primary key,
  user_id uuid references public.profiles(id) on delete set null,
  case_id uuid references public.cases(id) on delete set null,
  kind text not null check (kind in ('chat','scan')),
  provider text, model text,
  input_tokens integer, output_tokens integer, latency_ms integer,
  status text not null check (status in ('ok','degraded','error','blocked')),
  created_at timestamptz not null default now()
);
create index ai_usage_user_day_idx on public.ai_usage(user_id, created_at);

create table public.consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  purpose text not null check (purpose in ('ai_processing')),
  notice_version text not null check (char_length(notice_version) <= 40),
  granted boolean not null,
  created_at timestamptz not null default now()
);
create index consents_user_idx on public.consents(user_id, purpose, created_at desc);

create table public.audit_log (
  id bigserial primary key,
  at timestamptz not null default now(),
  actor_id uuid,
  case_id uuid,
  action text not null check (char_length(action) <= 100),
  details jsonb not null default '{}'::jsonb check (pg_column_size(details) <= 8192)
);
create table public.rate_limits (
  bucket text not null,
  key text not null,
  window_start timestamptz not null,
  hits integer not null default 0,
  primary key (bucket, key, window_start)
);

-- updated_at triggers
do $$ declare t text; begin
  foreach t in array array['profiles','cases','land_records','family_members','documents','conversations'] loop
    execute format('create trigger %I_set_updated_at before update on public.%I for each row execute function private.set_updated_at()', t, t);
  end loop;
end $$;

-- Profile for every new auth user; owner membership for every new case.
create function private.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, left(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'), 200))
  on conflict (id) do update set email = excluded.email;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function private.handle_new_user();

create function private.add_case_owner_member() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.case_members (case_id, user_id, role, is_active) values (new.id, new.owner_id, 'owner', true)
  on conflict (case_id, user_id) do update set role = 'owner', is_active = true;
  insert into public.land_records (case_id) values (new.id) on conflict do nothing;
  return new;
end $$;
create trigger cases_add_owner after insert on public.cases for each row execute function private.add_case_owner_member();
