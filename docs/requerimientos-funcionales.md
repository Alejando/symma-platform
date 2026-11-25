# Documento de Requerimientos Funcionales
## Symma Platform — Sistema Digital de Rehabilitación de Parálisis Facial

---

## Tabla de Resumen

| ID      | Nombre                                                        | Módulo                               | US Relacionada(s)         |
|---------|---------------------------------------------------------------|--------------------------------------|---------------------------|
| RF-001  | Autenticación de especialista con email y contraseña             | Autenticación y Control de Acceso    | US-002                    |
| RF-002  | Generación de sesión JWT para especialista                       | Autenticación y Control de Acceso    | US-002                    |
| RF-003  | Generación de PIN de acceso para paciente                     | Autenticación y Control de Acceso    | US-009                    |
| RF-004  | Visualización única del PIN generado                          | Autenticación y Control de Acceso    | US-009                    |
| RF-005  | Revocación del PIN de un paciente                             | Autenticación y Control de Acceso    | US-009                    |
| RF-006  | Autenticación de paciente con PIN de 6 dígitos                | Autenticación y Control de Acceso    | US-014                    |
| RF-007  | Emisión de JWT de larga duración para paciente                | Autenticación y Control de Acceso    | US-011, US-014             |
| RF-008  | Protección de rutas y redirección a login                     | Autenticación y Control de Acceso    | US-002, US-011             |
| RF-009  | Aislamiento de datos por especialista                            | Autenticación y Control de Acceso    | US-002                    |
| RF-010  | Creación de perfil de paciente                                | Gestión de Pacientes                 | US-003                    |
| RF-011  | Consulta y búsqueda de pacientes                              | Gestión de Pacientes                 | US-003, US-005             |
| RF-012  | Edición de perfil de paciente                                 | Gestión de Pacientes                 | US-003                    |
| RF-013  | Archivado lógico de paciente                                  | Gestión de Pacientes                 | US-003                    |
| RF-014  | Escala House-Brackmann en perfil de paciente                  | Gestión de Pacientes                 | US-003                    |
| RF-015  | Vista de perfil de paciente con pestañas                      | Gestión de Pacientes                 | US-005                    |
| RF-016  | Creación de ejercicio en catálogo                             | Catálogo de Ejercicios               | US-007                    |
| RF-017  | Edición y consulta de ejercicios                              | Catálogo de Ejercicios               | US-007                    |
| RF-018  | Restricción de eliminación de ejercicios activos              | Catálogo de Ejercicios               | US-007                    |
| RF-019  | Clasificación de ejercicios por tipo y categoría              | Catálogo de Ejercicios               | US-007                    |
| RF-020  | Creación de rutina con ejercicios anidados                    | Gestión de Rutinas                   | US-004, US-007             |
| RF-021  | Edición de rutina sin sesiones registradas                    | Gestión de Rutinas                   | US-004, US-006             |
| RF-022  | Restricción de edición de ejercicios en rutina activa         | Gestión de Rutinas                   | US-004, US-006             |
| RF-023  | Reordenamiento de ejercicios en rutina                        | Gestión de Rutinas                   | US-004                    |
| RF-024  | Clonación de rutina                                           | Gestión de Rutinas                   | US-004, US-008             |
| RF-025  | Eliminación de rutina según ciclo de vida                     | Gestión de Rutinas                   | US-004                    |
| RF-026  | Vista de rutinas activas e historial del paciente             | Gestión de Rutinas                   | US-005, US-006             |
| RF-027  | KPI de pacientes activos en dashboard                         | Dashboard del Especialista              | US-010                    |
| RF-028  | KPI de alertas de cumplimiento en dashboard                   | Dashboard del Especialista              | US-010                    |
| RF-029  | KPI de eficacia promedio en dashboard                         | Dashboard del Especialista              | US-010                    |
| RF-030  | Lista de pacientes en riesgo en dashboard                     | Dashboard del Especialista              | US-010                    |
| RF-031  | Consulta de estadísticas agregadas de rutina                  | Analítica de Sesiones                | US-006, US-035             |
| RF-032  | Consulta paginada del historial de sesiones                   | Analítica de Sesiones                | US-006, US-035             |
| RF-033  | Consulta de detalle de sesión por ejercicio                   | Analítica de Sesiones                | US-006, US-035             |
| RF-034  | Gráfica de evolución de precisión en portal web               | Analítica de Sesiones                | US-006, US-035             |
| RF-035  | Endpoint de autenticación móvil del paciente                  | Gateway Móvil                        | US-011                    |
| RF-036  | Endpoint de rutina activa para dispositivo móvil              | Gateway Móvil                        | US-011                    |
| RF-037  | Endpoint de registro de sesión completada                     | Gateway Móvil                        | US-011                    |
| RF-038  | Idempotencia en registro de sesiones desde móvil              | Gateway Móvil                        | US-011                    |
| RF-039  | Arquitectura modular Clean Architecture en app Android        | Configuración del Proyecto Android   | US-012, US-013             |
| RF-040  | Interceptor de autenticación en cliente HTTP móvil            | Configuración del Proyecto Android   | US-012, US-013             |
| RF-041  | Persistencia local con Room Database                          | Configuración del Proyecto Android   | US-012, US-013             |
| RF-042  | Pantalla de login con PIN para paciente                       | Funcionalidades Móviles — Paciente   | US-014                    |
| RF-043  | Almacenamiento seguro del token en dispositivo                | Funcionalidades Móviles — Paciente   | US-014                    |
| RF-044  | Sincronización offline-first en pantalla principal            | Funcionalidades Móviles — Paciente   | US-015                    |
| RF-045  | Visualización de cámara frontal espejada                      | Funcionalidades Móviles — Paciente   | US-016                    |
| RF-046  | Máquina de estados del reproductor de ejercicios              | Funcionalidades Móviles — Paciente   | US-017, US-018             |
| RF-047  | Temporizador de ejercicio con pausa y reanudación             | Funcionalidades Móviles — Paciente   | US-017, US-018             |
| RF-048  | Pantalla de resumen y envío de sesión al completar            | Funcionalidades Móviles — Paciente   | US-019                    |
| RF-049  | Detección de landmarks faciales con MediaPipe                 | Visión Computacional                 | US-022, US-023             |
| RF-050  | Superposición de malla facial sobre cámara                    | Visión Computacional                 | US-023                    |
| RF-051  | Cálculo de índice de simetría facial                          | Visión Computacional                 | US-024                    |
| RF-052  | Barra de calidad: simetría en vivo y progreso del gesto       | Visión Computacional                 | US-025, US-026             |
| RF-053  | Wizard de calibración facial: 5 pasos base y pasos de ojos    | Calibración del Paciente             | US-027, US-032             |
| RF-054  | Captura automática con algoritmo P95 por paso                 | Calibración del Paciente             | US-027                    |
| RF-055  | Tare neutral y guardia de estabilidad de cabeza               | Calibración del Paciente             | US-027, US-032             |
| RF-056  | Motor de estrategias de ejercicio por módulo facial           | Motor Clínico de Ejercicios          | US-028, US-030, US-031     |
| RF-057  | Lógica isométrica con hold timer condicional                  | Motor Clínico de Ejercicios          | US-028, US-030             |
| RF-058  | Lógica isotónica con detección de repetición por borde        | Motor Clínico de Ejercicios          | US-028, US-031             |
| RF-059  | Sincronización diferida de sesiones con WorkManager           | Sincronización Offline               | US-015, US-034             |
| RF-060  | Reintentos con backoff exponencial en sincronización          | Sincronización Offline               | US-019, US-034             |
| RF-061  | Soporte multilingüe en portal web, API y app móvil            | Internacionalización                 | US-033, US-036             |

