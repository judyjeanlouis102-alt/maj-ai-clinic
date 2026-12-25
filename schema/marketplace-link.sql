-- Proposed MAJClinic schema extension (not applied).
-- Only an authorized admin may provision a cross-project provider link after
-- verifying both accounts and clinic membership. Never auto-link from email.
create table public.maj_marketplace_provider_links (
  clinic_id uuid not null references public.maj_billing_clinics(id),
  user_id uuid not null references auth.users(id),
  marketplace_user_id uuid not null,
  marketplace_provider_id uuid not null,
  approved boolean not null default false,
  primary key (clinic_id,user_id),
  foreign key(clinic_id,user_id) references public.maj_billing_members(clinic_id,user_id)
);
alter table public.maj_marketplace_provider_links enable row level security;
revoke all on public.maj_marketplace_provider_links from public,anon,authenticated;
grant all on public.maj_marketplace_provider_links to service_role;
