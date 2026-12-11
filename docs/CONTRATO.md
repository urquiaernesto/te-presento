# Contrato compartido · Te Presento

Fuente: SPEC.md (issue #1), GLOSSARY.md, PLAN-45-MIN.md. Este archivo fija lo que los tres tickets comparten.
**Si necesitás cambiar algo de aquí, avisá al coordinador; no edites archivos de otro dueño.**

Stack: una app Next.js 16 (App Router, TypeScript) en Vercel · npm · Vitest · Supabase Database (solo servidor,
service role, `@supabase/supabase-js`) · pruebas contra las migraciones reales en PGlite (`@electric-sql/pglite`).

Comandos: `npm run dev` · `npm test` · `npm run typecheck` · `npm run build`.

## 1. Máquina de estados de la ronda (`rondas.estado`)

```
esperando ──(5.ª inscripción, registrar)──▶ seleccionando
seleccionando ──(guardar_seleccion match)────▶ propuesta
seleccionando ──(guardar_seleccion no_match)─▶ sin_coincidencia      (final)
seleccionando ──(guardar_seleccion error)────▶ error_seleccion
error_seleccion ──(reservar_reintento)───────▶ seleccionando
seleccionando > 90 s ──(reservar_reintento)──▶ seleccionando       (selección colgada, 0040)
propuesta ──(responder: 2 × acepta)──────────▶ presentada            (final)
propuesta ──(responder: 1 × declina)─────────▶ cerrada               (final)
```

- Solo una llamada obtiene `debe_seleccionar = true` (la que hizo esperando → seleccionando), y solo una obtiene
  `true` de `reservar_reintento`. Así hay como máximo una propuesta por ronda (además, `propuestas.ronda_id` es PK).
- Toda transición bloquea la fila de la ronda (`select … from rondas where id = … for update`).
- Ronda actual = la más reciente (`ronda_actual_id()`). Una ronda limpia se abre con `nueva_ronda()`.

## 2. Tablas (migración `0001_base.sql`, dueño: base)

Todas con RLS habilitado y sin políticas; sin privilegios para `anon`/`authenticated`. Solo el servidor (service role).

| Tabla | Columnas |
|---|---|
| `rondas` | `id uuid pk`, `estado text` (ver §1, default `esperando`), `cupo int` (5), `error_tipo text null` (`provider`\|`invalid`), `error_detalle text null`, `creada_en`, `actualizada_en timestamptz` |
| `participantes` | `id uuid pk`, `ronda_id → rondas`, `token_sesion text`, `nombre`, `ubicacion`, `oferta`, `necesidad text`, `creado_en`; `unique (ronda_id, token_sesion)` |
| `propuestas` | `ronda_id pk → rondas`, `participante_a`, `participante_b → participantes` (`a <> b`), `motivo text` (no vacío), `creada_en` |
| `decisiones` | `ronda_id → propuestas`, `participante_id → participantes`, `decision text` (`acepta`\|`declina`), `creada_en`; `pk (ronda_id, participante_id)` |

Las tablas están todas en la base para que cada ticket pruebe sus funciones sin depender de migraciones ajenas.
Un ticket que necesite una columna nueva la agrega con `alter table` **en su propia migración**.

## 3. Funciones Postgres (RPC con argumentos con nombre)

Firmas fijas. Los stubs ya existen y lanzan `not implemented`; el dueño reemplaza el cuerpo con `create or replace`.
No usar `security definer`. Los argumentos se llaman siempre `p_*`.

| Función | Devuelve | Migración · dueño |
|---|---|---|
| `ronda_actual_id()` | `uuid` | 0001 · base (hecha) |
| `nueva_ronda()` | `uuid` | 0001 · base (hecha) |
| `leer_estado(p_token text)` | `jsonb` EstadoCrudo (§4) | 0001 · base (hecha) |
| `registrar(p_token text, p_nombre text, p_ubicacion text, p_oferta text, p_necesidad text)` | `{"resultado":"inscrito","participante_id","ronda_id","debe_seleccionar":bool}` \| `{"resultado":"ronda_llena"}` | 0010 · #2 |
| `datos_seleccion(p_ronda_id uuid)` | `{"estado", "participantes":[{"id","oferta","necesidad"}]}` (sin nombre ni ubicación) | 0020 · #3 |
| `guardar_seleccion(p_ronda_id uuid, p_resultado jsonb)` | `{"aplicado":bool,"estado":text}` | 0020 · #3 |
| `reservar_reintento(p_ronda_id uuid)` | `boolean` | 0020 · #3; 0040 · #5 (retoma `seleccionando` > 90 s) |
| `responder(p_token text, p_decision text)` | `{"resultado":"registrada"\|"sin_cambios"\|"no_invitado","estado":text}` | 0030 · #4 |

Reglas finas (detalle en el comentario de cada stub):
- `registrar`: mismo token = misma fila (actualiza los 4 campos solo en `esperando`). Token nuevo con la ronda llena → `ronda_llena`.
- `guardar_seleccion`: solo aplica si la ronda está `seleccionando`. `p_resultado` = `ResultadoCoincidencia` (§6) tal cual.
  Un `match` con ids que no son de la ronda o iguales se guarda como `error`/`invalid`.
- `responder`: primera decisión gana (`on conflict do nothing`); `declina` → `cerrada`; dos `acepta` → `presentada`.
  Un rechazo simultáneo con una aceptación termina en `cerrada` (el bloqueo de la ronda serializa).

Prefijos de migración: `0001` base · `0010–0019` #2 · `0020–0029` #3 · `0030–0039` #4 (más `0035_permisos.sql`, de
integración, ver §10) · `0040–0049` #5 integración.

