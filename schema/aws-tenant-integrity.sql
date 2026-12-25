-- Proposed only, after 4 earlier billing/scheduling schema files.
-- Refuse migration if legacy cross-tenant rows exist. Never auto-delete data.
begin;
alter table public.maj_billing_remittances
 add constraint maj_remittance_claim_tenant_fk
 foreign key (clinic_id, claim_id) references public.maj_billing_claims(clinic_id,id);
alter table public.maj_billing_audit
 add constraint maj_audit_claim_tenant_fk
 foreign key (clinic_id, claim_id) references public.maj_billing_claims(clinic_id,id);
alter table public.maj_rule_claim_evidence
 add constraint maj_rule_evidence_claim_tenant_fk
 foreign key (clinic_id, claim_id) references public.maj_billing_claims(clinic_id,id);
commit;
