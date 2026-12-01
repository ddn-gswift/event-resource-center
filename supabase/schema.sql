-- DDN Event Resource Center: tables, access rules and file storage.
-- Safe to run again. Paste the whole of setup.sql into the Supabase SQL Editor.
--
-- Each table holds one kind of record as JSON (the same shape the app uses),
-- keyed by id. Sign-in is a personal link: the browser signs in anonymously,
-- then claims the link, which ties that browser to one participant.

-- Data tables -----------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array['events','activities','experiences','participants','sessions','packages','sponsorships','deliverables','log_entries'] loop
    execute format('create table if not exists public.%I (id text primary key, data jsonb not null, updated_at timestamptz not null default now())', t);
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

create table if not exists public.access_links (
  token text primary key default replace(gen_random_uuid()::text, '-', ''),
  participant_id text not null,
  created_at timestamptz not null default now()
);
alter table public.access_links enable row level security;

create table if not exists public.link_claims (
  user_id uuid primary key references auth.users on delete cascade,
  participant_id text not null,
  claimed_at timestamptz not null default now()
);
alter table public.link_claims enable row level security;

-- The sample data, kept so a super admin can reset to it.
create table if not exists public.demo_seed (
  collection text not null,
  id text not null,
  data jsonb not null,
  primary key (collection, id)
);
alter table public.demo_seed enable row level security;

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to anon, authenticated;

-- Who is signed in ------------------------------------------------------------

create or replace function public.me() returns text
language sql stable security definer set search_path = public as $$
  select participant_id from link_claims where user_id = auth.uid()
$$;

create or replace function public.me_row() returns jsonb
language sql stable security definer set search_path = public as $$
  select data from participants where id = me()
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(me_row()->>'role' = 'admin', false)
$$;

create or replace function public.is_super_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select is_admin() and coalesce(me_row()->>'adminType', 'all') = 'all'
$$;

create or replace function public.my_sponsors() returns setof text
language sql stable security definer set search_path = public as $$
  select distinct data->>'sponsor' from sponsorships where data->'contactIds' ? me()
$$;

create or replace function public.can_see_session(sid text) returns boolean
language sql stable security definer set search_path = public as $$
  select is_admin() or exists (select 1 from sessions where id = sid and data->'speakerIds' ? me())
$$;

create or replace function public.can_see_sponsorship(sid text) returns boolean
language sql stable security definer set search_path = public as $$
  select is_admin() or exists (select 1 from sponsorships where id = sid and data->>'sponsor' in (select my_sponsors()))
$$;

create or replace function public.can_see_deliverable(d jsonb) returns boolean
language sql stable security definer set search_path = public as $$
  select case d->>'ownerType'
    when 'session' then can_see_session(d->>'ownerId')
    when 'sponsorship' then can_see_sponsorship(d->>'ownerId')
    else is_admin() end
$$;

create or replace function public.can_see_participant(p jsonb, pid text) returns boolean
language sql stable security definer set search_path = public as $$
  select me() is not null and (is_admin()
    or pid = me()
    or p->>'role' = 'admin'
    or (p->>'company' <> '' and p->>'company' = me_row()->>'company')
    or exists (select 1 from sessions s where s.data->'speakerIds' ? me() and s.data->'speakerIds' ? pid)
    or exists (select 1 from sponsorships s where s.data->'contactIds' ? pid and s.data->>'sponsor' in (select my_sponsors())))
$$;

-- An uploaded file can be opened by whoever can see the record that lists it.
create or replace function public.can_read_file(name text) returns boolean
language sql stable security definer set search_path = public as $$
  select is_admin()
    or exists (select 1 from packages where strpos(data::text, '"' || name || '"') > 0)
    or exists (select 1 from participants p where strpos(p.data::text, '"' || name || '"') > 0 and can_see_participant(p.data, p.id))
    or exists (select 1 from deliverables d where strpos(d.data::text, '"' || name || '"') > 0 and can_see_deliverable(d.data))
$$;

-- Personal links --------------------------------------------------------------

-- Ties the signed-in browser to the link's participant. Links can be used again.
create or replace function public.claim_link(link text) returns text
language plpgsql security definer set search_path = public as $$
declare pid text;
begin
  if auth.uid() is null then return null; end if;
  select participant_id into pid from access_links where token = link;
  if pid is null or not exists (select 1 from participants where id = pid) then return null; end if;
  insert into link_claims (user_id, participant_id) values (auth.uid(), pid)
    on conflict (user_id) do update set participant_id = excluded.participant_id, claimed_at = now();
  return pid;
end $$;

-- Removing someone ends their links and sign-ins.
create or replace function public.forget_participant() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Resetting the demo reloads everyone; their links stay.
  if current_setting('erc.resetting', true) = 'on' then return old; end if;
  delete from access_links where participant_id = old.id;
  delete from link_claims where participant_id = old.id;
  return old;
