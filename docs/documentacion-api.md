# Documentación de la API REST — Symma Platform

## 1. Información General

| Atributo | Valor |
|----------|-------|
| Base URL (desarrollo) | `http://localhost:4001/api/v1` |
| Versión | 1.0.0 |
| Formato de solicitud | `application/json` |
| Formato de respuesta | `application/json` |
| Esquema de autenticación | Bearer JWT (Authorization header) |
| Idioma de los mensajes de error | Según la cabecera `Accept-Language` (`es` por defecto, `en`) |

### 1.1 Autenticación

La API utiliza tokens **JWT (JSON Web Token)** como mecanismo de autenticación. Todos los endpoints protegidos requieren que el cliente envíe el token en el encabezado HTTP:

```
Authorization: Bearer <token>
```

Existen **dos tipos de tokens**, emitidos por flujos de autenticación distintos:

| Tipo de token | Emisor | Alcance |
|---------------|--------|---------|
| **JWT Especialista** | `POST /auth/login` | Acceso a todos los módulos de gestión (pacientes, rutinas, ejercicios, dashboard) |
| **JWT Paciente** | `POST /auth/patient/login` | Acceso exclusivo a endpoints móviles (`/mobile/*`, `POST /sessions`) |

Los endpoints de tipo `POST /auth/login` y `POST /auth/patient/login` son públicos (no requieren token).

Ambos tipos de token se firman con el secreto `JWT_SECRET`, pero tienen caducidad independiente: 8 horas para el especialista y 7 días para el paciente por defecto (configurables con `JWT_THERAPIST_EXPIRES_IN` y `JWT_PATIENT_EXPIRES_IN`). La validación del token se repite en cada petición y responde 401 si el especialista fue desactivado, si el paciente fue archivado, o si su PIN fue revocado o regenerado después de emitir el token.

Las operaciones de escritura sobre el catálogo global de ejercicios requieren además que el especialista tenga rol `ADMIN`.

---

## 2. Resumen de Endpoints

| Método | Ruta | Descripción | Autenticación |
|--------|------|-------------|---------------|
| POST | `/auth/login` | Login del especialista con email y contraseña | Pública |
| GET | `/auth/profile` | Perfil del especialista autenticado | JWT Especialista |
| POST | `/auth/patient/login` | Login del paciente con PIN de 6 dígitos | Pública |
| POST | `/patients` | Crear nuevo paciente | JWT Especialista |
| GET | `/patients` | Listar pacientes (paginado, con búsqueda) | JWT Especialista |
| GET | `/patients/:id` | Obtener paciente por ID | JWT Especialista |
| PATCH | `/patients/:id` | Actualizar datos del paciente | JWT Especialista |
| DELETE | `/patients/:id` | Archivar paciente (soft delete) | JWT Especialista |
| GET | `/patients/:id/routines` | Listar rutinas de un paciente | JWT Especialista |
| GET | `/patients/:id/stats` | Adherencia y actividad del paciente | JWT Especialista |
| POST | `/patients/:id/access-code` | Generar PIN de acceso móvil | JWT Especialista |
| DELETE | `/patients/:id/access-code` | Revocar PIN de acceso móvil | JWT Especialista |
| GET | `/patients/:id/access-code/status` | Verificar si el paciente tiene PIN activo | JWT Especialista |
| PUT | `/patients/:id/photo` | Subir o reemplazar la foto de perfil del paciente | JWT Especialista |
| DELETE | `/patients/:id/photo` | Eliminar la foto de perfil del paciente | JWT Especialista |
| POST | `/routines` | Crear rutina con ejercicios | JWT Especialista |
| GET | `/routines` | Listar rutinas (paginado) | JWT Especialista |
| GET | `/routines/:id` | Obtener rutina por ID | JWT Especialista |
| PUT | `/routines/:id` | Actualizar rutina (reemplaza items) | JWT Especialista |
| DELETE | `/routines/:id` | Eliminar o archivar rutina | JWT Especialista |
| POST | `/routines/:id/clone` | Clonar una rutina existente (queda en `DRAFT`) | JWT Especialista |
| POST | `/routines/:id/activate` | Activar una rutina y archivar la activa anterior | JWT Especialista |
| GET | `/exercises` | Listar ejercicios del catálogo | JWT Especialista |
| POST | `/exercises` | Crear ejercicio en el catálogo | JWT Especialista (`ADMIN`) |
| GET | `/exercises/:id` | Obtener ejercicio por ID | JWT Especialista |
| PATCH | `/exercises/:id` | Actualizar ejercicio | JWT Especialista (`ADMIN`) |
| DELETE | `/exercises/:id` | Eliminar ejercicio | JWT Especialista (`ADMIN`) |
| GET | `/routines/:id/stats` | KPIs y datos de gráfica de una rutina | JWT Especialista |
| GET | `/routines/:id/history` | Historial paginado de sesiones de una rutina | JWT Especialista |
| GET | `/dashboard/stats` | KPIs del dashboard del especialista | JWT Especialista |
| GET | `/mobile/routine/active` | Rutina activa del paciente (payload completo) | JWT Paciente |
| POST | `/mobile/snapshots/upload-url` | URL firmada para subir el snapshot del mejor intento | JWT Paciente |
| POST | `/sessions` | Registrar sesión completada (sincronización móvil, idempotente) | JWT Paciente |
| GET | `/sessions/:id` | Detalle de una sesión por ejercicio | JWT Especialista |

---

## 3. Módulos de la API

### 3.1 Autenticación — Especialista

Gestiona el acceso de especialistas a la plataforma web. Los tokens emitidos tienen acceso completo al panel de administración.

| Método | Ruta | Descripción |
|--------|------|-------------|
| POST | `/auth/login` | Login con email y contraseña |
| GET | `/auth/profile` | Perfil del especialista autenticado |

---

#### POST /auth/login

**Descripción:** Autentica a un especialista con su correo electrónico y contraseña. Retorna un token JWT que debe incluirse en las solicitudes subsiguientes. El correo se compara sin distinguir mayúsculas y sin espacios alrededor: la API lo normaliza (minúsculas, sin espacios) antes de buscarlo, y la tabla `therapists` solo admite correos ya normalizados.

Los intentos fallidos se limitan en una ventana de 15 minutos con tres contadores: 5 fallos para un mismo correo desde la misma IP, 20 para un mismo correo desde cualquier IP y 30 desde una misma IP con cualquier correo. Al alcanzar un límite el endpoint responde 429 (`errors.auth.tooManyAttempts`), incluso con la contraseña correcta, hasta 15 minutos después de los fallos que lo alcanzaron; los intentos bloqueados no cuentan. Cada intento se registra en PostgreSQL antes de comprobar la contraseña, por lo que una ráfaga concurrente evalúa como máximo 5 contraseñas por correo e IP, el límite se mantiene tras reiniciar la API y vale entre instancias, y un inicio de sesión correcto solo descarta su propio intento (no borra los fallos anteriores). Las peticiones mal formadas (400) no cuentan. La IP del cliente es la del par TCP salvo que se configure `TRUST_PROXY` (ver sección 6).  
**Autenticación:** Pública  
**Etiqueta:** Auth

**Request Body:**

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| `email` | string (email) | Sí | Correo electrónico del especialista (sin distinguir mayúsculas) |
| `password` | string | Sí | Contraseña de la cuenta |

**Respuestas:**

| Código | Descripción |
|--------|-------------|
| 200 | Éxito — retorna `{ accessToken: string }` |
| 400 | Correo con formato inválido o campos vacíos |
| 401 | Credenciales inválidas o especialista desactivado |
| 429 | Demasiados intentos fallidos; reintentar más tarde |

**Ejemplo de Request:**
```json
{
  "email": "dra.lopez@clinica-neuro.mx",
  "password": "MiContraseña123"
}
```

**Ejemplo de Response:**
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiJjOGE3..."
}
```

---

#### GET /auth/profile

**Descripción:** Retorna la información del perfil del especialista autenticado, incluyendo su rol y clínica asignada.  
**Autenticación:** Bearer JWT (Especialista)  
**Etiqueta:** Auth

**Parámetros:** Ninguno (el usuario se determina a partir del token JWT).

**Respuestas:**

| Código | Descripción |
|--------|-------------|
| 200 | Éxito — retorna el objeto del perfil del especialista |
| 401 | Token inválido o ausente |
| 404 | Usuario no encontrado |

**Ejemplo de Response:**
```json
{
  "id": "c8a7f3b2-1d4e-4a9c-8f21-0e5d6b3a7c91",
  "email": "dra.lopez@clinica-neuro.mx",
  "firstName": "Valentina",
  "lastName": "López",
  "role": "THERAPIST",
  "clinicId": "a1b2c3d4-e5f6-7890-abcd-ef1234567890"
}
```

---

### 3.2 Autenticación — Paciente (Móvil)

Gestiona el acceso de pacientes a la aplicación móvil. El flujo no utiliza contraseñas: el especialista genera un PIN de 6 dígitos que el paciente ingresa en la app.

| Método | Ruta | Descripción |
|--------|------|-------------|
| POST | `/auth/patient/login` | Login con PIN de 6 dígitos |

---

#### POST /auth/patient/login

**Descripción:** Autentica a un paciente usando únicamente un código de acceso (PIN) de 6 dígitos generado previamente por su especialista; no se envía identificador de paciente. El servidor calcula el HMAC-SHA256 del PIN con el secreto `PIN_HMAC_SECRET` y lo busca entre los pacientes con acceso activo. Retorna un JWT de larga duración específico para el acceso móvil, junto con los datos básicos del paciente. Tras 5 intentos fallidos en 15 minutos desde la misma IP, el endpoint responde 429 (`errors.auth.tooManyAttempts`), incluso con un PIN correcto, hasta 15 minutos después de los fallos que alcanzaron el límite; los intentos bloqueados no alargan el bloqueo. Cada intento se registra en PostgreSQL antes de comprobar el PIN, por lo que una ráfaga concurrente evalúa como máximo 5 PIN, el límite se mantiene tras reiniciar la API y vale entre instancias, y un inicio de sesión correcto solo descarta su propio intento: no borra los fallos anteriores. Los PIN mal formados (400) no cuentan. La IP es la del par TCP y `X-Forwarded-For` se ignora, salvo que se configure `TRUST_PROXY` (ver sección 6); sin él, todos los clientes detrás de un proxy inverso comparten la IP del proxy.  
**Autenticación:** Pública  
**Etiqueta:** Mobile Auth

**Request Body:**

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| `accessCode` | string | Sí | PIN de exactamente 6 dígitos numéricos generado por el especialista |

**Respuestas:**

| Código | Descripción |
|--------|-------------|
| 200 | Éxito — retorna `{ accessToken, patient }` |
| 400 | El PIN no tiene exactamente 6 dígitos |
| 401 | PIN inválido o revocado, o paciente archivado |
| 429 | Demasiados intentos fallidos; reintentar más tarde |

**Ejemplo de Request:**
```json
{
  "accessCode": "482916"
}
```

**Ejemplo de Response:**
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6ImYxZTJkM2M0...",
  "patient": {
    "id": "f1e2d3c4-b5a6-7890-cdef-012345678901",
    "firstName": "Carlos",
    "lastName": "Mendoza"
  }
}
```

---

### 3.3 Pacientes

Gestión completa del catálogo de pacientes de un especialista, incluyendo el ciclo de vida del PIN de acceso móvil. Todos los endpoints de este módulo requieren JWT de Especialista y operan en el contexto del usuario autenticado (un especialista solo accede a sus propios pacientes).

