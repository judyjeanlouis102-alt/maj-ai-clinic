-- Administrative refill requests only. Apply manually only after independent clinical approval
-- and clinical-scribe-preparation.sql. Do not run on the public environment.
begin;
create table maj_scribe_private.maj_refill_patient_links(
 encounter_id uuid primary key references maj_scribe_private.maj_scribe_encounters(id),
 clinic_id uuid not null, patient_id uuid not null,
 verified_until timestamptz not null, source_ref text not null check(length(source_ref) between 1 and 200)
);
create table maj_scribe_private.maj_refill_medications(
 id uuid primary key default gen_random_uuid(), clinic_id uuid not null, patient_id uuid not null,
 name text not null check(length(name) between 1 and 200), strength text not null check(length(strength) between 1 and 100),
 directions text not null check(length(directions) between 1 and 1000),
 source_ref text not null check(length(source_ref) between 1 and 200),
 active boolean not null default false, noncontrolled_verified boolean not null default false, verified_until timestamptz not null,
 unique(clinic_id,patient_id,id)
);
create table maj_scribe_private.maj_refill_pharmacies(
 id uuid primary key default gen_random_uuid(), clinic_id uuid not null,
 label text not null check(length(label) between 1 and 200),
 source_ref text not null check(length(source_ref) between 1 and 200), active boolean not null default false, verified_until timestamptz not null,
 unique(clinic_id,id)
);
create table maj_scribe_private.maj_refill_prescribers(
 clinic_id uuid not null, actor_id uuid not null, active boolean not null default false, verified_until timestamptz not null,
 credential_review_ref text not null check(length(credential_review_ref) between 1 and 200),
 primary key(clinic_id,actor_id),
 foreign key(clinic_id,actor_id) references maj_scribe_private.maj_scribe_members(clinic_id,actor_id)
);
create table maj_scribe_private.maj_refill_requests(
 id uuid primary key default gen_random_uuid(), encounter_id uuid not null references maj_scribe_private.maj_scribe_encounters(id),
 clinic_id uuid not null, patient_id uuid not null, medication_id uuid not null, pharmacy_id uuid not null, actor_id uuid not null references auth.users(id),
 request_id uuid not null, medication_snapshot jsonb not null, pharmacy_snapshot jsonb not null,
 source text not null check(source in ('Patient request','Pharmacy request','Encounter')),
 reason text not null check(reason in ('Routine renewal request','No refills remaining','Pharmacy requested renewal','Patient requested follow-up')),
 status text not null default 'Requested' check(status in ('Requested','In review','Follow-up required','Ready for prescriber handoff','Not approved','Closed')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(actor_id,request_id),
 foreign key(clinic_id,patient_id,medication_id) references maj_scribe_private.maj_refill_medications(clinic_id,patient_id,id),
 foreign key(clinic_id,pharmacy_id) references maj_scribe_private.maj_refill_pharmacies(clinic_id,id)
);
create unique index maj_refill_open_unique on maj_scribe_private.maj_refill_requests(clinic_id,patient_id,medication_id)
 where status not in ('Not approved','Closed');
create index maj_refill_encounter_idx on maj_scribe_private.maj_refill_requests(encounter_id,created_at desc);
create table maj_scribe_private.maj_refill_events(
 id bigint generated always as identity primary key,
 encounter_id uuid not null references maj_scribe_private.maj_scribe_encounters(id),
 refill_id uuid references maj_scribe_private.maj_refill_requests(id), actor_id uuid not null references auth.users(id),
 event text not null check(event in ('list','create','transition')), outcome text, reason text, review_note text, checks boolean[],
 created_at timestamptz not null default now()
);
do $$ declare t text; begin
 foreach t in array array['maj_refill_patient_links','maj_refill_medications','maj_refill_pharmacies','maj_refill_prescribers','maj_refill_requests','maj_refill_events'] loop
 execute format('alter table maj_scribe_private.%I enable row level security',t);
 execute format('revoke all on maj_scribe_private.%I from public,anon,authenticated,service_role',t);
 end loop;
end $$;
-- Every function uses the exact verified actor, assigned active encounter, active clinic membership,
-- and explicit independently provisioned stable patient mapping, not display-name matching.
create function maj_scribe_private.maj_refill_context(p_actor uuid,p_encounter uuid)
returns maj_scribe_private.maj_refill_patient_links
language plpgsql security definer set search_path='' as $$
declare link maj_scribe_private.maj_refill_patient_links;
begin
 select l.* into link from maj_scribe_private.maj_refill_patient_links l
 join maj_scribe_private.maj_scribe_encounters e on e.id=l.encounter_id and e.clinic_id=l.clinic_id
 join maj_scribe_private.maj_scribe_members m on m.clinic_id=e.clinic_id and m.actor_id=e.actor_id
 where e.id=p_encounter and e.actor_id=p_actor and e.active and m.active and l.verified_until>now()
 for update of l,e,m;
 if not found then raise exception 'Not authorized'; end if;
 return link;
end $$;
create function maj_scribe_private.maj_refill_can_review(p_actor uuid,p_clinic uuid)
returns boolean language sql security definer set search_path='' as $$
 select exists(select 1 from maj_scribe_private.maj_refill_prescribers p where p.clinic_id=p_clinic and p.actor_id=p_actor and p.active and p.verified_until>now());
$$;
create function maj_scribe_private.maj_refill_list(p_actor uuid,p_encounter uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare ctx maj_scribe_private.maj_refill_patient_links;
begin
 ctx:=maj_scribe_private.maj_refill_context(p_actor,p_encounter);
 insert into maj_scribe_private.maj_refill_events(encounter_id,actor_id,event) values(p_encounter,p_actor,'list');
 return jsonb_build_object(
 'canReview',maj_scribe_private.maj_refill_can_review(p_actor,ctx.clinic_id),
 'medications',coalesce((select jsonb_agg(to_jsonb(m)) from (select id,name,strength,directions from maj_scribe_private.maj_refill_medications where clinic_id=ctx.clinic_id and patient_id=ctx.patient_id and active and noncontrolled_verified and verified_until>now() order by name limit 150) m),'[]'::jsonb),
 'pharmacies',coalesce((select jsonb_agg(to_jsonb(p)) from (select id,label from maj_scribe_private.maj_refill_pharmacies where clinic_id=ctx.clinic_id and active and verified_until>now() order by label limit 150) p),'[]'::jsonb),
 'requests',coalesce((select jsonb_agg(to_jsonb(r)) from (
  select r.id,r.medication_snapshot,r.pharmacy_snapshot,r.source,r.reason,r.status,r.created_at,r.updated_at,
  coalesce((select jsonb_agg(jsonb_build_object('outcome',h.outcome,'reason',h.reason,'review_note',h.review_note,'created_at',h.created_at) order by h.created_at,h.id) from maj_scribe_private.maj_refill_events h where h.refill_id=r.id),'[]'::jsonb) as history
  from maj_scribe_private.maj_refill_requests r where r.encounter_id=p_encounter and r.clinic_id=ctx.clinic_id and r.patient_id=ctx.patient_id order by r.created_at desc limit 100
 ) r),'[]'::jsonb));
end $$;
create function maj_scribe_private.maj_refill_create(p_actor uuid,p_encounter uuid,p_medication uuid,p_pharmacy uuid,p_source text,p_reason text,p_request uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare ctx maj_scribe_private.maj_refill_patient_links; meds maj_scribe_private.maj_refill_medications; ph maj_scribe_private.maj_refill_pharmacies; result uuid;
begin
 ctx:=maj_scribe_private.maj_refill_context(p_actor,p_encounter);
 -- Exact-input retry returns the existing request, without duplicate event or prescription.
 select id into result from maj_scribe_private.maj_refill_requests where actor_id=p_actor and request_id=p_request and encounter_id=p_encounter and clinic_id=ctx.clinic_id and patient_id=ctx.patient_id and medication_id=p_medication and pharmacy_id=p_pharmacy and source=p_source and reason=p_reason;
 if found then return result; end if;
 select * into meds from maj_scribe_private.maj_refill_medications where id=p_medication and clinic_id=ctx.clinic_id and patient_id=ctx.patient_id and active and noncontrolled_verified and verified_until>now() for update;
 if not found then raise exception 'Medication unavailable'; end if;
 select * into ph from maj_scribe_private.maj_refill_pharmacies where id=p_pharmacy and clinic_id=ctx.clinic_id and active and verified_until>now() for update;
 if not found then raise exception 'Pharmacy unavailable'; end if;
 insert into maj_scribe_private.maj_refill_requests(encounter_id,clinic_id,patient_id,medication_id,pharmacy_id,actor_id,request_id,medication_snapshot,pharmacy_snapshot,source,reason)
 values(p_encounter,ctx.clinic_id,ctx.patient_id,p_medication,p_pharmacy,p_actor,p_request,
 jsonb_build_object('name',meds.name,'strength',meds.strength,'directions',meds.directions,'source_ref',meds.source_ref),
 jsonb_build_object('label',ph.label,'source_ref',ph.source_ref),p_source,p_reason) returning id into result;
 insert into maj_scribe_private.maj_refill_events(encounter_id,refill_id,actor_id,event,outcome,reason) values(p_encounter,result,p_actor,'create','Requested','Request received');
 return result;
end $$;
create function maj_scribe_private.maj_refill_transition(p_actor uuid,p_encounter uuid,p_refill uuid,p_expected text,p_to text,p_reason text,p_note text,p_checks boolean[])
returns text language plpgsql security definer set search_path='' as $$
declare ctx maj_scribe_private.maj_refill_patient_links; req maj_scribe_private.maj_refill_requests; allowed boolean:=false;
begin
 ctx:=maj_scribe_private.maj_refill_context(p_actor,p_encounter);
 perform 1 from maj_scribe_private.maj_refill_prescribers where clinic_id=ctx.clinic_id and actor_id=p_actor and active and verified_until>now() for update;
 if not found then raise exception 'Prescriber review required'; end if;
 select * into req from maj_scribe_private.maj_refill_requests where id=p_refill and encounter_id=p_encounter and clinic_id=ctx.clinic_id and patient_id=ctx.patient_id for update;
 if not found or req.status is distinct from p_expected or length(btrim(p_note)) not between 1 and 2000 or p_note is null or cardinality(p_checks) is distinct from 4 or array_position(p_checks,null) is not null then raise exception 'Invalid review'; end if;
 allowed:=case
 when req.status in ('Requested','Follow-up required') then (p_to='In review' and p_reason='Review started') or (p_to='Closed' and p_reason='Request withdrawn')
 when req.status='In review' then
  (p_to='Ready for prescriber handoff' and p_reason='Clinician review complete' and p_checks=array[true,true,true,true])
  or (p_to='Follow-up required' and p_reason in ('Needs updated visit or monitoring','Medication reconciliation needed','Pharmacy needs clarification'))
  or (p_to='Not approved' and p_reason='Not appropriate for renewal')
  or (p_to='Closed' and p_reason='Request withdrawn')
 when req.status='Ready for prescriber handoff' then p_to='Closed' and p_reason='Handoff closed in practice workflow'
 else false end;
 if allowed is distinct from true then raise exception 'Transition unavailable'; end if;
 if p_to='Ready for prescriber handoff' then
  perform 1 from maj_scribe_private.maj_refill_medications m where m.id=req.medication_id and m.clinic_id=ctx.clinic_id and m.patient_id=ctx.patient_id and m.active and m.noncontrolled_verified and m.verified_until>now() and req.medication_snapshot=jsonb_build_object('name',m.name,'strength',m.strength,'directions',m.directions,'source_ref',m.source_ref) for update;
  if not found then raise exception 'Medication record changed or unavailable'; end if;
  perform 1 from maj_scribe_private.maj_refill_pharmacies p where p.id=req.pharmacy_id and p.clinic_id=ctx.clinic_id and p.active and p.verified_until>now() and req.pharmacy_snapshot=jsonb_build_object('label',p.label,'source_ref',p.source_ref) for update;
  if not found then raise exception 'Pharmacy record changed or unavailable'; end if;
 end if;
 update maj_scribe_private.maj_refill_requests set status=p_to,updated_at=now() where id=req.id;
 insert into maj_scribe_private.maj_refill_events(encounter_id,refill_id,actor_id,event,outcome,reason,review_note,checks) values(p_encounter,req.id,p_actor,'transition',p_to,p_reason,p_note,p_checks);
 return p_to;
end $$;
revoke all on function maj_scribe_private.maj_refill_context(uuid,uuid),maj_scribe_private.maj_refill_can_review(uuid,uuid) from public,anon,authenticated,service_role;
revoke all on function maj_scribe_private.maj_refill_list(uuid,uuid),maj_scribe_private.maj_refill_create(uuid,uuid,uuid,uuid,text,text,uuid),maj_scribe_private.maj_refill_transition(uuid,uuid,uuid,text,text,text,text,boolean[]) from public,anon,authenticated,service_role;
grant execute on function maj_scribe_private.maj_refill_list(uuid,uuid),maj_scribe_private.maj_refill_create(uuid,uuid,uuid,uuid,text,text,uuid),maj_scribe_private.maj_refill_transition(uuid,uuid,uuid,text,text,text,text,boolean[]) to service_role;
create function public.maj_refill_list(p_actor uuid,p_encounter uuid) returns jsonb language sql security invoker set search_path='' as $$ select maj_scribe_private.maj_refill_list(p_actor,p_encounter); $$;
create function public.maj_refill_create(p_actor uuid,p_encounter uuid,p_medication uuid,p_pharmacy uuid,p_source text,p_reason text,p_request uuid) returns uuid language sql security invoker set search_path='' as $$ select maj_scribe_private.maj_refill_create(p_actor,p_encounter,p_medication,p_pharmacy,p_source,p_reason,p_request); $$;
create function public.maj_refill_transition(p_actor uuid,p_encounter uuid,p_refill uuid,p_expected text,p_to text,p_reason text,p_note text,p_checks boolean[]) returns text language sql security invoker set search_path='' as $$ select maj_scribe_private.maj_refill_transition(p_actor,p_encounter,p_refill,p_expected,p_to,p_reason,p_note,p_checks); $$;
revoke all on function public.maj_refill_list(uuid,uuid),public.maj_refill_create(uuid,uuid,uuid,uuid,text,text,uuid),public.maj_refill_transition(uuid,uuid,uuid,text,text,text,text,boolean[]) from public,anon,authenticated,service_role;
grant execute on function public.maj_refill_list(uuid,uuid),public.maj_refill_create(uuid,uuid,uuid,uuid,text,text,uuid),public.maj_refill_transition(uuid,uuid,uuid,text,text,text,text,boolean[]) to service_role;
commit;
