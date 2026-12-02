-- ============================================================
--  PucheCine · RLS, permisos por columna, historial y entrada pública
--  Regla general: cada usuario solo ve y toca sus propias filas.
-- ============================================================

alter table puchecine.perfiles     enable row level security;
alter table puchecine.contactos    enable row level security;
alter table puchecine.sesiones     enable row level security;
alter table puchecine.invitaciones enable row level security;

-- anon no toca ninguna tabla; la entrada pública va por RPC
revoke all on puchecine.perfiles, puchecine.contactos, puchecine.sesiones, puchecine.invitaciones from anon;

-- ── perfiles ───────────────────────────────────────────────────
create policy "perfiles: ver el propio" on puchecine.perfiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "perfiles: crear el propio" on puchecine.perfiles
  for insert to authenticated with check ((select auth.uid()) = id);
create policy "perfiles: editar el propio" on puchecine.perfiles
  for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

revoke insert, update, delete on puchecine.perfiles from authenticated;
grant insert (nombre_cine, lugar_habitual) on puchecine.perfiles to authenticated;
grant update (nombre_cine, lugar_habitual) on puchecine.perfiles to authenticated;

-- ── contactos ──────────────────────────────────────────────────
create policy "contactos: ver los propios" on puchecine.contactos
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "contactos: crear los propios" on puchecine.contactos
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "contactos: editar los propios" on puchecine.contactos
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "contactos: borrar los propios" on puchecine.contactos
  for delete to authenticated using ((select auth.uid()) = user_id);

-- ── sesiones ───────────────────────────────────────────────────
create policy "sesiones: ver las propias" on puchecine.sesiones
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "sesiones: crear las propias" on puchecine.sesiones
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "sesiones: editar las propias" on puchecine.sesiones
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "sesiones: borrar las propias" on puchecine.sesiones
  for delete to authenticated using ((select auth.uid()) = user_id);

-- ── invitaciones ───────────────────────────────────────────────
create policy "invitaciones: ver las propias" on puchecine.invitaciones
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "invitaciones: crear las propias" on puchecine.invitaciones
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "invitaciones: editar las propias" on puchecine.invitaciones
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "invitaciones: borrar las propias" on puchecine.invitaciones
  for delete to authenticated using ((select auth.uid()) = user_id);

-- El cliente elige invitado y, si quiere, butaca. ticket_id, token y estado
-- de envío los escriben el trigger y el servidor (service_role).
revoke insert, update on puchecine.invitaciones from authenticated;
grant insert (sesion_id, contacto_id, nombre, email, fila, asiento)
  on puchecine.invitaciones to authenticated;
grant update (nombre, email, fila, asiento)
  on puchecine.invitaciones to authenticated;

-- ── Historial: sesiones con recuento de invitaciones ─────────
create view puchecine.sesiones_historial
with (security_invoker = true) as
select
  s.*,
  count(i.id)                                            as invitados,
  count(i.id) filter (where i.estado_envio = 'enviada')  as enviadas,
  count(i.id) filter (where i.estado_envio = 'fallida')  as fallidas,
  count(i.id) filter (where i.estado_envio in ('pendiente', 'enviando')) as pendientes
from puchecine.sesiones s
left join puchecine.invitaciones i on i.sesion_id = s.id
group by s.id;

revoke all on puchecine.sesiones_historial from anon;
grant select on puchecine.sesiones_historial to authenticated;

-- ── Entrada pública: /entrada/[token] ─────────────────────────
-- Devuelve solo lo que pinta la entrada, nunca el email ni datos del dueño.
create or replace function puchecine.entrada_publica(p_token text)
returns table (
  nombre         text,
  butaca         text,
  ticket_id      text,
  titulo         text,
  anio           smallint,
  director       text,
  imdb_id        text,
  poster_path    text,
  fecha          date,
  hora           time,
  lugar          text,
  nombre_cine    text,
  sesion_estado  puchecine.sesion_estado
)
language sql
stable
security definer
set search_path = ''
as $$
  select i.nombre, i.butaca, i.ticket_id,
         s.titulo, s.anio, s.director, s.imdb_id, s.poster_path,
         s.fecha, s.hora, s.lugar,
         coalesce(p.nombre_cine, 'PucheCine'),
         s.estado
    from puchecine.invitaciones i
    join puchecine.sesiones s on s.id = i.sesion_id
    left join puchecine.perfiles p on p.id = s.user_id
   where i.token_publico = p_token
     and char_length(p_token) = 32;
$$;

revoke execute on function puchecine.entrada_publica(text) from public;
grant execute on function puchecine.entrada_publica(text) to anon, authenticated;
