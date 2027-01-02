import { Test } from '@nestjs/testing';
import { PrismaService } from '../../src/prisma/prisma.service';
import { TeacherDashboardService } from '../../src/teacher-dashboard/teacher-dashboard.service';
import { TeacherDashboardController } from '../../src/teacher-dashboard/teacher-dashboard.controller';
import { ROLES_KEY } from '../../src/auth/decorators/roles.decorator';

jest.mock('../../src/generated/client', () => ({ PrismaClient: class {} }));

async function setup(courses: object[], reviews: object[]) {
  const db = {
    course: {
      findUnique: jest.fn(),
      findMany: jest.fn().mockResolvedValue(courses),
    },
    user: { findMany: jest.fn().mockResolvedValue([{ id: 'a', name: 'Ana' }]) },
    certificate: { findMany: jest.fn(), count: jest.fn() },
    review: {
      findMany: jest.fn(),
      count: jest.fn(),
      groupBy: jest.fn().mockResolvedValue(reviews),
    },
    $transaction: (queries: Promise<unknown>[]) => Promise.all(queries),
  };
  const mod = await Test.createTestingModule({
    controllers: [TeacherDashboardController],
    providers: [
      TeacherDashboardService,
      { provide: PrismaService, useValue: db },
    ],
  }).compile();
  const data = await mod
    .get(TeacherDashboardController)
    .overview({ id: 'owner', role: 'teacher' });
  return { db, data, controller: mod.get(TeacherDashboardController) };
}

it('limits both queries to the signed-in teacher and supports an empty dashboard', async () => {
  const { db, data } = await setup([], []);
  expect(Reflect.getMetadata(ROLES_KEY, TeacherDashboardController)).toEqual([
    'teacher',
  ]);
  expect(db.course.findMany).toHaveBeenCalledWith(
    expect.objectContaining({ where: { createdBy: 'owner' } }),
  );
  expect(db.review.groupBy).toHaveBeenCalledWith(
    expect.objectContaining({ where: { course: { createdBy: 'owner' } } }),
  );
  expect(data).toEqual({
    published: 0,
    students: 0,
    certificates: 0,
    reviews: 0,
    averageRating: null,
    courses: [],
  });
});

it('deduplicates students across access types and courses, excluding the author, and weights all reviews equally', async () => {
  const course = {
    title: 'Course',
    _count: { certificates: 1 },
    purchaseItems: [
      { purchase: { userId: 'a' } },
      { purchase: { userId: 'owner' } },
    ],
    membershipPlans: [
      {
        membership: {
          purchaseItems: [
            { subscription: { userId: 'a' } },
            { subscription: { userId: 'b' } },
          ],
        },
      },
    ],
  };
  const { data } = await setup(
    [
      { ...course, id: 1, status: 'PUBLISHED' },
      { ...course, id: 2, status: 'ARCHIVED', membershipPlans: [] },
    ],
    [
      { courseId: 1, _count: { _all: 2 }, _sum: { rating: 10 } },
      { courseId: 2, _count: { _all: 1 }, _sum: { rating: 2 } },
    ],
  );
  expect(data).toMatchObject({
    published: 1,
    students: 2,
    certificates: 2,
    reviews: 3,
    averageRating: 4,
    courses: [
      { students: 2, averageRating: 5 },
      { students: 1, averageRating: 2 },
    ],
  });
  expect(JSON.stringify(data)).not.toContain('userId');
});

it('lists a learner once across owned courses and excludes the teacher', async () => {
  const course = {
    title: 'Python',
    status: 'PUBLISHED',
    _count: { certificates: 0 },
    purchaseItems: [
      { purchase: { userId: 'owner' } },
      { purchase: { userId: 'a' } },
    ],
    membershipPlans: [
      { membership: { purchaseItems: [{ subscription: { userId: 'a' } }] } },
    ],
  };
  const { db, controller } = await setup(
    [
      { ...course, id: 8 },
      { ...course, id: 4, title: 'Ruby' },
    ],
    [],
  );
  const result = await controller.students({ id: 'owner', role: 'teacher' });
  expect(db.course.findMany).toHaveBeenLastCalledWith(
    expect.objectContaining({ where: { createdBy: 'owner' } }),
  );
  expect(db.user.findMany).toHaveBeenCalledWith(
    expect.objectContaining({ where: { id: { in: ['a'] } } }),
  );
  expect(result).toEqual([
    {
      id: 'a',
      name: 'Ana',
      courses: [
        { id: 8, title: 'Python' },
        { id: 4, title: 'Ruby' },
      ],
    },
  ]);
});

