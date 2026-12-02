-- ============================================================
--  PucheCine · Envío de entradas por email o WhatsApp
--  - Canal por invitación (email | whatsapp) y teléfono.
--  - Email opcional en contactos e invitaciones cuando hay teléfono.
--  - Registro de apertura de la entrada pública.
--  - RPC para el ciclo de envío: el servidor actúa con la sesión del
--    usuario (sin service role key) y la BD comprueba que la invitación es suya.
-- ============================================================

create type puchecine.canal_envio as enum ('email', 'whatsapp');

-- ── contactos: email o teléfono ────────────────────────────────
alter table puchecine.contactos
  alter column email drop not null,
  add column telefono text check (telefono ~ '^\+?[0-9]{6,15}$'),
  add constraint contactos_email_o_telefono check (email is not null or telefono is not null);

grant insert (telefono) on puchecine.contactos to authenticated;
grant update (telefono) on puchecine.contactos to authenticated;

-- ── invitaciones: canal, teléfono y apertura ──────────────────
alter table puchecine.invitaciones
  alter column email drop not null,
  add column canal      puchecine.canal_envio not null default 'email',
  add column telefono   text check (telefono ~ '^\+?[0-9]{6,15}$'),
  add column abierta_at timestamptz,
  add constraint invitaciones_destino_canal check (
    (canal = 'email' and email is not null) or
    (canal = 'whatsapp' and telefono is not null)
  );

-- resend_message_id guarda el Message-ID de cualquier proveedor (Gmail SMTP, Resend…)
comment on column puchecine.invitaciones.resend_message_id is
  'Message-ID del correo enviado, sea cual sea el proveedor (Gmail SMTP o Resend).';

create unique index invitaciones_sesion_telefono_uq
  on puchecine.invitaciones (sesion_id, telefono) where telefono is not null;

grant insert (canal, telefono) on puchecine.invitaciones to authenticated;
grant update (canal, telefono) on puchecine.invitaciones to authenticated;

-- ── Ciclo de envío ─────────────────────────────────────────────
-- Reserva una invitación para enviarla por email: pasa a 'enviando' solo si
-- estaba pendiente, fallida o atascada (> 5 min en 'enviando').
-- Devuelve la fila si la reserva tuvo éxito; nada si otro envío la tiene.
create or replace function puchecine.reservar_envio(p_invitacion uuid)
returns setof puchecine.invitaciones
language sql
volatile
security definer
set search_path = ''
as $$
  update puchecine.invitaciones
     set estado_envio = 'enviando',
         intentos     = intentos + 1,
         ultimo_error = null
   where id = p_invitacion
     and user_id = (select auth.uid())
     and (estado_envio in ('pendiente', 'fallida')
          or (estado_envio = 'enviando' and updated_at < now() - interval '5 minutes'))
  returning *;
$$;

-- Cierra un envío (email) o registra que se compartió por WhatsApp.
-- Con éxito, la sesión pasa de 'borrador' a 'enviada'.
create or replace function puchecine.finalizar_envio(
  p_invitacion uuid,
  p_ok         boolean,
  p_mensaje_id text default null,
  p_error      text default null
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_sesion uuid;
begin
  update puchecine.invitaciones
     set estado_envio = case when p_ok then 'enviada' else 'fallida' end::puchecine.envio_estado,
         enviada_at   = case when p_ok then now() else enviada_at end,
         resend_message_id = case when p_ok then left(p_mensaje_id, 300) else resend_message_id end,
         ultimo_error = case when p_ok then null else left(p_error, 500) end,
         intentos     = case when estado_envio = 'enviando' then intentos else intentos + 1 end
   where id = p_invitacion
     and user_id = (select auth.uid())
  returning sesion_id into v_sesion;

  if v_sesion is null then
    raise exception 'La invitación % no existe o no es tuya', p_invitacion
      using errcode = 'no_data_found';
  end if;

  if p_ok then
    update puchecine.sesiones set estado = 'enviada'
     where id = v_sesion and estado = 'borrador';
  end if;
end;
$$;

-- Marca la primera apertura de /entrada/[token]. No cuenta al dueño.
create or replace function puchecine.registrar_apertura(p_token text)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  update puchecine.invitaciones
     set abierta_at = now()
   where token_publico = p_token
     and char_length(p_token) = 32
     and abierta_at is null
     and user_id is distinct from (select auth.uid());
$$;

revoke execute on function puchecine.reservar_envio(uuid) from public, anon;
revoke execute on function puchecine.finalizar_envio(uuid, boolean, text, text) from public, anon;
revoke execute on function puchecine.registrar_apertura(text) from public;
grant execute on function puchecine.reservar_envio(uuid) to authenticated;
grant execute on function puchecine.finalizar_envio(uuid, boolean, text, text) to authenticated;
grant execute on function puchecine.registrar_apertura(text) to anon, authenticated;

-- ── Entrada pública con tipo de contenido ─────────────────────
-- En series, "director" guarda los creadores y la entrada lo rotula distinto.
-- Función nueva para no cambiar la firma de entrada_publica.
create or replace function puchecine.entrada_por_token(p_token text)
returns table (
  nombre          text,
  butaca          text,
  ticket_id       text,
  titulo          text,
  anio            smallint,
  director        text,
  imdb_id         text,
  poster_path     text,
  fecha           date,
  hora            time,
  lugar           text,
  nombre_cine     text,
  sesion_estado   puchecine.sesion_estado,
  tipo_contenido  text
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
         s.estado,
         s.tipo_contenido
    from puchecine.invitaciones i
    join puchecine.sesiones s on s.id = i.sesion_id
    left join puchecine.perfiles p on p.id = s.user_id
   where i.token_publico = p_token
     and char_length(p_token) = 32;
$$;

revoke execute on function puchecine.entrada_por_token(text) from public;
grant execute on function puchecine.entrada_por_token(text) to anon, authenticated;
