-- PROPOSED migration only, after Phase 2 and Phase 3; never apply to paused/Free PHI database.
begin;
-- Claim ID and clinic are correlated by server-scoped queries. Enforce relational tenant integrity.
alter table public.maj_billing_claims add constraint maj_claims_clinic_id_id_unique unique(clinic_id,id);
create table public.maj_billing_eligibility_checks (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null,
  claim_id uuid not null,
  payload_digest text not null check(payload_digest ~ '^[a-f0-9]{64}$'),
  service_date date not null,
  state text not null check(state in ('REQUESTING','RECORDED','UNKNOWN')),
  requested_by uuid not null references auth.users(id),
  requested_at timestamptz not null default now(),
  recorded_at timestamptz,
  candidate jsonb,
  constraint maj_eligibility_claim_tenant_fk foreign key(clinic_id,claim_id) references public.maj_billing_claims(clinic_id,id),
  unique(clinic_id,claim_id,payload_digest,service_date)
);
alter table public.maj_billing_eligibility_checks enable row level security;
revoke all on public.maj_billing_eligibility_checks from public,anon,authenticated;
grant select,insert,update on public.maj_billing_eligibility_checks to service_role;
commit;