end $$;
drop trigger if exists forget_participant on public.participants;
create trigger forget_participant after delete on public.participants for each row execute function public.forget_participant();

-- People can edit their own profile, not their role, company or email.
create or replace function public.guard_participant() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() and (
    new.id <> old.id
    or new.data->>'role' is distinct from old.data->>'role'
    or new.data->>'adminType' is distinct from old.data->>'adminType'
    or new.data->>'company' is distinct from old.data->>'company'
    or new.data->>'email' is distinct from old.data->>'email'
  ) then
    raise exception 'Only DDN admins can change role, company or email.';
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists guard_participant on public.participants;
create trigger guard_participant before update on public.participants for each row execute function public.guard_participant();

-- Reset to the sample data (super admin only). Links and sign-ins stay.
create or replace function public.reset_demo() returns void
language plpgsql security definer set search_path = public as $$
declare t text;
begin
  if not is_super_admin() then raise exception 'Only super admins can reset the demo.'; end if;
  perform set_config('erc.resetting', 'on', true);
  foreach t in array array['events','activities','experiences','participants','sessions','packages','sponsorships','deliverables','log_entries'] loop
    execute format('delete from public.%I where true', t);
    execute format('insert into public.%I (id, data) select id, data from demo_seed where collection = %L', t, t);
  end loop;
end $$;

-- Access rules ----------------------------------------------------------------

do $$
declare t text; p record;
begin
  -- Start clean so the file can be run again.
  for p in select policyname, tablename from pg_policies where schemaname = 'public' loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;

  -- Setup records: anyone signed in reads; super admins (packages: any admin) write.
  foreach t in array array['activities','experiences','packages'] loop
    execute format('create policy read on public.%I for select using (me() is not null)', t);
  end loop;
  foreach t in array array['events','activities','experiences'] loop
    execute format('create policy write on public.%I for all using (is_super_admin()) with check (is_super_admin())', t);
  end loop;
  create policy write on public.packages for all using (is_admin()) with check (is_admin());
  -- The event name shows in the header before sign-in.
  create policy read on public.events for select using (true);

  create policy read on public.participants for select using (can_see_participant(data, id));
  create policy add on public.participants for insert with check (is_admin());
  create policy edit on public.participants for update using (is_admin() or id = me()) with check (is_admin() or id = me());
  create policy remove on public.participants for delete using (is_admin());

  create policy read on public.sessions for select using (is_admin() or data->'speakerIds' ? me());
  create policy add on public.sessions for insert with check (is_admin());
  create policy edit on public.sessions for update using (is_admin() or data->'speakerIds' ? me()) with check (is_admin() or data->'speakerIds' ? me());
  create policy remove on public.sessions for delete using (is_admin());

  create policy read on public.sponsorships for select using (is_admin() or data->>'sponsor' in (select my_sponsors()));
  create policy add on public.sponsorships for insert with check (is_admin());
  create policy edit on public.sponsorships for update using (is_admin() or data->'contactIds' ? me()) with check (is_admin() or data->'contactIds' ? me());
  create policy remove on public.sponsorships for delete using (is_admin());

  create policy read on public.deliverables for select using (can_see_deliverable(data));
  create policy add on public.deliverables for insert with check (is_admin());
  create policy edit on public.deliverables for update using (can_see_deliverable(data)) with check (can_see_deliverable(data));
  create policy remove on public.deliverables for delete using (is_admin());

  create policy read on public.log_entries for select using (is_admin() or (data->>'deliverableId' is not null and exists (select 1 from deliverables d where d.id = log_entries.data->>'deliverableId' and can_see_deliverable(d.data))));
  create policy add on public.log_entries for insert with check (is_admin() or data->>'by' = me());

  create policy read on public.access_links for select using (is_admin());
  create policy add on public.access_links for insert with check (is_admin());
  create policy remove on public.access_links for delete using (is_admin());

  create policy read on public.link_claims for select using (user_id = auth.uid());
  -- demo_seed: no policies, so only the functions above can read it.
end $$;

-- File storage ----------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit)
values ('uploads', 'uploads', false, 524288000)
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;

drop policy if exists "erc read" on storage.objects;
drop policy if exists "erc add" on storage.objects;
drop policy if exists "erc remove" on storage.objects;
create policy "erc read" on storage.objects for select using (bucket_id = 'uploads' and public.can_read_file(name));
create policy "erc add" on storage.objects for insert with check (bucket_id = 'uploads' and public.me() is not null);
create policy "erc remove" on storage.objects for delete using (bucket_id = 'uploads' and (public.is_admin() or owner_id = auth.uid()::text));
