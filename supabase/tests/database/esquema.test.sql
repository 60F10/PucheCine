-- pgTAP: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
set search_path = puchecine, extensions;

select plan(28);

-- ── Datos base (como postgres) ─────────────────────────────────
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@puchecine.test'),
  ('22222222-2222-2222-2222-222222222222', 'b@puchecine.test');

-- Permisos de pgTAP para los roles de prueba
grant usage on schema extensions to authenticated, anon;

-- ── Usuario A ─────────────────────────────────────────────────
set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';

insert into perfiles (nombre_cine) values ('Cine Puche') on conflict (id) do nothing;
select is((select nombre_cine from perfiles), 'Cine Puche', 'A crea su perfil tras el login');

insert into sesiones (id, titulo, anio, fecha, hora, lugar, filas, asientos_por_fila)
values ('aaaaaaaa-0000-0000-0000-000000000001', 'Interstellar', 2014,
        '2026-12-20', '21:30', 'Salón de casa', 2, 2);

select is((select prefijo_ticket from sesiones), 'NTR', 'Prefijo = 3 primeras consonantes del título');

insert into contactos (id, nombre, email)
values ('cccccccc-0000-0000-0000-000000000001', 'Juan García', 'juan@ejemplo.com');

select lives_ok($$
  insert into invitaciones (sesion_id, contacto_id, nombre, email) values
    ('aaaaaaaa-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000001', 'Juan García', 'juan@ejemplo.com'),
    ('aaaaaaaa-0000-0000-0000-000000000001', null, 'María López', 'maria@ejemplo.com'),
    ('aaaaaaaa-0000-0000-0000-000000000001', null, 'Luis', 'luis@ejemplo.com')
$$, 'A invita a tres personas sin indicar butaca');

select is((select count(distinct butaca)::int from invitaciones), 3, 'Butacas distintas');
select is((select count(distinct ticket_id)::int from invitaciones), 3, 'IDs de entrada distintos');
select ok((select bool_and(ticket_id ~ '^PC-NTR-2014-[0-9]{3}$') from invitaciones),
          'Formato PC-NTR-2014-NNN');
select ok((select bool_and(fila in ('A', 'B') and asiento between 1 and 2) from invitaciones),
          'Butacas dentro de la sala 2x2');
select ok((select bool_and(char_length(token_publico) = 32) from invitaciones),
          'Token público de 128 bits');

select throws_ok($$
  insert into invitaciones (sesion_id, nombre, email)
  values ('aaaaaaaa-0000-0000-0000-000000000001', 'Juan bis', 'JUAN@ejemplo.com')
$$, '23505', null, 'El mismo email no se invita dos veces a la misma sesión');

select throws_ok($$
  insert into invitaciones (sesion_id, nombre, email, fila, asiento)
  values ('aaaaaaaa-0000-0000-0000-000000000001', 'Ana', 'ana@ejemplo.com', 'C', 1)
$$, '23514', null, 'Butaca fuera de la sala');

select lives_ok($$
  insert into invitaciones (sesion_id, nombre, email)
  values ('aaaaaaaa-0000-0000-0000-000000000001', 'Ana', 'ana@ejemplo.com')
$$, 'La cuarta invitación ocupa la última butaca');

select throws_ok($$
  insert into invitaciones (sesion_id, nombre, email)
  values ('aaaaaaaa-0000-0000-0000-000000000001', 'Pedro', 'pedro@ejemplo.com')
$$, '23514', null, 'Sala completa');

select throws_ok($$
  update invitaciones set estado_envio = 'enviada'
$$, '42501', null, 'El cliente no puede marcar una entrada como enviada');

select throws_ok($$
  insert into invitaciones (sesion_id, nombre, email, ticket_id)
  values ('aaaaaaaa-0000-0000-0000-000000000001', 'X', 'x@ejemplo.com', 'PC-AAA-2000-100')
$$, '42501', null, 'El cliente no puede fijar el ID de entrada');

select is((select invitados::int from sesiones_historial), 4, 'El historial cuenta las invitaciones');

-- ── Ciclo de envío ────────────────────────────────────────────
select is((select count(*)::int from reservar_envio((select id from invitaciones where email = 'ana@ejemplo.com'))),
          1, 'Se reserva una invitación pendiente');
select is((select count(*)::int from reservar_envio((select id from invitaciones where email = 'ana@ejemplo.com'))),
          0, 'Una invitación en envío no se reserva dos veces');
select lives_ok($$
  select finalizar_envio((select id from invitaciones where email = 'ana@ejemplo.com'), true, 'msg-1')
$$, 'Se cierra el envío');
select is((select estado::text from sesiones), 'enviada', 'La sesión pasa a enviada tras el primer envío');

-- ── Usuario B ─────────────────────────────────────────────────
set local request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';

select is((select count(*)::int from sesiones), 0, 'B no ve las sesiones de A');
select is((select count(*)::int from invitaciones), 0, 'B no ve las invitaciones de A');
select is((select count(*)::int from contactos), 0, 'B no ve los contactos de A');
select is((select count(*)::int from perfiles), 0, 'B no ve el perfil de A');

select throws_ok($$
  insert into invitaciones (sesion_id, nombre, email)
  values ('aaaaaaaa-0000-0000-0000-000000000001', 'Intruso', 'intruso@ejemplo.com')
$$, '23503', null, 'B no puede invitar a una sesión de A');

update sesiones set lugar = 'Hackeado';
reset role;
select is((select lugar from sesiones), 'Salón de casa', 'B no puede editar la sesión de A');

-- ── Anónimo ───────────────────────────────────────────────────
set local role anon;
select throws_ok('select * from sesiones', '42501', null, 'anon no lee tablas');
select throws_ok($$ select reservar_envio('aaaaaaaa-0000-0000-0000-000000000001') $$,
                 '42501', null, 'anon no puede reservar envíos');
reset role;
select set_config('test.token', (select token_publico from invitaciones limit 1), true);
set local role anon;
select is((select count(*)::int from entrada_publica(current_setting('test.token'))), 1,
          'La entrada pública se lee por token');

reset role;
select * from finish();
rollback;