---

## 1. Módulo de Autenticación y Control de Acceso

### RF-001 — Autenticación de especialista con email y contraseña

**Descripción:** El sistema debe permitir al especialista iniciar sesión en el portal web mediante la introducción de su dirección de correo electrónico y contraseña. El backend NestJS validará las credenciales contra la base de datos y, mediante NextAuth en el frontend, establecerá una sesión autenticada. El correo se compara sin distinguir mayúsculas ni espacios alrededor: la API lo normaliza (minúsculas, sin espacios) antes de buscarlo y la base de datos solo admite correos de especialista ya normalizados (restricción `CHECK`). Para mitigar ataques de fuerza bruta, `POST /auth/login` limita los intentos fallidos en una ventana de 15 minutos: 5 por correo y dirección IP, 20 por correo desde cualquier IP y 30 por IP con cualquier correo. Al alcanzar un límite responde HTTP 429, incluso con la contraseña correcta, y el portal muestra «Demasiados intentos fallidos. Intenta de nuevo en 15 minutos.». El registro de intentos comparte el mecanismo descrito en RF-035.

**US relacionada(s):** US-002

---

### RF-002 — Generación de sesión JWT para especialista

**Descripción:** El sistema debe emitir un token JWT firmado al especialista tras una autenticación exitosa. Dicho token contendrá el identificador del especialista y los roles asociados, y será utilizado para autorizar todas las peticiones subsiguientes al backend.

**US relacionada(s):** US-002

---

### RF-003 — Generación de PIN de acceso para paciente

**Descripción:** El sistema debe permitir al especialista generar un código PIN de 6 dígitos para un paciente específico, obtenido con un generador de números aleatorios criptográficamente seguro. El PIN se almacenará en la base de datos únicamente como HMAC-SHA256 calculado con un secreto del servidor (variable de entorno `PIN_HMAC_SECRET`), de modo que nunca se persista en texto plano ni pueda revertirse sin conocer el secreto. Se emplea un hash determinista con secreto, y no bcrypt, porque el paciente inicia sesión solo con el PIN (RF-035): el servidor debe localizar al paciente a partir del propio código.

**US relacionada(s):** US-009

---

### RF-004 — Visualización única del PIN generado

**Descripción:** El sistema debe mostrar el PIN generado al especialista una única vez, en un modal de confirmación inmediatamente después de su creación. Una vez cerrado el modal, el sistema no volverá a exponer el valor en texto plano; cualquier intento de consulta posterior únicamente confirmará la existencia de un PIN activo.

**US relacionada(s):** US-009

---

### RF-005 — Revocación del PIN de un paciente

**Descripción:** El sistema debe permitir al especialista revocar el PIN de acceso de un paciente. La revocación establecerá el campo correspondiente en la base de datos como nulo, invalidando cualquier sesión futura que intente autenticarse con ese código.

**US relacionada(s):** US-009

---

### RF-006 — Autenticación de paciente con PIN de 6 dígitos

**Descripción:** El sistema debe permitir al paciente autenticarse en la aplicación móvil introduciendo un código PIN de 6 dígitos. La pantalla mostrará seis indicadores circulares que reflejen el progreso de la entrada y un teclado numérico de gran tamaño. La autenticación se enviará automáticamente al introducirse el sexto dígito, sin requerir pulsación de un botón adicional.

**US relacionada(s):** US-014

---

### RF-007 — Emisión de JWT de larga duración para paciente

**Descripción:** El sistema debe emitir un token JWT con vigencia extendida al paciente tras una autenticación exitosa, empleando una estrategia de autenticación independiente (PatientJwtStrategy). Este token permitirá al paciente continuar usando la aplicación móvil sin reautenticarse frecuentemente.

**US relacionada(s):** US-011, US-014

---

### RF-008 — Protección de rutas y redirección a login