## 4. Lectura cruda y proyección (servidor)

`leer_estado` devuelve (tipo `EstadoCrudo` en `lib/estado/tipos.ts`):

```json
{
  "ronda": { "id": "uuid", "estado": "propuesta", "cupo": 5, "inscritos": 5 },
  "participante": { "id": "uuid" },
  "propuesta": { "participante_a": "uuid", "participante_b": "uuid", "motivo": "…", "decisiones": { "uuid": "acepta" } },
  "contraparte": null
}
```

`contraparte` = `{ "nombre", "ubicacion" }` **solo** si la ronda está `presentada` y la sesión es parte de la pareja.
`proyectarEstado` (base) despacha: sin participante → `sin_inscripcion`; `esperando|seleccionando|error_seleccion|sin_coincidencia`
→ `vistaInscripcion` (#2); `propuesta|presentada|cerrada` → `vistaConsentimiento` (#4). Lo crudo nunca se envía al teléfono.

## 5. Operaciones HTTP

Sesión: cookie `tp_sesion` (token aleatorio de 32 bytes, `HttpOnly; Secure; SameSite=Lax; Path=/`, 12 h), en `lib/sesion.ts`.
Todas las respuestas llevan `Cache-Control: no-store`. Errores: `{ "error": "<codigo>" }`.

| Operación | Request | Respuestas | Dueño |
|---|---|---|---|
| `POST /api/inscripcion` | `{ "nombre", "ubicacion", "oferta", "necesidad" }` (strings no vacíos) | 200 `VistaParticipante` (fija cookie si falta) · 400 `{ "error":"datos_invalidos", "campos":["oferta"] }` · 409 `{ "error":"ronda_llena" }` | #2 |
| `GET /api/estado` | — (cookie) | 200 `VistaParticipante` (`sin_inscripcion` si no hay cookie o no está en la ronda actual) | base |
| `POST /api/respuesta` | `{ "decision": "acepta" \| "declina" }` | 200 `VistaParticipante` · 400 `{ "error":"decision_invalida" }` · 401 `{ "error":"sin_sesion" }` · 403 `{ "error":"no_invitado" }` | #4 |
| `POST /api/coordinador/reintentar` | header `Authorization: Bearer $COORDINATOR_TOKEN`; body opcional `{ "ronda_id" }` | 200 `{ "reservada": bool, "estado": "<EstadoRonda>" }` · 400 `{ "error":"ronda_invalida" }` · 401 `{ "error":"no_autorizado" }` · 404 `{ "error":"ronda_inexistente" }` | #5 |
| `POST /api/coordinador/nueva-ronda` | mismo header | 200 `{ "ronda_id": "uuid" }` · 401 | #5 |

Disparo de la selección: cuando `registrar` devuelve `debe_seleccionar: true`, la ruta de inscripción responde y
luego ejecuta `after(() => ejecutarSeleccion(db, ronda_id))` (`after` de `next/server`).

Una selección nunca queda colgada: la consulta al modelo se corta a los 35 s (`TIMEOUT_MODELO_MS`, error
`provider`), las rutas que seleccionan (`/api/inscripcion`, `/api/coordinador/reintentar`) declaran
`maxDuration = 60`, y si la función muere igual, `reservar_reintento` retoma la ronda tras 90 s en `seleccionando`
(`lib/coordinador/plazos.test.ts` vigila esos tres números). El teléfono consulta cada 3 s mientras
`debeConsultar(vista)` (`lib/cliente/consulta.ts`), también si la primera carga falló.

### Vistas del participante (`VistaParticipante`, etiqueta `vista`)

| Caso | JSON exacto | Consulta c/3 s | Dueño |
|---|---|---|---|
| Sin inscripción | `{ "vista": "sin_inscripcion" }` | no | #2 |
| Esperando (waiting) | `{ "vista": "esperando", "fase": "inscripciones", "inscritos": 4, "cupo": 5 }` — `fase: "seleccionando"` en `seleccionando` y `error_seleccion` | sí | #2 |
| Cerrada sin coincidencia (closed-no-match) | `{ "vista": "cerrada_sin_coincidencia" }` | no | #2 |
| Cerrada, no invitado (closed-not-invited) | `{ "vista": "cerrada_sin_invitacion" }` — en `propuesta`, `presentada` y `cerrada` | no | #4 |
| Invitada con motivo (invited-with-reason) | `{ "vista": "invitada", "motivo": "…" }` | sí | #4 |
| Aceptó, espera a la otra (accepted-waiting-other) | `{ "vista": "aceptaste_esperando", "motivo": "…" }` | sí | #4 |
| Presentada (introduced) | `{ "vista": "presentada", "motivo": "…", "contraparte": { "nombre": "Ana", "ubicacion": "Mesa 3, junto a la ventana" } }` | no | #4 |
| Cerrada por rechazo (closed-declined) | `{ "vista": "cerrada_rechazo" }` — para ambos invitados | no | #4 |

**Privacidad:** `contraparte` (nombre y ubicación) aparece SOLO en `presentada`. Ninguna otra vista incluye ids,
nombres ni ubicaciones de otras personas. Los tres no invitados nunca ven el motivo.

## 6. Matcher (`lib/matching/**`, dueño #3)

```ts
interface ParticipanteSeleccion { id: string; oferta: string; necesidad: string }
type ResultadoCoincidencia =
  | { type: "match"; a: string; b: string; reason: string }   // a ofrece → resuelve necesidad de b
  | { type: "no_match" }
  | { type: "error"; kind: "provider" | "invalid"; message: string };
interface ClienteModelo { completar(e: { system: string; prompt: string }): Promise<string> }

elegirCoincidencia(participantes: ParticipanteSeleccion[], modelo: ClienteModelo): Promise<ResultadoCoincidencia> // nunca lanza
crearClienteOpenAI(o?: { apiKey?, modelo?, timeoutMs?, fetch? }): ClienteModelo
                                      // API de Responses (fetch), json_schema estricto; OPENAI_MODEL o "gpt-6-luna"
ejecutarSeleccion(db: Db, rondaId: string, modelo?: ClienteModelo): Promise<{ aplicado: boolean; estado: EstadoRonda }>
```

`reason` = una frase en español (voseo) que vincula la oferta con la necesidad; se guarda como `propuestas.motivo`.
`ejecutarSeleccion` = `datos_seleccion` → `elegirCoincidencia` → `guardar_seleccion`. Supone la ronda ya reservada.

## 7. Acceso a datos y pruebas

```ts
interface Db { rpc<T>(nombre: string, args?: Record<string, unknown>): Promise<T> }   // lib/db/tipos.ts
obtenerDb(): Db                       // lib/db/index.ts — Supabase, producción
crearDbPglite(pg: PGlite): Db         // lib/db/pglite.ts
crearDbPrueba(): Promise<{ db, pg }>  // test/db.ts — PGlite nueva con TODAS las migraciones
crearDbPruebaSupabase()               // test/db.ts — igual, pero con los roles anon/authenticated/service_role
                                      //   creados antes, sin concesiones automáticas (como el proyecto real)
```

Las pruebas de cada ticket van junto a su código (`*.test.ts`) y usan `crearDbPrueba()` + `pg.exec` para preparar datos.
Para probar la cookie no hace falta Next: probá las funciones de `lib/` con un token de texto.

## 8. Variables de entorno (`.env.example`)

`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `OPENAI_API_KEY`, `OPENAI_MODEL` (opcional), `COORDINATOR_TOKEN`. Solo servidor; nada con `NEXT_PUBLIC_`.

## 9. Propiedad de archivos

Cada archivo tiene un único dueño. «base» = andamiaje: no se edita en los tickets salvo acuerdo con el coordinador.

| Dueño | Archivos |
|---|---|
| base | `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`, `vitest.config.ts`, `.env.example`, `supabase/migrations/0001_base.sql`, `lib/db/**`, `lib/sesion.ts`, `lib/http.ts`, `lib/estado/**`, `lib/cliente/api.ts`, `app/layout.tsx`, `app/page.tsx`, `app/globals.css`, `app/api/estado/route.ts`, `components/Pantalla.tsx`, `components/Marco.tsx`, `test/**` |
| #2 Inscripción | `supabase/migrations/0010_*.sql`, `lib/inscripcion/**`, `app/api/inscripcion/route.ts`, `components/inscripcion/**` (FormularioInscripcion, PantallaEspera, PantallaSinCoincidencia) |
| #3 Coincidencias | `supabase/migrations/0020_*.sql`, `lib/matching/**` |
| #4 Consentimiento | `supabase/migrations/0030_*.sql`, `lib/consentimiento/**`, `app/api/respuesta/route.ts`, `components/consentimiento/**` (PantallaInvitacion, PantallaPresentada, PantallaCierre) |
| #5 Integración | `supabase/migrations/0040_*.sql`, `app/api/coordinador/**`, `lib/coordinador/**`, `lib/cliente/consulta.ts`, configuración de Vercel/Supabase |

Dependencias npm nuevas: pedilas al coordinador (evita conflictos en el lockfile). Ya instaladas: `next`, `react`,
`@supabase/supabase-js`, `server-only`, `vitest`, `@electric-sql/pglite`, `typescript`.
Estilos propios de un ticket: `*.module.css` dentro de su carpeta de componentes. Texto en español de El Salvador con voseo.

## 10. Permisos (regla para toda migración)

Solo el servidor toca la base, como `service_role`. Las funciones **no** son `security definer`: corren con los
privilegios de quien llama, y en el proyecto real las concesiones automáticas de la Data API están apagadas.

- **Nada para `PUBLIC`, `anon` ni `authenticated`**: ni EXECUTE en funciones ni privilegios en tablas.
- Postgres concede EXECUTE a `PUBLIC` al crear cada función. El `alter default privileges in schema public revoke
  execute on functions from public` de `0001` **no** lo evita (los defaults por esquema solo agregan). Por eso,
  quien cree o recree con otra firma una función en `public` la cierra en **su misma migración**:
  `revoke all on function f(...) from public` y, si existen los roles, `from anon, authenticated` +
  `grant execute on function f(...) to service_role` (dentro de `do $$ … if exists (select 1 from pg_roles …)`,
  para que PGlite sin roles siga aplicando las migraciones).
- `service_role` recibe solo los privilegios de tabla que usan las funciones. Estado actual (fijado por
  `0035_permisos.sql`, idempotente, que reemplaza las concesiones de tabla de 0010/0030):

  | Tabla | `service_role` |
  |---|---|
  | `rondas` | `select`, `insert`, `update (estado, error_tipo, error_detalle, actualizada_en)` |
  | `participantes` | `select`, `insert`, `update (nombre, ubicacion, oferta, necesidad)` |
  | `propuestas` | `select`, `insert` |
  | `decisiones` | `select`, `insert` |

  Una función que necesite otra columna o tabla agrega el `grant` mínimo en su migración y actualiza esta tabla.
- `test/permisos.test.ts` lo exige: recorre `pg_proc` y `pg_class` del esquema `public` (una función nueva queda
  cubierta sola) y comprueba que `anon`/`authenticated` reciben `permission denied`, y recorre como `service_role`
  el flujo completo (ronda nueva → cinco inscripciones → selección → propuesta → dos aceptaciones / un rechazo /
  error y reintento).
