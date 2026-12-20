<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

[circleci-image]: https://img.shields.io/circleci/build/github/nestjs/nest/master?token=abc123def456
[circleci-url]: https://circleci.com/gh/nestjs/nest

  <p align="center">A progressive <a href="http://nodejs.org" target="_blank">Node.js</a> framework for building efficient and scalable server-side applications.</p>
    <p align="center">
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/v/@nestjs/core.svg" alt="NPM Version" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/l/@nestjs/core.svg" alt="Package License" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/dm/@nestjs/common.svg" alt="NPM Downloads" /></a>
<a href="https://circleci.com/gh/nestjs/nest" target="_blank"><img src="https://img.shields.io/circleci/build/github/nestjs/nest/master" alt="CircleCI" /></a>
<a href="https://discord.gg/G7Qnnhy" target="_blank"><img src="https://img.shields.io/badge/discord-online-brightgreen.svg" alt="Discord"/></a>
<a href="https://opencollective.com/nest#backer" target="_blank"><img src="https://opencollective.com/nest/backers/badge.svg" alt="Backers on Open Collective" /></a>
<a href="https://opencollective.com/nest#sponsor" target="_blank"><img src="https://opencollective.com/nest/sponsors/badge.svg" alt="Sponsors on Open Collective" /></a>
  <a href="https://paypal.me/kamilmysliwiec" target="_blank"><img src="https://img.shields.io/badge/Donate-PayPal-ff3f59.svg" alt="Donate us"/></a>
    <a href="https://opencollective.com/nest#sponsor"  target="_blank"><img src="https://img.shields.io/badge/Support%20us-Open%20Collective-41B883.svg" alt="Support us"></a>
  <a href="https://twitter.com/nestframework" target="_blank"><img src="https://img.shields.io/twitter/follow/nestframework.svg?style=social&label=Follow" alt="Follow us on Twitter"></a>
</p>
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->

## Description