**Descripción:** El sistema debe proteger todas las rutas del portal web y los endpoints de la API que requieran autenticación. Cualquier petición sin un JWT válido será rechazada con el código HTTP 401, y el portal web redirigirá automáticamente al usuario a la pantalla de inicio de sesión correspondiente.

**US relacionada(s):** US-002, US-011

---

### RF-009 — Aislamiento de datos por especialista

**Descripción:** El sistema debe garantizar que un especialista autenticado solo pueda acceder a los registros de sus propios pacientes, rutinas y sesiones. Toda consulta a la base de datos debe filtrar por el identificador del especialista extraído del JWT, impidiendo el acceso cruzado entre cuentas.

**US relacionada(s):** US-002

---

## 2. Módulo de Gestión de Pacientes

### RF-010 — Creación de perfil de paciente

**Descripción:** El sistema debe permitir al especialista crear un nuevo perfil de paciente con los siguientes campos: nombre, apellido y fecha de nacimiento (obligatorios), y correo electrónico, diagnóstico, género, teléfono, grado de parálisis según la escala House-Brackmann, notas clínicas y datos de contacto de emergencia (opcionales). El registro quedará asociado al especialista autenticado. El correo es opcional: un correo vacío deja al paciente sin correo y el portal muestra «Sin correo» en su lugar. Cuando se indica, se guarda sin espacios y en minúsculas y debe ser único entre los pacientes del mismo especialista (incluidos los archivados), sin distinguir mayúsculas; si el especialista ya tiene otro paciente con ese correo, la API responde HTTP 409 con el código `PATIENT_EMAIL_IN_USE`. Los pacientes de otros especialistas no se consideran, de modo que un especialista no puede averiguar si otro atiende a una persona.

**US relacionada(s):** US-003

---

### RF-011 — Consulta y búsqueda de pacientes

**Descripción:** El sistema debe presentar al especialista una lista paginada de sus pacientes activos, con capacidad de búsqueda por nombre, apellido o correo. Los resultados mostrarán el estado del paciente y su foto de perfil o, en su ausencia, un avatar con sus iniciales; el mismo avatar se usa en el encabezado del perfil del paciente. El especialista puede subir, reemplazar o eliminar la foto desde el perfil del paciente (`PUT /patients/:id/photo`, `multipart/form-data` con el campo `file`: JPEG, PNG o WebP de hasta 2 MB cuyo contenido debe coincidir con el tipo declarado; `DELETE /patients/:id/photo`); el paciente de otro especialista se trata como inexistente (404). La foto se guarda en el almacenamiento compatible con S3 de la plataforma (RNF-017), la base de datos conserva solo la clave del objeto y la API nunca la expone: cada paciente devuelto al especialista incluye `photoUrl`, una URL firmada de lectura válida durante 300 segundos, o `null` si no hay foto o el almacenamiento no está configurado.

**US relacionada(s):** US-003, US-005

---

### RF-012 — Edición de perfil de paciente

**Descripción:** El sistema debe permitir al especialista actualizar cualquier campo del perfil de un paciente. Los cambios se persistirán de forma inmediata y se reflejarán en todas las vistas que muestren información del paciente. Los campos opcionales, incluido el correo, pueden vaciarse; los obligatorios (nombre, apellido, fecha de nacimiento y estado) no admiten un valor nulo (HTTP 400). Un correo nuevo sigue las reglas de unicidad por especialista de RF-010.

**US relacionada(s):** US-003

---

### RF-013 — Archivado lógico de paciente

**Descripción:** El sistema debe permitir al especialista archivar un paciente. La operación cambiará el campo de estado del registro a ARCHIVED sin eliminar la fila de la base de datos, preservando así el historial clínico completo.

**US relacionada(s):** US-003

---

### RF-014 — Escala House-Brackmann en perfil de paciente

**Descripción:** El sistema debe registrar y mostrar el grado de parálisis facial del paciente conforme a la escala House-Brackmann, con valores enteros del 1 al 6. Este campo formará parte del perfil clínico y podrá actualizarse en cada consulta de seguimiento.

**US relacionada(s):** US-003

---

### RF-015 — Vista de perfil de paciente con pestañas

**Descripción:** El sistema debe presentar el perfil de un paciente mediante una interfaz organizada en pestañas que incluya, al menos, una pestaña de resumen clínico (Overview) y una pestaña de rutinas asignadas. Cada pestaña cargará su contenido de forma independiente.

**US relacionada(s):** US-005

---

## 3. Módulo de Catálogo de Ejercicios

### RF-016 — Creación de ejercicio en catálogo

**Descripción:** El sistema debe permitir a un usuario con rol ADMIN crear un nuevo ejercicio en el catálogo global, especificando nombre, tipo (ISOTONIC o ISOMETRIC), categoría (WARMUP, CORE o COOLDOWN), módulo móvil (EYES, EYES_INVERSE, BROWS, JAW, SMILE, SMILE_TEETH o KISS), URLs de recursos multimedia y un identificador único de clave (key_name) empleado para internacionalización.

**US relacionada(s):** US-007

---

### RF-017 — Edición y consulta de ejercicios

**Descripción:** El sistema debe permitir a cualquier especialista consultar el catálogo completo de ejercicios. Solo los usuarios con rol ADMIN podrán editar los atributos de un ejercicio existente; a cualquier otro especialista se le responderá HTTP 403. La edición de ejercicios utilizados en rutinas activas estará restringida y retornará HTTP 409 con un mensaje descriptivo.

**US relacionada(s):** US-007

---

### RF-018 — Restricción de eliminación de ejercicios activos

**Descripción:** El sistema debe impedir la eliminación de un ejercicio que esté referenciado en al menos una rutina activa. Al intentar eliminarlo, el sistema retornará HTTP 409 con un error descriptivo indicando que el ejercicio se encuentra en uso. Solo los usuarios con rol ADMIN pueden eliminar ejercicios del catálogo.

