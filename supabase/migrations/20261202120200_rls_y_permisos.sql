-- ============================================================
--  PucheCine · RLS, permisos por columna, historial y entrada pública
--  Regla general: cada usuario solo ve y toca sus propias filas.
-- ============================================================

alter table public.perfiles     enable row level security;
alter table public.contactos    enable row level security;
alter table public.sesiones     enable row level security;
alter table public.invitaciones enable row level security;

-- anon no toca ninguna tabla; la entrada pública va por RPC
revoke all on public.perfiles, public.contactos, public.sesiones, public.invitaciones from anon;

-- ── perfiles ───────────────────────────────────────────────────
create policy "perfiles: ver el propio" on public.perfiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "perfiles: editar el propio" on public.perfiles
  for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

revoke insert, update, delete on public.perfiles from authenticated;
grant update (nombre_cine, lugar_habitual) on public.perfiles to authenticated;

-- ── contactos ──────────────────────────────────────────────────
create policy "contactos: ver los propios" on public.contactos
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "contactos: crear los propios" on public.contactos
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "contactos: editar los propios" on public.contactos
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "contactos: borrar los propios" on public.contactos
  for delete to authenticated using ((select auth.uid()) = user_id);

-- ── sesiones ───────────────────────────────────────────────────
create policy "sesiones: ver las propias" on public.sesiones
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "sesiones: crear las propias" on public.sesiones
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "sesiones: editar las propias" on public.sesiones
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "sesiones: borrar las propias" on public.sesiones
  for delete to authenticated using ((select auth.uid()) = user_id);

-- ── invitaciones ───────────────────────────────────────────────
create policy "invitaciones: ver las propias" on public.invitaciones
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "invitaciones: crear las propias" on public.invitaciones
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "invitaciones: editar las propias" on public.invitaciones
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "invitaciones: borrar las propias" on public.invitaciones
  for delete to authenticated using ((select auth.uid()) = user_id);

-- El cliente elige invitado y, si quiere, butaca. ticket_id, token y estado
-- de envío los escriben el trigger y el servidor (service_role).
revoke insert, update on public.invitaciones from authenticated;
grant insert (sesion_id, contacto_id, nombre, email, fila, asiento)
  on public.invitaciones to authenticated;
grant update (nombre, email, fila, asiento)
  on public.invitaciones to authenticated;

-- ── Historial: sesiones con recuento de invitaciones ─────────
create view public.sesiones_historial
with (security_invoker = true) as
select
  s.*,
  count(i.id)                                            as invitados,
  count(i.id) filter (where i.estado_envio = 'enviada')  as enviadas,
  count(i.id) filter (where i.estado_envio = 'fallida')  as fallidas,
  count(i.id) filter (where i.estado_envio in ('pendiente', 'enviando')) as pendientes
from public.sesiones s
left join public.invitaciones i on i.sesion_id = s.id
group by s.id;

revoke all on public.sesiones_historial from anon;
grant select on public.sesiones_historial to authenticated;

-- ── Entrada pública: /entrada/[token] ─────────────────────────
-- Devuelve solo lo que pinta la entrada, nunca el email ni datos del dueño.
create or replace function public.entrada_publica(p_token text)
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
  sesion_estado  public.sesion_estado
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
    from public.invitaciones i
    join public.sesiones s on s.id = i.sesion_id
    left join public.perfiles p on p.id = s.user_id
   where i.token_publico = p_token
     and char_length(p_token) = 32;
$$;

revoke execute on function public.entrada_publica(text) from public;
grant execute on function public.entrada_publica(text) to anon, authenticated;