| Método | Ruta | Descripción |
|--------|------|-------------|
| POST | `/patients` | Crear nuevo paciente |
| GET | `/patients` | Listar pacientes (paginado, con búsqueda) |
| GET | `/patients/:id` | Obtener paciente por ID |
| PATCH | `/patients/:id` | Actualizar datos del paciente |
| DELETE | `/patients/:id` | Archivar paciente (soft delete) |
| GET | `/patients/:id/routines` | Listar rutinas del paciente |
| GET | `/patients/:id/stats` | Adherencia y actividad del paciente |
| POST | `/patients/:id/access-code` | Generar PIN de acceso móvil |
| DELETE | `/patients/:id/access-code` | Revocar PIN de acceso móvil |
| GET | `/patients/:id/access-code/status` | Verificar si el paciente tiene PIN activo |

---

#### POST /patients

**Descripción:** Registra un nuevo paciente vinculado al especialista autenticado. Los campos `firstName`, `lastName` y `dateOfBirth` son obligatorios; el resto, incluido `email`, son opcionales. Un `email` ausente, `null` o en blanco deja al paciente sin correo (`null`). Si se envía, se guarda sin espacios y en minúsculas, y debe ser único entre los pacientes del especialista autenticado (incluidos los archivados); los pacientes de otros especialistas no se consideran.  
**Autenticación:** Bearer JWT (Especialista)  
**Etiqueta:** Patients

**Request Body:**

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| `firstName` | string | Sí | Nombre del paciente |
| `lastName` | string | Sí | Apellido del paciente |
| `email` | string (email) o null | No | Correo electrónico del paciente; único por especialista sin distinguir mayúsculas |
| `dateOfBirth` | string (YYYY-MM-DD) | Sí | Fecha de nacimiento (día calendario real; `2026-02-31` responde 400) |
| `gender` | string | No | Género: `MALE`, `FEMALE`, `OTHER` |
| `phoneNumber` | string | No | Número de teléfono |
| `diagnosis` | string | No | Diagnóstico clínico (ej. "Parálisis de Bell grado IV") |
| `initialParalysisDegree` | integer (1–6) | No | Grado de parálisis según escala House-Brackmann |
| `clinicalNotes` | string | No | Notas clínicas adicionales del especialista |
| `emergencyContactName` | string | No | Nombre del contacto de emergencia |
| `emergencyContactPhone` | string | No | Teléfono del contacto de emergencia |

**Respuestas:**

| Código | Descripción |
|--------|-------------|
| 201 | Éxito — retorna el objeto `PatientResponse` creado |
| 400 | Datos inválidos o faltantes |
| 401 | Token inválido o ausente |
| 409 | El especialista ya tiene un paciente con ese correo (`code: "PATIENT_EMAIL_IN_USE"`) |

**Ejemplo de Request:**
```json
{
  "firstName": "Carlos",
  "lastName": "Mendoza",
  "email": "carlos.mendoza@email.com",
  "dateOfBirth": "1985-06-15",
  "gender": "MALE",
  "phoneNumber": "+52 55 1234 5678",
  "diagnosis": "Parálisis facial periférica grado III (House-Brackmann)",
  "initialParalysisDegree": 3,
  "clinicalNotes": "Paciente refiere inicio súbito hace 2 semanas. Sin antecedentes previos.",
  "emergencyContactName": "María Mendoza",
  "emergencyContactPhone": "+52 55 8765 4321"
}
```

**Ejemplo de Response:**
```json
{
  "id": "f1e2d3c4-b5a6-7890-cdef-012345678901",
  "therapistId": "c8a7f3b2-1d4e-4a9c-8f21-0e5d6b3a7c91",
  "firstName": "Carlos",
  "lastName": "Mendoza",
  "email": "carlos.mendoza@email.com",
  "dateOfBirth": "1985-06-15",
  "gender": "MALE",
  "phoneNumber": "+52 55 1234 5678",
  "status": "ACTIVE",
  "diagnosis": "Parálisis facial periférica grado III (House-Brackmann)",
  "initialParalysisDegree": 3,
  "clinicalNotes": "Paciente refiere inicio súbito hace 2 semanas. Sin antecedentes previos.",
  "emergencyContactName": "María Mendoza",
  "emergencyContactPhone": "+52 55 8765 4321",
  "photoUrl": null,
  "createdAt": "2026-01-15T10:30:00.000Z",
  "updatedAt": "2026-01-15T10:30:00.000Z"
}
```

**Ejemplo de error 409:**
```json
{
  "statusCode": 409,
  "message": "Ya tienes otro paciente con este correo electrónico",
  "code": "PATIENT_EMAIL_IN_USE",
  "timestamp": "2026-11-22T20:30:00.000Z"
}
```

---

#### GET /patients

**Descripción:** Retorna la lista paginada de pacientes no archivados del especialista autenticado, del más reciente al más antiguo. Soporta búsqueda (sin distinguir mayúsculas) por nombre, apellido o correo. El máximo de resultados por página es 100. Cada elemento es un `PatientResponse` completo; `email` es `null` en los pacientes sin correo.  
**Autenticación:** Bearer JWT (Especialista)  
**Etiqueta:** Patients

**Parámetros de Query:**

| Parámetro | Tipo | Requerido | Descripción |
|-----------|------|-----------|-------------|
| `search` | string | No | Filtro de búsqueda por nombre o correo |
| `page` | integer | No | Número de página (por defecto: 1) |
| `limit` | integer | No | Resultados por página (máximo: 100, por defecto: 20) |

**Respuestas:**

| Código | Descripción |
|--------|-------------|
| 200 | Éxito — retorna objeto paginado con lista de pacientes |
| 401 | Token inválido o ausente |

**Ejemplo de Request:**
```
GET /patients?search=Carlos&page=1&limit=10
Authorization: Bearer eyJhbGciOiJIUzI1NiIs...
```

**Ejemplo de Response:**
```json
{
  "data": [
    {
      "id": "f1e2d3c4-b5a6-7890-cdef-012345678901",
      "therapistId": "c8a7f3b2-1d4e-4a9c-8f21-0e5d6b3a7c91",
      "firstName": "Carlos",
      "lastName": "Mendoza",
      "email": null,
      "dateOfBirth": "1985-06-15",
      "gender": "MALE",
      "phoneNumber": "+52 55 1234 5678",
      "status": "ACTIVE",
      "diagnosis": "Parálisis facial periférica grado III",
      "initialParalysisDegree": 3,
      "clinicalNotes": null,
      "emergencyContactName": null,
      "emergencyContactPhone": null,
      "photoUrl": null,
      "createdAt": "2026-01-15T10:30:00.000Z",
      "updatedAt": "2026-01-15T10:30:00.000Z"
    }
  ],
  "total": 1,
  "page": 1,
  "limit": 10
}
```

---

#### GET /patients/:id

**Descripción:** Retorna los datos completos de un paciente específico. Solo accesible si el paciente pertenece al especialista autenticado.  
**Autenticación:** Bearer JWT (Especialista)  
**Etiqueta:** Patients

**Parámetros de Ruta:**

| Parámetro | Tipo | Descripción |
|-----------|------|-------------|
| `id` | string (UUID) | Identificador único del paciente |

**Respuestas:**

| Código | Descripción |
|--------|-------------|
| 200 | Éxito — retorna el objeto `PatientResponse` |
| 401 | Token inválido o ausente |
| 404 | Paciente no encontrado |

**Ejemplo de Response:**
```json
{
  "id": "f1e2d3c4-b5a6-7890-cdef-012345678901",
  "therapistId": "c8a7f3b2-1d4e-4a9c-8f21-0e5d6b3a7c91",
  "firstName": "Carlos",
  "lastName": "Mendoza",
  "email": "carlos.mendoza@email.com",
  "dateOfBirth": "1985-06-15",
  "gender": "MALE",
  "phoneNumber": "+52 55 1234 5678",
  "status": "ACTIVE",
  "diagnosis": "Parálisis facial periférica grado III (House-Brackmann)",
  "initialParalysisDegree": 3,
  "clinicalNotes": "Paciente refiere inicio súbito hace 2 semanas. Sin antecedentes previos.",
  "emergencyContactName": "María Mendoza",
  "emergencyContactPhone": "+52 55 8765 4321",
  "photoUrl": null,
  "createdAt": "2026-01-15T10:30:00.000Z",
  "updatedAt": "2026-01-20T14:22:00.000Z"
}
```

`photoUrl` es una URL firmada de lectura de corta duración de la foto de perfil, o `null` si el paciente no tiene foto o el almacenamiento S3 no está configurado. Todos los objetos de paciente devueltos al especialista (listado, detalle, paciente anidado en rutinas y pacientes en riesgo de `GET /dashboard/stats`) incluyen este campo. La URL caduca a los 300 segundos.

---

#### PATCH /patients/:id

**Descripción:** Actualiza parcialmente los datos de un paciente. Todos los campos son opcionales y los omitidos se conservan. Adicionalmente permite cambiar el estado del paciente mediante el campo `status`. `null` borra los campos opcionales (`email`, `gender`, `phoneNumber`, `diagnosis`, `initialParalysisDegree`, `clinicalNotes` y el contacto de emergencia); `null` en `firstName`, `lastName`, `dateOfBirth` o `status` responde 400. Un `email` vacío o en blanco también deja al paciente sin correo; uno nuevo se normaliza y debe ser único entre los pacientes del especialista, igual que al crear.  
**Autenticación:** Bearer JWT (Especialista)  
**Etiqueta:** Patients

**Parámetros de Ruta:**

| Parámetro | Tipo | Descripción |
|-----------|------|-------------|
| `id` | string (UUID) | Identificador único del paciente |

**Request Body** (todos los campos son opcionales):

| Campo | Tipo | Descripción |
|-------|------|-------------|
| `firstName` | string | Nombre del paciente |
| `lastName` | string | Apellido del paciente |
| `email` | string (email) o null | Correo electrónico; `null` o vacío lo elimina |
| `dateOfBirth` | string (YYYY-MM-DD) | Fecha de nacimiento |
| `gender` | string | `MALE`, `FEMALE`, `OTHER` |
| `phoneNumber` | string | Número de teléfono |
| `status` | string | `ACTIVE`, `INACTIVE`, `ARCHIVED` |
| `diagnosis` | string | Diagnóstico clínico |
| `initialParalysisDegree` | integer (1–6) | Grado House-Brackmann |
| `clinicalNotes` | string | Notas clínicas |
| `emergencyContactName` | string | Nombre del contacto de emergencia |
| `emergencyContactPhone` | string | Teléfono del contacto de emergencia |

**Respuestas:**

| Código | Descripción |
|--------|-------------|
| 200 | Éxito — retorna el objeto `PatientResponse` actualizado |
| 400 | Datos inválidos, o `null` en un campo obligatorio |
| 401 | Token inválido o ausente |
| 404 | Paciente no encontrado |
| 409 | El especialista ya tiene otro paciente con ese correo (`code: "PATIENT_EMAIL_IN_USE"`) |

**Ejemplo de Request:**
```json
{
  "clinicalNotes": "Mejora notable en la simetría facial tras 4 semanas de tratamiento.",
  "email": null,
  "status": "ACTIVE"
}
```

**Ejemplo de Response** (el `PatientResponse` completo):
```json
{
  "id": "f1e2d3c4-b5a6-7890-cdef-012345678901",
  "therapistId": "c8a7f3b2-1d4e-4a9c-8f21-0e5d6b3a7c91",
  "firstName": "Carlos",
  "lastName": "Mendoza",
  "email": null,
  "dateOfBirth": "1985-06-15",
  "gender": "MALE",
  "phoneNumber": "+52 55 1234 5678",
  "status": "ACTIVE",
  "diagnosis": "Parálisis facial periférica grado III (House-Brackmann)",
  "initialParalysisDegree": 3,
  "clinicalNotes": "Mejora notable en la simetría facial tras 4 semanas de tratamiento.",
  "emergencyContactName": "María Mendoza",
  "emergencyContactPhone": "+52 55 8765 4321",
  "photoUrl": null,
  "createdAt": "2026-01-15T10:30:00.000Z",
  "updatedAt": "2026-02-10T09:15:00.000Z"
}
```

