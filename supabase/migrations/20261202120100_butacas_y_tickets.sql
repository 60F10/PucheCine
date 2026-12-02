-- ============================================================
--  PucheCine · Asignación de butaca e ID de entrada
--  Corrige el fallo de Program.cs: butacas e IDs aleatorios que se repetían.
-- ============================================================

-- security definer: el ID de entrada es único en toda la tabla, y con RLS
-- el usuario solo vería sus propias filas al comprobar colisiones.
create or replace function public.asignar_entrada()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sesion  public.sesiones%rowtype;
  v_anio    text;
  v_intento int := 0;
begin
  -- Bloquea la sesión: serializa las altas concurrentes en la misma sesión
  select * into v_sesion
    from public.sesiones
   where id = new.sesion_id and user_id = new.user_id
     for update;

  if not found then
    raise exception 'La sesión % no existe o no es tuya', new.sesion_id
      using errcode = 'foreign_key_violation';
  end if;

  -- ── Butaca ──────────────────────────────────────────────────
  if new.fila is null and new.asiento is null then
    select f.fila, a.asiento
      into new.fila, new.asiento
      from generate_series(0, v_sesion.filas - 1) as g(n)
      cross join lateral (select chr(65 + g.n) as fila) f
      cross join generate_series(1, v_sesion.asientos_por_fila) as a(asiento)
     where not exists (
             select 1 from public.invitaciones i
              where i.sesion_id = new.sesion_id
                and i.fila = f.fila
                and i.asiento = a.asiento)
     order by random()
     limit 1;

    if new.fila is null then
      raise exception 'Sala completa: no quedan butacas libres en la sesión %', new.sesion_id
        using errcode = 'check_violation';
    end if;
  elsif new.fila is null or new.asiento is null then
    raise exception 'Indica fila y asiento, o deja ambos vacíos para asignarla al azar'
      using errcode = 'not_null_violation';
  end if;

  new.fila := upper(new.fila);
  if ascii(new.fila) - 64 > v_sesion.filas or new.asiento > v_sesion.asientos_por_fila then
    raise exception 'La butaca %-% está fuera de la sala (% filas × % asientos)',
      new.fila, new.asiento, v_sesion.filas, v_sesion.asientos_por_fila
      using errcode = 'check_violation';
  end if;

  -- ── ID de entrada: PC-{3 consonantes}-{año}-{100..998} ──────
  if new.ticket_id is null then
    v_anio := coalesce(v_sesion.anio, extract(year from v_sesion.fecha)::int)::text;
    loop
      v_intento := v_intento + 1;
      new.ticket_id := format('PC-%s-%s-%s',
                              v_sesion.prefijo_ticket, v_anio,
                              100 + floor(random() * 899)::int);
      exit when not exists (
        select 1 from public.invitaciones where ticket_id = new.ticket_id);
      if v_intento >= 50 then
        raise exception 'No se pudo generar un ID de entrada libre para %-%',
          v_sesion.prefijo_ticket, v_anio
          using errcode = 'unique_violation';
      end if;
    end loop;
  end if;

  return new;
end;
$$;

revoke execute on function public.asignar_entrada() from public, anon, authenticated;

create trigger invitaciones_asignar_entrada
  before insert on public.invitaciones
  for each row execute function public.asignar_entrada();

-- Cambio manual de butaca: valida que siga dentro de la sala
create or replace function public.validar_cambio_butaca()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_sesion public.sesiones%rowtype;
begin
  select * into v_sesion from public.sesiones where id = new.sesion_id;
  new.fila := upper(new.fila);
  if ascii(new.fila) - 64 > v_sesion.filas or new.asiento > v_sesion.asientos_por_fila then
    raise exception 'La butaca %-% está fuera de la sala', new.fila, new.asiento
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger invitaciones_validar_butaca
  before update of fila, asiento on public.invitaciones
  for each row execute function public.validar_cambio_butaca();

-- ── Perfil automático al registrarse con Google ──────────────
create or replace function public.crear_perfil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.perfiles (id) values (new.id)
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke execute on function public.crear_perfil() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.crear_perfil();
