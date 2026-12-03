-- GAMAC MVP: usernames, optional field setup and farmer-owned field records.

alter table public.profiles
  add column if not exists username text;

alter table public.profiles
  drop constraint if exists profiles_username_format_check;
alter table public.profiles
  add constraint profiles_username_format_check
  check (username is null or username ~ '^[a-z0-9_]{3,24}$');

create unique index if not exists profiles_username_lower_key
  on public.profiles (lower(username))
  where username is not null;

create table if not exists public.field_entries (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms (id) on delete cascade,
  created_by uuid not null references auth.users (id) on delete cascade,
  record_type text not null check (record_type in ('labor', 'observation', 'irrigation', 'harvest', 'application', 'other')),
  note text not null check (length(btrim(note)) > 0 and length(note) <= 2000),
  block_label text,
  quantity numeric check (quantity is null or quantity >= 0),
  measure_unit text,
  recorded_on date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists field_entries_farm_recorded_idx
  on public.field_entries (farm_id, recorded_on desc, created_at desc);

alter table public.field_entries enable row level security;
grant select, insert, update, delete on table public.field_entries to authenticated;

create policy "field_entries_select_members"
  on public.field_entries for select to authenticated
  using (public.is_farm_member(farm_id));

create policy "field_entries_insert_own_member"
  on public.field_entries for insert to authenticated
  with check (created_by = (select auth.uid()) and public.is_farm_member(farm_id));

create policy "field_entries_update_own_member"
  on public.field_entries for update to authenticated
  using (created_by = (select auth.uid()) and public.is_farm_member(farm_id))
  with check (created_by = (select auth.uid()) and public.is_farm_member(farm_id));

create policy "field_entries_delete_own_member"
  on public.field_entries for delete to authenticated
  using (created_by = (select auth.uid()) and public.is_farm_member(farm_id));

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invitation record;
  v_username text := lower(nullif(btrim(new.raw_user_meta_data ->> 'username'), ''));
begin
  insert into public.profiles (id, username)
  values (new.id, v_username)
  on conflict (id) do nothing;

  for v_invitation in
    select i.*
    from public.farm_invitations i
    where lower(i.email) = lower(new.email)
      and i.status = 'pending'
  loop
    insert into public.farm_memberships (farm_id, user_id, role, status)
    values (v_invitation.farm_id, new.id, v_invitation.role, 'active')
    on conflict (farm_id, user_id) do nothing;

    update public.farm_invitations
    set status = 'accepted', user_id = new.id, accepted_at = now()
    where id = v_invitation.id;

    update public.block_assignments
    set user_id = new.id
    where invitation_id = v_invitation.id;

    if v_invitation.full_name is not null then
      update public.profiles
      set full_name = coalesce(full_name, v_invitation.full_name)
      where id = new.id;
    end if;
  end loop;

  return new;
end;
$$;

revoke all on function public.handle_new_auth_user() from public, anon, authenticated;

drop function if exists public.create_personal_farm(text, text, text, jsonb);

create or replace function public.create_personal_farm(
  p_name text,
  p_region text,
  p_commune text,
  p_crop text default null,
  p_resources jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_farm_id uuid;
begin
  if v_uid is null then
    raise exception 'Debes iniciar sesión para guardar tu campo' using errcode = '28000';
  end if;

  if coalesce(length(btrim(p_name)), 0) < 2 or length(btrim(p_name)) > 80 then
    raise exception 'Escribe un nombre de campo entre 2 y 80 caracteres';
  end if;

  if coalesce(length(btrim(p_region)), 0) < 2 or length(btrim(p_region)) > 80 then
    raise exception 'Selecciona la región donde está tu campo';
  end if;

  if coalesce(length(btrim(p_commune)), 0) < 2 or length(btrim(p_commune)) > 100 then
    raise exception 'Selecciona o escribe la comuna donde está tu campo';
  end if;

  insert into public.farms (name, created_by, region, commune, context)
  values (
    btrim(p_name),
    v_uid,
    btrim(p_region),
    btrim(p_commune),
    jsonb_build_object(
      'crop', nullif(btrim(coalesce(p_crop, '')), ''),
      'resources', coalesce(p_resources, '{}'::jsonb)
    )
  )
  returning id into v_farm_id;

  insert into public.farm_memberships (farm_id, user_id, role, status)
  values (v_farm_id, v_uid, 'agricultor', 'active');

  return v_farm_id;
end;
$$;

revoke all on function public.create_personal_farm(text, text, text, text, jsonb) from public, anon;
grant execute on function public.create_personal_farm(text, text, text, text, jsonb) to authenticated;