---

#### DELETE /patients/:id

**Descripción:** Realiza un borrado lógico (soft delete) del paciente, cambiando su estado a `ARCHIVED`. Los datos del paciente se conservan en la base de datos.  
**Autenticación:** Bearer JWT (Especialista)  
**Etiqueta:** Patients

**Parámetros de Ruta:**

| Parámetro | Tipo | Descripción |
|-----------|------|-------------|
| `id` | string (UUID) | Identificador único del paciente |

**Respuestas:**

| Código | Descripción |
|--------|-------------|
| 204 | Éxito — sin contenido en la respuesta |
| 401 | Token inválido o ausente |
| 404 | Paciente no encontrado |

---

#### GET /patients/:id/routines

**Descripción:** Retorna todas las rutinas del paciente (en cualquier estado), de la más reciente a la más antigua, con sus ítems ordenados por `orderIndex` y el ejercicio completo de cada ítem. En este listado las rutinas no incluyen el objeto `patient` ni `sessionsCount`.  
**Autenticación:** Bearer JWT (Especialista)  
**Etiqueta:** Patients / Routines

**Parámetros de Ruta:**

| Parámetro | Tipo | Descripción |
|-----------|------|-------------|
| `id` | string (UUID) | Identificador único del paciente |

**Respuestas:**

| Código | Descripción |
|--------|-------------|
| 200 | Éxito — retorna array de objetos `RoutineResponse` |
| 401 | Token inválido o ausente |
| 404 | Paciente no encontrado |

**Ejemplo de Response:**
```json
[
  {
    "id": "a3b4c5d6-e7f8-9012-abcd-ef3456789012",
    "patientId": "f1e2d3c4-b5a6-7890-cdef-012345678901",
    "name": "Rutina de rehabilitación semana 3",
    "startDate": "2026-02-01T00:00:00.000Z",
    "endDate": "2026-02-28T00:00:00.000Z",
    "status": "ACTIVE",
    "therapistNotes": "Enfocarse en ejercicios de cierre ocular.",
    "createdAt": "2026-01-30T08:00:00.000Z",
    "updatedAt": "2026-02-10T14:00:00.000Z",
    "items": [
      {
        "id": "11223344-5566-7788-99aa-bbccddeeff00",
        "routineId": "a3b4c5d6-e7f8-9012-abcd-ef3456789012",
        "exerciseId": "c4d5e6f7-a8b9-0123-cdef-456789abcdef",
        "orderIndex": 0,
        "sets": 3,
        "repsPerSet": 10,
        "targetHoldSeconds": 3,
        "difficultyLevel": 1.0,
        "restBetweenSets": 60,
        "strictMode": false,
        "allowSkip": true,
        "engageThreshold": 0.9,
        "releaseThreshold": 0.6,
        "exercise": {
          "id": "c4d5e6f7-a8b9-0123-cdef-456789abcdef",
          "keyName": "eyes_close_isometric",
          "name": "Cierre Ocular",
          "description": "Cierre suave y sostenido de ambos ojos.",
          "type": "ISOMETRIC",
          "category": "CORE",
          "mobileModule": "EYES",
          "assetAnimationUrl": null,
          "assetTutorialVideoUrl": null,
          "createdAt": "2025-11-01T00:00:00.000Z"
        }
      }
    ]
  }
]
```

---

#### GET /patients/:id/stats

**Descripción:** Retorna los indicadores de seguimiento del paciente: porcentaje de adherencia a su rutina activa, número total de sesiones completadas (en todas sus rutinas) y fecha de la última sesión. `adherencePercent` es `null` cuando el paciente no tiene rutina `ACTIVE`.  
**Autenticación:** Bearer JWT (Especialista)  
**Etiqueta:** Patients

**Parámetros de Ruta:**

| Parámetro | Tipo | Descripción |
|-----------|------|-------------|
| `id` | string (UUID) | Identificador único del paciente |

**Respuestas:**

| Código | Descripción |
|--------|-------------|
| 200 | Éxito — retorna `{ adherencePercent, sessionsCompleted, lastSessionAt }` |
| 401 | Token inválido o ausente |
| 404 | Paciente no encontrado o de otro especialista |

**Ejemplo de Response:**
```json
{
  "adherencePercent": 75,
  "sessionsCompleted": 18,
  "lastSessionAt": "2026-02-10T18:30:00.000Z"
}
```

---

#### POST /patients/:id/access-code

**Descripción:** Genera un nuevo código de acceso (PIN) de 6 dígitos con un generador criptográficamente seguro para que el paciente pueda iniciar sesión en la aplicación móvil. Si ya existía un PIN previo, este es reemplazado y los tokens emitidos con el PIN anterior dejan de ser válidos. El código solo se muestra una vez en esta respuesta; la base de datos guarda únicamente su HMAC-SHA256, que nunca aparece en ninguna respuesta de la API.  
**Autenticación:** Bearer JWT (Especialista)  
**Etiqueta:** Patients

**Parámetros de Ruta:**

| Parámetro | Tipo | Descripción |
|-----------|------|-------------|
| `id` | string (UUID) | Identificador único del paciente |

**Respuestas:**

| Código | Descripción |
|--------|-------------|
| 201 | Éxito — retorna el PIN generado (solo se muestra una vez) |
| 401 | Token inválido o ausente |
| 404 | Paciente no encontrado |

**Ejemplo de Response:**
```json
{
  "accessCode": "482916",
  "patientId": "f1e2d3c4-b5a6-7890-cdef-012345678901"
}
```

---

#### DELETE /patients/:id/access-code

**Descripción:** Revoca el código de acceso móvil del paciente. Después de esta operación, el paciente no podrá iniciar sesión en la aplicación móvil hasta que se genere un nuevo PIN, y los tokens que ya tenía emitidos responden 401.  
**Autenticación:** Bearer JWT (Especialista)  
**Etiqueta:** Patients

**Parámetros de Ruta:**

| Parámetro | Tipo | Descripción |
|-----------|------|-------------|
| `id` | string (UUID) | Identificador único del paciente |

**Respuestas:**

| Código | Descripción |
|--------|-------------|
| 204 | Éxito — código revocado, sin contenido en la respuesta |
| 401 | Token inválido o ausente |
| 404 | Paciente no encontrado |

---

#### GET /patients/:id/access-code/status

**Descripción:** Consulta si el paciente tiene actualmente un PIN de acceso móvil activo, sin revelar el valor del PIN.  
**Autenticación:** Bearer JWT (Especialista)  
**Etiqueta:** Patients

**Parámetros de Ruta:**

| Parámetro | Tipo | Descripción |
|-----------|------|-------------|
| `id` | string (UUID) | Identificador único del paciente |

**Respuestas:**

| Código | Descripción |
|--------|-------------|
| 200 | Éxito — retorna `{ hasAccessCode: boolean }` |
| 401 | Token inválido o ausente |
| 404 | Paciente no encontrado |

**Ejemplo de Response:**
```json
{
  "hasAccessCode": true
}
```

---

#### PUT /patients/:id/photo

**Descripción:** Sube o reemplaza la foto de perfil del paciente (RF-011). La imagen se guarda en el almacenamiento compatible con S3 configurado para los snapshots, bajo una clave nueva por cada subida (`patient-photos/{patientId}/{uuid}.{jpg|png|webp}`), y la foto anterior se elimina después de actualizar la referencia. El tipo declarado del archivo debe ser JPEG, PNG o WebP y coincidir con la firma de sus primeros bytes, de modo que un archivo renombrado se rechaza. La clave del objeto nunca se devuelve: la respuesta contiene una URL firmada de lectura válida durante 300 segundos. Un paciente de otro especialista se responde igual que uno inexistente (404).  
**Autenticación:** Bearer JWT (Especialista)  
**Etiqueta:** Patients

**Request Body:** `multipart/form-data` con un único campo `file` (JPEG, PNG o WebP, máximo 2 MB; un archivo de exactamente 2 097 152 bytes se acepta).

**Respuestas:**

| Código | Descripción |
|--------|-------------|
| 200 | Éxito — retorna `{ photoUrl: string }` |
| 400 | Archivo ausente, de un tipo no admitido o cuyo contenido no coincide con el tipo declarado |
| 401 | Token inválido o ausente |
| 404 | Paciente no encontrado o perteneciente a otro especialista |
| 413 | El archivo supera 2 MB |
| 503 | Almacenamiento S3 no configurado |

---

#### DELETE /patients/:id/photo

**Descripción:** Elimina la foto de perfil del paciente; el portal vuelve a mostrar el avatar con sus iniciales.  
**Autenticación:** Bearer JWT (Especialista)  
**Etiqueta:** Patients

**Respuestas:**

| Código | Descripción |
|--------|-------------|
| 204 | Foto eliminada (también si el paciente no tenía foto) |
| 401 | Token inválido o ausente |
| 404 | Paciente no encontrado |

---

### 3.4 Rutinas

Gestión de rutinas de rehabilitación. Cada rutina está compuesta por ítems (ejercicios configurados con parámetros específicos: series, repeticiones, tiempo de sostenimiento, etc.). El servicio aplica un guard de ciclo de vida: los ítems de una rutina con sesiones registradas ya no pueden reemplazarse. Las rutinas de pacientes de otro especialista responden 404.

Reglas comunes de fechas y estados:

- `startDate` y `endDate` son días calendario guardados a medianoche UTC. "Hoy" es el día calendario en la zona `APP_TIME_ZONE` de la API (`America/Mexico_City` por defecto).
- Un paciente tiene como máximo una rutina `ACTIVE` (índice único parcial en la base de datos); es la única que recibe la app móvil.
- Cuando una rutina pasa a `ARCHIVED` (al eliminarla teniendo sesiones, o al ser reemplazada por otra rutina creada o activada), su `endDate` se fija en el mayor entre hoy y su `startDate`, salvo que ya tuviera una `endDate`, que se conserva. Así una rutina archivada siempre tiene fecha de fin y nunca termina antes de empezar.
- Reactivar una rutina `ARCHIVED` borra su `endDate`.

| Método | Ruta | Descripción |
|--------|------|-------------|
| POST | `/routines` | Crear rutina con ejercicios |
| GET | `/routines` | Listar rutinas (paginado) |
| GET | `/routines/:id` | Obtener rutina por ID |
| PUT | `/routines/:id` | Actualizar rutina (reemplaza los ítems) |
| DELETE | `/routines/:id` | Eliminar o archivar rutina |
| POST | `/routines/:id/clone` | Clonar una rutina existente |
| POST | `/routines/:id/activate` | Activar una rutina |

---

#### POST /routines

**Descripción:** Crea una nueva rutina de rehabilitación con sus ejercicios configurados. Los ítems de la rutina se crean junto con la rutina en una sola transacción. El campo `patientId` vincula la rutina al paciente destinatario. La rutina nueva nace `ACTIVE` y, en la misma transacción, la rutina `ACTIVE` anterior del paciente se archiva (con la regla de `endDate` descrita arriba). La respuesta incluye el objeto `patient` completo (`PatientResponse`, con `photoUrl`).  
**Autenticación:** Bearer JWT (Especialista)  
**Etiqueta:** Routines

