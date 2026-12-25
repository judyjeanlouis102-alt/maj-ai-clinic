-- Proposed migration, AFTER billing-workflow.sql; not applied.
-- Only reviewed/provisioned policy and evidence are trusted. No client CRUD.
begin;
create table public.maj_rule_profiles (
 id uuid primary key default gen_random_uuid(),
 clinic_id uuid not null references public.maj_billing_clinics(id),
 pack jsonb not null check(jsonb_typeof(pack)='object' and pack->>'mode'='reviewed'),
 approved_by uuid not null references auth.users(id),
 approved_at timestamptz not null default now(),
 active boolean not null default false,
 unique(clinic_id,id)
);
create table public.maj_rule_claim_evidence (
 clinic_id uuid not null references public.maj_billing_clinics(id),
 claim_id uuid not null references public.maj_billing_claims(id),
 profile_id uuid not null,
 payload_digest text not null check(payload_digest ~ '^[a-f0-9]{64}$'),
 evidence jsonb not null check(jsonb_typeof(evidence)='object' and evidence->>'mode'='reviewed'),
 payment_expectation jsonb,
 denial_evidence jsonb,
 approved_by uuid not null references auth.users(id),
 approved_at timestamptz not null default now(),
 active boolean not null default false,
 primary key(clinic_id,claim_id),
 foreign key(clinic_id,profile_id) references public.maj_rule_profiles(clinic_id,id)
);
alter table public.maj_rule_profiles enable row level security;
alter table public.maj_rule_claim_evidence enable row level security;
revoke all on public.maj_rule_profiles,public.maj_rule_claim_evidence from public,anon,authenticated;
grant select,insert,update,delete on public.maj_rule_profiles,public.maj_rule_claim_evidence to service_role;
commit;