**US relacionada(s):** US-007

---

### RF-019 — Clasificación de ejercicios por tipo y categoría

**Descripción:** El sistema debe clasificar cada ejercicio según su tipo de contracción muscular (ISOTONIC o ISOMETRIC) y su categoría dentro de la sesión (WARMUP, CORE o COOLDOWN). Estas clasificaciones determinarán el motor clínico y la organización de la rutina en el dispositivo móvil.

**US relacionada(s):** US-007

---

## 4. Módulo de Gestión de Rutinas

### RF-020 — Creación de rutina con ejercicios anidados

**Descripción:** El sistema debe permitir al especialista crear una rutina asignada a un paciente específico, incluyendo en la misma operación transaccional todos los ítems de ejercicio (RoutineItems) con sus parámetros: conjuntos, repeticiones por conjunto, segundos de hold objetivo, nivel de dificultad (float), descanso entre conjuntos, modo estricto, permiso de salto, módulo móvil y tipo de ejercicio. Cada ítem admite además dos parámetros opcionales de ajuste fino, que el constructor de rutinas del portal presenta en un área avanzada como porcentajes (100 % = 1.0): el umbral de activación (`engageThreshold`, de 0.5 a 1.0) y el umbral de liberación (`releaseThreshold`, de 0.1 a 0.95), ambos expresados como fracción de la puntuación objetivo calibrada del paciente (RF-057, RF-058). El umbral de liberación debe ser menor que el de activación; si solo se envía uno, se compara con el valor por defecto del otro, y una combinación inválida se rechaza con HTTP 400 y un mensaje traducido. Dejarlos vacíos (`null`) aplica los valores por defecto de la aplicación móvil (1.0 y 0.75); la API aplica esos mismos valores al validar el orden, es decir, exige `(releaseThreshold ?? 0.6) < (engageThreshold ?? 0.8)`. Como defensa ante datos que no hayan pasado por esta validación, la aplicación móvil descarta un umbral fuera de su rango y usa el valor por defecto, y si el umbral de liberación resultante no queda por debajo del de activación lo ajusta a 0.01 por debajo de este. Ambos parámetros se devuelven en las respuestas de rutina del especialista y en `GET /mobile/routine/active`, y se copian al clonar la rutina (RF-024).

**US relacionada(s):** US-004, US-007

---

### RF-021 — Edición de rutina sin sesiones registradas

**Descripción:** El sistema debe permitir la edición completa de una rutina —incluyendo sus ejercicios y parámetros— siempre que no existan sesiones registradas asociadas a dicha rutina.

**US relacionada(s):** US-004, US-006

---

### RF-022 — Restricción de edición de ejercicios en rutina activa

**Descripción:** El sistema debe restringir la modificación de los ejercicios y parámetros clínicos de una rutina que ya posea sesiones registradas. En ese estado, únicamente se permitirá actualizar el nombre de la rutina, sus fechas de vigencia y las notas del especialista; un intento de reemplazar los ejercicios se rechaza con HTTP 409.

**US relacionada(s):** US-004, US-006

---

### RF-023 — Reordenamiento de ejercicios en rutina

**Descripción:** El sistema debe permitir al especialista modificar el orden de los ejercicios dentro de una rutina mediante la actualización del campo order_index de cada RoutineItem. El orden resultante será el que la aplicación móvil presente al paciente durante la sesión.

**US relacionada(s):** US-004

---

### RF-024 — Clonación de rutina

**Descripción:** El sistema debe permitir al especialista clonar una rutina existente, generando una nueva rutina para el mismo paciente con todos sus RoutineItems (incluidos los umbrales) y sus notas copiados, y con el contador de sesiones en cero. La copia se llama como la original más el sufijo «(Copia)», o «(Copy)» si la petición llega en inglés (cabecera `Accept-Language`); su fecha de inicio es el día de hoy en la zona horaria de la clínica (`APP_TIME_ZONE`, por defecto `America/Mexico_City`) y no tiene fecha de fin. La rutina clonada se crea en estado DRAFT (borrador): es independiente de la original, puede editarse libremente y no se entrega al paciente, por lo que la rutina original no cambia. Cuando el especialista la activa (`POST /routines/:id/activate`), el sistema la pasa a ACTIVE y archiva, en la misma transacción, la rutina ACTIVE anterior del paciente, garantizando como máximo una rutina activa por paciente. Toda rutina que pasa a ARCHIVED (al activar o crear otra, o al eliminarla con sesiones, RF-025) recibe como fecha de fin el mayor entre el día de hoy en `APP_TIME_ZONE` y su fecha de inicio, salvo que ya tuviera una fecha de fin, que se conserva; así una rutina archivada siempre tiene fecha de fin y nunca termina antes de empezar. Reactivar una rutina ARCHIVED borra su fecha de fin.

**US relacionada(s):** US-004, US-008

---

### RF-025 — Eliminación de rutina según ciclo de vida

**Descripción:** El sistema debe aplicar una política de eliminación diferenciada según el historial de la rutina: si la rutina no tiene sesiones registradas, se realizará una eliminación física (hard delete); si tiene al menos una sesión, se cambiará el estado a ARCHIVED (soft delete), preservando el historial clínico. La rutina archivada así recibe la fecha de fin descrita en RF-024 (hoy en `APP_TIME_ZONE` o su fecha de inicio si es posterior, salvo que ya tuviera una).

**US relacionada(s):** US-004

---

### RF-026 — Vista de rutinas activas e historial del paciente

**Descripción:** El sistema debe mostrar, dentro del perfil del paciente, una distinción clara entre la rutina actualmente activa y las rutinas archivadas o anteriores. El especialista podrá acceder al historial de sesiones de cada rutina desde esta vista.

**US relacionada(s):** US-005, US-006

---

## 5. Módulo de Dashboard del Especialista

### RF-027 — KPI de pacientes activos en dashboard

