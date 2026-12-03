-- Permite importar cuarteles desde el cuaderno sin exponer permisos directos de escritura.
create or replace function public.save_farm_blocks(
  p_farm_id uuid,
  p_blocks jsonb,
  p_sources jsonb default '[]'::jsonb
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_block jsonb;
  v_source jsonb;
  v_code text;
  v_count integer := 0;
begin
  if v_uid is null then
    raise exception 'Debes iniciar sesión para cargar cuarteles' using errcode = '28000';
  end if;

  if not exists (
    select 1
    from public.farms f
    left join public.farm_memberships m
      on m.farm_id = f.id and m.user_id = v_uid and m.status = 'active'
    where f.id = p_farm_id
      and (f.created_by = v_uid or m.role in ('administrador', 'agronomo', 'agricultor'))
  ) then
    raise exception 'No tienes permiso para actualizar este campo' using errcode = '42501';
  end if;

  if jsonb_typeof(p_blocks) is distinct from 'array' then
    raise exception 'La carga debe ser una lista de cuarteles';
  end if;
  if jsonb_array_length(p_blocks) = 0 or jsonb_array_length(p_blocks) > 5000 then
    raise exception 'La carga debe tener entre 1 y 5000 cuarteles';
  end if;

  for v_block in select value from jsonb_array_elements(p_blocks)
  loop
    v_code := nullif(btrim(v_block ->> 'code'), '');
    if v_code is null or length(v_code) > 100 then
      raise exception 'Cada cuartel necesita un código de hasta 100 caracteres';
    end if;

    insert into public.blocks (
      farm_id, code, name, species, variety, rootstock, planting_year,
      density, area_ha, irrigation, geometry, source
    ) values (
      p_farm_id,
      v_code,
      nullif(btrim(v_block ->> 'name'), ''),
      nullif(btrim(v_block ->> 'species'), ''),
      nullif(btrim(v_block ->> 'variety'), ''),
      nullif(btrim(v_block ->> 'rootstock'), ''),
      public.try_numeric(v_block ->> 'plantingYear')::smallint,
      public.try_numeric(v_block ->> 'density'),
      public.try_numeric(v_block ->> 'areaHa'),
      nullif(btrim(v_block ->> 'irrigation'), ''),
      case when jsonb_typeof(v_block -> 'geometry') in ('object', 'array') then v_block -> 'geometry' else null end,
      case when v_block ->> 'source' in ('mapa', 'planilla', 'ambos') then v_block ->> 'source' else 'planilla' end
    )
    on conflict (farm_id, code) do update set
      name = coalesce(excluded.name, public.blocks.name),
      species = coalesce(excluded.species, public.blocks.species),
      variety = coalesce(excluded.variety, public.blocks.variety),
      rootstock = coalesce(excluded.rootstock, public.blocks.rootstock),
      planting_year = coalesce(excluded.planting_year, public.blocks.planting_year),
      density = coalesce(excluded.density, public.blocks.density),
      area_ha = coalesce(excluded.area_ha, public.blocks.area_ha),
      irrigation = coalesce(excluded.irrigation, public.blocks.irrigation),
      geometry = coalesce(excluded.geometry, public.blocks.geometry),
      source = case
        when public.blocks.source = excluded.source then public.blocks.source
        when public.blocks.source = 'ambos' or excluded.source = 'ambos' then 'ambos'
        when public.blocks.source <> excluded.source then 'ambos'
        else excluded.source
      end;
    v_count := v_count + 1;
  end loop;

  if jsonb_typeof(coalesce(p_sources, '[]'::jsonb)) is distinct from 'array' then
    raise exception 'La lista de archivos de origen no es válida';
  end if;
  if jsonb_array_length(coalesce(p_sources, '[]'::jsonb)) > 2 then
    raise exception 'La lista de archivos de origen no es válida';
  end if;

  for v_source in select value from jsonb_array_elements(coalesce(p_sources, '[]'::jsonb))
  loop
    if v_source ->> 'sourceType' is null or v_source ->> 'sourceType' not in ('cartografia', 'planilla') then
      raise exception 'El tipo de archivo de origen no es válido';
    end if;
    insert into public.farm_imports (
      farm_id, source_type, file_name, row_count, valid_count, warning_count, created_by
    ) values (
      p_farm_id,
      v_source ->> 'sourceType',
      left(nullif(v_source ->> 'fileName', ''), 255),
      greatest(0, coalesce(public.try_numeric(v_source ->> 'rowCount')::integer, 0)),
      v_count,
      greatest(0, coalesce(public.try_numeric(v_source ->> 'warningCount')::integer, 0)),
      v_uid
    );
  end loop;

  return v_count;
end;
$$;

revoke all on function public.save_farm_blocks(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.save_farm_blocks(uuid, jsonb, jsonb) to authenticated;