**Request Body:**

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| `patientId` | string (UUID) | Sí | ID del paciente al que se asigna la rutina |
| `name` | string | Sí | Nombre descriptivo de la rutina |
| `startDate` | string (ISO 8601) | Sí | Fecha de inicio de la rutina (día calendario real) |
| `endDate` | string (ISO 8601) | No | Fecha de fin de la rutina (opcional); no puede ser anterior a `startDate` |
| `therapistNotes` | string | No | Notas del especialista sobre la rutina |
| `items` | array | Sí | Lista de ejercicios configurados (puede estar vacía) |
| `items[].exerciseId` | string | Sí | ID de un ejercicio del catálogo (si no existe, 409) |
| `items[].sets` | integer (≥1) | Sí | Número de series |
| `items[].repsPerSet` | integer (≥1) | Sí | Repeticiones por serie |
| `items[].targetHoldSeconds` | integer (≥0) | Sí | Tiempo de sostenimiento en segundos (0 para isotónicos) |
| `items[].restBetweenSets` | integer (≥0) | No | Tiempo de descanso entre series en segundos (por defecto: 60) |
| `items[].difficultyLevel` | number | No | Multiplicador de dificultad (por defecto: 1.0) |
| `items[].strictMode` | boolean | No | Modo estricto activo (por defecto: false) |
| `items[].allowSkip` | boolean | No | Permitir saltar el ejercicio (por defecto: true) |
| `items[].engageThreshold` | number (0.5–1.0) o null | No | Umbral de activación como fracción de la puntuación objetivo calibrada; `null` o ausente = valor por defecto de la app (0.8) |
| `items[].releaseThreshold` | number (0.1–0.95) o null | No | Umbral de liberación en la misma escala; debe ser menor que `engageThreshold` (si solo se envía uno, se compara con el valor por defecto del otro), si no responde 400; `null` o ausente = valor por defecto de la app (0.6) |

**Respuestas:**

| Código | Descripción |
|--------|-------------|
| 201 | Éxito — retorna el objeto `RoutineResponse` con sus ítems y el paciente |
| 400 | Datos inválidos o faltantes (p. ej., `endDate` anterior a `startDate` o umbrales incoherentes) |
| 401 | Token inválido o ausente |
| 404 | Paciente no encontrado o de otro especialista |
| 409 | Un `exerciseId` no existe (también si no es un UUID) |

**Ejemplo de Request:**
```json
{
  "patientId": "f1e2d3c4-b5a6-7890-cdef-012345678901",
  "name": "Rutina de rehabilitación — Semana 4",
  "startDate": "2026-02-15T00:00:00.000Z",
  "endDate": "2026-03-15T00:00:00.000Z",
  "therapistNotes": "Incrementar la dificultad si el paciente reporta facilidad después de 5 días.",
  "items": [
    {
      "exerciseId": "e1d2c3b4-a5f6-7890-bcde-f01234567890",
      "sets": 3,
      "repsPerSet": 10,
      "targetHoldSeconds": 0,
      "restBetweenSets": 15,
      "difficultyLevel": 1.0,
      "strictMode": false,
      "allowSkip": true
    },
    {
      "exerciseId": "b9c8d7e6-f5a4-3210-9876-543210fedcba",
      "sets": 3,
      "repsPerSet": 8,
      "targetHoldSeconds": 5,
      "restBetweenSets": 20,
      "difficultyLevel": 1.2,
      "strictMode": true,
      "allowSkip": false
    }
  ]
}
```

**Ejemplo de Response:**
```json
{
  "id": "a3b4c5d6-e7f8-9012-abcd-ef3456789012",
  "patientId": "f1e2d3c4-b5a6-7890-cdef-012345678901",
  "name": "Rutina de rehabilitación — Semana 4",
  "startDate": "2026-02-15T00:00:00.000Z",
  "endDate": "2026-03-15T00:00:00.000Z",
  "status": "ACTIVE",
  "therapistNotes": "Incrementar la dificultad si el paciente reporta facilidad después de 5 días.",
  "createdAt": "2026-02-14T16:00:00.000Z",
  "updatedAt": "2026-02-14T16:00:00.000Z",
  "items": [
    {
      "id": "11223344-5566-7788-99aa-bbccddeeff00",
      "routineId": "a3b4c5d6-e7f8-9012-abcd-ef3456789012",
      "exerciseId": "e1d2c3b4-a5f6-7890-bcde-f01234567890",
      "orderIndex": 0,
      "sets": 3,
      "repsPerSet": 10,
      "targetHoldSeconds": 0,
      "difficultyLevel": 1.0,
      "restBetweenSets": 15,
      "strictMode": false,
      "allowSkip": true,
      "engageThreshold": null,
      "releaseThreshold": null,
      "exercise": {
        "id": "e1d2c3b4-a5f6-7890-bcde-f01234567890",
        "keyName": "smile_isotonic",
        "name": "Sonrisa Isotónica",
        "description": "Ejercicio de elevación comisural con movimiento dinámico.",
        "type": "ISOTONIC",
        "category": "CORE",
        "mobileModule": "SMILE",
        "assetAnimationUrl": "https://cdn.symma.app/animations/smile_isotonic.gif",
        "assetTutorialVideoUrl": "https://cdn.symma.app/videos/smile_isotonic.mp4",
        "createdAt": "2025-11-01T00:00:00.000Z"
      }
    }
  ],
  "patient": {
    "id": "f1e2d3c4-b5a6-7890-cdef-012345678901",
    "therapistId": "c8a7f3b2-1d4e-4a9c-8f21-0e5d6b3a7c91",
    "firstName": "Carlos",
    "lastName": "Mendoza",
    "dateOfBirth": "1985-06-15",
    "gender": "MALE",
    "phoneNumber": "+52 55 1234 5678",
    "email": "carlos.mendoza@email.com",
    "status": "ACTIVE",
    "diagnosis": "Parálisis facial periférica grado III (House-Brackmann)",
    "initialParalysisDegree": 3,
    "clinicalNotes": "Paciente refiere inicio súbito hace 2 semanas. Sin antecedentes previos.",
    "emergencyContactName": "María Mendoza",
    "emergencyContactPhone": "+52 55 8765 4321",
    "photoUrl": null,
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-20T14:22:00.000Z"
  }
}
```

El ejemplo muestra solo el primer ítem; la respuesta incluye todos, ordenados por `orderIndex`.

---

#### GET /routines

**Descripción:** Retorna la lista paginada de las rutinas de todos los pacientes del especialista autenticado, de la más reciente a la más antigua. Cada rutina incluye sus ítems con el ejercicio completo y un objeto `patient` reducido a `firstName`, `lastName` y `photoUrl`; no incluye `sessionsCount`.  
**Autenticación:** Bearer JWT (Especialista)  
**Etiqueta:** Routines

**Parámetros de Query:**

| Parámetro | Tipo | Requerido | Descripción |
|-----------|------|-----------|-------------|
| `page` | integer | No | Número de página (por defecto: 1) |
| `limit` | integer | No | Resultados por página (máximo: 100, por defecto: 20) |

**Respuestas:**

| Código | Descripción |
|--------|-------------|
| 200 | Éxito — retorna objeto paginado con lista de rutinas |
| 401 | Token inválido o ausente |

**Ejemplo de Response:**
```json
{
  "data": [
    {
      "id": "a3b4c5d6-e7f8-9012-abcd-ef3456789012",
      "patientId": "f1e2d3c4-b5a6-7890-cdef-012345678901",
      "name": "Rutina de rehabilitación — Semana 4",
      "startDate": "2026-02-15T00:00:00.000Z",
      "endDate": "2026-03-15T00:00:00.000Z",
      "status": "ACTIVE",
      "therapistNotes": "Incrementar la dificultad si el paciente reporta facilidad después de 5 días.",
      "createdAt": "2026-02-14T16:00:00.000Z",
      "updatedAt": "2026-02-20T10:00:00.000Z",
      "patient": {
        "firstName": "Carlos",
        "lastName": "Mendoza",
        "photoUrl": null
      },
      "items": [
        {
          "id": "11223344-5566-7788-99aa-bbccddeeff00",
          "routineId": "a3b4c5d6-e7f8-9012-abcd-ef3456789012",
          "exerciseId": "e1d2c3b4-a5f6-7890-bcde-f01234567890",
          "orderIndex": 0,
          "sets": 3,
          "repsPerSet": 10,
          "targetHoldSeconds": 0,
          "difficultyLevel": 1.0,
          "restBetweenSets": 15,
          "strictMode": false,
          "allowSkip": true,
          "engageThreshold": null,
          "releaseThreshold": null,
          "exercise": {
            "id": "e1d2c3b4-a5f6-7890-bcde-f01234567890",
            "keyName": "smile_isotonic",
            "name": "Sonrisa Isotónica",
            "description": "Ejercicio de elevación comisural con movimiento dinámico.",
            "type": "ISOTONIC",
            "category": "CORE",
            "mobileModule": "SMILE",
            "assetAnimationUrl": "https://cdn.symma.app/animations/smile_isotonic.gif",
            "assetTutorialVideoUrl": "https://cdn.symma.app/videos/smile_isotonic.mp4",
            "createdAt": "2025-11-01T00:00:00.000Z"
          }
        }
      ]
    }
  ],
  "total": 1,
  "page": 1,
  "limit": 20
}
```

---

#### GET /routines/:id

**Descripción:** Retorna los datos completos de una rutina por su ID, incluyendo todos los ítems con la información del ejercicio asociado a cada uno, el objeto `patient` completo (`PatientResponse`, con `photoUrl`) y `sessionsCount`, el número de sesiones registradas. Es el único endpoint de rutinas que siempre incluye `sessionsCount`.  
**Autenticación:** Bearer JWT (Especialista)  
**Etiqueta:** Routines

**Parámetros de Ruta:**

| Parámetro | Tipo | Descripción |
|-----------|------|-------------|
| `id` | string (UUID) | Identificador único de la rutina |

**Respuestas:**

| Código | Descripción |
|--------|-------------|
| 200 | Éxito — retorna el objeto `RoutineResponse` completo con ítems |
| 401 | Token inválido o ausente |
| 404 | Rutina no encontrada |

---

#### PUT /routines/:id

**Descripción:** Actualiza una rutina de forma completa. Si se proporciona el array `items`, los ítems existentes son reemplazados en su totalidad. El servicio aplica un guard de ciclo de vida: si la rutina ya tiene sesiones registradas, sus ítems no pueden reemplazarse y solo pueden cambiarse el nombre, las fechas y las notas (RF-022). Los campos omitidos se conservan; `null` en `name` o `startDate` responde 400, `null` en `endDate` se ignora y `null` en `therapistNotes` borra las notas. La respuesta incluye el objeto `patient` completo y no incluye `sessionsCount`.  
**Autenticación:** Bearer JWT (Especialista)  
**Etiqueta:** Routines

**Parámetros de Ruta:**

| Parámetro | Tipo | Descripción |
|-----------|------|-------------|
| `id` | string (UUID) | Identificador único de la rutina |

**Request Body** (todos los campos son opcionales):

| Campo | Tipo | Descripción |
|-------|------|-------------|
| `name` | string | Nuevo nombre de la rutina |
| `startDate` | string (ISO 8601) | Nueva fecha de inicio |
| `endDate` | string (ISO 8601) | Nueva fecha de fin |
| `therapistNotes` | string | Notas actualizadas del especialista |
| `items` | array | Lista completa de ítems (reemplaza los existentes) |

**Respuestas:**

| Código | Descripción |
|--------|-------------|
| 200 | Éxito — retorna la rutina actualizada |
| 400 | Datos inválidos (p. ej., `endDate` anterior a `startDate`, o `null` en `name` o `startDate`) |
| 401 | Token inválido o ausente |
| 404 | Rutina no encontrada |
| 409 | Se intentó reemplazar los ítems de una rutina con sesiones registradas, o un `exerciseId` no existe |

