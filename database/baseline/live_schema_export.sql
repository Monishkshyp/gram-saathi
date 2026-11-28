-- READ-ONLY schema export of live Supabase project (DDL, policies, functions, triggers only).
-- No row data, no auth.users content, no hashes, no secrets. Generated 2026-11-28 via pg_catalog queries.
-- REFERENCE baseline: not yet verified to replay cleanly. Do not run on production.


-- ===== TABLE (22) =====
-- approvals
CREATE TABLE public.approvals (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL,
  requested_by uuid,
  reviewed_by uuid,
  approval_type text NOT NULL,
  status approval_status NOT NULL DEFAULT 'pending'::approval_status,
  comment text,
  requested_at timestamp with time zone NOT NULL DEFAULT now(),
  decided_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
-- ask_conversations
CREATE TABLE public.ask_conversations (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL,
  user_id uuid NOT NULL,
  title text,
  locale text NOT NULL DEFAULT 'hi'::text,
  model_provider text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
-- ask_messages
CREATE TABLE public.ask_messages (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL,
  created_by uuid,
  role ask_message_role NOT NULL,
  content text NOT NULL,
  citations jsonb NOT NULL DEFAULT '[]'::jsonb,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  input_tokens integer,
  output_tokens integer,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
-- case_activity
CREATE TABLE public.case_activity (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL,
  actor_id uuid,
  activity_type text NOT NULL,
  entity_type text,
  entity_id uuid,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
-- case_members
CREATE TABLE public.case_members (
  case_id uuid NOT NULL,
  user_id uuid NOT NULL,
  role case_member_role NOT NULL DEFAULT 'member'::case_member_role,
  is_active boolean NOT NULL DEFAULT true,
  invited_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
-- case_packets
CREATE TABLE public.case_packets (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL,
  created_by uuid,
  packet_type text NOT NULL DEFAULT 'case_summary'::text,
  status packet_status NOT NULL DEFAULT 'draft'::packet_status,
  storage_bucket text NOT NULL DEFAULT 'case-documents'::text,
  storage_path text,
  manifest jsonb NOT NULL DEFAULT '{}'::jsonb,
  generated_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
-- cases
CREATE TABLE public.cases (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL,
  name text NOT NULL,
  description text,
  status case_status NOT NULL DEFAULT 'draft'::case_status,
  primary_language text NOT NULL DEFAULT 'hi'::text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
-- comparable_sales
CREATE TABLE public.comparable_sales (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL,
  valuation_id uuid NOT NULL,
  sale_date date,
  location text,
  area numeric(14,4),
  area_unit text,
  sale_price numeric(18,2),
  currency text NOT NULL DEFAULT 'INR'::text,
  source text,
  notes text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
-- document_extractions
CREATE TABLE public.document_extractions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL,
  version integer NOT NULL DEFAULT 1,
  status extraction_status NOT NULL DEFAULT 'pending'::extraction_status,
  extracted_text text,
  fields jsonb NOT NULL DEFAULT '{}'::jsonb,
  confidence numeric(5,4),
  extractor text,
  error_message text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
-- documents
CREATE TABLE public.documents (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL,
  uploaded_by uuid,
  title text NOT NULL,
  document_type text NOT NULL DEFAULT 'other'::text,
  storage_bucket text NOT NULL DEFAULT 'case-documents'::text,
  storage_path text NOT NULL,
  mime_type text,
  byte_size bigint,
  sha256 text,
  status document_status NOT NULL DEFAULT 'pending'::document_status,
  is_private boolean NOT NULL DEFAULT true,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
-- family_consents
CREATE TABLE public.family_consents (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL,
  family_member_id uuid NOT NULL,
  consent_type text NOT NULL,
  granted boolean NOT NULL DEFAULT false,
  granted_at timestamp with time zone,
  collected_by uuid,
  notes text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
-- family_members
CREATE TABLE public.family_members (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL,
  created_by uuid,
  full_name text NOT NULL,
  relation_to_applicant text,
  date_of_birth date,
  gender text,
  phone text,
  occupation text,
  is_dependent boolean NOT NULL DEFAULT false,
  notes text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
-- family_relationships
CREATE TABLE public.family_relationships (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL,
  member_id uuid NOT NULL,
  related_member_id uuid NOT NULL,
  relationship_type text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
-- financial_plans
CREATE TABLE public.financial_plans (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL,
  created_by uuid,
  name text NOT NULL,
  status text NOT NULL DEFAULT 'draft'::text,
  target_amount numeric(16,2),
  monthly_income numeric(16,2),
  monthly_expenses numeric(16,2),
  currency text NOT NULL DEFAULT 'INR'::text,
  notes text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
-- financial_transactions
CREATE TABLE public.financial_transactions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  plan_id uuid NOT NULL,
  created_by uuid,
  transaction_type text NOT NULL,
  amount numeric(16,2) NOT NULL,
  category text NOT NULL,
  occurred_on date NOT NULL DEFAULT CURRENT_DATE,
  notes text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
-- issues
CREATE TABLE public.issues (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL,
  created_by uuid,
  assigned_to uuid,
  title text NOT NULL,
  description text,
  status issue_status NOT NULL DEFAULT 'open'::issue_status,
  priority issue_priority NOT NULL DEFAULT 'medium'::issue_priority,
  source text,
  resolution text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
-- land_records
CREATE TABLE public.land_records (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL,
  created_by uuid,
  survey_number text,
  khata_number text,
  khasra_number text,
  village text,
  tehsil text,
  district text,
  state text,
  area numeric(14,4),
  area_unit text,
  ownership_status text NOT NULL DEFAULT 'unknown'::text,
  raw_data jsonb NOT NULL DEFAULT '{}'::jsonb,
  notes text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
-- pmay_assessments
CREATE TABLE public.pmay_assessments (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL,
  scheme text NOT NULL DEFAULT 'pmay_g'::text,
  household_size integer,
  kutcha_house boolean,
  land_owned boolean,
  eligibility_status text NOT NULL DEFAULT 'unknown'::text,
  assessment_data jsonb NOT NULL DEFAULT '{}'::jsonb,
  assessed_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
-- profiles
CREATE TABLE public.profiles (
  id uuid NOT NULL,
  email text,
  full_name text,
  avatar_path text,
  preferred_language text NOT NULL DEFAULT 'hi'::text,
  phone text,
  village text,
  district text,
  state text,
  onboarding_status text NOT NULL DEFAULT 'not_started'::text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
-- roadmap_steps
CREATE TABLE public.roadmap_steps (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL,
  step_key text NOT NULL,
  title text NOT NULL,
  description text,
  step_order integer NOT NULL DEFAULT 0,
  status roadmap_status NOT NULL DEFAULT 'not_started'::roadmap_status,
  due_date date,
  completed_at timestamp with time zone,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
-- user_settings
CREATE TABLE public.user_settings (
  user_id uuid NOT NULL,
  notifications_enabled boolean NOT NULL DEFAULT true,
  autosave_enabled boolean NOT NULL DEFAULT true,
  preferred_theme text NOT NULL DEFAULT 'system'::text,
  timezone text NOT NULL DEFAULT 'Asia/Kolkata'::text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
-- valuations
CREATE TABLE public.valuations (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL,
  land_record_id uuid,
  created_by uuid,
  estimated_value numeric(18,2),
  currency text NOT NULL DEFAULT 'INR'::text,
  valuation_date date,
  method text,
  notes text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- ===== CONSTRAINT (138) =====
ALTER TABLE approvals ADD CONSTRAINT approvals_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE approvals ADD CONSTRAINT approvals_pkey PRIMARY KEY (id);
ALTER TABLE approvals ADD CONSTRAINT approvals_approval_type_check CHECK (((char_length(btrim(approval_type)) >= 1) AND (char_length(btrim(approval_type)) <= 100)));
ALTER TABLE approvals ADD CONSTRAINT approvals_case_id_fkey FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE CASCADE;
ALTER TABLE approvals ADD CONSTRAINT approvals_requested_by_fkey FOREIGN KEY (requested_by) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE ask_conversations ADD CONSTRAINT ask_conversations_case_id_fkey FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE CASCADE;
ALTER TABLE ask_conversations ADD CONSTRAINT ask_conversations_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE ask_conversations ADD CONSTRAINT ask_conversations_pkey PRIMARY KEY (id);
ALTER TABLE ask_conversations ADD CONSTRAINT ask_conversations_metadata_check CHECK ((jsonb_typeof(metadata) = 'object'::text));
ALTER TABLE ask_conversations ADD CONSTRAINT ask_conversations_locale_check CHECK ((locale = ANY (ARRAY['hi'::text, 'en'::text, 'bn'::text, 'mr'::text, 'te'::text, 'ta'::text, 'gu'::text, 'kn'::text, 'ml'::text, 'pa'::text, 'or'::text, 'as'::text])));
ALTER TABLE ask_messages ADD CONSTRAINT ask_messages_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE ask_messages ADD CONSTRAINT ask_messages_conversation_id_fkey FOREIGN KEY (conversation_id) REFERENCES ask_conversations(id) ON DELETE CASCADE;
ALTER TABLE ask_messages ADD CONSTRAINT ask_messages_metadata_check CHECK ((jsonb_typeof(metadata) = 'object'::text));
ALTER TABLE ask_messages ADD CONSTRAINT ask_messages_citations_check CHECK ((jsonb_typeof(citations) = 'array'::text));
ALTER TABLE ask_messages ADD CONSTRAINT ask_messages_content_check CHECK ((char_length(content) > 0));
ALTER TABLE ask_messages ADD CONSTRAINT ask_messages_input_tokens_check CHECK (((input_tokens IS NULL) OR (input_tokens >= 0)));
ALTER TABLE ask_messages ADD CONSTRAINT ask_messages_output_tokens_check CHECK (((output_tokens IS NULL) OR (output_tokens >= 0)));
ALTER TABLE ask_messages ADD CONSTRAINT ask_messages_pkey PRIMARY KEY (id);
ALTER TABLE case_activity ADD CONSTRAINT case_activity_pkey PRIMARY KEY (id);
ALTER TABLE case_activity ADD CONSTRAINT case_activity_case_id_fkey FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE CASCADE;
ALTER TABLE case_activity ADD CONSTRAINT case_activity_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE case_activity ADD CONSTRAINT case_activity_activity_type_check CHECK (((char_length(btrim(activity_type)) >= 1) AND (char_length(btrim(activity_type)) <= 80)));
ALTER TABLE case_activity ADD CONSTRAINT case_activity_details_check CHECK ((jsonb_typeof(details) = 'object'::text));
ALTER TABLE case_members ADD CONSTRAINT case_members_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE case_members ADD CONSTRAINT case_members_invited_by_fkey FOREIGN KEY (invited_by) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE case_members ADD CONSTRAINT case_members_pkey PRIMARY KEY (case_id, user_id);
ALTER TABLE case_members ADD CONSTRAINT case_members_case_id_fkey FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE CASCADE;
ALTER TABLE case_packets ADD CONSTRAINT case_packets_manifest_check CHECK ((jsonb_typeof(manifest) = 'object'::text));
ALTER TABLE case_packets ADD CONSTRAINT case_packets_pkey PRIMARY KEY (id);
ALTER TABLE case_packets ADD CONSTRAINT case_packets_case_id_fkey FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE CASCADE;
ALTER TABLE case_packets ADD CONSTRAINT case_packets_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE case_packets ADD CONSTRAINT case_packets_storage_bucket_check CHECK ((storage_bucket = 'case-documents'::text));
ALTER TABLE case_packets ADD CONSTRAINT case_packets_storage_path_check CHECK (((storage_path IS NULL) OR (storage_path ~ '^[0-9a-fA-F-]{36}/.+'::text)));
ALTER TABLE cases ADD CONSTRAINT cases_metadata_check CHECK ((jsonb_typeof(metadata) = 'object'::text));
ALTER TABLE cases ADD CONSTRAINT cases_pkey PRIMARY KEY (id);
ALTER TABLE cases ADD CONSTRAINT cases_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE cases ADD CONSTRAINT cases_name_check CHECK (((char_length(btrim(name)) >= 1) AND (char_length(btrim(name)) <= 160)));
ALTER TABLE cases ADD CONSTRAINT cases_primary_language_check CHECK ((primary_language = ANY (ARRAY['hi'::text, 'en'::text, 'bn'::text, 'mr'::text, 'te'::text, 'ta'::text, 'gu'::text, 'kn'::text, 'ml'::text, 'pa'::text, 'or'::text, 'as'::text])));
ALTER TABLE comparable_sales ADD CONSTRAINT comparable_sales_case_id_fkey FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE CASCADE;
ALTER TABLE comparable_sales ADD CONSTRAINT comparable_sales_case_id_valuation_id_fkey FOREIGN KEY (case_id, valuation_id) REFERENCES valuations(case_id, id) ON DELETE CASCADE;
ALTER TABLE comparable_sales ADD CONSTRAINT comparable_sales_pkey PRIMARY KEY (id);
ALTER TABLE comparable_sales ADD CONSTRAINT comparable_sales_metadata_check CHECK ((jsonb_typeof(metadata) = 'object'::text));
ALTER TABLE comparable_sales ADD CONSTRAINT comparable_sales_currency_check CHECK ((currency ~ '^[A-Z]{3}$'::text));
ALTER TABLE comparable_sales ADD CONSTRAINT comparable_sales_sale_price_check CHECK (((sale_price IS NULL) OR (sale_price >= (0)::numeric)));
ALTER TABLE comparable_sales ADD CONSTRAINT comparable_sales_area_check CHECK (((area IS NULL) OR (area >= (0)::numeric)));
ALTER TABLE document_extractions ADD CONSTRAINT document_extractions_pkey PRIMARY KEY (id);
ALTER TABLE document_extractions ADD CONSTRAINT document_extractions_confidence_check CHECK (((confidence IS NULL) OR ((confidence >= (0)::numeric) AND (confidence <= (1)::numeric))));
ALTER TABLE document_extractions ADD CONSTRAINT document_extractions_fields_check CHECK ((jsonb_typeof(fields) = 'object'::text));
ALTER TABLE document_extractions ADD CONSTRAINT document_extractions_document_id_fkey FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE;
ALTER TABLE document_extractions ADD CONSTRAINT document_extractions_document_id_version_key UNIQUE (document_id, version);
ALTER TABLE document_extractions ADD CONSTRAINT document_extractions_version_check CHECK ((version > 0));
ALTER TABLE documents ADD CONSTRAINT documents_sha256_check CHECK (((sha256 IS NULL) OR (sha256 ~ '^[0-9a-fA-F]{64}$'::text)));
ALTER TABLE documents ADD CONSTRAINT documents_is_private_check CHECK ((is_private = true));
ALTER TABLE documents ADD CONSTRAINT documents_metadata_check CHECK ((jsonb_typeof(metadata) = 'object'::text));
ALTER TABLE documents ADD CONSTRAINT documents_pkey PRIMARY KEY (id);
ALTER TABLE documents ADD CONSTRAINT documents_storage_bucket_storage_path_key UNIQUE (storage_bucket, storage_path);
ALTER TABLE documents ADD CONSTRAINT documents_case_id_fkey FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE CASCADE;
ALTER TABLE documents ADD CONSTRAINT documents_uploaded_by_fkey FOREIGN KEY (uploaded_by) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE documents ADD CONSTRAINT documents_title_check CHECK (((char_length(btrim(title)) >= 1) AND (char_length(btrim(title)) <= 200)));
ALTER TABLE documents ADD CONSTRAINT documents_document_type_check CHECK ((document_type = ANY (ARRAY['aadhaar'::text, 'pan'::text, 'jamabandi'::text, 'khasra'::text, 'khatauni'::text, 'mutation'::text, 'sale_deed'::text, 'caste_certificate'::text, 'income_certificate'::text, 'bank_statement'::text, 'photo'::text, 'other'::text])));
ALTER TABLE documents ADD CONSTRAINT documents_storage_bucket_check CHECK ((storage_bucket = 'case-documents'::text));
ALTER TABLE documents ADD CONSTRAINT documents_storage_path_check CHECK ((storage_path ~ '^[0-9a-fA-F-]{36}/.+'::text));
ALTER TABLE documents ADD CONSTRAINT documents_byte_size_check CHECK (((byte_size IS NULL) OR (byte_size >= 0)));
ALTER TABLE family_consents ADD CONSTRAINT family_consents_consent_type_check CHECK (((char_length(btrim(consent_type)) >= 1) AND (char_length(btrim(consent_type)) <= 80)));
ALTER TABLE family_consents ADD CONSTRAINT family_consents_case_id_family_member_id_consent_type_key UNIQUE (case_id, family_member_id, consent_type);
ALTER TABLE family_consents ADD CONSTRAINT family_consents_case_id_family_member_id_fkey FOREIGN KEY (case_id, family_member_id) REFERENCES family_members(case_id, id) ON DELETE CASCADE;
ALTER TABLE family_consents ADD CONSTRAINT family_consents_collected_by_fkey FOREIGN KEY (collected_by) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE family_consents ADD CONSTRAINT family_consents_case_id_fkey FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE CASCADE;
ALTER TABLE family_consents ADD CONSTRAINT family_consents_pkey PRIMARY KEY (id);
ALTER TABLE family_members ADD CONSTRAINT family_members_case_id_fkey FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE CASCADE;
ALTER TABLE family_members ADD CONSTRAINT family_members_full_name_check CHECK (((char_length(btrim(full_name)) >= 1) AND (char_length(btrim(full_name)) <= 200)));
ALTER TABLE family_members ADD CONSTRAINT family_members_gender_check CHECK (((gender IS NULL) OR (gender = ANY (ARRAY['female'::text, 'male'::text, 'other'::text, 'prefer_not_to_say'::text]))));
ALTER TABLE family_members ADD CONSTRAINT family_members_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE family_members ADD CONSTRAINT family_members_pkey PRIMARY KEY (id);
ALTER TABLE family_members ADD CONSTRAINT family_members_case_id_id_key UNIQUE (case_id, id);
ALTER TABLE family_relationships ADD CONSTRAINT family_relationships_case_id_fkey FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE CASCADE;
ALTER TABLE family_relationships ADD CONSTRAINT family_relationships_case_id_member_id_fkey FOREIGN KEY (case_id, member_id) REFERENCES family_members(case_id, id) ON DELETE CASCADE;
ALTER TABLE family_relationships ADD CONSTRAINT family_relationships_case_id_member_id_related_member_id_re_key UNIQUE (case_id, member_id, related_member_id, relationship_type);
ALTER TABLE family_relationships ADD CONSTRAINT family_relationships_pkey PRIMARY KEY (id);
ALTER TABLE family_relationships ADD CONSTRAINT family_relationships_relationship_type_check CHECK (((char_length(btrim(relationship_type)) >= 1) AND (char_length(btrim(relationship_type)) <= 80)));
ALTER TABLE family_relationships ADD CONSTRAINT family_relationships_check CHECK ((member_id <> related_member_id));
ALTER TABLE family_relationships ADD CONSTRAINT family_relationships_case_id_related_member_id_fkey FOREIGN KEY (case_id, related_member_id) REFERENCES family_members(case_id, id) ON DELETE CASCADE;
ALTER TABLE financial_plans ADD CONSTRAINT financial_plans_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE financial_plans ADD CONSTRAINT financial_plans_name_check CHECK (((char_length(btrim(name)) >= 1) AND (char_length(btrim(name)) <= 160)));
ALTER TABLE financial_plans ADD CONSTRAINT financial_plans_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'active'::text, 'completed'::text, 'archived'::text])));
ALTER TABLE financial_plans ADD CONSTRAINT financial_plans_target_amount_check CHECK (((target_amount IS NULL) OR (target_amount >= (0)::numeric)));
ALTER TABLE financial_plans ADD CONSTRAINT financial_plans_monthly_income_check CHECK (((monthly_income IS NULL) OR (monthly_income >= (0)::numeric)));
ALTER TABLE financial_plans ADD CONSTRAINT financial_plans_monthly_expenses_check CHECK (((monthly_expenses IS NULL) OR (monthly_expenses >= (0)::numeric)));
ALTER TABLE financial_plans ADD CONSTRAINT financial_plans_currency_check CHECK ((currency ~ '^[A-Z]{3}$'::text));
ALTER TABLE financial_plans ADD CONSTRAINT financial_plans_pkey PRIMARY KEY (id);
ALTER TABLE financial_plans ADD CONSTRAINT financial_plans_case_id_fkey FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE CASCADE;
ALTER TABLE financial_transactions ADD CONSTRAINT financial_transactions_metadata_check CHECK ((jsonb_typeof(metadata) = 'object'::text));
ALTER TABLE financial_transactions ADD CONSTRAINT financial_transactions_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE financial_transactions ADD CONSTRAINT financial_transactions_transaction_type_check CHECK ((transaction_type = ANY (ARRAY['income'::text, 'expense'::text, 'saving'::text, 'loan'::text, 'grant'::text, 'other'::text])));
ALTER TABLE financial_transactions ADD CONSTRAINT financial_transactions_amount_check CHECK ((amount > (0)::numeric));
ALTER TABLE financial_transactions ADD CONSTRAINT financial_transactions_category_check CHECK (((char_length(btrim(category)) >= 1) AND (char_length(btrim(category)) <= 100)));
ALTER TABLE financial_transactions ADD CONSTRAINT financial_transactions_plan_id_fkey FOREIGN KEY (plan_id) REFERENCES financial_plans(id) ON DELETE CASCADE;
ALTER TABLE financial_transactions ADD CONSTRAINT financial_transactions_pkey PRIMARY KEY (id);
ALTER TABLE issues ADD CONSTRAINT issues_assigned_to_fkey FOREIGN KEY (assigned_to) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE issues ADD CONSTRAINT issues_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE issues ADD CONSTRAINT issues_case_id_fkey FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE CASCADE;
ALTER TABLE issues ADD CONSTRAINT issues_pkey PRIMARY KEY (id);
ALTER TABLE issues ADD CONSTRAINT issues_title_check CHECK (((char_length(btrim(title)) >= 1) AND (char_length(btrim(title)) <= 200)));
ALTER TABLE land_records ADD CONSTRAINT land_records_case_id_fkey FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE CASCADE;
ALTER TABLE land_records ADD CONSTRAINT land_records_area_check CHECK (((area IS NULL) OR (area >= (0)::numeric)));
ALTER TABLE land_records ADD CONSTRAINT land_records_area_unit_check CHECK (((area_unit IS NULL) OR (area_unit = ANY (ARRAY['acre'::text, 'hectare'::text, 'bigha'::text, 'sq_ft'::text, 'sq_m'::text, 'cent'::text, 'other'::text]))));
ALTER TABLE land_records ADD CONSTRAINT land_records_ownership_status_check CHECK ((ownership_status = ANY (ARRAY['unknown'::text, 'owned'::text, 'joint'::text, 'inherited'::text, 'disputed'::text, 'leased'::text, 'sold'::text])));
ALTER TABLE land_records ADD CONSTRAINT land_records_raw_data_check CHECK ((jsonb_typeof(raw_data) = 'object'::text));
ALTER TABLE land_records ADD CONSTRAINT land_records_pkey PRIMARY KEY (id);
ALTER TABLE land_records ADD CONSTRAINT land_records_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE pmay_assessments ADD CONSTRAINT pmay_assessments_eligibility_status_check CHECK ((eligibility_status = ANY (ARRAY['unknown'::text, 'eligible'::text, 'not_eligible'::text, 'needs_review'::text])));
ALTER TABLE pmay_assessments ADD CONSTRAINT pmay_assessments_household_size_check CHECK (((household_size IS NULL) OR (household_size > 0)));
ALTER TABLE pmay_assessments ADD CONSTRAINT pmay_assessments_assessment_data_check CHECK ((jsonb_typeof(assessment_data) = 'object'::text));
ALTER TABLE pmay_assessments ADD CONSTRAINT pmay_assessments_pkey PRIMARY KEY (id);
ALTER TABLE pmay_assessments ADD CONSTRAINT pmay_assessments_case_id_scheme_key UNIQUE (case_id, scheme);
ALTER TABLE pmay_assessments ADD CONSTRAINT pmay_assessments_case_id_fkey FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE CASCADE;
ALTER TABLE profiles ADD CONSTRAINT profiles_onboarding_status_check CHECK ((onboarding_status = ANY (ARRAY['not_started'::text, 'in_progress'::text, 'completed'::text])));
ALTER TABLE profiles ADD CONSTRAINT profiles_pkey PRIMARY KEY (id);
ALTER TABLE profiles ADD CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE profiles ADD CONSTRAINT profiles_preferred_language_check CHECK ((preferred_language = ANY (ARRAY['hi'::text, 'en'::text, 'bn'::text, 'mr'::text, 'te'::text, 'ta'::text, 'gu'::text, 'kn'::text, 'ml'::text, 'pa'::text, 'or'::text, 'as'::text])));
ALTER TABLE roadmap_steps ADD CONSTRAINT roadmap_steps_metadata_check CHECK ((jsonb_typeof(metadata) = 'object'::text));
ALTER TABLE roadmap_steps ADD CONSTRAINT roadmap_steps_pkey PRIMARY KEY (id);
ALTER TABLE roadmap_steps ADD CONSTRAINT roadmap_steps_case_id_fkey FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE CASCADE;
ALTER TABLE roadmap_steps ADD CONSTRAINT roadmap_steps_case_id_step_key_key UNIQUE (case_id, step_key);
ALTER TABLE roadmap_steps ADD CONSTRAINT roadmap_steps_step_key_check CHECK ((step_key ~ '^[a-z0-9][a-z0-9_-]{0,79}$'::text));
ALTER TABLE roadmap_steps ADD CONSTRAINT roadmap_steps_step_order_check CHECK ((step_order >= 0));
ALTER TABLE roadmap_steps ADD CONSTRAINT roadmap_steps_title_check CHECK (((char_length(btrim(title)) >= 1) AND (char_length(btrim(title)) <= 200)));
ALTER TABLE user_settings ADD CONSTRAINT user_settings_preferred_theme_check CHECK ((preferred_theme = ANY (ARRAY['system'::text, 'light'::text, 'dark'::text])));
ALTER TABLE user_settings ADD CONSTRAINT user_settings_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE user_settings ADD CONSTRAINT user_settings_pkey PRIMARY KEY (user_id);
ALTER TABLE valuations ADD CONSTRAINT valuations_case_id_fkey FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE CASCADE;
ALTER TABLE valuations ADD CONSTRAINT valuations_case_id_id_key UNIQUE (case_id, id);
ALTER TABLE valuations ADD CONSTRAINT valuations_pkey PRIMARY KEY (id);
ALTER TABLE valuations ADD CONSTRAINT valuations_metadata_check CHECK ((jsonb_typeof(metadata) = 'object'::text));
ALTER TABLE valuations ADD CONSTRAINT valuations_currency_check CHECK ((currency ~ '^[A-Z]{3}$'::text));
ALTER TABLE valuations ADD CONSTRAINT valuations_estimated_value_check CHECK (((estimated_value IS NULL) OR (estimated_value >= (0)::numeric)));
ALTER TABLE valuations ADD CONSTRAINT valuations_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE valuations ADD CONSTRAINT valuations_land_record_id_fkey FOREIGN KEY (land_record_id) REFERENCES land_records(id) ON DELETE SET NULL;

-- ===== INDEX (42) =====
CREATE INDEX approvals_case_status_idx ON public.approvals USING btree (case_id, status, requested_at DESC);
CREATE INDEX approvals_requested_by_idx ON public.approvals USING btree (requested_by);
CREATE INDEX approvals_reviewed_by_idx ON public.approvals USING btree (reviewed_by);
CREATE INDEX ask_conversations_case_updated_idx ON public.ask_conversations USING btree (case_id, updated_at DESC);
CREATE INDEX ask_conversations_user_idx ON public.ask_conversations USING btree (user_id);
CREATE INDEX ask_messages_conversation_created_idx ON public.ask_messages USING btree (conversation_id, created_at, id);
CREATE INDEX ask_messages_created_by_idx ON public.ask_messages USING btree (created_by);
CREATE INDEX case_activity_actor_idx ON public.case_activity USING btree (actor_id);
CREATE INDEX case_activity_case_created_idx ON public.case_activity USING btree (case_id, created_at DESC);
CREATE INDEX case_members_invited_by_idx ON public.case_members USING btree (invited_by);
CREATE INDEX case_members_active_idx ON public.case_members USING btree (case_id) WHERE (is_active = true);
CREATE INDEX case_members_user_id_idx ON public.case_members USING btree (user_id);
CREATE INDEX case_packets_case_created_idx ON public.case_packets USING btree (case_id, created_at DESC);
CREATE INDEX case_packets_created_by_idx ON public.case_packets USING btree (created_by);
CREATE INDEX cases_owner_id_idx ON public.cases USING btree (owner_id);
CREATE INDEX cases_status_updated_at_idx ON public.cases USING btree (status, updated_at DESC);
CREATE INDEX comparable_sales_case_idx ON public.comparable_sales USING btree (case_id);
CREATE INDEX comparable_sales_valuation_idx ON public.comparable_sales USING btree (valuation_id);
CREATE INDEX comparable_sales_case_valuation_idx ON public.comparable_sales USING btree (case_id, valuation_id);
CREATE INDEX document_extractions_document_id_idx ON public.document_extractions USING btree (document_id);
CREATE INDEX documents_case_created_idx ON public.documents USING btree (case_id, created_at DESC);
CREATE INDEX documents_uploaded_by_idx ON public.documents USING btree (uploaded_by);
CREATE INDEX family_consents_member_idx ON public.family_consents USING btree (case_id, family_member_id);
CREATE INDEX family_consents_collected_by_idx ON public.family_consents USING btree (collected_by);
CREATE INDEX family_members_created_by_idx ON public.family_members USING btree (created_by);
CREATE INDEX family_members_case_id_idx ON public.family_members USING btree (case_id);
CREATE INDEX family_relationships_member_idx ON public.family_relationships USING btree (case_id, member_id);
CREATE INDEX family_relationships_related_idx ON public.family_relationships USING btree (case_id, related_member_id);
CREATE INDEX financial_plans_case_updated_idx ON public.financial_plans USING btree (case_id, updated_at DESC);
CREATE INDEX financial_plans_created_by_idx ON public.financial_plans USING btree (created_by);
CREATE INDEX financial_transactions_created_by_idx ON public.financial_transactions USING btree (created_by);
CREATE INDEX financial_transactions_plan_date_idx ON public.financial_transactions USING btree (plan_id, occurred_on DESC);
CREATE INDEX issues_created_by_idx ON public.issues USING btree (created_by);
CREATE INDEX issues_assigned_to_idx ON public.issues USING btree (assigned_to);
CREATE INDEX issues_case_status_idx ON public.issues USING btree (case_id, status, updated_at DESC);
CREATE INDEX land_records_created_by_idx ON public.land_records USING btree (created_by);
CREATE INDEX land_records_case_id_idx ON public.land_records USING btree (case_id);
CREATE INDEX pmay_assessments_case_idx ON public.pmay_assessments USING btree (case_id);
CREATE INDEX roadmap_steps_case_order_idx ON public.roadmap_steps USING btree (case_id, step_order);
CREATE INDEX valuations_land_record_idx ON public.valuations USING btree (land_record_id);
CREATE INDEX valuations_created_by_idx ON public.valuations USING btree (created_by);
CREATE INDEX valuations_case_date_idx ON public.valuations USING btree (case_id, valuation_date DESC);

-- ===== RLS (22) =====
ALTER TABLE public.approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ask_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ask_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.case_activity ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.case_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.case_packets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comparable_sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_extractions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.family_consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.family_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.family_relationships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.financial_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.financial_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.issues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.land_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pmay_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roadmap_steps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.valuations ENABLE ROW LEVEL SECURITY;

-- ===== POLICY (56) =====
CREATE POLICY approvals_owner_all ON public.approvals AS PERMISSIVE FOR ALL TO authenticated USING (( SELECT private.is_case_owner(approvals.case_id) AS is_case_owner)) WITH CHECK (( SELECT private.is_case_owner(approvals.case_id) AS is_case_owner));
CREATE POLICY ask_conversations_owner_all ON public.ask_conversations AS PERMISSIVE FOR ALL TO authenticated USING (((( SELECT auth.uid() AS uid) = user_id) AND ( SELECT private.is_case_owner(ask_conversations.case_id) AS is_case_owner))) WITH CHECK (((( SELECT auth.uid() AS uid) = user_id) AND ( SELECT private.is_case_owner(ask_conversations.case_id) AS is_case_owner)));
CREATE POLICY ask_messages_insert_user ON public.ask_messages AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((role = 'user'::ask_message_role) AND (created_by = ( SELECT auth.uid() AS uid)) AND ( SELECT private.is_conversation_owner(ask_messages.conversation_id) AS is_conversation_owner)));
CREATE POLICY ask_messages_select_owner ON public.ask_messages AS PERMISSIVE FOR SELECT TO authenticated USING (( SELECT private.is_conversation_owner(ask_messages.conversation_id) AS is_conversation_owner));
CREATE POLICY case_activity_insert_member ON public.case_activity AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((( SELECT private.is_case_member(case_activity.case_id) AS is_case_member) AND ((actor_id IS NULL) OR (actor_id = ( SELECT auth.uid() AS uid)))));
CREATE POLICY case_activity_select_member ON public.case_activity AS PERMISSIVE FOR SELECT TO authenticated USING (( SELECT private.is_case_member(case_activity.case_id) AS is_case_member));
CREATE POLICY case_members_select_member ON public.case_members AS PERMISSIVE FOR SELECT TO authenticated USING (( SELECT private.is_case_member(case_members.case_id) AS is_case_member));
CREATE POLICY case_members_delete_owner ON public.case_members AS PERMISSIVE FOR DELETE TO authenticated USING (( SELECT private.is_case_owner(case_members.case_id) AS is_case_owner));
CREATE POLICY case_members_update_owner ON public.case_members AS PERMISSIVE FOR UPDATE TO authenticated USING (( SELECT private.is_case_owner(case_members.case_id) AS is_case_owner)) WITH CHECK (( SELECT private.is_case_owner(case_members.case_id) AS is_case_owner));
CREATE POLICY case_members_insert_owner ON public.case_members AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (( SELECT private.is_case_owner(case_members.case_id) AS is_case_owner));
CREATE POLICY case_packets_owner_all ON public.case_packets AS PERMISSIVE FOR ALL TO authenticated USING (( SELECT private.is_case_owner(case_packets.case_id) AS is_case_owner)) WITH CHECK (( SELECT private.is_case_owner(case_packets.case_id) AS is_case_owner));
CREATE POLICY cases_delete_owner ON public.cases AS PERMISSIVE FOR DELETE TO authenticated USING (( SELECT private.is_case_owner(cases.id) AS is_case_owner));
CREATE POLICY cases_insert_owner ON public.cases AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((( SELECT auth.uid() AS uid) = owner_id));
CREATE POLICY cases_select_owner_or_member ON public.cases AS PERMISSIVE FOR SELECT TO authenticated USING (((( SELECT auth.uid() AS uid) = owner_id) OR ( SELECT private.is_case_member(cases.id) AS is_case_member)));
CREATE POLICY cases_update_owner ON public.cases AS PERMISSIVE FOR UPDATE TO authenticated USING (( SELECT private.is_case_owner(cases.id) AS is_case_owner)) WITH CHECK (( SELECT private.is_case_owner(cases.id) AS is_case_owner));
CREATE POLICY comparable_sales_owner_all ON public.comparable_sales AS PERMISSIVE FOR ALL TO authenticated USING (( SELECT private.is_case_owner(comparable_sales.case_id) AS is_case_owner)) WITH CHECK (( SELECT private.is_case_owner(comparable_sales.case_id) AS is_case_owner));
CREATE POLICY document_extractions_select_owner ON public.document_extractions AS PERMISSIVE FOR SELECT TO authenticated USING (( SELECT private.is_document_owner(document_extractions.document_id) AS is_document_owner));
CREATE POLICY document_extractions_insert_owner ON public.document_extractions AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (( SELECT private.is_document_owner(document_extractions.document_id) AS is_document_owner));
CREATE POLICY document_extractions_delete_owner ON public.document_extractions AS PERMISSIVE FOR DELETE TO authenticated USING (( SELECT private.is_document_owner(document_extractions.document_id) AS is_document_owner));
CREATE POLICY document_extractions_update_owner ON public.document_extractions AS PERMISSIVE FOR UPDATE TO authenticated USING (( SELECT private.is_document_owner(document_extractions.document_id) AS is_document_owner)) WITH CHECK (( SELECT private.is_document_owner(document_extractions.document_id) AS is_document_owner));
CREATE POLICY documents_update_owner ON public.documents AS PERMISSIVE FOR UPDATE TO authenticated USING (( SELECT private.is_case_owner(documents.case_id) AS is_case_owner)) WITH CHECK (( SELECT private.is_case_owner(documents.case_id) AS is_case_owner));
CREATE POLICY documents_delete_owner ON public.documents AS PERMISSIVE FOR DELETE TO authenticated USING (( SELECT private.is_case_owner(documents.case_id) AS is_case_owner));
CREATE POLICY documents_insert_owner ON public.documents AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (( SELECT private.is_case_owner(documents.case_id) AS is_case_owner));
CREATE POLICY documents_select_owner ON public.documents AS PERMISSIVE FOR SELECT TO authenticated USING (( SELECT private.is_case_owner(documents.case_id) AS is_case_owner));
CREATE POLICY family_consents_owner_all ON public.family_consents AS PERMISSIVE FOR ALL TO authenticated USING (( SELECT private.is_case_owner(family_consents.case_id) AS is_case_owner)) WITH CHECK (( SELECT private.is_case_owner(family_consents.case_id) AS is_case_owner));
CREATE POLICY family_members_owner_all ON public.family_members AS PERMISSIVE FOR ALL TO authenticated USING (( SELECT private.is_case_owner(family_members.case_id) AS is_case_owner)) WITH CHECK (( SELECT private.is_case_owner(family_members.case_id) AS is_case_owner));
CREATE POLICY family_relationships_owner_all ON public.family_relationships AS PERMISSIVE FOR ALL TO authenticated USING (( SELECT private.is_case_owner(family_relationships.case_id) AS is_case_owner)) WITH CHECK (( SELECT private.is_case_owner(family_relationships.case_id) AS is_case_owner));
CREATE POLICY financial_plans_owner_all ON public.financial_plans AS PERMISSIVE FOR ALL TO authenticated USING (( SELECT private.is_case_owner(financial_plans.case_id) AS is_case_owner)) WITH CHECK (( SELECT private.is_case_owner(financial_plans.case_id) AS is_case_owner));
CREATE POLICY financial_transactions_owner_all ON public.financial_transactions AS PERMISSIVE FOR ALL TO authenticated USING (( SELECT private.is_financial_plan_owner(financial_transactions.plan_id) AS is_financial_plan_owner)) WITH CHECK (( SELECT private.is_financial_plan_owner(financial_transactions.plan_id) AS is_financial_plan_owner));
CREATE POLICY issues_select_member ON public.issues AS PERMISSIVE FOR SELECT TO authenticated USING (( SELECT private.is_case_member(issues.case_id) AS is_case_member));
CREATE POLICY issues_update_owner ON public.issues AS PERMISSIVE FOR UPDATE TO authenticated USING (( SELECT private.is_case_owner(issues.case_id) AS is_case_owner)) WITH CHECK (( SELECT private.is_case_owner(issues.case_id) AS is_case_owner));
CREATE POLICY issues_delete_owner ON public.issues AS PERMISSIVE FOR DELETE TO authenticated USING (( SELECT private.is_case_owner(issues.case_id) AS is_case_owner));
CREATE POLICY issues_insert_owner ON public.issues AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (( SELECT private.is_case_owner(issues.case_id) AS is_case_owner));
CREATE POLICY land_records_insert_owner ON public.land_records AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (( SELECT private.is_case_owner(land_records.case_id) AS is_case_owner));
CREATE POLICY land_records_delete_owner ON public.land_records AS PERMISSIVE FOR DELETE TO authenticated USING (( SELECT private.is_case_owner(land_records.case_id) AS is_case_owner));
CREATE POLICY land_records_update_owner ON public.land_records AS PERMISSIVE FOR UPDATE TO authenticated USING (( SELECT private.is_case_owner(land_records.case_id) AS is_case_owner)) WITH CHECK (( SELECT private.is_case_owner(land_records.case_id) AS is_case_owner));
CREATE POLICY land_records_select_member ON public.land_records AS PERMISSIVE FOR SELECT TO authenticated USING (( SELECT private.is_case_member(land_records.case_id) AS is_case_member));
CREATE POLICY case_documents_update_owner ON storage.objects AS PERMISSIVE FOR UPDATE TO authenticated USING (((bucket_id = 'case-documents'::text) AND ( SELECT private.is_case_owner_path(objects.name) AS is_case_owner_path))) WITH CHECK (((bucket_id = 'case-documents'::text) AND ( SELECT private.is_case_owner_path(objects.name) AS is_case_owner_path)));
CREATE POLICY case_documents_select_owner ON storage.objects AS PERMISSIVE FOR SELECT TO authenticated USING (((bucket_id = 'case-documents'::text) AND ( SELECT private.is_case_owner_path(objects.name) AS is_case_owner_path)));
CREATE POLICY case_documents_insert_owner ON storage.objects AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((bucket_id = 'case-documents'::text) AND ( SELECT private.is_case_owner_path(objects.name) AS is_case_owner_path)));
CREATE POLICY case_documents_delete_owner ON storage.objects AS PERMISSIVE FOR DELETE TO authenticated USING (((bucket_id = 'case-documents'::text) AND ( SELECT private.is_case_owner_path(objects.name) AS is_case_owner_path)));
CREATE POLICY pmay_assessments_update_owner ON public.pmay_assessments AS PERMISSIVE FOR UPDATE TO authenticated USING (( SELECT private.is_case_owner(pmay_assessments.case_id) AS is_case_owner)) WITH CHECK (( SELECT private.is_case_owner(pmay_assessments.case_id) AS is_case_owner));
CREATE POLICY pmay_assessments_delete_owner ON public.pmay_assessments AS PERMISSIVE FOR DELETE TO authenticated USING (( SELECT private.is_case_owner(pmay_assessments.case_id) AS is_case_owner));
CREATE POLICY pmay_assessments_select_member ON public.pmay_assessments AS PERMISSIVE FOR SELECT TO authenticated USING (( SELECT private.is_case_member(pmay_assessments.case_id) AS is_case_member));
CREATE POLICY pmay_assessments_insert_owner ON public.pmay_assessments AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (( SELECT private.is_case_owner(pmay_assessments.case_id) AS is_case_owner));
CREATE POLICY profiles_select_own ON public.profiles AS PERMISSIVE FOR SELECT TO authenticated USING ((( SELECT auth.uid() AS uid) = id));
CREATE POLICY profiles_insert_own ON public.profiles AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((( SELECT auth.uid() AS uid) = id));
CREATE POLICY profiles_update_own ON public.profiles AS PERMISSIVE FOR UPDATE TO authenticated USING ((( SELECT auth.uid() AS uid) = id)) WITH CHECK ((( SELECT auth.uid() AS uid) = id));
CREATE POLICY roadmap_steps_delete_owner ON public.roadmap_steps AS PERMISSIVE FOR DELETE TO authenticated USING (( SELECT private.is_case_owner(roadmap_steps.case_id) AS is_case_owner));
CREATE POLICY roadmap_steps_select_member ON public.roadmap_steps AS PERMISSIVE FOR SELECT TO authenticated USING (( SELECT private.is_case_member(roadmap_steps.case_id) AS is_case_member));
CREATE POLICY roadmap_steps_insert_owner ON public.roadmap_steps AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (( SELECT private.is_case_owner(roadmap_steps.case_id) AS is_case_owner));
CREATE POLICY roadmap_steps_update_owner ON public.roadmap_steps AS PERMISSIVE FOR UPDATE TO authenticated USING (( SELECT private.is_case_owner(roadmap_steps.case_id) AS is_case_owner)) WITH CHECK (( SELECT private.is_case_owner(roadmap_steps.case_id) AS is_case_owner));
CREATE POLICY user_settings_select_own ON public.user_settings AS PERMISSIVE FOR SELECT TO authenticated USING ((( SELECT auth.uid() AS uid) = user_id));
CREATE POLICY user_settings_insert_own ON public.user_settings AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((( SELECT auth.uid() AS uid) = user_id));
CREATE POLICY user_settings_update_own ON public.user_settings AS PERMISSIVE FOR UPDATE TO authenticated USING ((( SELECT auth.uid() AS uid) = user_id)) WITH CHECK ((( SELECT auth.uid() AS uid) = user_id));
CREATE POLICY valuations_owner_all ON public.valuations AS PERMISSIVE FOR ALL TO authenticated USING (( SELECT private.is_case_owner(valuations.case_id) AS is_case_owner)) WITH CHECK (( SELECT private.is_case_owner(valuations.case_id) AS is_case_owner));

-- ===== FUNCTION (0) =====

-- ===== TRIGGER (19) =====
CREATE TRIGGER set_updated_at_approvals BEFORE UPDATE ON public.approvals FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();
CREATE TRIGGER set_updated_at_ask_conversations BEFORE UPDATE ON public.ask_conversations FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();
CREATE TRIGGER set_updated_at_case_members BEFORE UPDATE ON public.case_members FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();
CREATE TRIGGER set_updated_at_case_packets BEFORE UPDATE ON public.case_packets FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();
CREATE TRIGGER on_case_created_add_owner AFTER INSERT ON public.cases FOR EACH ROW EXECUTE FUNCTION private.add_case_owner_member();
CREATE TRIGGER set_updated_at_cases BEFORE UPDATE ON public.cases FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();
CREATE TRIGGER set_updated_at_document_extractions BEFORE UPDATE ON public.document_extractions FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();
CREATE TRIGGER set_updated_at_documents BEFORE UPDATE ON public.documents FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();
CREATE TRIGGER set_updated_at_family_consents BEFORE UPDATE ON public.family_consents FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();
CREATE TRIGGER set_updated_at_family_members BEFORE UPDATE ON public.family_members FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();
CREATE TRIGGER set_updated_at_financial_plans BEFORE UPDATE ON public.financial_plans FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();
CREATE TRIGGER set_updated_at_financial_transactions BEFORE UPDATE ON public.financial_transactions FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();
CREATE TRIGGER set_updated_at_issues BEFORE UPDATE ON public.issues FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();
CREATE TRIGGER set_updated_at_land_records BEFORE UPDATE ON public.land_records FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();
CREATE TRIGGER set_updated_at_pmay_assessments BEFORE UPDATE ON public.pmay_assessments FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();
CREATE TRIGGER set_updated_at_profiles BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();
CREATE TRIGGER set_updated_at_roadmap_steps BEFORE UPDATE ON public.roadmap_steps FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();
CREATE TRIGGER set_updated_at_user_settings BEFORE UPDATE ON public.user_settings FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();
CREATE TRIGGER set_updated_at_valuations BEFORE UPDATE ON public.valuations FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- ===== AUTHTRIGGER (1) =====
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION private.handle_new_user();

-- ===== BUCKET (1) =====
bucket id=case-documents public=f file_size_limit= allowed_mime_types=

-- ===== PRIVATE/PUBLIC FUNCTIONS (9, all in schema "private") =====
CREATE OR REPLACE FUNCTION private.add_case_owner_member() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $function$
begin
  insert into public.case_members (case_id, user_id, role, is_active) values (new.id, new.owner_id, 'owner', true)
  on conflict (case_id, user_id) do update set role = 'owner', is_active = true;
  return new;
end; $function$;
CREATE OR REPLACE FUNCTION private.handle_new_user() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $function$
begin
  insert into public.profiles (id, email, full_name) values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'))
  on conflict (id) do update set email = excluded.email, full_name = coalesce(public.profiles.full_name, excluded.full_name);
  insert into public.user_settings (user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
end; $function$;
CREATE OR REPLACE FUNCTION private.is_case_member(p_case_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $function$
  select exists (select 1 from public.case_members cm where cm.case_id = p_case_id and cm.user_id = (select auth.uid()) and cm.is_active = true);
$function$;
CREATE OR REPLACE FUNCTION private.is_case_owner(p_case_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $function$
  select exists (select 1 from public.cases c where c.id = p_case_id and c.owner_id = (select auth.uid()));
$function$;
CREATE OR REPLACE FUNCTION private.is_case_owner_path(p_path text) RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $function$
declare v_case_id uuid;
begin
  v_case_id := split_part(p_path, '/', 1)::uuid;
  return exists (select 1 from public.cases c where c.id = v_case_id and c.owner_id = (select auth.uid()));
exception when invalid_text_representation then return false;
end; $function$;
CREATE OR REPLACE FUNCTION private.is_conversation_owner(p_conversation_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $function$
  select exists (select 1 from public.ask_conversations ac join public.cases c on c.id = ac.case_id where ac.id = p_conversation_id and ac.user_id = (select auth.uid()) and c.owner_id = (select auth.uid()));
$function$;
CREATE OR REPLACE FUNCTION private.is_document_owner(p_document_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $function$
  select exists (select 1 from public.documents d join public.cases c on c.id = d.case_id where d.id = p_document_id and c.owner_id = (select auth.uid()));
$function$;
CREATE OR REPLACE FUNCTION private.is_financial_plan_owner(p_plan_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $function$
  select exists (select 1 from public.financial_plans fp join public.cases c on c.id = fp.case_id where fp.id = p_plan_id and c.owner_id = (select auth.uid()));
$function$;
CREATE OR REPLACE FUNCTION private.set_updated_at() RETURNS trigger LANGUAGE plpgsql SET search_path TO '' AS $function$
begin new.updated_at = now(); return new; end; $function$;
-- (function bodies reformatted onto fewer lines; semantics unchanged from pg_get_functiondef)

-- ===== ENUM TYPES (public) =====
-- approval_status ('pending','approved','rejected','withdrawn'); ask_message_role ('user','assistant','system','tool');
-- case_member_role ('owner','member','advisor'); case_status ('draft','active','paused','closed','archived');
-- document_status ('pending','processing','processed','failed','archived'); extraction_status ('pending','processing','completed','failed');
-- issue_priority ('low','medium','high','urgent'); issue_status ('open','in_progress','blocked','resolved','dismissed');
-- packet_status ('draft','generating','ready','failed','archived'); roadmap_status ('not_started','in_progress','blocked','completed','skipped');
-- ===== EXTENSIONS: plpgsql, pg_stat_statements, uuid-ossp, pgcrypto, supabase_vault =====
-- ===== GRANTS (public tables): anon none; authenticated and service_role ALL privileges incl TRUNCATE/TRIGGER/REFERENCES (see GS-217) =====