**Descripción:** El sistema debe mostrar en el dashboard del especialista el número total de pacientes con estado ACTIVE asignados a su cuenta. El valor se actualizará en cada carga de la página.

**US relacionada(s):** US-010

---

### RF-028 — KPI de alertas de cumplimiento en dashboard

**Descripción:** El sistema debe calcular y mostrar el número de pacientes con estado ACTIVE que tienen una rutina activa vigente —su fecha de inicio ya llegó y su fecha de fin, si la tiene, no ha pasado, según el día de hoy en `APP_TIME_ZONE`— pero que no han registrado ninguna sesión en las últimas 72 horas. Cada paciente en esta condición se considerará una alerta de cumplimiento; una rutina que empieza en el futuro no genera alertas. El KPI no calcula tendencia respecto a un período anterior (la API retorna siempre `trend: 0`).

**US relacionada(s):** US-010

---

### RF-029 — KPI de eficacia promedio en dashboard

**Descripción:** El sistema debe calcular y mostrar el promedio de la precisión del gesto (`averageAccuracy`, escala 0–100: el progreso del gesto respecto a la puntuación objetivo calibrada, ver RF-052) de todas las sesiones completadas en los últimos 7 días por los pacientes del especialista, expresado como porcentaje. La simetría facial (RF-051) es una métrica distinta y no forma parte de este KPI.

**US relacionada(s):** US-010

---

### RF-030 — Lista de pacientes en riesgo en dashboard

**Descripción:** El sistema debe presentar en el dashboard una lista de los pacientes identificados con alerta de cumplimiento, incluyendo un enlace directo al perfil de cada uno para facilitar el seguimiento del especialista.

**US relacionada(s):** US-010

---

## 6. Módulo de Analítica de Sesiones

### RF-031 — Consulta de estadísticas agregadas de rutina

**Descripción:** El sistema debe exponer un endpoint que, dado el identificador de una rutina, retorne las estadísticas agregadas: número total de sesiones, puntuación promedio de precisión del gesto, simetría facial promedio, racha actual de días calendario consecutivos con sesión registrada y datos históricos para la construcción de gráficas de evolución.

**US relacionada(s):** US-006, US-035

---

### RF-032 — Consulta paginada del historial de sesiones

**Descripción:** El sistema debe exponer un endpoint que retorne la lista paginada de sesiones asociadas a una rutina, incluyendo para cada sesión la fecha, duración total y métricas generales de la ejecución.

**US relacionada(s):** US-006, US-035

---

### RF-033 — Consulta de detalle de sesión por ejercicio

**Descripción:** El sistema debe exponer un endpoint que, dado el identificador de una sesión, retorne el detalle de rendimiento por ejercicio: repeticiones completadas, precisión promedio del gesto, índice de simetría facial, tiempo de hold promedio y, si existe, la imagen del mejor intento mediante una URL firmada de corta duración.

**US relacionada(s):** US-006, US-035

---

### RF-034 — Gráfica de evolución de precisión en portal web

**Descripción:** El sistema debe presentar en el portal web una gráfica de área que muestre, en orden cronológico ascendente, la evolución temporal de la precisión del gesto del paciente a lo largo de sus sesiones, permitiendo al especialista evaluar la progresión clínica de forma visual. La gráfica permitirá también consultar la evolución del índice de simetría facial (RF-051) como serie independiente.

**US relacionada(s):** US-006, US-035

---

## 7. Módulo de Gateway Móvil

### RF-035 — Endpoint de autenticación móvil del paciente

**Descripción:** El sistema debe exponer el endpoint POST /auth/patient/login que reciba únicamente el código de acceso (PIN de 6 dígitos), lo valide contra el hash almacenado en la base de datos (RF-003) y, en caso de éxito, retorne un JWT para uso exclusivo de la aplicación móvil. Para mitigar ataques de fuerza bruta, tras 5 intentos fallidos en 15 minutos desde una misma dirección IP el endpoint responderá HTTP 429 (incluso con el PIN correcto) hasta 15 minutos después de los fallos que alcanzaron el límite; los intentos bloqueados no cuentan. Cada intento se registra como fallido antes de comprobar el PIN, de modo que una ráfaga de peticiones simultáneas evalúa como máximo 5 PIN, y un login correcto solo descarta su propio intento: no borra los fallos anteriores de ese cliente. El registro de intentos se guarda en la tabla `login_attempts` de PostgreSQL, por lo que sobrevive a un reinicio de la API y es compartido por todas sus instancias; los registros expirados se eliminan. El mismo mecanismo, con contadores propios, limita el login del especialista (RF-001). La dirección IP es la del par TCP y la cabecera `X-Forwarded-For` se ignora, salvo que la variable `TRUST_PROXY` declare los proxies de confianza (RNF-033).

**US relacionada(s):** US-011

---

### RF-036 — Endpoint de rutina activa para dispositivo móvil

**Descripción:** El sistema debe exponer el endpoint GET /mobile/routine/active que retorne, en una única respuesta, la rutina activa del paciente autenticado junto con todos sus ejercicios anidados y sus parámetros clínicos, optimizando así el número de peticiones de red desde el dispositivo móvil. Si el paciente no tiene rutina activa, la respuesta es HTTP 200 con el cuerpo vacío.

**US relacionada(s):** US-011

---

### RF-037 — Endpoint de registro de sesión completada

**Descripción:** El sistema debe exponer el endpoint POST /sessions que permita a la aplicación móvil enviar una sesión completada, incluyendo el identificador de rutina, los tiempos de inicio y fin y el detalle de cada ítem ejecutado con sus métricas de rendimiento.

**US relacionada(s):** US-011

---

### RF-038 — Idempotencia en registro de sesiones desde móvil

