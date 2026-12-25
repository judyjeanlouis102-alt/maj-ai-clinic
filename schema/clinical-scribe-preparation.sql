-- Apply ONLY on the independently approved clinical database, following review.
-- Not a hosted migration. Existing rows are not imported automatically.
begin;
create schema maj_scribe_private;
revoke all on schema maj_scribe_private from public,anon,authenticated,service_role;
grant usage on schema maj_scribe_private to service_role;
create table maj_scribe_private.maj_scribe_members (
 clinic_id uuid not null,
 actor_id uuid not null references auth.users(id),
 active boolean not null default false,
 primary key(clinic_id,actor_id)
);
create table maj_scribe_private.maj_scribe_encounters (
 id uuid primary key default gen_random_uuid(),
 clinic_id uuid not null,
 actor_id uuid not null,
 patient_label text not null check(length(patient_label) between 1 and 200),
 encounter_at timestamptz not null,
 active boolean not null default false,
 foreign key(clinic_id,actor_id) references maj_scribe_private.maj_scribe_members(clinic_id,actor_id)
);
create table maj_scribe_private.maj_scribe_notes (
 id uuid primary key default gen_random_uuid(),
 encounter_id uuid not null references maj_scribe_private.maj_scribe_encounters(id),
 actor_id uuid not null references auth.users(id),
 request_id uuid not null,
 note jsonb not null,
 created_at timestamptz not null default now(),
 status text not null default 'reviewed_unsigned' check(status='reviewed_unsigned'),
 unique(actor_id,request_id)
);
create table maj_scribe_private.maj_scribe_events (
 id bigint generated always as identity primary key,
 encounter_id uuid not null references maj_scribe_private.maj_scribe_encounters(id),
 actor_id uuid not null references auth.users(id),
 event text not null check(event in ('history_view','dictation_requested','note_saved')),
 created_at timestamptz not null default now()
);
create index maj_scribe_encounter_actor_idx on maj_scribe_private.maj_scribe_encounters(actor_id,active);
create index maj_scribe_events_limit_idx on maj_scribe_private.maj_scribe_events(actor_id,event,created_at);
create index maj_scribe_notes_encounter_idx on maj_scribe_private.maj_scribe_notes(encounter_id,created_at);
alter table maj_scribe_private.maj_scribe_members enable row level security;
alter table maj_scribe_private.maj_scribe_encounters enable row level security;
alter table maj_scribe_private.maj_scribe_notes enable row level security;
alter table maj_scribe_private.maj_scribe_events enable row level security;
revoke all on maj_scribe_private.maj_scribe_members,maj_scribe_private.maj_scribe_encounters,maj_scribe_private.maj_scribe_notes,maj_scribe_private.maj_scribe_events from public,anon,authenticated,service_role;
-- The server key may invoke only the scoped RPCs for this workflow.
-- Functions run as the schema owner, with exact actor checks, fixed search path
-- and explicit restricted execute privileges; no direct client access.
create function maj_scribe_private.maj_scribe_check(p_actor uuid,p_encounter uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from maj_scribe_private.maj_scribe_encounters e join maj_scribe_private.maj_scribe_members m using(clinic_id,actor_id)
 where e.id=p_encounter and e.actor_id=p_actor and e.active and m.active);
$$;
create function maj_scribe_private.maj_scribe_list(p_actor uuid) returns table(id uuid,patient_label text,encounter_at timestamptz)
language sql stable security definer set search_path='' as $$
 select e.id,e.patient_label,e.encounter_at from maj_scribe_private.maj_scribe_encounters e join maj_scribe_private.maj_scribe_members m using(clinic_id,actor_id)
 where e.actor_id=p_actor and e.active and m.active order by e.encounter_at desc limit 100;
$$;
create function maj_scribe_private.maj_scribe_history(p_actor uuid,p_encounter uuid) returns table(id uuid,note jsonb,created_at timestamptz,status text)
language plpgsql security definer set search_path='' as $$
begin
 perform 1 from maj_scribe_private.maj_scribe_encounters e join maj_scribe_private.maj_scribe_members m using(clinic_id,actor_id)
 where e.id=p_encounter and e.actor_id=p_actor and e.active and m.active for update of e,m;
 if not found then raise exception 'Not authorized'; end if;
 insert into maj_scribe_private.maj_scribe_events(encounter_id,actor_id,event) values(p_encounter,p_actor,'history_view');
 return query select n.id,n.note,n.created_at,n.status from maj_scribe_private.maj_scribe_notes n where n.encounter_id=p_encounter order by n.created_at desc limit 100;
