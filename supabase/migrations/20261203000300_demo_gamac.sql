-- Crea un campo demostrativo real, privado y editable para el usuario autenticado.
create or replace function public.create_demo_farm()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_farm_id uuid;
  v_invite_a uuid;
  v_invite_b uuid;
begin
  if v_uid is null then
    raise exception 'Debes iniciar sesión para crear el ejemplo' using errcode = '28000';
  end if;

  -- Hace idempotente el botón ante dobles clics y reintentos.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_uid::text, 0));
  select f.id into v_farm_id
  from public.farms f
  where f.created_by = v_uid and f.context ->> 'demoVersion' = '1'
  order by f.created_at
  limit 1;
  if v_farm_id is not null then return v_farm_id; end if;

  insert into public.farms (name, created_by, region, commune, context)
  values ('Parcela Los Aromos (ejemplo)', v_uid, 'O''Higgins', 'Rengo',
    '{"crop":"Cerezo","isDemo":true,"demoVersion":"1","resources":{"has_map":true,"has_spreadsheet":true,"has_helpers":true}}'::jsonb)
  returning id into v_farm_id;

  insert into public.farm_memberships (farm_id, user_id, role, status)
  values (v_farm_id, v_uid, 'agricultor', 'active');

  insert into public.blocks (farm_id, code, name, species, variety, rootstock, planting_year, density, area_ha, irrigation, geometry, source)
  values
    (v_farm_id, 'C-01', 'El Bajo', 'Cerezo', 'Santina', 'Gisela 6', 2018, 1250, 0.82, 'Goteo', '{"type":"Polygon","coordinates":[[[-70.8510,-34.4050],[-70.8500,-34.4050],[-70.8500,-34.4042],[-70.8510,-34.4042],[-70.8510,-34.4050]]]}'::jsonb, 'ambos'),
    (v_farm_id, 'C-02', 'La Loma', 'Cerezo', 'Lapins', 'Colt', 2016, 800, 1.04, 'Goteo', '{"type":"Polygon","coordinates":[[[-70.8498,-34.4050],[-70.8485,-34.4050],[-70.8485,-34.4042],[-70.8498,-34.4042],[-70.8498,-34.4050]]]}'::jsonb, 'ambos'),
    (v_farm_id, 'C-03', 'El Canal', 'Cerezo', 'Regina', 'Gisela 6', 2021, 1100, 0.76, 'Microaspersión', '{"type":"Polygon","coordinates":[[[-70.8510,-34.4040],[-70.8500,-34.4040],[-70.8500,-34.4032],[-70.8510,-34.4032],[-70.8510,-34.4040]]]}'::jsonb, 'ambos'),
    (v_farm_id, 'C-04', 'La Entrada', 'Cerezo', 'Bing', 'Colt', 2014, 720, 0.95, 'Goteo', '{"type":"Polygon","coordinates":[[[-70.8498,-34.4040],[-70.8485,-34.4040],[-70.8485,-34.4032],[-70.8498,-34.4032],[-70.8498,-34.4040]]]}'::jsonb, 'ambos');

  insert into public.farm_imports (farm_id, source_type, file_name, row_count, valid_count, created_by)
  values (v_farm_id, 'cartografia', 'cuarteles_ejemplo.geojson', 4, 4, v_uid),
         (v_farm_id, 'planilla', 'cuarteles_ejemplo.xlsx', 4, 4, v_uid);

  insert into public.field_entries (farm_id, created_by, record_type, note, block_label, quantity, measure_unit, recorded_on)
  values
    (v_farm_id, v_uid, 'observation', 'Se observó brotación pareja. Revisar nuevamente en la próxima visita.', 'C-01', null, null, current_date - 2),
    (v_farm_id, v_uid, 'irrigation', 'Riego por goteo realizado durante la mañana.', 'C-01', 3, 'horas', current_date - 1),
    (v_farm_id, v_uid, 'labor', 'Poda de formación y retiro de ramas secas.', 'C-02', null, null, current_date - 5),
    (v_farm_id, v_uid, 'observation', 'Revisar presión y uniformidad de los emisores.', 'C-03', null, null, current_date - 3),
    (v_farm_id, v_uid, 'harvest', 'Registro de cosecha de muestra para comparar calibres.', 'C-04', 185, 'kg', current_date - 7);

  insert into public.farm_invitations (farm_id, email, full_name, role, invited_by)
  values (v_farm_id, 'camila.muestreadora@example.com', 'Camila Rojas', 'muestreador', v_uid) returning id into v_invite_a;
  insert into public.farm_invitations (farm_id, email, full_name, role, invited_by)
  values (v_farm_id, 'diego.muestreador@example.com', 'Diego Soto', 'muestreador', v_uid) returning id into v_invite_b;

  insert into public.block_assignments (farm_id, block_id, invitation_id)
  select v_farm_id, b.id, v_invite_a from public.blocks b where b.farm_id = v_farm_id and b.code in ('C-01', 'C-02');
  insert into public.block_assignments (farm_id, block_id, invitation_id)
  select v_farm_id, b.id, v_invite_b from public.blocks b where b.farm_id = v_farm_id and b.code in ('C-03', 'C-04');

  return v_farm_id;
