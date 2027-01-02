import { randomUUID } from 'node:crypto';
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { TigrisStorage } from '../src/common/tigris-storage';
import type { PrismaService } from '../src/prisma/prisma.service';

const password = 'temporary-e2e-password';
const runId = randomUUID();

describe('EduPlatform API (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let frontendOrigin: string;

  function http() {
    return request(app.getHttpServer());
  }

  async function signUp(label: string) {
    const response = await http()
      .post('/api/auth/sign-up/email')
      .set('Origin', frontendOrigin)
      .send({
        email: label + '-' + runId + '@example.test',
        name: label,
        password,
      })
      .expect(200);
    const cookies = response.headers['set-cookie'] as unknown as string[];
    return {
      id: response.body.user.id as string,
      cookie: cookies.map((cookie) => cookie.split(';')[0]).join('; '),
    };
  }

  let admin: Awaited<ReturnType<typeof signUp>>;
  let student: Awaited<ReturnType<typeof signUp>>;

  beforeAll(async () => {
    const database = process.env.TEST_DATABASE_URL;
    if (!database) {
      throw new Error(
        'Set TEST_DATABASE_URL to a migrated, disposable PostgreSQL database.',
      );
    }

    process.env.DATABASE_URL = database;
    process.env.BETTER_AUTH_URL = 'http://localhost:3000';
    process.env.BETTER_AUTH_SECRET =
      'local-e2e-secret-for-disposable-databases';
    process.env.FRONTEND_URL = 'http://localhost:3001';

    const { AppModule } = await import('../src/app.module.js');
    const { PrismaService } = await import('../src/prisma/prisma.service.js');
    ({ frontendOrigin } = await import('../src/auth/auth.js'));

    const module = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(TigrisStorage)
      .useValue({})
      .compile();
    app = module.createNestApplication({ bodyParser: false });
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();

    prisma = app.get(PrismaService);
    admin = await signUp('admin');
    student = await signUp('student');
    await prisma.user.update({
      where: { id: admin.id },
      data: { role: 'admin' },
    });
  });

  afterAll(async () => {
    await app?.close();
  });

  it('limits account administration to admins and audits successful actions', async () => {
    const credentials = {
      name: 'New administrator',
      email: 'new-' + runId + '@example.test',
      password,
      role: 'admin',
    };
    const route = '/api/auth/admin/create-user';

    await http()
      .post(route)
      .set('Origin', frontendOrigin)
      .send(credentials)
      .expect(401);
    await http()
      .post(route)
      .set('Origin', frontendOrigin)
      .set('Cookie', student.cookie)
      .send(credentials)
      .expect(403);
    const created = await http()
      .post(route)
      .set('Origin', frontendOrigin)
      .set('Cookie', admin.cookie)
      .send(credentials)
      .expect(200);
    expect(created.body.user.role).toBe('admin');
    const userId = created.body.user.id as string;

    for (const [endpoint, body] of [
      ['set-role', { userId, role: 'teacher' }],
      ['ban-user', { userId }],
      ['unban-user', { userId }],
      ['revoke-user-sessions', { userId }],
    ] as const) {
      await http()
        .post('/api/auth/admin/' + endpoint)
        .set('Origin', frontendOrigin)
        .set('Cookie', admin.cookie)
        .send(body)
        .expect(200);
    }

    const { body } = await http()
      .get('/api/admin/audit')
      .query({ actorId: admin.id, entityType: 'user' })
      .set('Cookie', admin.cookie)
      .expect(200);
    expect(
      body.data.map((entry: { entityId: string; action: string }) => [
        entry.entityId,
        entry.action,
      ]),
    ).toEqual([
      [userId, 'user.sessions_revoked'],
      [userId, 'user.unbanned'],
      [userId, 'user.banned'],
      [userId, 'user.role_changed'],
      [userId, 'user.created'],
    ]);
  });

  it('limits inactive categories to administration', async () => {
    const parent = await prisma.category.create({
      data: {
        name: 'Parent ' + runId,
        slug: 'parent-' + runId,
        isActive: false,
      },
    });
    const child = await prisma.category.create({
      data: {
        name: 'Child ' + runId,
        slug: 'child-' + runId,
        parentId: parent.id,
      },
    });

    await http()
      .get('/api/categories/' + parent.id)
      .expect(404);
    await http()
      .get('/api/categories/' + child.id)
      .expect(404);
    await http()
      .get('/api/categories')
      .query({ includeInactive: true })
      .expect(401);
    await http()
      .get('/api/categories')
      .query({ includeInactive: true })
      .set('Cookie', student.cookie)
      .expect(403);
    const { body } = await http()
      .get('/api/categories/' + parent.id)
      .set('Cookie', admin.cookie)
      .expect(200);
    expect(body.children[0].id).toBe(child.id);

    const teacher = await signUp('teacher');
    await prisma.user.update({
      where: { id: teacher.id },
      data: { role: 'teacher' },
    });
    const title = 'Catalog ' + runId;
    const courses = await prisma.course.createManyAndReturn({
      data: ['first', 'second'].map((label) => ({
        createdBy: teacher.id,
        title,
        slug: label + '-' + runId,
        description: 'Catalog fixture',
        price: 10,
        status: 'PUBLISHED' as const,
      })),
      select: { id: true },
    });
    const [first, second] = courses.sort((a, b) => a.id - b.id);
    await prisma.courseCategory.create({
      data: { courseId: first.id, categoryId: child.id },
    });

    const firstPage = await http()
      .get('/api/courses')
      .query({ search: title, sortBy: 'price_asc', limit: 1 })
      .expect(200);
    const secondPage = await http()
      .get('/api/courses')
      .query({ search: title, sortBy: 'price_asc', limit: 1, page: 2 })
      .expect(200);
    expect(firstPage.body.data[0].id).toBe(first.id);
    expect(firstPage.body.data[0].categories).toEqual([]);
    expect(secondPage.body.data[0].id).toBe(second.id);
    const publicDetail = await http()
      .get('/api/courses/' + first.id)
      .expect(200);
    expect(publicDetail.body.categories).toEqual([]);
    const ownerDetail = await http()
      .get('/api/courses/' + first.id)
      .set('Cookie', teacher.cookie)
      .expect(200);
    expect(ownerDetail.body.categories[0].category.id).toBe(child.id);
    await http()
      .get('/api/courses')
      .query({ subcategoryId: child.id })
      .expect(404);
  });

  it('validates partial updates and grants and revokes course access through payments', async () => {
    const course = await prisma.course.create({
      data: {
        createdBy: admin.id,
        title: 'Course ' + runId,
        slug: 'course-' + runId,
        description: 'Course description',
        price: '20.50',
        status: 'PUBLISHED',
        modules: {
          create: {
            title: 'Module',
            position: 1,
            lessons: {
              create: { title: 'Lesson', description: 'Notes', position: 1 },
            },
          },
        },
      },
      include: { modules: { include: { lessons: true } } },
    });
    const lessonId = course.modules[0].lessons[0].id;
    await http()
      .patch('/api/courses/' + course.id)
      .set('Cookie', admin.cookie)
      .send({ title: null })
      .expect(400);
    const update = await http()
      .patch('/api/lessons/' + lessonId)
      .set('Cookie', admin.cookie)
      .send({ description: null })
      .expect(200);
    expect(update.body.description).toBeNull();

    const order = await http()
      .post('/api/purchases')
      .set('Cookie', student.cookie)
      .send({ requestKey: runId, courseIds: [course.id] })
      .expect(201);
    const orderId = order.body.id as number;

    await expect(
      prisma.purchaseItem.create({
        data: { purchaseId: orderId, unitPrice: 10 },
      }),
    ).rejects.toThrow('purchase_items_product_type_check');
    await expect(
      prisma.purchaseItem.create({
        data: { purchaseId: orderId, courseId: course.id, unitPrice: -1 },
      }),
    ).rejects.toThrow('purchase_items_unit_price_nonnegative');
    await expect(
      prisma.$executeRaw`INSERT INTO "purchase_items" ("purchaseId", "courseId", "unitPrice")
        VALUES (${orderId}, ${course.id}, 'NaN'::numeric)`,
    ).rejects.toThrow('purchase_items_unit_price_finite');

    const lesson = '/api/lessons/' + lessonId;
    await http().get(lesson).set('Cookie', student.cookie).expect(403);
    const payment = await http()
      .post('/api/purchases/' + orderId + '/payments/confirm')
      .set('Cookie', admin.cookie)
      .send({ amount: 20.5, currency: 'PEN', transactionReference: runId })
      .expect(201);
    await http().get(lesson).set('Cookie', student.cookie).expect(200);
    await http()
      .patch('/api/payments/' + payment.body.id + '/refund')
      .set('Cookie', admin.cookie)
      .expect(200);
    await http().get(lesson).set('Cookie', student.cookie).expect(403);
  });
});