**Ejemplo de Request:**
```json
{
  "name": "Rutina de rehabilitación — Semana 5 (actualizada)",
  "therapistNotes": "Se incrementó la dificultad en ejercicios de sonrisa."
}
```

---

#### DELETE /routines/:id

**Descripción:** Elimina o archiva una rutina. Si la rutina tiene sesiones registradas se realiza un borrado lógico (pasa a `ARCHIVED` y, si no tenía `endDate`, recibe el mayor entre hoy en `APP_TIME_ZONE` y su `startDate`); de lo contrario se elimina de forma permanente.  
**Autenticación:** Bearer JWT (Especialista)  
**Etiqueta:** Routines

**Parámetros de Ruta:**

| Parámetro | Tipo | Descripción |
|-----------|------|-------------|
| `id` | string (UUID) | Identificador único de la rutina |

**Respuestas:**

| Código | Descripción |
|--------|-------------|
| 204 | Éxito — sin contenido en la respuesta |
| 401 | Token inválido o ausente |
| 404 | Rutina no encontrada |

---

#### POST /routines/:id/clone

**Descripción:** Crea una copia de una rutina existente para el mismo paciente, con todos sus ítems (series, repeticiones, sostenimiento, dificultad, descanso, modo estricto, `allowSkip` y umbrales) y sus `therapistNotes`, en estado `DRAFT` y sin sesiones asociadas. El nombre de la copia es el del original más un sufijo traducido según `Accept-Language` (`(Copia)` por defecto, `(Copy)` en inglés); su `startDate` es hoy en `APP_TIME_ZONE` y su `endDate` es `null`. La rutina original no cambia y el paciente sigue recibiendo su rutina `ACTIVE` hasta que el especialista active la copia con `POST /routines/:id/activate`. Útil para crear variantes de rutinas que han funcionado bien. La respuesta incluye el objeto `patient` completo y no incluye `sessionsCount`.  
**Autenticación:** Bearer JWT (Especialista)  
**Etiqueta:** Routines

**Parámetros de Ruta:**

| Parámetro | Tipo | Descripción |
|-----------|------|-------------|
| `id` | string (UUID) | Identificador único de la rutina a clonar |

**Respuestas:**

| Código | Descripción |
|--------|-------------|
| 201 | Éxito — retorna el objeto `RoutineResponse` de la nueva copia |
| 401 | Token inválido o ausente |
| 404 | Rutina original no encontrada |

**Ejemplo de Response:**
```json
{
  "id": "9f8e7d6c-5b4a-4321-8fed-cba987654321",
  "patientId": "f1e2d3c4-b5a6-7890-cdef-012345678901",
  "name": "Rutina de rehabilitación — Semana 4 (Copia)",
  "startDate": "2026-03-01T00:00:00.000Z",
  "endDate": null,
  "status": "DRAFT",
  "therapistNotes": "Incrementar la dificultad si el paciente reporta facilidad después de 5 días.",
  "createdAt": "2026-03-01T15:00:00.000Z",
  "updatedAt": "2026-03-01T15:00:00.000Z",
  "items": [
    {
      "id": "99887766-5544-3322-1100-ffeeddccbbaa",
      "routineId": "9f8e7d6c-5b4a-4321-8fed-cba987654321",
      "exerciseId": "e1d2c3b4-a5f6-7890-bcde-f01234567890",
      "orderIndex": 0,
      "sets": 3,
      "repsPerSet": 10,
      "targetHoldSeconds": 0,
      "difficultyLevel": 1.0,
      "restBetweenSets": 15,
      "strictMode": false,
      "allowSkip": true,
      "engageThreshold": null,
      "releaseThreshold": null,
      "exercise": {
        "id": "e1d2c3b4-a5f6-7890-bcde-f01234567890",
        "keyName": "smile_isotonic",
        "name": "Sonrisa Isotónica",
        "description": "Ejercicio de elevación comisural con movimiento dinámico.",
        "type": "ISOTONIC",
        "category": "CORE",
        "mobileModule": "SMILE",
        "assetAnimationUrl": "https://cdn.symma.app/animations/smile_isotonic.gif",
        "assetTutorialVideoUrl": "https://cdn.symma.app/videos/smile_isotonic.mp4",
        "createdAt": "2025-11-01T00:00:00.000Z"
      }
    }
  ],
  "patient": {
    "id": "f1e2d3c4-b5a6-7890-cdef-012345678901",
    "therapistId": "c8a7f3b2-1d4e-4a9c-8f21-0e5d6b3a7c91",
    "firstName": "Carlos",
    "lastName": "Mendoza",
    "dateOfBirth": "1985-06-15",
    "gender": "MALE",
    "phoneNumber": "+52 55 1234 5678",
    "email": "carlos.mendoza@email.com",
    "status": "ACTIVE",
    "diagnosis": "Parálisis facial periférica grado III (House-Brackmann)",
    "initialParalysisDegree": 3,
    "clinicalNotes": "Paciente refiere inicio súbito hace 2 semanas. Sin antecedentes previos.",
    "emergencyContactName": "María Mendoza",
    "emergencyContactPhone": "+52 55 8765 4321",
    "photoUrl": null,
    "createdAt": "2026-01-15T10:30:00.000Z",
    "updatedAt": "2026-01-20T14:22:00.000Z"
  }
}
```

En el ejemplo, la copia se creó el 1 de marzo de 2026 (hora de Ciudad de México), por lo que `startDate` es ese día aunque el original empezara el 15 de febrero.

---

#### POST /routines/:id/activate

**Descripción:** Pasa la rutina (en estado `DRAFT` o `ARCHIVED`) a estado `ACTIVE` y, en la misma transacción, archiva la otra rutina `ACTIVE` del paciente, si existe; la rutina archivada recibe como `endDate` el mayor entre hoy (en `APP_TIME_ZONE`) y su `startDate`, salvo que ya tuviera una. Activar una rutina `ARCHIVED` borra su `endDate`; una `DRAFT` conserva la suya. Garantiza que cada paciente tenga como máximo una rutina activa. Si la rutina ya estaba activa, la retorna sin cambios (en ese caso la respuesta incluye además `sessionsCount`). Retorna la rutina activada con el objeto `patient` completo.  
**Autenticación:** Bearer JWT (Especialista)  
**Etiqueta:** Routines

**Parámetros de Ruta:**

| Parámetro | Tipo | Descripción |
|-----------|------|-------------|
| `id` | string (UUID) | Identificador único de la rutina a activar |

**Respuestas:**

| Código | Descripción |
|--------|-------------|
| 200 | Éxito — retorna el objeto `RoutineResponse` con `status: "ACTIVE"` |
| 401 | Token inválido o ausente |
| 404 | Rutina no encontrada o de un paciente de otro especialista |
| 409 | Activación simultánea de dos rutinas de un paciente que no tenía rutina `ACTIVE` (choca con el índice de una sola rutina activa por paciente); si el paciente ya tenía una rutina `ACTIVE`, las activaciones simultáneas se serializan y gana la última (200) |

---

### 3.5 Ejercicios

Gestión del catálogo de ejercicios de rehabilitación facial. Los ejercicios son recursos compartidos (no vinculados a un especialista específico) y sirven como plantillas para armar ítems dentro de las rutinas. Cualquier especialista puede consultar el catálogo; solo los usuarios con rol `ADMIN` pueden crearlo, modificarlo o eliminarlo (los demás reciben 403).

| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/exercises` | Listar ejercicios del catálogo |
| POST | `/exercises` | Crear nuevo ejercicio |
| GET | `/exercises/:id` | Obtener ejercicio por ID |
| PATCH | `/exercises/:id` | Actualizar ejercicio |
| DELETE | `/exercises/:id` | Eliminar ejercicio |

---

#### GET /exercises

**Descripción:** Retorna la lista paginada del catálogo de ejercicios disponibles. Soporta búsqueda por nombre o clave.  
**Autenticación:** Bearer JWT (Especialista)  
**Etiqueta:** Exercises

**Parámetros de Query:**

| Parámetro | Tipo | Requerido | Descripción |
|-----------|------|-----------|-------------|
| `search` | string | No | Filtro de búsqueda por nombre o `keyName` |
| `page` | integer | No | Número de página (por defecto: 1) |
| `limit` | integer | No | Resultados por página (máximo: 100, por defecto: 20) |

**Respuestas:**

| Código | Descripción |
|--------|-------------|
| 200 | Éxito — retorna objeto paginado con lista de ejercicios |
| 401 | Token inválido o ausente |

**Ejemplo de Response:**
```json
{
  "data": [
    {
      "id": "e1d2c3b4-a5f6-7890-bcde-f01234567890",
      "keyName": "smile_isotonic",
      "name": "Sonrisa Isotónica",
      "description": "Ejercicio de elevación comisural con movimiento dinámico.",
      "type": "ISOTONIC",
      "category": "CORE",
      "mobileModule": "SMILE",
      "assetAnimationUrl": "https://cdn.symma.app/animations/smile_isotonic.gif",
      "assetTutorialVideoUrl": "https://cdn.symma.app/videos/smile_isotonic.mp4",
      "createdAt": "2025-11-01T00:00:00.000Z"
    }
  ],
  "total": 1,
  "page": 1,
  "limit": 20
}
```

---

#### POST /exercises

**Descripción:** Agrega un nuevo ejercicio al catálogo del sistema. El campo `keyName` debe ser único. Si el tipo de ejercicio es `ISOTONIC` o `ISOMETRIC`, se puede asociar un módulo móvil (`mobileModule`) para determinar la estrategia de detección de movimiento en la app.  
**Autenticación:** Bearer JWT (Especialista con rol `ADMIN`)  
**Etiqueta:** Exercises

**Request Body:**

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| `keyName` | string | Sí | Clave única del ejercicio (ej. `"brow_raise_isometric"`) |
| `name` | string | Sí | Nombre descriptivo del ejercicio |
| `description` | string | No | Descripción detallada del ejercicio |
| `type` | string | Sí | Tipo: `ISOTONIC`, `ISOMETRIC`, `MANUAL`, `RELAXATION` |
| `category` | string | Sí | Categoría: `WARMUP`, `CORE`, `COOLDOWN` |
| `mobileModule` | string | No | Módulo móvil: `EYES`, `EYES_INVERSE`, `BROWS`, `JAW`, `SMILE`, `SMILE_TEETH`, `KISS` (solo para tipos `ISOTONIC` e `ISOMETRIC`) |
| `assetAnimationUrl` | string (URL) | No | URL de la animación ilustrativa del ejercicio |
| `assetTutorialVideoUrl` | string (URL) | No | URL del video tutorial del ejercicio |

**Respuestas:**

| Código | Descripción |
|--------|-------------|
| 201 | Éxito — retorna el objeto `ExerciseResponse` creado |
| 400 | Datos inválidos |
| 401 | Token inválido o ausente |
| 403 | El especialista no tiene rol `ADMIN` |
| 409 | `keyName` duplicado |

**Ejemplo de Request:**
```json
{
  "keyName": "brow_raise_isometric",
  "name": "Elevación de Cejas Isométrica",
  "description": "Ejercicio de contracción sostenida del músculo frontal para rehabilitación de parálisis superior.",
  "type": "ISOMETRIC",
  "category": "CORE",
  "mobileModule": "BROWS",
  "assetAnimationUrl": "https://cdn.symma.app/animations/brow_raise.gif",
  "assetTutorialVideoUrl": "https://cdn.symma.app/videos/brow_raise_tutorial.mp4"
}
```

**Ejemplo de Response:**
```json
{
  "id": "b9c8d7e6-f5a4-3210-9876-543210fedcba",
  "keyName": "brow_raise_isometric",
  "name": "Elevación de Cejas Isométrica",
  "description": "Ejercicio de contracción sostenida del músculo frontal para rehabilitación de parálisis superior.",
  "type": "ISOMETRIC",
  "category": "CORE",
  "mobileModule": "BROWS",
  "assetAnimationUrl": "https://cdn.symma.app/animations/brow_raise.gif",
  "assetTutorialVideoUrl": "https://cdn.symma.app/videos/brow_raise_tutorial.mp4",
  "createdAt": "2026-03-01T10:00:00.000Z"
}
```

---

#### GET /exercises/:id

**Descripción:** Retorna los datos completos de un ejercicio del catálogo por su ID.  
**Autenticación:** Bearer JWT (Especialista)  
**Etiqueta:** Exercises

**Parámetros de Ruta:**

| Parámetro | Tipo | Descripción |
|-----------|------|-------------|
| `id` | string (UUID) | Identificador único del ejercicio |

**Respuestas:**

| Código | Descripción |
|--------|-------------|
| 200 | Éxito — retorna el objeto `ExerciseResponse` |
| 401 | Token inválido o ausente |
| 404 | Ejercicio no encontrado |

---

#### PATCH /exercises/:id

**Descripción:** Actualiza parcialmente los datos de un ejercicio del catálogo. Todos los campos son opcionales y los omitidos se conservan; `null` en `keyName`, `name`, `type` o `category` responde 400, y `null` en `description`, `mobileModule` o las URL de assets borra ese campo. No se permite modificar un ejercicio usado por una rutina `ACTIVE`.  
**Autenticación:** Bearer JWT (Especialista con rol `ADMIN`)  
**Etiqueta:** Exercises

**Parámetros de Ruta:**

| Parámetro | Tipo | Descripción |
|-----------|------|-------------|
| `id` | string (UUID) | Identificador único del ejercicio |

**Request Body** (todos los campos son opcionales):

| Campo | Tipo | Descripción |
|-------|------|-------------|
| `keyName` | string | Nueva clave única del ejercicio |
| `name` | string | Nuevo nombre |
| `description` | string | Nueva descripción |
| `type` | string | `ISOTONIC`, `ISOMETRIC`, `MANUAL`, `RELAXATION` |
| `category` | string | `WARMUP`, `CORE`, `COOLDOWN` |
| `mobileModule` | string | `EYES`, `EYES_INVERSE`, `BROWS`, `JAW`, `SMILE`, `SMILE_TEETH`, `KISS` |
| `assetAnimationUrl` | string (URL) | URL de la animación |
| `assetTutorialVideoUrl` | string (URL) | URL del video tutorial |

**Respuestas:**

| Código | Descripción |
|--------|-------------|
| 200 | Éxito — retorna el objeto `ExerciseResponse` actualizado |
| 400 | Datos inválidos |
| 401 | Token inválido o ausente |
| 403 | El especialista no tiene rol `ADMIN` |
| 404 | Ejercicio no encontrado |
| 409 | El ejercicio está en uso en una rutina activa, o `keyName` duplicado |

---

#### DELETE /exercises/:id

**Descripción:** Elimina un ejercicio del catálogo. La operación se rechaza si el ejercicio está referenciado por una rutina `ACTIVE`, o si otras rutinas o sesiones históricas lo referencian.  
**Autenticación:** Bearer JWT (Especialista con rol `ADMIN`)  
**Etiqueta:** Exercises

**Parámetros de Ruta:**

| Parámetro | Tipo | Descripción |
|-----------|------|-------------|
| `id` | string (UUID) | Identificador único del ejercicio |

**Respuestas:**

| Código | Descripción |
|--------|-------------|
| 204 | Éxito — sin contenido en la respuesta |
| 401 | Token inválido o ausente |
| 403 | El especialista no tiene rol `ADMIN` |
| 404 | Ejercicio no encontrado |
| 409 | El ejercicio está en uso y no puede eliminarse |

---

### 3.6 Analíticas

Endpoints para consultar estadísticas de progreso y el historial de sesiones de una rutina. Los datos son calculados en tiempo real a partir de las sesiones registradas. Solo el especialista del paciente dueño de la rutina puede consultarlos: sin token responden 401 y con el token de otro especialista responden 404.

Se reportan dos métricas clínicas distintas, ambas en escala 0–100: la **precisión del gesto** (`score` / `averageAccuracy`), que mide qué tan cerca estuvo el paciente del umbral calibrado, y la **simetría facial** (`symmetry` / `symmetryScore`), que compara el lado izquierdo con el derecho (100 = perfectamente simétrico).

| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/routines/:id/stats` | KPIs y datos de gráfica de una rutina |
| GET | `/routines/:id/history` | Historial de sesiones de una rutina |

---

#### GET /routines/:id/stats

**Descripción:** Retorna los KPIs agregados de una rutina: total de sesiones completadas, racha actual de días calendario consecutivos (en la zona horaria `APP_TIME_ZONE` del servidor, `America/Mexico_City` por defecto), precisión promedio y simetría promedio. Incluye el arreglo `chartData`, ordenado de la sesión más antigua a la más reciente, con la evolución de la precisión y de la simetría por fecha, listo para renderizar en una gráfica.  
**Autenticación:** Bearer JWT (Especialista)  
**Etiqueta:** Analytics

**Parámetros de Ruta:**

| Parámetro | Tipo | Descripción |
|-----------|------|-------------|
| `id` | string (UUID) | Identificador único de la rutina |

**Respuestas:**

| Código | Descripción |
|--------|-------------|
| 200 | Éxito — retorna `{ summary, averageSymmetry, chartData }` |
| 401 | Token inválido o ausente |
| 404 | Rutina no encontrada o de un paciente de otro especialista |

**Ejemplo de Response:**
```json
{
  "summary": {
    "totalSessions": 18,
    "currentStreak": 5,
    "avgScore": 74
  },
  "averageSymmetry": 81,
  "chartData": [
    { "date": "2026-02-01", "score": 58, "symmetry": 72 },
    { "date": "2026-02-03", "score": 63, "symmetry": 75 },
    { "date": "2026-02-05", "score": 70, "symmetry": null },
    { "date": "2026-02-07", "score": 68, "symmetry": 80 },
    { "date": "2026-02-09", "score": 81, "symmetry": 86 },
    { "date": "2026-02-10", "score": 85, "symmetry": 88 }
  ]
}
```

> **Nota:** `score` y `avgScore` son la precisión del gesto y `symmetry` y `averageSymmetry` la simetría facial, todos en porcentajes enteros (0–100). `symmetry` y `averageSymmetry` son `null` cuando ningún ejercicio reportó simetría.

---

#### GET /routines/:id/history

**Descripción:** Retorna el historial paginado de las sesiones de una rutina, ordenadas de más reciente a más antigua. Cada sesión incluye el detalle de los ejercicios ejecutados con sus métricas individuales.  
**Autenticación:** Bearer JWT (Especialista)  
**Etiqueta:** Analytics

**Parámetros de Ruta:**

| Parámetro | Tipo | Descripción |
|-----------|------|-------------|
| `id` | string (UUID) | Identificador único de la rutina |

**Parámetros de Query:**

| Parámetro | Tipo | Requerido | Descripción |
|-----------|------|-----------|-------------|
| `page` | integer (≥1) | No | Número de página (por defecto: 1) |
| `limit` | integer (1–100) | No | Resultados por página (por defecto: 20) |

**Respuestas:**

| Código | Descripción |
|--------|-------------|
| 200 | Éxito — retorna objeto paginado con las sesiones y sus ítems |
| 400 | `page` o `limit` fuera de rango o no numéricos |
| 401 | Token inválido o ausente |
| 404 | Rutina no encontrada o de un paciente de otro especialista |

**Ejemplo de Response:**
```json
{
  "data": [
    {
      "id": "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b",
      "date": "2026-02-10T18:30:00.000Z",
      "durationSeconds": 720,
      "score": 85,
      "isSynced": true,
      "items": [
        {
          "exerciseId": "e1d2c3b4-a5f6-7890-bcde-f01234567890",
          "exerciseName": "Sonrisa Isotónica",
          "repsCompleted": 10,
          "averageAccuracy": 87.5,
          "symmetryScore": 83.2,
          "averageHoldSeconds": null
        },
        {
          "exerciseId": "b9c8d7e6-f5a4-3210-9876-543210fedcba",
          "exerciseName": "Elevación de Cejas Isométrica",
          "repsCompleted": 8,
          "averageAccuracy": 82.0,
          "symmetryScore": 79.5,
          "averageHoldSeconds": 4.6
        }
      ]
    }
  ],
  "total": 18,
  "page": 1,
  "limit": 20
}
```

---

### 3.7 Dashboard

Proporciona los indicadores de rendimiento clave (KPIs) consolidados del especialista para visualización en el panel principal de la aplicación web.

| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/dashboard/stats` | KPIs del dashboard del especialista |

---

#### GET /dashboard/stats

**Descripción:** Retorna los KPIs principales del dashboard: número de pacientes `ACTIVE`, alertas de cumplimiento (número de pacientes en riesgo) y eficacia promedio (promedio del `score` de las sesiones de los últimos 7 días, en porcentaje entero 0–100; 0 si no hubo sesiones). Cada métrica se entrega como `{ value, trend }`; `trend` no se calcula y vale siempre `0`. También retorna la lista de pacientes en riesgo por inactividad: pacientes `ACTIVE` con una rutina `ACTIVE` vigente (su `startDate` ya llegó y su `endDate` no ha pasado, según el día de hoy en `APP_TIME_ZONE`) y sin ninguna sesión en los últimos 3 días. Las rutinas cuyo `startDate` está en el futuro no generan alertas.  
**Autenticación:** Bearer JWT (Especialista)  
**Etiqueta:** Dashboard

**Respuestas:**

| Código | Descripción |
|--------|-------------|
| 200 | Éxito — retorna `{ metrics, atRiskPatients }` |
| 401 | Token inválido o ausente |

**Ejemplo de Response:**
```json
{
  "metrics": {
    "activePatients": {
      "value": 14,
      "trend": 0
    },
    "complianceAlerts": {
      "value": 2,
      "trend": 0
    },
    "avgEfficacy": {
      "value": 71,
      "trend": 0
    }
  },
  "atRiskPatients": [
    {
      "id": "a0b1c2d3-e4f5-6789-abcd-ef0123456789",
      "name": "Ana García",
      "daysInactive": 12,
      "photoUrl": null
    },
    {
      "id": "f1e2d3c4-b5a6-7890-cdef-012345678901",
      "name": "Carlos Mendoza",
      "daysInactive": 8,
      "photoUrl": "https://storage.example.com/symma-snapshots/patient-photos/...?X-Amz-Signature=..."
    }
  ]
}
```

`atRiskPatients` se ordena de mayor a menor `daysInactive`; cada paciente incluye `photoUrl` con la misma semántica que en los recursos de paciente. `daysInactive` son los días completos desde la última sesión del paciente o, si no tiene ninguna, desde el inicio de su rutina `ACTIVE`; un valor de 0 se reporta como 3 (el umbral de inactividad).

> **Nota:** El campo `trend` forma parte del contrato pero la API no calcula tendencias: siempre retorna `0`, que el contrato define como "sin datos de tendencia".

---

### 3.8 Móvil

Endpoints diseñados exclusivamente para la aplicación móvil del paciente. Requieren **JWT de Paciente** (emitido por `POST /auth/patient/login`). El payload de respuesta es completo para permitir el funcionamiento en modo sin conexión (offline-first).

| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/mobile/routine/active` | Obtener la rutina activa del paciente |
| POST | `/mobile/snapshots/upload-url` | Obtener una URL firmada para subir el snapshot del mejor intento |