**Descripción:** El sistema debe garantizar que el envío duplicado de una misma sesión no genere registros redundantes en la base de datos. Cada sesión se identifica por un UUID obligatorio generado por la aplicación móvil (`id`). La primera petición crea la sesión y retorna HTTP 201; las peticiones repetidas con el mismo `id` por el mismo paciente retornan HTTP 200 con la sesión existente, sin crear un nuevo registro, incluso si llegan de forma simultánea. Reenviar el `id` de una sesión de otro paciente retorna HTTP 403.

**US relacionada(s):** US-011

---

## 8. Módulo de Configuración del Proyecto Android

### RF-039 — Arquitectura modular Clean Architecture en app Android

**Descripción:** El sistema debe estructurar la aplicación Android siguiendo el patrón Clean Architecture con separación en capas: presentación (MVVM con Jetpack Compose), dominio (modelos, contratos de repositorio, lógica de ejercicio y casos de uso) y datos (implementaciones de repositorio, fuentes y mapeadores), más un núcleo de infraestructura transversal. Cada capa es un módulo Gradle independiente declarado en `apps/mobile/settings.gradle.kts`: `presentation` (módulo de aplicación Android que produce el APK), `domain` (Kotlin/JVM puro, sin dependencias de Android), `data` (biblioteca Android) y `core` (biblioteca Android con red, seguridad, cifrado de base de datos y tema). El grafo de dependencias entre módulos es: `presentation` → `domain`, `core` y `data` (este último solo para que Hilt ensamble el grafo de inyección; el código de `presentation` no importa clases de `data`); `data` → `domain`, `core`; `domain` y `core` no dependen de ningún otro módulo del proyecto.

**US relacionada(s):** US-012, US-013

---

### RF-040 — Interceptor de autenticación en cliente HTTP móvil

**Descripción:** El sistema debe configurar el cliente Retrofit con un AuthInterceptor que inyecte automáticamente el token JWT almacenado en el dispositivo como cabecera Bearer en todas las peticiones HTTP salientes, sin requerir intervención manual del código de negocio.

**US relacionada(s):** US-012, US-013

---

### RF-041 — Persistencia local con Room Database

**Descripción:** El sistema debe utilizar Room Database como capa de persistencia local en la aplicación Android, almacenando la rutina activa, los ítems de ejercicio y las sesiones pendientes de sincronización, de forma que la información esté disponible sin conexión a internet.

**US relacionada(s):** US-012, US-013

---

## 9. Módulo de Funcionalidades Móviles — Paciente

### RF-042 — Pantalla de login con PIN para paciente

**Descripción:** El sistema debe presentar al paciente una pantalla de autenticación compuesta por seis indicadores circulares que reflejen en tiempo real el progreso de entrada del PIN, acompañados de un teclado numérico de gran tamaño adaptado a uso táctil. Al introducirse el sexto dígito, el sistema iniciará el proceso de autenticación automáticamente.

**US relacionada(s):** US-014

---

### RF-043 — Almacenamiento seguro del token en dispositivo

**Descripción:** El sistema debe persistir el token JWT del paciente en EncryptedSharedPreferences, garantizando que el token se encuentre cifrado en el almacenamiento del dispositivo y no sea accesible por otras aplicaciones.

**US relacionada(s):** US-014

---

### RF-044 — Sincronización offline-first en pantalla principal

**Descripción:** El sistema debe implementar una estrategia offline-first en la pantalla principal de la aplicación móvil: al abrir la pantalla, se presentarán inmediatamente los datos almacenados en Room Database y, en segundo plano, se solicitará al servidor la versión actualizada para refrescar el caché local. Si no existe conexión a internet ni datos en caché, se mostrará un estado vacío informativo.

**US relacionada(s):** US-015

---

### RF-045 — Visualización de cámara frontal espejada

**Descripción:** El sistema debe activar la cámara frontal del dispositivo y presentar la vista previa de forma espejada, vinculada al ciclo de vida de la actividad Android, garantizando que la cámara se libere correctamente al pausar o destruir la pantalla.

**US relacionada(s):** US-016

---

### RF-046 — Máquina de estados del reproductor de ejercicios

**Descripción:** El sistema debe gestionar la sesión de ejercicios mediante una máquina de estados con las fases: GetReady (preparación), Exercise (ejecución activa), Rest (descanso entre conjuntos) y Completed (finalización). Las transiciones entre estados serán automáticas según el progreso del paciente y los parámetros de la rutina.

**US relacionada(s):** US-017, US-018

---

### RF-047 — Temporizador de ejercicio con pausa y reanudación

**Descripción:** El sistema debe implementar un temporizador reactivo basado en Flow de Kotlin que controle los tiempos de ejecución y descanso de cada ejercicio. El temporizador permitirá al paciente pausar y reanudar la sesión en cualquier momento dentro de las fases Exercise y Rest.

**US relacionada(s):** US-017, US-018

---

### RF-048 — Pantalla de resumen y envío de sesión al completar

**Descripción:** El sistema debe mostrar una pantalla de resumen al finalizar la sesión, con las métricas agregadas de rendimiento por ejercicio. Desde esta pantalla, el sistema enviará automáticamente los datos de la sesión al backend mediante POST /sessions. Al salir de la pantalla de resumen, el sistema limpiará la pila de navegación (backstack) para evitar el retorno accidental al flujo de ejercicio.

**US relacionada(s):** US-019

---

## 10. Módulo de Visión Computacional

### RF-049 — Detección de landmarks faciales con MediaPipe

**Descripción:** El sistema debe integrar FaceLandmarker de MediaPipe en modo LIVE_STREAM para detectar en tiempo real los 478 landmarks del rostro del paciente (468 de la malla facial y 10 del iris) a una tasa mínima de 30 fotogramas por segundo, utilizando la cámara frontal del dispositivo durante la ejecución de los ejercicios.

**US relacionada(s):** US-022, US-023

---

