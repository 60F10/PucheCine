-- ============================================================
--  PucheCine · Esquema inicial
--  Tablas: perfiles, contactos, sesiones, invitaciones
--  Origen funcional: Config/sesion.json + Assets/Data/asistentes.csv
-- ============================================================

create extension if not exists pgcrypto with schema extensions;

-- ── Tipos ──────────────────────────────────────────────────────
create type public.sesion_estado as enum ('borrador', 'enviada', 'cancelada');
create type public.envio_estado  as enum ('pendiente', 'enviando', 'enviada', 'fallida');

-- ── updated_at automático ──────────────────────────────────────
create or replace function public.tocar_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ── perfiles ───────────────────────────────────────────────────
-- Sustituye a sesion.json → correo.nombre (nombre del remitente).
-- Las credenciales (TMDB, SMTP/Resend) viven en variables de entorno, nunca aquí.
create table public.perfiles (
  id             uuid primary key references auth.users (id) on delete cascade,
  nombre_cine    text not null default 'PucheCine'
                 check (char_length(nombre_cine) between 1 and 80),
  lugar_habitual text check (char_length(lugar_habitual) <= 120),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create trigger perfiles_updated_at
  before update on public.perfiles
  for each row execute function public.tocar_updated_at();

-- ── contactos ──────────────────────────────────────────────────
-- Sustituye a asistentes.csv (Nombre,Correo). Se rellena desde la
-- Google People API o a mano; google_resource_name = "people/c123…".
create table public.contactos (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null default auth.uid()
                       references auth.users (id) on delete cascade,
  nombre               text not null check (char_length(nombre) between 1 and 120),
  email                text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  google_resource_name text,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  -- Destino de la FK compuesta desde invitaciones
  unique (id, user_id)
);

create unique index contactos_user_email_uq
  on public.contactos (user_id, lower(email));
create unique index contactos_user_google_uq
  on public.contactos (user_id, google_resource_name)
  where google_resource_name is not null;

create trigger contactos_updated_at
  before update on public.contactos
  for each row execute function public.tocar_updated_at();

-- ── sesiones ───────────────────────────────────────────────────
-- Una proyección: película (TMDB) + fecha, hora y lugar.
create table public.sesiones (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null default auth.uid()
                    references auth.users (id) on delete cascade,
  -- Datos de TMDB (snapshot: la entrada enviada no cambia si TMDB cambia)
  tmdb_id           integer check (tmdb_id > 0),
  titulo            text not null check (char_length(titulo) between 1 and 200),
  anio              smallint check (anio between 1880 and 2200),
  director          text,
  imdb_id           text check (imdb_id ~ '^tt[0-9]+$'),
  poster_path       text check (poster_path ~ '^/'),
  -- Datos de la sesión (antes en sesion.json)
  fecha             date not null,
  hora              time not null,
  lugar             text not null check (char_length(lugar) between 1 and 120),
  -- Sala: el original usaba filas A-E y butacas 1-20
  filas             smallint not null default 5  check (filas between 1 and 26),
  asientos_por_fila smallint not null default 20 check (asientos_por_fila between 1 and 50),
  estado            public.sesion_estado not null default 'borrador',
  -- Las 3 primeras consonantes del título, como en Program.cs ("XXX" si faltan)
  prefijo_ticket    text generated always as (
                      left(regexp_replace(upper(titulo), '[^BCDFGHJKLMNPQRSTVWXYZ]', '', 'g') || 'XXX', 3)
                    ) stored,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (id, user_id)
);

create index sesiones_user_fecha_idx on public.sesiones (user_id, fecha desc, hora desc);

create trigger sesiones_updated_at
  before update on public.sesiones
  for each row execute function public.tocar_updated_at();

-- ── invitaciones ───────────────────────────────────────────────
-- Una entrada por invitado y sesión.
create table public.invitaciones (
  id                uuid primary key default gen_random_uuid(),
  sesion_id         uuid not null,
  user_id           uuid not null default auth.uid(),
  contacto_id       uuid,
  -- Snapshot del invitado: el historial se mantiene aunque se borre el contacto
  nombre            text not null check (char_length(nombre) between 1 and 120),
  email             text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  -- Butaca: la rellena el trigger si llega vacía
  fila              text not null check (fila ~ '^[A-Z]$'),
  asiento           smallint not null check (asiento >= 1),
  butaca            text generated always as (fila || '-' || asiento) stored,
  -- PC-XXX-AAAA-NNN, lo genera el trigger
  ticket_id         text not null check (ticket_id ~ '^PC-[A-Z]{3}-[0-9]{4}-[0-9]{3}$'),
  -- 128 bits aleatorios para /entrada/[token]
  token_publico     text not null default encode(extensions.gen_random_bytes(16), 'hex'),
  -- Envío (solo lo escribe el servidor con la service role key)
  estado_envio      public.envio_estado not null default 'pendiente',
  intentos          smallint not null default 0 check (intentos >= 0),
  resend_message_id text,
  enviada_at        timestamptz,
  ultimo_error      text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),

  -- La sesión y el contacto tienen que ser del mismo usuario que la invitación
  foreign key (sesion_id, user_id)
    references public.sesiones (id, user_id) on delete cascade,
  foreign key (contacto_id, user_id)
    references public.contactos (id, user_id) on delete set null (contacto_id),

  constraint invitaciones_butaca_uq    unique (sesion_id, fila, asiento),
  constraint invitaciones_ticket_id_uq unique (ticket_id),
  constraint invitaciones_token_uq     unique (token_publico)
);

create unique index invitaciones_sesion_email_uq
  on public.invitaciones (sesion_id, lower(email));
create index invitaciones_user_idx     on public.invitaciones (user_id);
create index invitaciones_contacto_idx on public.invitaciones (contacto_id);
create index invitaciones_pendientes_idx
  on public.invitaciones (sesion_id) where estado_envio in ('pendiente', 'fallida');

create trigger invitaciones_updated_at
  before update on public.invitaciones
  for each row execute function public.tocar_updated_at();