---

#### GET /mobile/routine/active

**Descripción:** Retorna la rutina activa asignada al paciente autenticado, con todos los datos necesarios para ejecutar la sesión de ejercicios en modo offline. La respuesta incluye la configuración completa de cada ítem y los metadatos del ejercicio (módulo móvil, URLs de assets). Solo se entregan rutinas en estado `ACTIVE`: las rutinas `DRAFT` y `ARCHIVED` nunca llegan al dispositivo. Si el paciente no tiene ninguna rutina activa responde 200 con el cuerpo vacío (sin `Content-Type`), no con un JSON `null`. Cada ítem incluye `engageThreshold` y `releaseThreshold` (número o `null`); con `null` la app aplica sus valores por defecto (0.8 y 0.6).  
**Autenticación:** Bearer JWT (Paciente)  
**Etiqueta:** Mobile Features

**Respuestas:**

| Código | Descripción |
|--------|-------------|
| 200 | Éxito — retorna el objeto `ActiveRoutineResponse`, o un cuerpo vacío si no hay rutina activa |
| 401 | Token inválido o ausente (JWT de Paciente requerido) |

**Ejemplo de Response:**
```json
{
  "id": "a3b4c5d6-e7f8-9012-abcd-ef3456789012",
  "name": "Rutina de rehabilitación — Semana 4",
  "startDate": "2026-02-15T00:00:00.000Z",
  "endDate": "2026-03-15T00:00:00.000Z",
  "status": "ACTIVE",
  "items": [
    {
      "id": "11223344-5566-7788-99aa-bbccddeeff00",
      "orderIndex": 0,
      "sets": 3,
      "repsPerSet": 10,
      "targetHoldSeconds": 0,
      "restBetweenSets": 15,
      "difficultyLevel": 1.0,
      "strictMode": false,
      "engageThreshold": null,
      "releaseThreshold": null,
      "exercise": {
        "id": "e1d2c3b4-a5f6-7890-bcde-f01234567890",
        "name": "Sonrisa Isotónica",
        "keyName": "smile_isotonic",
        "description": "Ejercicio de elevación comisural con movimiento dinámico.",
        "type": "ISOTONIC",
        "category": "CORE",
        "mobileModule": "SMILE",
        "assetAnimationUrl": "https://cdn.symma.app/animations/smile_isotonic.gif",
        "assetTutorialVideoUrl": "https://cdn.symma.app/videos/smile_isotonic.mp4"
      }
    },
    {
      "id": "aabbccdd-eeff-0011-2233-445566778899",
      "orderIndex": 1,
      "sets": 3,
      "repsPerSet": 8,
      "targetHoldSeconds": 5,
      "restBetweenSets": 20,
      "difficultyLevel": 1.2,
      "strictMode": true,
      "engageThreshold": 0.9,
      "releaseThreshold": 0.6,
      "exercise": {
        "id": "b9c8d7e6-f5a4-3210-9876-543210fedcba",
        "name": "Elevación de Cejas Isométrica",
        "keyName": "brow_raise_isometric",
        "description": "Ejercicio de contracción sostenida del músculo frontal.",
        "type": "ISOMETRIC",
        "category": "CORE",
        "mobileModule": "BROWS",
        "assetAnimationUrl": "https://cdn.symma.app/animations/brow_raise.gif",
        "assetTutorialVideoUrl": null
      }
    }
  ]
}
```

---

#### POST /mobile/snapshots/upload-url

**Descripción:** Genera una URL firmada de corta duración para que la app suba directamente al almacenamiento compatible con S3 el snapshot JPEG del mejor intento de un ejercicio. La app hace `PUT` de la imagen a `uploadUrl` con el mismo `Content-Type` y luego envía `snapshotKey` en el ítem correspondiente de `POST /sessions`. Un fallo al subir el snapshot nunca debe impedir la sincronización de la sesión.  
**Autenticación:** Bearer JWT (Paciente)  
**Etiqueta:** Mobile Features

**Request Body:**

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| `sessionId` | string (UUID) | Sí | `id` generado por la app para la sesión (el mismo que se enviará en `POST /sessions`) |
| `exerciseId` | string (UUID) | Sí | Ejercicio al que corresponde el snapshot |
| `contentType` | string | Sí | Solo se admite `image/jpeg` |

**Respuestas:**

| Código | Descripción |
|--------|-------------|
| 201 | Éxito — retorna `{ uploadUrl, snapshotKey, expiresInSeconds }` |
| 400 | Datos inválidos o tipo de contenido no admitido |
| 401 | Token inválido o ausente (JWT de Paciente requerido) |
| 403 | El `sessionId` ya corresponde a una sesión de otro paciente |
| 404 | El ejercicio no existe |
| 503 | El almacenamiento S3 no está configurado en el servidor |

**Ejemplo de Request:**
```json
{
  "sessionId": "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b",
  "exerciseId": "e1d2c3b4-a5f6-7890-bcde-f01234567890",
  "contentType": "image/jpeg"
}
```

**Ejemplo de Response:**
```json
{
  "uploadUrl": "https://storage.example.com/symma-snapshots/snapshots/f1e2...?X-Amz-Signature=...",
  "snapshotKey": "snapshots/f1e2d3c4-b5a6-7890-cdef-012345678901/6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b/e1d2c3b4-a5f6-7890-bcde-f01234567890.jpg",
  "expiresInSeconds": 300
}
```

---

### 3.9 Sesiones

Registro de sesiones de ejercicio completadas por el paciente. Este endpoint es utilizado por la aplicación móvil para sincronizar los resultados de ejercicio con el servidor, ya sea en tiempo real o en modo de sincronización diferida (cuando el dispositivo recupera conectividad).

| Método | Ruta | Descripción |
|--------|------|-------------|
| POST | `/sessions` | Registrar sesión completada |
| GET | `/sessions/:id` | Detalle de una sesión (portal del especialista) |

---

#### POST /sessions

**Descripción:** Registra en el servidor el resultado de una sesión de ejercicios completada por el paciente. Calcula automáticamente la duración (a partir de `startTime` y `endTime`), el puntaje general de la sesión y lo vincula a la rutina especificada, que debe pertenecer al paciente autenticado y estar en estado `ACTIVE`. Los campos `isSynced` y `syncedAt` son de uso local en la app móvil y no deben enviarse en este payload.

El endpoint es idempotente: `id` es un UUID obligatorio generado por la app. Una sesión nueva responde 201; reenviar el mismo `id` por el mismo paciente responde 200 con la sesión existente, sin crear un duplicado, incluso si las peticiones llegan de forma simultánea.  
**Autenticación:** Bearer JWT (Paciente)  
**Etiqueta:** Sessions

**Request Body:**

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| `id` | string (UUID) | Sí | Identificador de la sesión generado por la app (clave de idempotencia) |
| `routineId` | string (UUID) | Sí | ID de la rutina a la que pertenece esta sesión |
| `startTime` | string (ISO 8601 UTC) | Sí | Timestamp de inicio de la sesión (con sufijo `Z`) |
| `endTime` | string (ISO 8601 UTC) | Sí | Timestamp de finalización de la sesión (con sufijo `Z`); no puede ser anterior a `startTime` |
| `calibration` | object | No | Calibración usada en la sesión: `{ capturedAt: ISO 8601, values: { [clave]: number } }`; se guarda como JSON |
| `items` | array | Sí | Lista de resultados por ejercicio (mínimo 1) |
| `items[].exerciseId` | string (UUID) | Sí | ID de un ejercicio existente (si no existe, 400) |
| `items[].repsCompleted` | integer (≥0) | Sí | Número de repeticiones completadas |
| `items[].averageAccuracy` | number (0–100) | No | Precisión promedio del gesto respecto al umbral calibrado |
| `items[].symmetryScore` | number (0–100) | No | Simetría facial izquierda/derecha promedio (100 = perfectamente simétrico) |
| `items[].averageHoldSeconds` | number (≥0) | No | Tiempo promedio de sostenimiento del gesto, en segundos |
| `items[].snapshotKey` | string | No | Clave retornada por `POST /mobile/snapshots/upload-url` |
| `items[].seriesData` | any | No | Datos detallados por repetición en formato JSON (para análisis avanzado) |

**Respuestas:**

| Código | Descripción |
|--------|-------------|
| 201 | Sesión nueva — retorna el objeto `SessionResponse` con el puntaje calculado |
| 200 | Reenvío del mismo `id` por el mismo paciente — retorna la sesión existente |
| 400 | Datos inválidos (falta `id`, `endTime` anterior a `startTime`, `items` vacío, métricas fuera de rango, ejercicio inexistente o `snapshotKey` que no corresponde a esta sesión) |
| 401 | Token inválido o ausente (JWT de Paciente requerido) |
| 403 | La rutina pertenece a otro paciente, o el `id` corresponde a una sesión de otro paciente |
| 404 | Rutina no encontrada |
| 409 | La rutina está en estado `DRAFT` o `ARCHIVED` |

**Ejemplo de Request:**
```json
{
  "id": "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b",
  "routineId": "a3b4c5d6-e7f8-9012-abcd-ef3456789012",
  "startTime": "2026-02-10T18:18:00.000Z",
  "endTime": "2026-02-10T18:30:00.000Z",
  "calibration": {
    "capturedAt": "2026-02-10T18:15:00.000Z",
    "values": { "smileMax": 0.82, "browsMax": 0.64 }
  },
  "items": [
    {
      "exerciseId": "e1d2c3b4-a5f6-7890-bcde-f01234567890",
      "repsCompleted": 10,
      "averageAccuracy": 87.5,
      "symmetryScore": 83.2,
      "snapshotKey": "snapshots/f1e2d3c4-b5a6-7890-cdef-012345678901/6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b/e1d2c3b4-a5f6-7890-bcde-f01234567890.jpg",
      "seriesData": [
        { "rep": 1, "accuracy": 0.82 },
        { "rep": 2, "accuracy": 0.90 },
        { "rep": 3, "accuracy": 0.88 }
      ]
    },
    {
      "exerciseId": "b9c8d7e6-f5a4-3210-9876-543210fedcba",
      "repsCompleted": 8,
      "averageAccuracy": 82.0,
      "symmetryScore": 79.5,
      "averageHoldSeconds": 4.6
    }
  ]
}
```

**Ejemplo de Response:**
```json
{
  "id": "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b",
  "routineId": "a3b4c5d6-e7f8-9012-abcd-ef3456789012",
  "date": "2026-02-10T18:18:00.000Z",
  "durationSeconds": 720,
  "score": 85,
  "calibration": {
    "capturedAt": "2026-02-10T18:15:00.000Z",
    "values": { "smileMax": 0.82, "browsMax": 0.64 }
  },
  "isSynced": true,
  "createdAt": "2026-02-10T18:30:05.000Z",
  "items": [
    {
      "id": "0a1b2c3d-4e5f-4061-8293-a4b5c6d7e8f9",
      "sessionId": "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b",
      "exerciseId": "e1d2c3b4-a5f6-7890-bcde-f01234567890",
      "repsCompleted": 10,
      "averageAccuracy": 87.5,
      "symmetryScore": 83.2,
      "averageHoldSeconds": null,
      "seriesData": [
        { "rep": 1, "accuracy": 0.82 },
        { "rep": 2, "accuracy": 0.90 },
        { "rep": 3, "accuracy": 0.88 }
      ]
    },
    {
      "id": "1b2c3d4e-5f60-4172-93a4-b5c6d7e8f90a",
      "sessionId": "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b",
      "exerciseId": "b9c8d7e6-f5a4-3210-9876-543210fedcba",
      "repsCompleted": 8,
      "averageAccuracy": 82.0,
      "symmetryScore": 79.5,
      "averageHoldSeconds": 4.6,
      "seriesData": null
    }
  ]
}
```