### RF-050 — Superposición de malla facial sobre cámara

**Descripción:** El sistema debe renderizar, sobre el fotograma de la cámara, un Canvas de Jetpack Compose que dibuje los landmarks faciales detectados, transformando las coordenadas normalizadas de MediaPipe a coordenadas de píxel de la pantalla del dispositivo para una alineación precisa con el rostro del paciente.

**US relacionada(s):** US-023

---

### RF-051 — Cálculo de índice de simetría facial

**Descripción:** El sistema debe calcular un índice de simetría facial izquierda/derecha expresado en un rango de 0 a 100 % (100 = movimiento perfectamente simétrico) a partir de las distancias de pares de puntos espejo del rostro (incluyendo las comisuras labiales) extraídas de los landmarks de MediaPipe, según la región que entrena cada ejercicio. El cálculo se realizará en cada fotograma procesado durante la fase activa del ejercicio; la simetría del fotograma actual colorea en vivo la barra de calidad (RF-052), y el promedio por ejercicio, tomado solo de los fotogramas en que el paciente realiza el gesto (puntuación igual o superior al umbral de liberación, RF-058) y no del rostro en reposo, se enviará al backend como `symmetryScore`, una métrica independiente de la precisión del gesto (`averageAccuracy`, RF-052).

**US relacionada(s):** US-024

---

### RF-052 — Barra de calidad: simetría en vivo y progreso del gesto

**Descripción:** El sistema debe mostrar durante el ejercicio una barra de calidad animada que combine las dos métricas del motor clínico. Su longitud refleja el progreso del gesto, es decir, qué tan cerca está la puntuación del ejercicio de la puntuación objetivo calibrada del paciente (RF-056, RF-057). Su color refleja la simetría izquierda/derecha del movimiento (RF-051, escala 0–100), suavizada con una media móvil de los últimos 8 frames: verde para valores iguales o superiores a 80, amarillo para valores entre 50 y 79, y rojo para valores inferiores a 50. La simetría solo se mide y se muestra mientras el paciente realiza el gesto, es decir, con el ejercicio en curso (no en pausa) y la puntuación igual o superior al umbral de liberación del ejercicio (RF-020); por debajo de ese umbral la media se reinicia y la barra se muestra en blanco. Mientras hay simetría, bajo la barra aparece la etiqueta «Simetría alta|media|baja · N %» y la descripción de accesibilidad de la barra anuncia el progreso del gesto junto con el nivel y el porcentaje de simetría; sin simetría, anuncia solo el progreso. La barra se acompaña de un texto motivacional dinámico con esta prioridad: «Relaja y suelta» mientras se espera la liberación entre repeticiones, «¡Mantén!» en ejercicios isométricos con el objetivo alcanzado, y en otro caso un mensaje acorde al nivel de simetría (aliento, ajuste o corrección); si todavía no hay simetría, el mensaje sigue al progreso del gesto. El promedio del progreso del gesto por ejercicio se envía al backend como `averageAccuracy` (precisión del gesto, escala 0–100); la simetría se envía por separado como `symmetryScore` (RF-051).

**US relacionada(s):** US-025, US-026

---

## 11. Módulo de Calibración del Paciente

### RF-053 — Wizard de calibración facial: 5 pasos base y pasos de ojos según la rutina

**Descripción:** El sistema debe guiar al paciente a través de un asistente de calibración estructurado en cinco pasos base secuenciales, que se ejecutan siempre: posición neutral (tare), sonrisa, sorpresa (elevación de cejas), beso y apertura de mandíbula. Cuando la rutina activa incluye ejercicios de ojos, el asistente añade al final hasta dos pasos adicionales, porque las estrategias de ojos puntúan gestos que ningún paso base mide: cerrar los ojos con fuerza, si la rutina contiene algún ejercicio del módulo EYES, y abrir los ojos lo más posible, si contiene alguno del módulo EYES_INVERSE. El asistente tiene, por tanto, entre cinco y siete pasos; si la rutina no puede cargarse, se ejecutan solo los cinco pasos base. Antes de iniciar las capturas, una silueta facial de referencia orienta el posicionamiento y la distancia correctos del rostro ante la cámara, y la captura solo puede iniciarse cuando el rostro se ha mantenido en posición durante un segundo.

**US relacionada(s):** US-027, US-032

---

### RF-054 — Captura automática con algoritmo P95 por paso

**Descripción:** El sistema debe capturar automáticamente las muestras de landmarks durante una ventana de 3 segundos en cada paso del wizard de calibración. Tras la captura, aplicará el algoritmo del percentil 95 (P95), descartando el 5 % superior de muestras para reducir el impacto de ruido o movimientos involuntarios, y calculará el valor representativo de cada punto de referencia.

**US relacionada(s):** US-027

---

### RF-055 — Tare neutral y guardia de estabilidad de cabeza

**Descripción:** El sistema debe registrar el estado neutro del rostro del paciente en el primer paso de calibración como línea de base (neutral tare), restando este offset a las mediciones activas para normalizar las diferencias de posición en reposo. Adicionalmente, el sistema debe pausar automáticamente la captura de muestras si detecta una rotación de cabeza (yaw o pitch) superior a 10°, medida en valor absoluto respecto a la cámara a partir de la matriz de transformación facial de MediaPipe, reanudándola al recuperar la estabilidad.

**US relacionada(s):** US-027, US-032

---

## 12. Módulo de Motor Clínico de Ejercicios

### RF-056 — Motor de estrategias de ejercicio por módulo facial

