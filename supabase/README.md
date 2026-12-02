# Base de datos de PucheCine (Supabase)

Migraciones en `supabase/migrations/`, tests pgTAP en `supabase/tests/`.

| Migración | Contenido |
|---|---|
| `20261202120000_esquema_inicial.sql` | Tipos, tablas, índices y `updated_at` |
| `20261202120100_butacas_y_tickets.sql` | Asignación de butaca e ID de entrada, perfil automático |
| `20261202120200_rls_y_permisos.sql` | RLS, permisos por columna, vista de historial y RPC de entrada pública |

## Modelo

```
auth.users ─1:1─ perfiles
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

Las credenciales (TMDB, Resend/SMTP) van en variables de entorno, nunca en la base de datos.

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

- RLS activo en las cuatro tablas: cada usuario solo lee y escribe filas con `user_id = auth.uid()`.
- Las FK compuestas `(sesion_id, user_id)` y `(contacto_id, user_id)` impiden mezclar sesiones o contactos de otro usuario.
- El rol `authenticated` solo puede insertar `sesion_id, contacto_id, nombre, email, fila, asiento` en `invitaciones` y solo puede actualizar `nombre, email, fila, asiento`.
- `estado_envio`, `intentos`, `resend_message_id`, `enviada_at` y `ultimo_error` los escribe el servidor con la `service_role` key.
- `anon` no tiene acceso a ninguna tabla. La página `/entrada/[token]` usa `rpc('entrada_publica', { p_token })`, que devuelve los datos de la entrada sin el email del invitado.

## Tests

```bash
supabase start
supabase test db
```
