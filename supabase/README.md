# Base de datos de PucheCine (Supabase)

Migraciones en `supabase/migrations/`, tests pgTAP en `supabase/tests/`.

Todas las tablas viven en el esquema `puchecine`. Así PucheCine comparte proyecto de Supabase con otras apps sin tocar `public` ni poner triggers en `auth.users`.

## Puesta en marcha

1. Aplica las migraciones en orden.
2. En el dashboard, abre **Project Settings → Data API** y añade `puchecine` a **Exposed schemas**. Guarda.
3. En la app, crea el cliente con el esquema:

```ts
const supabase = createClient<Database, 'puchecine'>(url, key, { db: { schema: 'puchecine' } })
// o, por consulta: supabase.schema('puchecine').from('sesiones')
```

4. Tras el primer login, crea el perfil: `supabase.from('perfiles').upsert({}, { onConflict: 'id', ignoreDuplicates: true })`.

| Migración | Contenido |
|---|---|
| `20261202120000_esquema_inicial.sql` | Esquema `puchecine`, permisos base, tipos, tablas, índices y `updated_at` |
| `20261202120100_butacas_y_tickets.sql` | Asignación de butaca e ID de entrada |
| `20261202120200_rls_y_permisos.sql` | RLS, permisos por columna, vista de historial y RPC de entrada pública |
| `20261202171000_sesiones_tipo_contenido.sql` | Tipo de contenido (película o serie) |
| `20261202180000_envio_entradas.sql` | Canal email/WhatsApp, teléfono, apertura de la entrada, RPC del ciclo de envío y `entrada_por_token` |

## Modelo

```
auth.users ─1:1─ puchecine.perfiles
     │
     ├─1:N─ contactos ──────┐ (contacto_id, opcional)
     │                      ▼
     └─1:N─ sesiones ─1:N─ invitaciones
```

| Tabla | Sustituye a | Uso |
|---|---|---|
| `perfiles` | `sesion.json → correo.nombre` | Nombre del cine que firma los correos |
| `contactos` | `asistentes.csv` | Invitados guardados (Google People API o a mano) |
| `sesiones` | `sesion.json` | Película de TMDB + fecha, hora, lugar y tamaño de la sala |
| `invitaciones` | Bucle de `Program.cs` | Una entrada por invitado: butaca, `ticket_id`, token y estado del envío |

El perfil lo crea la app tras el login (no hay trigger en `auth.users`). Las credenciales (TMDB, Resend/SMTP) van en variables de entorno, nunca en la base de datos.

## Reglas de negocio

| Regla | Implementación |
|---|---|
| Butaca única por sesión | `unique (sesion_id, fila, asiento)` |
| Butaca aleatoria libre | Trigger `asignar_entrada` si `fila` y `asiento` llegan vacíos; error `23514` con la sala llena |
| Sala por defecto A-E × 1-20 | `sesiones.filas = 5`, `sesiones.asientos_por_fila = 20` |
| `ticket_id` único | `unique (ticket_id)` global, formato `PC-{3 consonantes}-{año}-{100..998}` |
| Un email por sesión | Índice único `(sesion_id, lower(email))` |
| Altas concurrentes | El trigger bloquea la fila de la sesión (`for update`) |

## Seguridad

- RLS activo en las cuatro tablas de `puchecine`: cada usuario solo lee y escribe filas con `user_id = auth.uid()`.
- Las FK compuestas `(sesion_id, user_id)` y `(contacto_id, user_id)` impiden mezclar sesiones o contactos de otro usuario.
- El rol `authenticated` solo puede insertar `sesion_id, contacto_id, nombre, email, fila, asiento` en `invitaciones` y solo puede actualizar `nombre, email, fila, asiento`.
- `estado_envio`, `intentos`, `resend_message_id` (Message-ID de cualquier proveedor), `enviada_at` y `ultimo_error` solo cambian mediante las RPC `reservar_envio` y `finalizar_envio`, que comprueban que la invitación es del usuario. `abierta_at` lo marca `registrar_apertura` desde la página pública.
- `anon` no tiene acceso a ninguna tabla. La página `/entrada/[token]` usa `rpc('entrada_por_token', { p_token })`, que devuelve los datos de la entrada sin el email del invitado.

## Tests

```bash
supabase start
supabase test db
```
