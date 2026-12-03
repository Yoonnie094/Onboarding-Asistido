-- Actualiza una base que todavía tenga la versión antigua de
-- create_personal_farm(p_name, p_commune, p_crop, p_resources).
-- Conserva los datos existentes y alinea la RPC con el formulario GAMAC.

begin;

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
notify pgrst, 'reload schema';

commit;