[Nest](https://github.com/nestjs/nest) framework TypeScript starter repository.

## Project setup

```bash
$ npm install
```

## Compile and run the project

```bash
# development
$ npm run start

# watch mode
$ npm run start:dev

# production mode
$ npm run start:prod
```

## Run tests

```bash
# unit tests
$ npm run test

# e2e tests
$ npm run test:e2e

# test coverage
$ npm run test:cov
```

## Deployment

When you're ready to deploy your NestJS application to production, there are some key steps you can take to ensure it runs as efficiently as possible. Check out the [deployment documentation](https://docs.nestjs.com/deployment) for more information.

If you are looking for a cloud-based platform to deploy your NestJS application, check out [Mau](https://mau.nestjs.com), our official platform for deploying NestJS applications on AWS. Mau makes deployment straightforward and fast, requiring just a few simple steps:

```bash
$ npm install -g @nestjs/mau
$ mau deploy
```

With Mau, you can deploy your application in just a few clicks, allowing you to focus on building features rather than managing infrastructure.

## Observability

In production applications, observability is essential for understanding how your system behaves, detecting issues early, and maintaining reliable performance.

[NestJS Observe](https://observe.nestjs.com) automatically instruments your NestJS application, giving you deep visibility into your system with minimal setup:

- **Distributed tracing:** Follow requests across services and understand how they flow through your system.
- **Waterfall analysis:** Visualize request execution and identify slow operations, bottlenecks, and unexpected delays.
- **Performance analysis:** Analyze application performance in real time and quickly pinpoint areas that need optimization.
- **Metrics:** Track key application and infrastructure metrics to understand system health and performance trends.
- **Logging:** Centralize and correlate logs with traces and other telemetry to make debugging easier.
- **Error tracking:** Detect errors quickly and investigate their root causes with the surrounding context.
- **SLA monitoring:** Track service-level objectives and identify when your application is approaching or exceeding defined thresholds.
- **Alarms and alerts:** Set up alerts for critical errors, performance degradation, SLA violations, and other anomalies so your team can react quickly.

To add it to this project, run this and approve the code it prints at [observe.nestjs.com/link](https://observe.nestjs.com/link) - signing up for free if you have no account:

```bash
$ npx @nestjs/observe link
```

It installs `@nestjs/observe`, wires it into `AppModule` and `main.ts`, and writes the app key and secret into `.env`, which every `nest start` script (`start`, `start:dev`, `start:debug`) then loads. In production, set `OBSERVE_APP_KEY` and `OBSERVE_APP_SECRET` in the environment instead.

Or do it by hand:

```bash
$ npm install @nestjs/observe
```

Then follow the [setup guide](https://docs.nestjs.com/observability/sdk) - it takes a single import and an app key.

The free plan needs no payment details and covers 300,000 events a month. You can also browse the [live demo](https://www.observe-demo.nestjs.com/dashboard) first - the whole dashboard over a busy service's data, with nothing to install.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Auto-instrument your application with [NestJS Observe](https://observe.nestjs.com). Distributed tracing, metrics, and logging made easy. Error tracking and performance monitoring for your NestJS applications.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).
# EduPlatform

## Usuarios y cuentas

El frontend debe enviar la cookie de sesión en las solicitudes. Configura `FRONTEND_URL` con el origen del frontend para CORS y Better Auth. El valor local predeterminado es `http://localhost:3001`.

| Ruta | Acceso | Resultado |
| --- | --- | --- |
| `GET /api/users/me` | Usuario autenticado | Perfil del usuario de la sesión |
| `GET /api/users?page=1&limit=20` | Admin | Lista de perfiles con metadatos de paginación |
| `GET /api/users/:id` | Admin | Perfil del usuario indicado |
| `GET /api/users/admin` | Admin | Mensaje de bienvenida administrativo |
| `POST /api/auth/admin/create-user` | Admin | Crea una cuenta con rol `admin`, `teacher` o `user` |

Para cambiar roles, gestionar bloqueos y revocar sesiones, usa `adminClient` de Better Auth o las rutas nativas `POST /api/auth/admin/set-role`, `POST /api/auth/admin/ban-user`, `POST /api/auth/admin/unban-user` y `POST /api/auth/admin/revoke-user-sessions`. Los roles de EduPlatform son `user`, `teacher` y `admin`.

Para crear una cuenta desde el frontend, llama a `authClient.admin.createUser({ name, email, password, role })` con la sesión del administrador. Configura `adminClient` con los mismos roles del servidor para que el SDK reconozca `teacher`. Si usas `fetch`, envía el mismo cuerpo como JSON con `credentials: 'include'`. El formulario puede mostrarse según los roles de `GET /api/users/me`. Better Auth aplica el permiso en el servidor y devuelve `401` sin sesión o `403` cuando la cuenta autenticada carece del permiso. El registro público asigna el rol `user`.

## Restablecimiento de contraseña con Resend

En el archivo `.env` de la raíz del backend, agrega los valores de Resend junto a la configuración de Better Auth. Usa este ejemplo para desarrollo local y reemplaza la clave y el remitente por los tuyos.

```dotenv
RESEND_API_KEY=re_tu_clave_de_envio
MAIL_FROM="EduPlatform <cuentas@tu-dominio.com>"
BETTER_AUTH_URL=http://localhost:3000
FRONTEND_URL=http://localhost:3001
```

Usa una clave con permiso de envío y un remitente de un dominio verificado en Resend. En producción, `BETTER_AUTH_URL` debe ser la URL pública del backend y `FRONTEND_URL`, el origen del frontend. Reinicia el backend después de editar `.env`. Si `RESEND_API_KEY` y `MAIL_FROM` están vacías, el envío queda deshabilitado. Si solo completas una, el backend indica el error al arrancar.

Para probar el flujo desde el frontend, usa una cuenta existente a cuyo correo tengas acceso.

1. Llama a `authClient.requestPasswordReset({ email, redirectTo })`. Usa como `redirectTo` la URL de la página de restablecimiento del frontend, por ejemplo `http://localhost:3001/reset-password`.
2. Abre el enlace que llega por correo. Better Auth valida el enlace y redirige a esa página con `token` en la URL.
3. Lee el token de la URL y envíalo con la nueva contraseña mediante `authClient.resetPassword({ token, newPassword })`.

Resend se usa para restablecer contraseñas. Los avisos de pagos, suscripciones y certificados se consultan en las notificaciones internas de la aplicación.

## Módulos de EduPlatform

La API usa el prefijo `/api` y la sesión de Better Auth. Para preparar la base de datos y regenerar el cliente Prisma:

```bash
npx prisma migrate deploy --config prisma7.config.ts
npx prisma generate --config prisma7.config.ts
```

Usa una base PostgreSQL desechable para Jest e2e. Aplica las migraciones en esa base y pasa su conexión como `TEST_DATABASE_URL` al ejecutar `npm run test:e2e -- --runInBand`. Las pruebas crean sus propios datos de ejemplo.

| Módulo | Rutas principales bajo `/api` | Acceso |
| --- | --- | --- |
| Planes | `GET /membership-plans`, `GET /membership-plans/:id` | Público, solo planes activos |
| Administración de planes | `GET /membership-plans/admin`, `POST /membership-plans`, `PATCH /membership-plans/:id` | Admin |
| Suscripciones | `GET /subscriptions`, `GET /subscriptions/:id`, `PATCH /subscriptions/:id/cancel` | Titular. Admin puede consultar cualquier suscripción y usar `GET /subscriptions/admin`. |
| Compras | `POST /purchases`, `GET /purchases`, `GET /purchases/:id`, `PATCH /purchases/:id/cancel` | Titular. Admin puede consultar cualquier compra y usar `GET /purchases/admin`. |
| Pagos y comprobantes | `GET /purchases/:id/payments`, `POST /purchases/:id/payments/confirm`, `PATCH /payments/:id/refund`, `POST /payments/:id/receipts` | Titular o admin para la consulta. Confirmaciones, reembolsos y comprobantes requieren admin. |
| Progreso | `GET /courses/:id/progress`, `PUT /lessons/:id/progress` | Estudiante con acceso vigente al curso |
| Valoraciones | `GET /courses/:id/reviews`, `PUT /courses/:id/reviews/me`, `DELETE /reviews/:id` | Lectura pública en cursos publicados. Escritura para estudiantes con acceso, eliminación por el autor o admin. |
| Certificados | `POST /courses/:id/certificate`, `GET /certificates`, `GET /certificates/verify/:code` | Emisión y listado para el titular. Verificación pública por código. |
| Notificaciones | `GET /notifications`, `PATCH /notifications/:id/read`, `PATCH /notifications/read-all` | Titular |
| Historial comercial | `GET /commercial-history` | Titular |
| Reportes y CSV | `GET /admin/reports/sales`, `GET /admin/reports/sales.csv` | Admin |
| Dashboard | `GET /admin/dashboard` | Admin |
| Auditoría | `GET /admin/audit` | Admin |

Los listados aceptan `page` y `limit` y devuelven `{ data, meta }`. `meta` contiene `total`, `page`, `limit` y `totalPages`. Esto incluye `GET /courses/my-courses`, `GET /categories`, `GET /courses/:courseId/modules`, `GET /modules/:moduleId/lessons` y `GET /lessons/:lessonId/resources`. Categorías también acepta `includeInactive=true`.

Solo los administradores pueden usar `includeInactive=true` o consultar directamente una categoría inactiva. Las categorías con un padre inactivo también se ocultan en las consultas públicas. El campo `entityId` del registro de auditoría es una cadena y admite los identificadores de usuario de Better Auth. Auditoría registra las altas administrativas, los cambios de rol, los bloqueos, los desbloqueos y la revocación de todas las sesiones de un usuario.

Las compras y el historial aceptan `status`. El reporte JSON de ventas pagina los grupos por moneda y estado. La exportación CSV incluye todas las órdenes que coinciden con los filtros `status`, `from` y `to`. Las fechas son inclusivas y usan UTC con el formato `YYYY-MM-DD`. Auditoría acepta `actorId` y `entityType`.

- Una orden acepta `requestKey`, `courseIds` y `membershipPlanId`. Envía al menos un producto. Reutiliza la misma `requestKey` al reintentar una orden. El servidor calcula el importe en PEN con los precios vigentes.
- El administrador verifica el pago externo y registra `transactionReference`, `amount` y `currency`. La confirmación habilita el acceso y activa la membresía desde la fecha de confirmación. El endpoint de reembolso registra un reembolso externo integral y revoca el acceso que otorgó la compra. Los comprobantes se adjuntan con `documentNumber` y `documentUrl` (HTTPS).
- Un plan acepta `name`, `description`, `price`, `durationDays`, `status` y `courseIds`. Cambiar `status` a `INACTIVE` retira el plan de la venta y conserva las suscripciones. Los cursos de una membresía siguen la selección vigente del plan. Cancelar una suscripción finaliza su acceso de inmediato. Para renovar, se puede comprar una nueva membresía al terminar la vigente.
- El progreso recibe `completed`. La valoración recibe `rating` (entero de 1 a 5) y `comment` opcional. El certificado se emite tras completar todas las lecciones de un curso con al menos una lección. La verificación por código muestra el nombre del titular, el curso y la fecha de emisión.
- Las notificaciones se guardan dentro de la plataforma. La auditoría registra operaciones comerciales, cambios de planes y suscripciones, emisión de certificados y cambios de valoraciones.
