# EduPlatform Backend

API REST para gestionar cursos, acceso y aprendizaje en EduPlatform. Incluye catálogo, recursos de lecciones, compras, membresías, progreso, certificados y administración.

**NestJS 12 · TypeScript · PostgreSQL · Prisma 7 · Better Auth · Tigris**

## Inicio rápido

Para el entorno local, usa Node.js 24, npm, una base de datos PostgreSQL y un bucket privado en Tigris.

```bash
npm ci
test -f .env || cp .env.example .env
```

Completa `.env` con los valores de la tabla. Si vas a usar una base vacía, aplica las migraciones existentes del repositorio. Después genera el cliente Prisma y arranca el servidor.

```bash
npx prisma migrate deploy --config prisma7.config.ts
npx prisma generate --config prisma7.config.ts
npm run start:dev
```

La API queda disponible en `http://localhost:3000/api`.

## Configuración

| Variable                                                           | Uso                                                                                                                                |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                                                     | Conexión PostgreSQL que usa Prisma.                                                                                                |
| `BETTER_AUTH_SECRET`                                               | Secreto de Better Auth. Usa un valor aleatorio por entorno.                                                                        |
| `BETTER_AUTH_URL`                                                  | URL base del backend, por ejemplo `http://localhost:3000` en local.                                                                |
| `FRONTEND_URL`                                                     | Origen autorizado para CORS y redirecciones de Better Auth. Por defecto, `http://localhost:3001`.                                  |
| `API_PORT`                                                         | Puerto HTTP. Por defecto, `3000`.                                                                                                  |
| `API_PUBLIC_URL`                                                   | Origen público para construir las URLs de archivos. Usa `BETTER_AUTH_URL` como respaldo.                                           |
| `TIGRIS_STORAGE_BUCKET`                                            | Nombre del bucket privado. Requerido.                                                                                              |
| `TIGRIS_STORAGE_ACCESS_KEY_ID`, `TIGRIS_STORAGE_SECRET_ACCESS_KEY` | Credenciales de Tigris con acceso al bucket. Requeridas.                                                                           |
| `RESEND_API_KEY`, `MAIL_FROM`                                      | Clave de envío y remitente de un dominio verificado. Completa ambas para habilitar la recuperación por correo o deja ambas vacías. |

## API

Todas las rutas están bajo `/api`. Better Auth gestiona las sesiones mediante cookies. Para llamadas autenticadas desde el frontend con `fetch`, usa `credentials: 'include'`.

Los roles son `user`, `teacher` y `admin`. El registro público asigna `user`. El administrador puede crear cuentas, cambiar roles, bloquear o desbloquear usuarios y revocar sesiones mediante `authClient.admin`. Configura `adminClient` en el frontend con los mismos roles del servidor para que reconozca `teacher`.

| Área                       | Rutas principales                                                                                                      |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Cuenta                     | `GET /users/me`, `GET /users/me/profile`, `PUT /users/me/avatar`                                                       |
| Catálogo y gestión docente | `GET /courses`, `GET /courses/slug/:slug`, `GET /categories`, `GET /courses/my-courses`                                |
| Contenido                  | `GET /courses/:courseId/modules`, `GET /modules/:moduleId/lessons`, `GET /lessons/:lessonId/resources`                 |
| Compras y pagos            | `POST /purchases`, `GET /purchases/:id/payments`, `POST /purchases/:id/payments/confirm`, `PATCH /payments/:id/refund` |
| Membresías                 | `GET /membership-plans`, `GET /subscriptions`, `PATCH /subscriptions/:id/cancel`                                       |
| Aprendizaje                | `GET /courses/:id/progress`, `PUT /lessons/:id/progress`, `PUT /courses/:id/reviews/me`                                |
| Certificados               | `POST /courses/:id/certificate`, `GET /certificates`, `GET /certificates/verify/:code`                                 |
| Avisos e historial         | `GET /notifications`, `PATCH /notifications/:id/read`, `GET /commercial-history`                                       |
| Administración             | `GET /admin/dashboard`, `GET /admin/audit`, `GET /admin/reports/sales`, `GET /admin/reports/sales.csv`                 |

Los listados paginados aceptan `page` y `limit`. Devuelven `data` y `meta` con el total, la página, el límite y el número total de páginas.

### Compras y acceso

- Envía al menos un curso o un plan al crear una compra. Reutiliza `requestKey` al reintentar la misma operación. El servidor calcula el total con los precios vigentes.
- Un administrador confirma el pago externo con `transactionReference`, `amount` y `currency`. La confirmación habilita el acceso. El reembolso lo revoca. Los comprobantes se registran con `documentNumber` y `documentUrl` en HTTPS.
- Los planes activos están disponibles para compra. Los cursos incluidos en una membresía siguen la selección vigente del plan. Cancelar una suscripción finaliza el acceso que otorgó.
- El titular puede emitir un certificado tras completar todas las lecciones de un curso que tenga al menos una lección. La verificación por código es pública.

### Archivos en Tigris

Los avatares, las portadas y videos de cursos y los archivos de lecciones se suben directamente a Tigris desde el backend. PostgreSQL guarda el **UUID con extensión** y la API construye la URL de lectura. El backend aplica permisos antes de servir los archivos y admite descargas por rango para audio y video.

Para subir un archivo, envía el binario como cuerpo de la petición con su `Content-Type`. Usa `PUT /api/users/me/avatar`, `PUT /api/courses/:id/media/image` o `PUT /api/courses/:id/media/video`. Para agregar un recurso de lección, usa `POST /api/lessons/:id/resources?name=Guía` y agrega `downloadable=true` en la consulta si corresponde. La clave del backend debe permitir leer, subir y borrar objetos, además de cancelar subidas multipart.

### Recuperación de contraseña

Usa una clave de envío de Resend y un remitente con el formato `EduPlatform <cuentas@tu-dominio.com>`.

1. Solicita el enlace con `authClient.requestPasswordReset({ email, redirectTo })`. Usa como `redirectTo` la página de restablecimiento del frontend.
2. Al abrir el enlace del correo, Better Auth valida el enlace y redirige con el parámetro `token`.
3. Envía `authClient.resetPassword({ token, newPassword })` desde el frontend.

Los avisos de pagos, suscripciones y certificados se consultan en las notificaciones de la plataforma.

## Pruebas y ejecución

```bash
npm test             # Unitarias en test/unit/
npm run test:cov     # Cobertura
npm run lint         # Análisis estático
npm run build        # Compila en dist/
npm run start:prod   # Ejecuta la compilación
```

Las pruebas e2e están en [test/app.e2e-spec.ts](test/app.e2e-spec.ts). Configura `TEST_DATABASE_URL` con una base PostgreSQL desechable y aplica allí las migraciones existentes.

```bash
DATABASE_URL="$TEST_DATABASE_URL" npx prisma migrate deploy --config prisma7.config.ts
npm run test:e2e -- --runInBand
```

La suite e2e sustituye el proveedor de Tigris y crea sus propios datos de prueba.