end;$$;
create function maj_scribe_private.maj_scribe_save(p_actor uuid,p_encounter uuid,p_note jsonb,p_request uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare result uuid; k text;
begin
 perform 1 from maj_scribe_private.maj_scribe_encounters e join maj_scribe_private.maj_scribe_members m using(clinic_id,actor_id)
 where e.id=p_encounter and e.actor_id=p_actor and e.active and m.active for update of e,m;
 if not found then raise exception 'Not authorized'; end if;
 if jsonb_typeof(p_note) is distinct from 'object' or (select count(*) from jsonb_object_keys(p_note)) <> 4 then raise exception 'Invalid note'; end if;
 foreach k in array array['subjective','objective','assessment','plan'] loop
  if jsonb_typeof(p_note->k) is distinct from 'string' or length(btrim(p_note->>k)) not between 1 and 12000 then raise exception 'Invalid note'; end if;
 end loop;
 select n.id into result from maj_scribe_private.maj_scribe_notes n where n.actor_id=p_actor and n.request_id=p_request and n.encounter_id=p_encounter and n.note=p_note;
 if found then return result; end if;
 insert into maj_scribe_private.maj_scribe_notes(encounter_id,actor_id,request_id,note) values(p_encounter,p_actor,p_request,p_note) returning id into result;
 insert into maj_scribe_private.maj_scribe_events(encounter_id,actor_id,event) values(p_encounter,p_actor,'note_saved');
 return result;
end;$$;
create function maj_scribe_private.maj_scribe_dictation_event(p_actor uuid,p_encounter uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
 -- Serialize per clinician even across different encounters/clinics.
 perform pg_advisory_xact_lock(hashtextextended(p_actor::text,0));
 perform 1 from maj_scribe_private.maj_scribe_encounters e join maj_scribe_private.maj_scribe_members m using(clinic_id,actor_id)
 where e.id=p_encounter and e.actor_id=p_actor and e.active and m.active for update of e,m;
 if not found then raise exception 'Not authorized'; end if;
 if (select count(*) from maj_scribe_private.maj_scribe_events where actor_id=p_actor and event='dictation_requested' and created_at>now()-interval '1 hour')>=12 then raise exception 'Dictation limit'; end if;
 insert into maj_scribe_private.maj_scribe_events(encounter_id,actor_id,event) values(p_encounter,p_actor,'dictation_requested');
end;$$;
revoke all on function maj_scribe_private.maj_scribe_check(uuid,uuid),maj_scribe_private.maj_scribe_list(uuid),maj_scribe_private.maj_scribe_history(uuid,uuid),maj_scribe_private.maj_scribe_save(uuid,uuid,jsonb,uuid),maj_scribe_private.maj_scribe_dictation_event(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function maj_scribe_private.maj_scribe_check(uuid,uuid),maj_scribe_private.maj_scribe_list(uuid),maj_scribe_private.maj_scribe_history(uuid,uuid),maj_scribe_private.maj_scribe_save(uuid,uuid,jsonb,uuid),maj_scribe_private.maj_scribe_dictation_event(uuid,uuid) to service_role;
-- Exposed RPCs are SECURITY INVOKER; only the service role can execute.
create function public.maj_scribe_check(p_actor uuid,p_encounter uuid) returns boolean
language sql stable security invoker set search_path='' as $$ select maj_scribe_private.maj_scribe_check(p_actor,p_encounter); $$;
create function public.maj_scribe_list(p_actor uuid) returns table(id uuid,patient_label text,encounter_at timestamptz)
language sql stable security invoker set search_path='' as $$ select * from maj_scribe_private.maj_scribe_list(p_actor); $$;
create function public.maj_scribe_history(p_actor uuid,p_encounter uuid) returns table(id uuid,note jsonb,created_at timestamptz,status text)
language sql security invoker set search_path='' as $$ select * from maj_scribe_private.maj_scribe_history(p_actor,p_encounter); $$;
create function public.maj_scribe_save(p_actor uuid,p_encounter uuid,p_note jsonb,p_request uuid) returns uuid
language sql security invoker set search_path='' as $$ select maj_scribe_private.maj_scribe_save(p_actor,p_encounter,p_note,p_request); $$;
create function public.maj_scribe_dictation_event(p_actor uuid,p_encounter uuid) returns void
language sql security invoker set search_path='' as $$ select maj_scribe_private.maj_scribe_dictation_event(p_actor,p_encounter); $$;
revoke all on function public.maj_scribe_check(uuid,uuid),public.maj_scribe_list(uuid),public.maj_scribe_history(uuid,uuid),public.maj_scribe_save(uuid,uuid,jsonb,uuid),public.maj_scribe_dictation_event(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.maj_scribe_check(uuid,uuid),public.maj_scribe_list(uuid),public.maj_scribe_history(uuid,uuid),public.maj_scribe_save(uuid,uuid,jsonb,uuid),public.maj_scribe_dictation_event(uuid,uuid) to service_role;
commit;
