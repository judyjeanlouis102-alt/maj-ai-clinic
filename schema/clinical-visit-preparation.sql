-- Apply only AFTER clinical-scribe-preparation.sql on a separately approved
-- database. No public patients, vendor calls, external links in logs, or claims.
begin;
create table maj_scribe_private.maj_video_rooms (
 clinic_id uuid not null, actor_id uuid not null,
 room_url text not null check(room_url ~ '^https://doxy\.me/[A-Za-z0-9_-]{3,80}$' and lower(split_part(room_url,'/',4)) not in ('signin','sign-in','login','help','support','pricing','register','signup','sign-up','dashboard')),
 verified_by uuid not null references auth.users(id),
 approval_ref text not null check(length(approval_ref) between 6 and 150),
 approved_until timestamptz not null,
 active boolean not null default false,
 primary key(clinic_id,actor_id),
 foreign key(clinic_id,actor_id) references maj_scribe_private.maj_scribe_members(clinic_id,actor_id),
 check(verified_by<>actor_id)
);
create table maj_scribe_private.maj_virtual_encounters (
 encounter_id uuid primary key references maj_scribe_private.maj_scribe_encounters(id),
 status text not null default 'not_started' check(status in ('not_started','clinician_started','clinician_completed')),
 started_at timestamptz, completed_at timestamptz,
 check((status='not_started' and started_at is null and completed_at is null) or
       (status='clinician_started' and started_at is not null and completed_at is null) or
       (status='clinician_completed' and started_at is not null and completed_at>=started_at))
);
create table maj_scribe_private.maj_visit_billing_members (
 clinic_id uuid not null, actor_id uuid not null references auth.users(id),
 active boolean not null default false,
 primary key(clinic_id,actor_id)
);
create table maj_scribe_private.maj_visit_handoffs (
 id uuid primary key default gen_random_uuid(),
 encounter_id uuid not null unique references maj_scribe_private.maj_scribe_encounters(id),
 note_id uuid not null unique references maj_scribe_private.maj_scribe_notes(id),
 clinic_id uuid not null,
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(),
 status text not null default 'review_required' check(status='review_required')
);
create table maj_scribe_private.maj_visit_events (
 id bigint generated always as identity primary key,
 encounter_id uuid not null references maj_scribe_private.maj_scribe_encounters(id),
 actor_id uuid not null references auth.users(id),
 event text not null check(event in ('room_access','visit_started','visit_completed','billing_handoff','billing_review')),
 created_at timestamptz not null default now()
);
alter table maj_scribe_private.maj_video_rooms enable row level security;
alter table maj_scribe_private.maj_virtual_encounters enable row level security;
alter table maj_scribe_private.maj_visit_billing_members enable row level security;
alter table maj_scribe_private.maj_visit_handoffs enable row level security;
alter table maj_scribe_private.maj_visit_events enable row level security;
revoke all on maj_scribe_private.maj_video_rooms,maj_scribe_private.maj_virtual_encounters,maj_scribe_private.maj_visit_billing_members,maj_scribe_private.maj_visit_handoffs,maj_scribe_private.maj_visit_events from public,anon,authenticated,service_role;
create function maj_scribe_private.maj_visit_access(p_actor uuid,p_encounter uuid,p_action text,p_attested boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v maj_scribe_private.maj_virtual_encounters%rowtype; r text;
begin
 -- The encounter must be explicitly provisioned as virtual, with an active
 -- clinician assignment and membership. A provider room is never inferred.
 select v0.* into v from maj_scribe_private.maj_virtual_encounters v0
 join maj_scribe_private.maj_scribe_encounters e on e.id=v0.encounter_id
 join maj_scribe_private.maj_scribe_members m using(clinic_id,actor_id)
 where v0.encounter_id=p_encounter and e.actor_id=p_actor and e.active and m.active
 for update of v0,e,m;
 if not found then raise exception 'Not authorized'; end if;
 select room.room_url into r from maj_scribe_private.maj_video_rooms room
 join maj_scribe_private.maj_scribe_encounters e on e.clinic_id=room.clinic_id and e.actor_id=room.actor_id
 where e.id=p_encounter and room.active and room.approved_until>now() for update of room;
 if p_action='read' then
  if r is not null and v.status<>'clinician_completed' then
   insert into maj_scribe_private.maj_visit_events(encounter_id,actor_id,event) values(p_encounter,p_actor,'room_access');
  end if;
 elsif p_action='start' then
  if r is null or p_attested is distinct from true or v.status<>'not_started' then raise exception 'Visit not ready'; end if;
  update maj_scribe_private.maj_virtual_encounters set status='clinician_started',started_at=now() where encounter_id=p_encounter returning * into v;
  insert into maj_scribe_private.maj_visit_events(encounter_id,actor_id,event) values(p_encounter,p_actor,'visit_started');
 elsif p_action='complete' then
  if v.status<>'clinician_started' then raise exception 'Visit not started'; end if;
  update maj_scribe_private.maj_virtual_encounters set status='clinician_completed',completed_at=now() where encounter_id=p_encounter returning * into v;
  insert into maj_scribe_private.maj_visit_events(encounter_id,actor_id,event) values(p_encounter,p_actor,'visit_completed');
 else raise exception 'Invalid action';
 end if;
 return jsonb_build_object('status',v.status,'started_at',v.started_at,'completed_at',v.completed_at,
  'room_url',case when v.status='clinician_completed' then null else r end);
end;$$;
create function maj_scribe_private.maj_visit_handoff(p_actor uuid,p_encounter uuid,p_note uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare c uuid; h uuid;
begin
 select e.clinic_id into c from maj_scribe_private.maj_scribe_encounters e
 join maj_scribe_private.maj_scribe_members m using(clinic_id,actor_id)
 join maj_scribe_private.maj_virtual_encounters v on v.encounter_id=e.id
 join maj_scribe_private.maj_scribe_notes n on n.encounter_id=e.id
 where e.id=p_encounter and e.actor_id=p_actor and e.active and m.active
   and v.status='clinician_completed' and n.id=p_note and n.actor_id=p_actor and n.status='reviewed_unsigned'
 for update of e,m,v,n;
 if not found then raise exception 'Not authorized or visit/note not ready'; end if;
 select id into h from maj_scribe_private.maj_visit_handoffs where note_id=p_note and encounter_id=p_encounter and clinic_id=c and created_by=p_actor;
 if found then return h; end if;
 insert into maj_scribe_private.maj_visit_handoffs(encounter_id,note_id,clinic_id,created_by) values(p_encounter,p_note,c,p_actor) returning id into h;
 insert into maj_scribe_private.maj_visit_events(encounter_id,actor_id,event) values(p_encounter,p_actor,'billing_handoff');
 return h;
end;$$;
create function maj_scribe_private.maj_visit_billing_list(p_actor uuid)
returns table(id uuid,encounter_id uuid,note_id uuid,encounter_at timestamptz,created_at timestamptz,status text)
language sql stable security definer set search_path='' as $$
 select h.id,h.encounter_id,h.note_id,e.encounter_at,h.created_at,h.status
 from maj_scribe_private.maj_visit_handoffs h
 join maj_scribe_private.maj_visit_billing_members m on m.clinic_id=h.clinic_id
 join maj_scribe_private.maj_scribe_encounters e on e.id=h.encounter_id and e.clinic_id=h.clinic_id
 where m.actor_id=p_actor and m.active order by h.created_at desc limit 100;
$$;
create function maj_scribe_private.maj_visit_billing_read(p_actor uuid,p_handoff uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb; eid uuid;
begin
 select jsonb_build_object('handoff_id',h.id,'encounter_id',h.encounter_id,'note_id',h.note_id,
 'encounter_at',e.encounter_at,'note',n.note,'note_status',n.status,'status',h.status,'modality','telehealth'),h.encounter_id
 into result,eid
 from maj_scribe_private.maj_visit_handoffs h
 join maj_scribe_private.maj_visit_billing_members m on m.clinic_id=h.clinic_id
 join maj_scribe_private.maj_scribe_encounters e on e.id=h.encounter_id and e.clinic_id=h.clinic_id
 join maj_scribe_private.maj_scribe_notes n on n.id=h.note_id and n.encounter_id=h.encounter_id
 where h.id=p_handoff and m.actor_id=p_actor and m.active for update of m;
 if not found then raise exception 'Not authorized'; end if;
 insert into maj_scribe_private.maj_visit_events(encounter_id,actor_id,event) values(eid,p_actor,'billing_review');
 return result;
end;$$;
create function public.maj_visit_access(p_actor uuid,p_encounter uuid,p_action text,p_attested boolean default false)
returns jsonb language sql security invoker set search_path='' as $$select maj_scribe_private.maj_visit_access(p_actor,p_encounter,p_action,p_attested);$$;
create function public.maj_visit_handoff(p_actor uuid,p_encounter uuid,p_note uuid)
returns uuid language sql security invoker set search_path='' as $$select maj_scribe_private.maj_visit_handoff(p_actor,p_encounter,p_note);$$;
create function public.maj_visit_billing_list(p_actor uuid)
returns table(id uuid,encounter_id uuid,note_id uuid,encounter_at timestamptz,created_at timestamptz,status text)
language sql stable security invoker set search_path='' as $$select * from maj_scribe_private.maj_visit_billing_list(p_actor);$$;
create function public.maj_visit_billing_read(p_actor uuid,p_handoff uuid)
returns jsonb language sql security invoker set search_path='' as $$select maj_scribe_private.maj_visit_billing_read(p_actor,p_handoff);$$;
revoke all on function maj_scribe_private.maj_visit_access(uuid,uuid,text,boolean),maj_scribe_private.maj_visit_handoff(uuid,uuid,uuid),maj_scribe_private.maj_visit_billing_list(uuid),maj_scribe_private.maj_visit_billing_read(uuid,uuid),public.maj_visit_access(uuid,uuid,text,boolean),public.maj_visit_handoff(uuid,uuid,uuid),public.maj_visit_billing_list(uuid),public.maj_visit_billing_read(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function maj_scribe_private.maj_visit_access(uuid,uuid,text,boolean),maj_scribe_private.maj_visit_handoff(uuid,uuid,uuid),maj_scribe_private.maj_visit_billing_list(uuid),maj_scribe_private.maj_visit_billing_read(uuid,uuid),public.maj_visit_access(uuid,uuid,text,boolean),public.maj_visit_handoff(uuid,uuid,uuid),public.maj_visit_billing_list(uuid),public.maj_visit_billing_read(uuid,uuid) to service_role;
commit;
