import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { TeacherDashboardService } from './teacher-dashboard.service';
import { TeacherDashboardController } from './teacher-dashboard.controller';
import { ROLES_KEY } from '../auth/decorators/roles.decorator';

jest.mock('../generated/client', () => ({ PrismaClient: class {} }));

async function setup(courses: object[], reviews: object[]) {
  const db = {
    course: { findMany: jest.fn().mockResolvedValue(courses) },
    review: { groupBy: jest.fn().mockResolvedValue(reviews) },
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
  return { db, data };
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