---

#### GET /sessions/:id

**Descripción:** Retorna el detalle de una sesión con el rendimiento por ejercicio: repeticiones, precisión del gesto, simetría facial, tiempo de hold promedio y, si existe, el snapshot del mejor intento como URL firmada de lectura de corta duración (`snapshotUrl`; nunca se expone la clave interna). Incluye los identificadores de la sesión anterior y siguiente de la misma rutina para navegar entre sesiones.  
**Autenticación:** Bearer JWT (Especialista)  
**Etiqueta:** Sessions

**Parámetros de Ruta:**

| Parámetro | Tipo | Descripción |
|-----------|------|-------------|
| `id` | string (UUID) | Identificador único de la sesión |

**Respuestas:**

| Código | Descripción |
|--------|-------------|
| 200 | Éxito — retorna el objeto `SessionDetailResponse` |
| 401 | Token inválido o ausente |
| 404 | Sesión no encontrada, o perteneciente a un paciente de otro especialista (se responde igual para no revelar que existe) |

**Ejemplo de Response:**
```json
{
  "id": "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b",
  "routineId": "a3b4c5d6-e7f8-9012-abcd-ef3456789012",
  "date": "2026-02-10T18:18:00.000Z",
  "durationSeconds": 720,
  "score": 85,
  "isSynced": true,
  "createdAt": "2026-02-10T18:30:05.000Z",
  "calibration": null,
  "items": [
    {
      "id": "0a1b2c3d-4e5f-4061-8293-a4b5c6d7e8f9",
      "sessionId": "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b",
      "exerciseId": "e1d2c3b4-a5f6-7890-bcde-f01234567890",
      "exerciseName": "Sonrisa Isotónica",
      "repsCompleted": 10,
      "averageAccuracy": 87.5,
      "symmetryScore": 83.2,
      "averageHoldSeconds": null,
      "seriesData": null,
      "snapshotUrl": "https://storage.example.com/symma-snapshots/snapshots/...?X-Amz-Signature=..."
    }
  ],
  "navigation": {
    "previousSessionId": "5e0b1a2c-3d4e-4f50-9a6b-8c9d0e1f2a3b",
    "nextSessionId": null
  }
}
```

---

## 4. Modelos de Datos Compartidos

### RoutineStatus

| Valor | Descripción |
|-------|-------------|
| `DRAFT` | Rutina en borrador (p. ej., un clon); no se entrega a la app móvil hasta que el especialista la activa |
| `ACTIVE` | Rutina en curso, accesible desde la app móvil; como máximo una por paciente |
| `ARCHIVED` | Rutina archivada (borrado lógico o reemplazada al activar otra) |

### PatientStatus

| Valor | Descripción |
|-------|-------------|
| `ACTIVE` | Paciente activo en tratamiento |
| `INACTIVE` | Paciente inactivo temporalmente |
| `ARCHIVED` | Paciente archivado (borrado lógico) |

### ExerciseType

| Valor | Descripción |
|-------|-------------|
| `ISOTONIC` | Movimiento dinámico (contracción con desplazamiento) |
| `ISOMETRIC` | Contracción estática sostenida sin desplazamiento |
| `MANUAL` | Ejercicio guiado manualmente por el especialista |
| `RELAXATION` | Ejercicio de relajación muscular |

### ExerciseCategory

| Valor | Descripción |
|-------|-------------|
| `WARMUP` | Calentamiento previo a la sesión principal |
| `CORE` | Ejercicio principal de rehabilitación |
| `COOLDOWN` | Enfriamiento posterior a la sesión |

### MobileModule

Define el módulo de visión por computadora que se activa en la app móvil para detectar el movimiento facial correspondiente al ejercicio.

| Valor | Zona Facial |
|-------|-------------|
| `SMILE` | Sonrisa con los labios cerrados (comisuras, sin mostrar los dientes) |
| `SMILE_TEETH` | Sonrisa mostrando los dientes (comisuras y elevación del labio superior) |
| `KISS` | Labios (beso) |
| `JAW` | Mandíbula (apertura de la boca con los labios separados) |
| `BROWS` | Cejas (elevación) |
| `EYES` | Ojos (cierre) |
| `EYES_INVERSE` | Ojos (apertura forzada) |

### Gender

| Valor | Descripción |
|-------|-------------|
| `MALE` | Masculino |
| `FEMALE` | Femenino |
| `OTHER` | Otro / No especificado |

---

## 5. Códigos de Error Comunes

| Código HTTP | Nombre | Cuándo ocurre |
|-------------|--------|----------------|
| 400 | Bad Request | El cuerpo o los parámetros de la solicitud contienen datos inválidos, faltantes o con formato incorrecto (incluidos `page` y `limit` fuera de rango). También: JSON mal formado o anidado a demasiada profundidad, texto con el carácter NUL (que PostgreSQL no puede guardar), fechas que no son un día calendario real (p. ej., `2026-02-31`) y `null` en un campo obligatorio de un `PATCH` o `PUT`. Los errores de validación retornan un array con un mensaje por campo afectado. |
| 401 | Unauthorized | No se proporcionó el token JWT, el token es inválido, ha expirado o fue revocado, o se usó un token de Paciente en un endpoint de Especialista (o viceversa). |
| 403 | Forbidden | El usuario autenticado no tiene permisos para la operación (p. ej., un especialista sin rol `ADMIN` modificando el catálogo, o un paciente registrando una sesión en una rutina ajena). Los recursos de otro especialista (pacientes, rutinas, sesiones) no responden 403 sino 404. |
| 404 | Not Found | El recurso solicitado no existe, o pertenece a otro especialista (paciente, rutina, sesión, etc.). Los ID que no son UUID también responden 404. |
| 409 | Conflict | La operación entra en conflicto con el estado actual: campo único duplicado (p. ej., `keyName`, o el correo de un paciente dentro del mismo especialista, con `code: "PATIENT_EMAIL_IN_USE"`), referencia a un registro inexistente o en uso (p. ej., ejercicio usado en una rutina activa), o rutina en un estado que no admite la operación. |
| 413 | Payload Too Large | El cuerpo JSON supera 100 kB, o la foto de paciente supera 2 MB. |
| 429 | Too Many Requests | Se superó el límite de intentos fallidos de `POST /auth/login` o de `POST /auth/patient/login` (`errors.auth.tooManyAttempts`). Este cuerpo no incluye el campo `error`. |
| 500 | Internal Server Error | Error inesperado del servidor. Si ocurre de forma persistente, debe reportarse al equipo de desarrollo. |
| 503 | Service Unavailable | El almacenamiento S3 no está configurado: no se pueden emitir URLs de snapshot ni subir fotos de paciente. |

Los errores de Prisma se traducen a códigos HTTP: violación de unicidad (`P2002`) → 409, violación de clave foránea (`P2003`) → 409 y registro inexistente (`P2025`) → 404.

### Formato de Error

Todos los errores siguen una estructura consistente: `statusCode`, `message`, `timestamp` y, cuando está disponible, `error` (la frase HTTP). Los errores que un cliente maneja de forma específica añaden `code` (hoy solo `PATIENT_EMAIL_IN_USE`). El campo `message` se traduce según la cabecera `Accept-Language` de la petición (`es` por defecto, `en`):

```json
{
  "statusCode": 400,
  "message": [
    "email debe ser un correo electrónico válido",
    "El campo password es obligatorio"
  ],
  "error": "Bad Request",
  "timestamp": "2026-02-10T18:30:00.000Z"
}
```

Para errores de negocio con un solo mensaje:

```json
{
  "statusCode": 404,
  "message": "Rutina no encontrada",
  "error": "Not Found",
  "timestamp": "2026-02-10T18:30:00.000Z"
}
```

---

## 6. Notas de Implementación

### Paginación

Los endpoints que retornan listas paginadas (`GET /patients`, `GET /routines`, `GET /exercises`, `GET /routines/:id/history`) aceptan `page` (entero ≥ 1, por defecto 1) y `limit` (entero de 1 a 100, por defecto 20); un valor fuera de rango o no numérico responde 400. Todos utilizan el siguiente esquema de respuesta:

```json
{
  "data": [ ... ],
  "total": 42,
  "page": 1,
  "limit": 20
}
```

### Seguridad Multi-Tenant

La API implementa aislamiento por especialista: cada recurso (paciente, rutina, ejercicio de rutina, sesión) está vinculado al `therapistId` del JWT. Las consultas filtran automáticamente por el usuario autenticado, por lo que un especialista nunca puede acceder a datos de otro especialista, aunque conozca el ID del recurso: esos recursos responden 404, igual que uno inexistente. Por el mismo motivo el correo de un paciente solo es único dentro de cada especialista, de modo que un especialista no puede averiguar si otro atiende a una persona.

### Configuración que afecta al comportamiento de la API

| Variable | Por defecto | Efecto |
|----------|-------------|--------|
| `APP_TIME_ZONE` | `America/Mexico_City` | Zona IANA que define "hoy": `startDate` de una rutina clonada, `endDate` de una rutina archivada, vigencia de las rutinas en el dashboard y días calendario de las analíticas (rachas). La API no arranca si no es una zona IANA válida. Debe coincidir con `NEXT_PUBLIC_APP_TIME_ZONE` del portal. |
| `TRUST_PROXY` | vacío (`false`) | Proxies cuyo `X-Forwarded-For` se confía para conocer la IP del cliente que usan los límites de inicio de sesión (semántica de `trust proxy` de Express). Sin él, la IP es la del par TCP y `X-Forwarded-For` se ignora. Acepta `false`, un número de saltos o una lista separada por comas de IP, rangos CIDR y `loopback`/`linklocal`/`uniquelocal`; `true` se rechaza al arrancar porque permitiría a cualquier cliente elegir su IP. El servidor del portal Next.js reenvía el `X-Forwarded-For` que recibe, así que en producción se configura con la dirección de ese servidor (ver `apps/api/README.md`). |
| `JWT_THERAPIST_EXPIRES_IN` / `JWT_PATIENT_EXPIRES_IN` | `8h` / `7d` | Caducidad de los tokens de especialista y de paciente. |

### Límites de tamaño

El cuerpo JSON de cualquier petición está limitado a 100 kB (413 si se supera). La foto de paciente (`PUT /patients/:id/photo`) admite hasta 2 MB exactos (2 097 152 bytes); un byte más responde 413.

### Sincronización Offline (App Móvil)

La aplicación móvil está diseñada con arquitectura offline-first:

1. Al iniciar sesión, `GET /mobile/routine/active` descarga el payload completo de la rutina.
2. El paciente ejecuta las sesiones sin necesidad de conexión.
3. Al recuperar conectividad, la app sube los snapshots (`POST /mobile/snapshots/upload-url` + `PUT`) y llama a `POST /sessions` con el `id` UUID de la sesión, por lo que los reintentos nunca duplican registros.
4. Los campos `isSynced` y `syncedAt` son exclusivamente locales de la app SQLite y no forman parte del contrato de API.

### Escala House-Brackmann

El campo `initialParalysisDegree` sigue la **Escala de House-Brackmann** para cuantificar el grado de parálisis facial:

| Grado | Descripción Clínica |
|-------|---------------------|
| 1 | Función normal |
| 2 | Disfunción leve |
| 3 | Disfunción moderada |
| 4 | Disfunción moderada-severa |
| 5 | Disfunción severa |
| 6 | Parálisis total |
