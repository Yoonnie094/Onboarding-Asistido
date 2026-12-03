-- Permite invitar personas a un campo existente desde su configuración.
-- Los nuevos usuarios obtienen acceso al registrarse con el correo invitado;
-- las cuentas existentes se conectan de inmediato.
create or replace function public.invite_farm_member(
  p_farm_id uuid,
  p_email text,
  p_full_name text,
  p_role text
)
returns table (invitation_id uuid, is_connected boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_name text := nullif(btrim(coalesce(p_full_name, '')), '');
  v_existing_user uuid;
  v_invitation_id uuid;
begin
  if v_uid is null then
    raise exception 'Debes iniciar sesión para invitar personas' using errcode = '28000';
  end if;

  if v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' or length(v_email) > 254 then
    raise exception 'Escribe un correo válido' using errcode = '22023';
  end if;
  if v_name is not null and length(v_name) > 120 then
    raise exception 'El nombre no puede superar 120 caracteres' using errcode = '22023';
  end if;
  if p_role not in ('administrador', 'agronomo', 'muestreador') then
    raise exception 'Selecciona un rol válido' using errcode = '22023';
  end if;

  if not exists (
    select 1
    from public.farms f
    where f.id = p_farm_id
      and (
        f.created_by = v_uid
        or exists (
          select 1
          from public.farm_memberships m
          where m.farm_id = f.id
            and m.user_id = v_uid
            and m.status = 'active'
            and m.role in ('agricultor', 'administrador')
        )
      )
  ) then
    raise exception 'No tienes permiso para administrar el equipo de este campo' using errcode = '42501';
  end if;

  select u.id into v_existing_user
  from auth.users u
  where lower(u.email) = v_email
  limit 1;

  if v_existing_user = v_uid then
    raise exception 'Ya tienes acceso a este campo' using errcode = '22023';
  end if;

  if v_existing_user is not null and exists (
    select 1 from public.farm_memberships m
    where m.farm_id = p_farm_id and m.user_id = v_existing_user and m.status = 'active'
  ) then
    raise exception 'Esta persona ya tiene acceso al campo' using errcode = '22023';
  end if;

  insert into public.farm_invitations as current_invite (farm_id, email, full_name, role, status, invited_by)
  values (p_farm_id, v_email, v_name, p_role, 'pending', v_uid)
  on conflict (farm_id, lower(email)) do update set
    full_name = coalesce(excluded.full_name, current_invite.full_name),
    role = excluded.role,
    status = case when current_invite.status = 'revoked' then 'pending' else current_invite.status end,
    invited_by = excluded.invited_by
  returning current_invite.id into v_invitation_id;

  if v_existing_user is not null then
    insert into public.profiles (id)
    values (v_existing_user)
    on conflict (id) do nothing;

    insert into public.farm_memberships (farm_id, user_id, role, status)
    values (p_farm_id, v_existing_user, p_role, 'active')
    on conflict (farm_id, user_id) do update set
      role = excluded.role,
      status = 'active';

    update public.farm_invitations
    set status = 'accepted', user_id = v_existing_user, accepted_at = coalesce(accepted_at, now())
    where id = v_invitation_id;
  end if;

  return query select v_invitation_id, v_existing_user is not null;
end;
$$;

revoke all on function public.invite_farm_member(uuid, text, text, text) from public, anon;
grant execute on function public.invite_farm_member(uuid, text, text, text) to authenticated;
