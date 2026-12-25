-- PROPOSED migration, not executed. Apply in isolated staging first.
-- Clinical database + BAAs and tenant penetration tests are required before PHI.
begin;
create table public.maj_billing_clinics (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  stedi_provider_id uuid unique not null,
  npi text not null check (npi ~ '^[0-9]{10}$'),
  ein text not null check (ein ~ '^[0-9]{9}$'),
  active boolean not null default false
);
create table public.maj_billing_members (
  clinic_id uuid not null references public.maj_billing_clinics(id),
  user_id uuid not null references auth.users(id),
  role text not null check(role in ('biller','clinic_admin','reviewer','provider','clinician')),
  active boolean not null default false,
  primary key(clinic_id,user_id)
);
create table public.maj_billing_claims (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.maj_billing_clinics(id),
  created_by uuid not null references auth.users(id),
  approved_by uuid references auth.users(id),
  approved_at timestamptz,
  check (approved_by is null or approved_by <> created_by),
  idempotency_key uuid not null unique default gen_random_uuid(),
  control_number text not null unique,
  payer_id text not null,
  payload jsonb not null,
  charge_cents bigint not null check(charge_cents>0),
  state text not null default 'DRAFT' check(state in ('DRAFT','APPROVED','SUBMITTING','RECEIVED','UNKNOWN')),
  enrollment_id uuid,
  stedi_claim_id text unique,
  stedi_submission_id text unique,
  vendor_status text,
  vendor_reported_by text,
  reported_paid_cents bigint,
  last_status_at timestamptz,
  created_at timestamptz not null default now()
);
create index maj_billing_claims_clinic_idx on public.maj_billing_claims(clinic_id,created_at desc);
create table public.maj_billing_remittances (
  clinic_id uuid not null references public.maj_billing_clinics(id),
  claim_id uuid not null references public.maj_billing_claims(id),
  transaction_id uuid not null,
  payer_claim_control_number text,
  paid_cents bigint not null,
  patient_responsibility_cents bigint,
  claim_status_code text,
  recorded_by uuid not null references auth.users(id),
  recorded_at timestamptz not null default now(),
  bank_receipt_verified boolean not null default false check(not bank_receipt_verified),
  primary key(claim_id,transaction_id)
);
create table public.maj_billing_audit (
  id bigint generated always as identity primary key,
  clinic_id uuid not null references public.maj_billing_clinics(id),
  actor_id uuid not null references auth.users(id),
  claim_id uuid references public.maj_billing_claims(id),
  event text not null,
  recorded_at timestamptz not null default now()
);
alter table public.maj_billing_clinics enable row level security;
alter table public.maj_billing_members enable row level security;
alter table public.maj_billing_claims enable row level security;
alter table public.maj_billing_remittances enable row level security;
alter table public.maj_billing_audit enable row level security;
-- Explicitly deny all direct anonymous/authenticated data access.
-- The server uses service_role only after verifying auth and membership per request.
revoke all on public.maj_billing_clinics,public.maj_billing_members,public.maj_billing_claims,public.maj_billing_remittances,public.maj_billing_audit from public,anon,authenticated;
grant all on public.maj_billing_clinics,public.maj_billing_members,public.maj_billing_claims,public.maj_billing_remittances,public.maj_billing_audit to service_role;
grant usage,select on sequence public.maj_billing_audit_id_seq to service_role;
commit;