it('limits the roster to a single course and checks ownership before reading accounts', async () => {
  const { db, controller } = await setup([], []);
  const teacher = { id: 't', role: 'teacher' };
  await expect(controller.courseStudents(teacher, 7)).rejects.toMatchObject({
    status: 404,
  });
  expect(db.course.findUnique).toHaveBeenCalledWith(
    expect.objectContaining({ where: { id: 7, createdBy: 't' } }),
  );
  await expect(
    controller.courseStudents({ id: 'u', role: 'user' }, 7),
  ).rejects.toMatchObject({ status: 403 });
  expect(db.user.findMany).not.toHaveBeenCalled();
  db.course.findUnique.mockResolvedValue({
    createdBy: 't',
    purchaseItems: [
      { purchase: { userId: 'a' } },
      { purchase: { userId: 't' } },
    ],
    membershipPlans: [
      {
        membership: {
          purchaseItems: [
            { subscription: { userId: 'a' } },
            { subscription: { userId: 'b' } },
          ],
        },
      },
    ],
  });
  await controller.courseStudents({ id: 'manager', role: 'admin' }, 7);
  expect(db.course.findUnique).toHaveBeenLastCalledWith(
    expect.objectContaining({ where: { id: 7 } }),
  );
  expect(db.user.findMany).toHaveBeenCalledWith(
    expect.objectContaining({ where: { id: { in: ['a', 'b'] } } }),
  );
});

it('scopes review rows and totals to the teacher across all course statuses', async () => {
  const { db, controller } = await setup([], []);
  db.review.findMany.mockResolvedValue([
    {
      id: 4,
      rating: 5,
      comment: 'Bien',
      createdAt: new Date(),
      course: { id: 7, title: 'Python', status: 'ARCHIVED' },
      user: { name: 'Ana', image: 'private' },
    },
  ]);
  db.review.count.mockResolvedValue(11);
  const result = await controller.reviews(
    { id: 'teacher-2', role: 'teacher' },
    { page: 2, limit: 10 },
  );
  const where = { course: { createdBy: 'teacher-2' } };
  expect(db.review.findMany).toHaveBeenCalledWith(
    expect.objectContaining({
      where,
      orderBy: { id: 'desc' },
      skip: 10,
      take: 10,
    }),
  );
  expect(db.review.count).toHaveBeenCalledWith({ where });
  expect(result.meta).toEqual({ page: 2, limit: 10, total: 11, totalPages: 2 });
  expect(result.data[0]).toMatchObject({
    id: 4,
    course: { id: 7, title: 'Python' },
    user: { name: 'Ana', image: null },
  });
});

it('limits issued certificates and their count to courses created by the signed-in teacher', async () => {
  const { db, controller } = await setup([], []);
  const record = {
    id: 7,
    certificateCode: 'example',
    issuedAt: new Date(),
    course: { id: 1, title: 'Python' },
    user: { name: 'Sara' },
  };
  db.certificate.findMany.mockResolvedValue([record]);
  db.certificate.count.mockResolvedValue(11);
  const result = await controller.certificates(
    { id: 'teacher-3', role: 'teacher' },
    { page: 2, limit: 10 },
  );
  const where = { course: { createdBy: 'teacher-3' } };
  expect(db.certificate.findMany).toHaveBeenCalledWith(
    expect.objectContaining({
      where,
      orderBy: { id: 'desc' },
      skip: 10,
      take: 10,
    }),
  );
  expect(db.certificate.count).toHaveBeenCalledWith({ where });
  expect(result).toEqual({
    data: [record],
    meta: { page: 2, limit: 10, total: 11, totalPages: 2 },
  });
});

it('scopes course certificates and totals by course and teacher ownership', async () => {
  const { db, controller } = await setup([], []);
  db.certificate.findMany.mockResolvedValue([]);
  db.certificate.count.mockResolvedValue(0);
  const query = { page: 1, limit: 10 };
  for (const role of ['teacher', 'admin'] as const) {
    await controller.courseCertificates({ id: 'owner', role }, 8, query);
    const where = {
      course: role === 'admin' ? { id: 8 } : { id: 8, createdBy: 'owner' },
    };
    expect(db.certificate.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ where }),
    );
    expect(db.certificate.count).toHaveBeenLastCalledWith({ where });
  }
  await expect(
    controller.courseCertificates({ id: 'student', role: 'user' }, 8, query),
  ).rejects.toMatchObject({ status: 403 });
  expect(db.certificate.findMany).toHaveBeenCalledTimes(2);
});