end;
$$;

revoke all on function public.create_demo_farm() from public, anon;
grant execute on function public.create_demo_farm() to authenticated;

-- Importa la lista de muestreadores en un campo existente, incluyendo cuentas ya registradas.
create or replace function public.import_farm_samplers(p_farm_id uuid, p_samplers jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_person jsonb;
  v_email text;
  v_name text;
  v_code text;
  v_invitation_id uuid;
  v_existing_user uuid;
  v_block_id uuid;
  v_created integer := 0;
begin
  if v_uid is null then raise exception 'Debes iniciar sesión para cargar el equipo' using errcode = '28000'; end if;
  if not exists (
    select 1 from public.farms f
    left join public.farm_memberships m on m.farm_id = f.id and m.user_id = v_uid and m.status = 'active'
    where f.id = p_farm_id and (f.created_by = v_uid or m.role in ('administrador','agronomo','agricultor'))
  ) then raise exception 'No tienes permiso para actualizar este campo' using errcode = '42501'; end if;
  if jsonb_typeof(p_samplers) is distinct from 'array' or jsonb_array_length(p_samplers) < 1 or jsonb_array_length(p_samplers) > 500 then
    raise exception 'La lista debe tener entre 1 y 500 personas';
  end if;

  for v_person in select value from jsonb_array_elements(p_samplers)
  loop
    v_email := lower(btrim(coalesce(v_person ->> 'email','')));
    v_name := nullif(btrim(v_person ->> 'fullName'),'');
    if length(v_email) > 254 or position('@' in v_email) < 2 or position('.' in split_part(v_email,'@',2)) < 2 then
      raise exception 'Hay una dirección de correo no válida en el archivo';
    end if;
    if v_name is not null and length(v_name) > 120 then raise exception 'Un nombre supera los 120 caracteres'; end if;

    v_invitation_id := null;
    insert into public.farm_invitations (farm_id,email,full_name,role,invited_by)
    values (p_farm_id,v_email,v_name,'muestreador',v_uid)
    on conflict do nothing returning id into v_invitation_id;
    if v_invitation_id is null then
      select i.id into v_invitation_id from public.farm_invitations i where i.farm_id=p_farm_id and lower(i.email)=v_email;
    else
      v_created := v_created + 1;
    end if;

    select u.id into v_existing_user from auth.users u where lower(u.email)=v_email limit 1;
    if v_existing_user is not null then
      insert into public.profiles (id) values (v_existing_user) on conflict (id) do nothing;
      insert into public.farm_memberships (farm_id,user_id,role,status)
      values (p_farm_id,v_existing_user,'muestreador','active') on conflict (farm_id,user_id) do nothing;
      update public.farm_invitations set status='accepted',user_id=v_existing_user,accepted_at=coalesce(accepted_at,now()) where id=v_invitation_id;
    end if;

    if jsonb_typeof(coalesce(v_person -> 'blockCodes','[]'::jsonb)) is distinct from 'array' then
      raise exception 'Los cuarteles asignados deben ser una lista';
    end if;
    for v_code in select jsonb_array_elements_text(coalesce(v_person -> 'blockCodes','[]'::jsonb))
    loop
      select b.id into v_block_id from public.blocks b where b.farm_id=p_farm_id and lower(b.code)=lower(btrim(v_code));
      if v_block_id is not null then
        insert into public.block_assignments (farm_id,block_id,invitation_id,user_id)
        values (p_farm_id,v_block_id,v_invitation_id,v_existing_user) on conflict do nothing;
      end if;
    end loop;
    v_existing_user := null;
  end loop;
  return v_created;
end;
$$;

revoke all on function public.import_farm_samplers(uuid,jsonb) from public, anon;
grant execute on function public.import_farm_samplers(uuid,jsonb) to authenticated;
