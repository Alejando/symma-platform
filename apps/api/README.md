# Symma API

API NestJS del portal del especialista y de la app móvil. Prefijo global: `/api/v1`; Swagger en `/api/docs`.
Los contratos viven en `specs/001-api-contracts/contracts` y los tipos compartidos en `packages/shared-types`.

## Configuración

Copia `.env.example` a `.env`. La API **no arranca** si falta `DATABASE_URL`, `JWT_SECRET` o `PIN_HMAC_SECRET`.

| Variable | Obligatoria | Uso |
|---|---|---|
| `DATABASE_URL` | sí | PostgreSQL |
| `JWT_SECRET` | sí | Firma de los JWT de especialista y paciente |
| `PIN_HMAC_SECRET` | sí | HMAC-SHA256 de los PIN de paciente. Cambiarlo invalida todos los PIN |
| `JWT_THERAPIST_EXPIRES_IN` / `JWT_PATIENT_EXPIRES_IN` | no | Caducidad por tipo de usuario (por defecto `8h` / `7d`) |
| `APP_TIME_ZONE` | no | Zona IANA de la clínica: define "hoy" (inicio de una rutina clonada, fin de una archivada) y los días calendario de las analíticas (por defecto `America/Mexico_City`; debe coincidir con `NEXT_PUBLIC_APP_TIME_ZONE` del portal) |
| `TRUST_PROXY` | no | Proxies cuyo `X-Forwarded-For` se confía para conocer la IP del cliente (semántica de `trust proxy` de Express). Por defecto vacío/`false`: la IP es la del par TCP y `X-Forwarded-For` se ignora. Ver [IP del cliente detrás de un proxy](#ip-del-cliente-detrás-de-un-proxy) |
| `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | no | Snapshots. Sin ellas los endpoints de snapshot responden 503 |
| `S3_ENDPOINT`, `S3_FORCE_PATH_STYLE=true` | no | Solo para MinIO |

Genera los secretos con `openssl rand -base64 48`.

Los mensajes de error se traducen con los catálogos de `@symma/i18n` (`packages/i18n/src/locales/*/errors.json`) según `Accept-Language` (`es` por defecto, `en`).

## Límite de intentos de inicio de sesión

Los intentos fallidos se guardan en `login_attempts`, así que los límites sobreviven a reinicios y valen para varias instancias. Cada intento se registra antes de comprobar las credenciales (una ráfaga concurrente no se cuela) y un inicio de sesión correcto solo descarta su propio intento. Al superar un límite la API responde 429 (`errors.auth.tooManyAttempts`) incluso con las credenciales correctas, hasta 15 minutos después de los fallos que lo alcanzaron.

| Endpoint | Límite en 15 minutos |
|---|---|
| `POST /auth/patient/login` (PIN) | 5 fallos por IP |
| `POST /auth/login` (especialista) | 5 fallos por correo e IP; 20 por correo desde cualquier IP; 30 por IP con cualquier correo |

El correo del especialista se compara en minúsculas y sin espacios, igual que al iniciar sesión.

### IP del cliente detrás de un proxy

Los límites usan `req.ip`. Sin `TRUST_PROXY`, es la dirección TCP de quien conecta y `X-Forwarded-For` se ignora: detrás de un proxy todos los clientes comparten la IP del proxy (y un límite por IP los bloquea juntos). `TRUST_PROXY` acepta `false`, un número de saltos o una lista separada por comas de IP, rangos CIDR y `loopback`/`linklocal`/`uniquelocal`; `true` se rechaza al arrancar porque permitiría a cualquier cliente elegir su IP.

El portal (Next.js) llama a la API desde su servidor, tanto al iniciar sesión como en `/api/backend/*`, y reenvía el `X-Forwarded-For` que recibe. En producción:

- Configura en la API exactamente ese salto, de preferencia por dirección: `TRUST_PROXY=<IP o CIDR del servidor Next>`. Con un número de saltos, un cliente que llame a la API directamente (la app móvil, por ejemplo) podría falsificar su IP con `X-Forwarded-For`.
- Pon el servidor Next detrás de un proxy inverso que añada la IP real al final de `X-Forwarded-For` (por ejemplo, `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;` en nginx). Next solo rellena la cabecera con la IP del par cuando no viene, así que expuesto directamente un cliente podría elegir su IP.
- Si la app móvil llega a la API a través de otro proxy, añade también su dirección a la lista.

## Desarrollo

```bash
pnpm install
pnpm --filter api start:dev
```

## Migraciones de base de datos

Desde `packages/database`, con `DATABASE_URL` apuntando a la base que quieres migrar:

```bash
pnpm exec prisma migrate deploy
```

`20261119185600_percentage_scale_and_single_active_routine` convierte `averageAccuracy` y `score` de 0–1 a 0–100 (solo filas con valor ≤ 1, así que es seguro reaplicarla) y deja una sola rutina ACTIVE por paciente (conserva la de `start_date` más reciente, que era la que recibía el móvil, y archiva las demás).

`20261124120000_lowercase_therapist_emails` guarda los correos de especialista sin espacios y en minúsculas y añade un `CHECK` que lo exige a cualquier escritor; se detiene con un error si dos cuentas quedarían con el mismo correo (hay que resolverlo a mano antes). `20261124120100_patient_email_unique_per_therapist` cambia el índice único global de `patients.email` por uno sobre `(therapist_id, email)` y se detiene si un especialista tuviera dos pacientes con el mismo correo. `20261124120200_archived_routines_end_not_before_start` corrige las rutinas archivadas cuya fecha de fin quedó antes de la de inicio.

## Migración de PIN existentes (una sola vez)

Los PIN guardados antes de este cambio son SHA-256 sin sal. El script recupera cada PIN enumerando los 10⁶ posibles y lo guarda como HMAC con `PIN_HMAC_SECRET`, de modo que los pacientes conservan su PIN. Es idempotente: las filas ya migradas no se tocan.

```bash
cd apps/api
pnpm migrate:access-codes --dry-run   # solo informa
pnpm migrate:access-codes             # aplica
```

Lee `DATABASE_URL` y `PIN_HMAC_SECRET` del entorno o de `apps/api/.env`. Usa el mismo `PIN_HMAC_SECRET` que la API. Las filas listadas en `unrecognizedPatientIds` (por ejemplo, hashes bcrypt antiguos) necesitan un PIN nuevo desde el portal.

## Pruebas

```bash
pnpm --filter api test        # unitarias
pnpm --filter api lint
pnpm --filter api build
```

Las e2e escriben y borran datos, así que exigen una base aparte ya migrada en `E2E_DATABASE_URL` y se niegan a correr contra la `DATABASE_URL` de `.env`:

```bash
E2E_DATABASE_URL="postgresql://USER:PASSWORD@localhost:5440/symma_e2e?schema=public" pnpm --filter api test:e2e
```

### Pruebas de carga (RNF-003, RNF-004)

`test/load/api-response-times.k6.js` mide con [k6](https://k6.io) los tiempos que citan los requerimientos y falla si no se cumplen:

| Endpoint | Umbral | Requerimiento |
|---|---|---|
| `GET /mobile/routine/active` | p95 < 2 000 ms | RNF-003 |
| `GET /routines/:id/stats` | p95 < 500 ms | RNF-004 |
| `GET /routines/:id/history` | solo se registra | RNF-004 |

Con la API levantada contra la base de `docker-compose.yml` y los datos de demostración (`pnpm --filter @symma/database db:seed`), el paciente demo (PIN `123456`) tiene una rutina activa de la especialista `dra.garcia@symma.com`:

```bash
k6 run \
  -e BASE_URL=http://localhost:4001 \
  -e PATIENT_ACCESS_CODE=123456 \
  -e THERAPIST_EMAIL=dra.garcia@symma.com \
  -e THERAPIST_PASSWORD='Therapist123!' \
  apps/api/test/load/api-response-times.k6.js
```

La rutina medida es la rutina activa de ese paciente. `VUS` (10 por defecto) y `DURATION` (`30s` por defecto) ajustan la carga. RNF-004 fija el umbral para un historial de hasta 100 sesiones: el script avisa si la rutina tiene más. Sin k6 instalado: `docker run --rm -i --network host grafana/k6:1.0.0 run -e ... - < apps/api/test/load/api-response-times.k6.js` (en macOS usa `BASE_URL=http://host.docker.internal:4001`).