**Descripción:** El sistema debe implementar el motor clínico de ejercicios mediante el patrón de diseño Strategy, donde cada módulo facial (EYES, EYES_INVERSE, BROWS, JAW, SMILE, SMILE_TEETH, KISS) cuenta con su propia implementación de la interfaz ExerciseStrategy. Cada estrategia calculará la puntuación del ejercicio a partir de los blendshapes de MediaPipe, la línea de base de calibración del paciente y el factor de dificultad configurado en la rutina: la puntuación es el valor del gesto, corregido con el tare neutral (RF-055), dividido entre la puntuación objetivo calibrada (línea de base × factor de dificultad), de modo que 1.0 equivale a alcanzar el objetivo; la puntuación se limita a un máximo de 1.0, por lo que el umbral de activación nunca supera ese valor. Los umbrales de activación y de liberación de cada ítem de rutina (RF-020) se expresan en esa misma escala; si el especialista no los define, o si llegan fuera de los rangos de RF-020, la aplicación usa 0.8 para la activación y 0.6 para la liberación (RF-057). JAW mide la apertura real de la boca (jawOpen menos mouthClose), de modo que bajar la mandíbula con los labios juntos no cuenta. SMILE_TEETH exige además que el labio superior se eleve lo suficiente para mostrar los dientes (mouthUpperUp) y SMILE, al contrario, que no se muestren; en ambos la puntuación es la menor entre la sonrisa y la forma de los labios. Si el paciente sonríe con la forma equivocada, el reproductor le indica "Muestra los dientes al sonreír" o "Sonríe sin mostrar los dientes".

**US relacionada(s):** US-028, US-030, US-031

---

### RF-057 — Lógica isométrica con hold timer condicional

**Descripción:** El sistema debe implementar la lógica de ejercicios de tipo ISOMETRIC de forma que el temporizador de hold solo avance mientras la puntuación del paciente (RF-056) sea igual o superior al umbral de activación del ítem (`engageThreshold`, por defecto 0.8, es decir, el 80 % de la puntuación objetivo calibrada: línea de base P95 × factor de dificultad). El valor por defecto es una fracción del máximo y no el máximo porque los ejercicios isométricos se prescriben como porcentaje de la contracción voluntaria máxima, la reeducación neuromuscular facial evita las contracciones máximas por el riesgo de reforzar la sincinesia, y en dispositivo un esfuerzo máximo sostenido queda cerca del 88 % del P95 de calibración. La repetición se completa al acumular los segundos de hold objetivo. Si el modo estricto está habilitado y la puntuación permanece por debajo del umbral de activación durante el hold más de 300 ms, el temporizador se reiniciará a cero; una caída más breve se tolera para no castigar el ruido de un solo fotograma. Tras completar una repetición, la siguiente no comienza hasta que la puntuación cae por debajo del umbral de liberación del ítem (`releaseThreshold`, por defecto 0.6). Mientras la cabeza esté girada o inclinada más de 10° respecto a la cámara, el fotograma no se puntúa, el hold se pausa sin reiniciarse y se pide al paciente mirar de frente, porque las puntuaciones de ojos y cejas de MediaPipe cambian con la inclinación de la cabeza. Los ejercicios de tipo MANUAL y RELAXATION no se evalúan con la cámara: cada repetición corre con una cuenta regresiva igual al hold del ítem (5 s si no tiene) y no registra precisión.

**US relacionada(s):** US-028, US-030

---

### RF-058 — Lógica isotónica con detección de repetición por borde

**Descripción:** El sistema debe implementar la lógica de ejercicios de tipo ISOTONIC de forma que cada repetición se contabilice al detectar una transición de borde de estado negativo a positivo (False→True) en la activación del umbral, es decir, cuando la puntuación (RF-056) pasa a ser igual o superior al umbral de activación del ítem (`engageThreshold`, por defecto 0.8). Para que una misma contracción sostenida no cuente varias repeticiones, tras cada repetición la siguiente solo se habilita cuando la puntuación cae por debajo del umbral de liberación (`releaseThreshold`, por defecto 0.6); la diferencia entre ambos umbrales actúa como histéresis frente al ruido de la detección. El sistema contará las repeticiones por conjunto según los parámetros definidos en el RoutineItem.

**US relacionada(s):** US-028, US-031

---

## 13. Módulo de Sincronización Offline

### RF-059 — Sincronización diferida de sesiones con WorkManager

**Descripción:** El sistema debe utilizar WorkManager de Android para programar una tarea de sincronización en segundo plano que se ejecute únicamente cuando exista conectividad de red disponible. Si el envío de una sesión al servidor falla por ausencia de conexión, la sesión se almacenará en Room Database con el campo `syncStatus` en `PENDING`, y WorkManager gestionará su envío en cuanto la red sea recuperada.

**US relacionada(s):** US-015, US-034

---

### RF-060 — Reintentos con backoff exponencial en sincronización

**Descripción:** El sistema debe configurar la tarea de sincronización de WorkManager con una política de reintentos de backoff exponencial, con un máximo de tres intentos en total (el envío inicial y dos reintentos). Si los tres intentos fallan, la sesión se marca con estado `ERROR` y se conserva en Room para reenviarse en una ejecución posterior. Tras una sincronización exitosa, el sistema actualizará los campos `syncStatus` (`SYNCED`) y `syncedAt` del registro en Room Database para reflejar el estado sincronizado.

**US relacionada(s):** US-019, US-034

---

## 14. Módulo de Internacionalización

### RF-061 — Soporte multilingüe en portal web, API y app móvil

**Descripción:** El sistema debe soportar múltiples idiomas (español e inglés) en todos sus componentes. El portal web empleará next-intl para cambio de idioma sin recarga de página; la API utilizará nestjs-i18n para seleccionar el idioma según la cabecera Accept-Language de la petición; la aplicación Android gestionará los textos mediante archivos strings.xml por locale. Las cadenas de texto comunes del portal web y la API serán centralizadas en el paquete compartido @symma/i18n; la aplicación Android mantiene sus propios recursos de cadenas, porque casi todos sus textos solo existen en el dispositivo.

**US relacionada(s):** US-033, US-036
