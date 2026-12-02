# PucheCine · PWA

PWA mobile-first de PucheCine: Next.js 16 (App Router) + TypeScript estricto + Tailwind CSS v4, con Supabase Auth (Google OAuth). Se despliega en Vercel con `web/` como *Root Directory*.

## Estructura

| Ruta | Función |
|---|---|
| `src/proxy.ts` | Proxy de Next 16 (antes `middleware`). Refresca la sesión de Supabase y redirige a `/login` las rutas privadas. |
| `src/lib/supabase/client.ts` | Cliente de Supabase para Client Components. |
| `src/lib/supabase/server.ts` | Cliente de Supabase para Server Components, Route Handlers y Server Actions. |
| `src/lib/supabase/proxy.ts` | `updateSession()` y lista de rutas públicas (`/login`, `/auth`, `/offline`, `/entrada`, `/api`). |
| `src/lib/auth.ts` | `getCurrentUser()`: usuario validado o redirección a `/login`. |
| `src/lib/google.ts` | Scopes de Google (incluye `contacts.readonly`) y cookie del token de Google. |
| `src/app/login/` | Pantalla de login con el botón de Google. |
| `src/app/auth/callback/route.ts` | Intercambia el `code` OAuth por la sesión y guarda el token de Google. |
| `src/app/auth/signout/route.ts` | Cierre de sesión (`POST`). |
| `src/app/manifest.ts` | Web App Manifest. |
| `public/sw.js` | Service worker: red primero en navegación con fallback a `/offline`, caché de estáticos. |
| `assets-src/icon.svg` | Fuente de los iconos PNG de `public/icons/` y `src/app/*icon.png`. |

## Variables de entorno

| Variable | Dónde se obtiene | Ámbito |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → *Project Settings* → *Data API* → *Project URL* | Cliente y servidor |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase → *Project Settings* → *API Keys* → *Publishable key* (`sb_publishable_…`). La `anon` key *legacy* también funciona. | Cliente y servidor |

## Desarrollo local

1. Copia `.env.example` a `.env.local` y rellena los valores.
2. Instala dependencias: `npm install`.
3. Arranca: `npm run dev` y abre `http://localhost:3000`.

El service worker solo se registra en producción. Para probarlo en local, usa `npm run build && npm start`.

## Configuración externa

### 1. Google Cloud Console

1. Entra en <https://console.cloud.google.com/> y crea un proyecto (p. ej. `PucheCine`).
2. Ve a *APIs y servicios* → *Biblioteca*, busca **People API** y pulsa *Habilitar*.
3. Ve a *Google Auth Platform* → *Branding* (o *Pantalla de consentimiento de OAuth*). Rellena nombre de la app, correo de asistencia y dominios autorizados: `supabase.co` y el dominio de Vercel.
4. En *Audiencia*, elige *Externo* y añade tu cuenta en *Usuarios de prueba* mientras la app esté en modo *Testing*.
5. En *Acceso a los datos* (*Scopes*), pulsa *Añadir o quitar scopes* y marca `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile` y `.../auth/contacts.readonly`.
6. En *Clientes*, pulsa *Crear cliente* → *Aplicación web*:
   - *Orígenes de JavaScript autorizados*: `http://localhost:3000` y `https://TU-APP.vercel.app`.
   - *URI de redirección autorizados*: `https://TU-PROYECTO.supabase.co/auth/v1/callback` (cópiala del paso 2 de Supabase).
7. Copia el *Client ID* y el *Client secret*.

### 2. Supabase

PucheCine usa el proyecto existente `ControlImputaciones` (`https://veixlkzwlmzkzhutyddc.supabase.co`) con sus tablas en el esquema `puchecine`. Auth (`auth.users`) es compartido con la otra app del proyecto.


1. En el panel del proyecto, ve a *Authentication* → *Sign In / Providers* → **Google**.
2. Activa *Enable Sign in with Google*, pega *Client ID* y *Client Secret* y guarda. Si ControlImputaciones ya usa Google, reutiliza ese mismo cliente OAuth: Supabase solo admite un cliente web por proyecto. En ese caso, en Google Cloud añade al cliente existente los orígenes de PucheCine y el scope `contacts.readonly` (paso 1) y no crees otro. Copia la *Callback URL* que aparece ahí para el paso 1.6.
3. Ve a *Project Settings* → *Data API* → *Exposed schemas*, añade `puchecine` y guarda. Los clientes de `src/lib/supabase/` consultan ese esquema por defecto (`DB_SCHEMA`).
4. Ve a *Authentication* → *URL Configuration*:
   - *Site URL*: déjala como está; es la de ControlImputaciones y cambiarla rompería sus redirecciones.
   - *Redirect URLs*: añade `http://localhost:3000/auth/callback`, `https://TU-APP.vercel.app/auth/callback` y, para previews, `https://*-TU-USUARIO.vercel.app/auth/callback`.

### 3. Vercel

1. En <https://vercel.com/new>, importa el repo `PucheCine`.
2. En *Configure Project*, pulsa *Edit* junto a *Root Directory* y elige `web`. Vercel detecta Next.js solo.
3. Despliega *Environment Variables* y añade `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` para *Production*, *Preview* y *Development*.
4. Pulsa *Deploy*. Con la URL final, vuelve a los pasos 1.6 y 2.4 si aún no la tenías.

## Token de Google para la People API

Supabase no guarda ni refresca el `provider_token` de Google. El callback lo guarda en la cookie `httpOnly` `pc_google_token` durante 55 minutos. Al caducar, hay que volver a iniciar sesión con Google para leer contactos (pendiente decidir si se guarda el *refresh token* en servidor).
