import { avatarUrl } from '../../src/users/avatar-files';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AuditService } from '../../src/audit/audit.service';
import { AccessService } from '../../src/common/services/access.service';
import { PrismaService } from '../../src/prisma/prisma.service';
import { ProgressService } from '../../src/progress/progress.service';
import { ReviewsService } from '../../src/reviews/reviews.service';

// The test supplies an in-memory transaction instead of a generated Prisma client.
jest.mock('../../src/generated/client', () => ({
  PrismaClient: class {},
  Prisma: { PrismaClientKnownRequestError: class extends Error {} },
}));

describe('Course reviews', () => {
  async function setup(total: number, completed: number, access = true) {
    const tx = {
      course: {
        findFirst: jest.fn().mockResolvedValue({ createdBy: 'author' }),
      },
      lesson: { count: jest.fn().mockResolvedValue(total) },
      lessonProgress: { count: jest.fn().mockResolvedValue(completed) },
      review: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        aggregate: jest
          .fn()
          .mockResolvedValue({ _count: { _all: 2 }, _avg: { rating: 4 } }),
        findUnique: jest.fn().mockResolvedValue(null),
        upsert: jest.fn().mockResolvedValue({ id: 3, rating: 5 }),
      },
    };
    const module = await Test.createTestingModule({
      providers: [
        ReviewsService,
        ProgressService,
        {
          provide: PrismaService,
          useValue: {
            review: tx.review,
            $transaction: (run: (db: typeof tx) => unknown) => run(tx),
          },
        },
        {
          provide: AccessService,
          useValue: { hasCourseAccess: jest.fn().mockResolvedValue(access) },
        },
        { provide: AuditService, useValue: { record: jest.fn() } },
      ],
    }).compile();
    return { service: module.get(ReviewsService), tx };
  }

  it('shows only review-specific avatar URLs and resolves the author of a published review', async () => {
    const { service, tx } = await setup(1, 1);
    const file = '84c6d61f-9f58-4000-82c8-661181e3ade6.jpg';
    const image = avatarUrl(file);
    tx.review.findMany.mockResolvedValue([
      { id: 8, user: { name: 'Ana', image } },
      { id: 9, user: { name: 'Luis', image: null } },
    ]);
    const list = await service.list(1, { page: 1, limit: 5 });
    expect(list.data[0].user.image).toMatch(/\/api\/reviews\/8\/avatar$/);
    expect(list.data[1].user.image).toBeNull();
    tx.review.findFirst.mockResolvedValue({
      userId: 'student',
      user: { image },
    });
    await expect(service.avatar(8)).resolves.toBe(`avatars/c3R1ZGVudA/${file}`);
    expect(tx.review.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 8, course: { status: 'PUBLISHED' } },
      }),
    );
    tx.review.findFirst.mockResolvedValue(null);
    await expect(service.avatar(8)).rejects.toThrow(NotFoundException);
  });

  it.each([
    [0, 0],
    [2, 1],
    [201, 200],
  ])(
    'blocks incomplete courses (%i total, %i completed)',
    async (total, completed) => {
      const { service, tx } = await setup(total, completed);
      await expect(service.mine('student', 1)).resolves.toEqual({
        completed: false,
        review: null,
      });
      await expect(service.save('student', 1, 5)).rejects.toThrow(
        ConflictException,
      );
      expect(tx.review.upsert).not.toHaveBeenCalled();
    },
  );

  it('uses the current student and course to create or update one review', async () => {
    const { service, tx } = await setup(2, 2);
    await expect(service.mine('student', 1)).resolves.toEqual({
      completed: true,
      review: null,
    });
    await service.save('student', 1, 5, 'Great');
    expect(tx.lessonProgress.count).toHaveBeenCalledWith({
      where: {
        userId: 'student',
        completed: true,
        lesson: { module: { courseId: 1 } },
      },
    });
    expect(tx.review.upsert).toHaveBeenCalledWith({
      where: { userId_courseId: { userId: 'student', courseId: 1 } },
      create: { userId: 'student', courseId: 1, rating: 5, comment: 'Great' },
      update: { rating: 5, comment: 'Great' },
    });
    tx.review.findUnique.mockResolvedValue({ rating: 5, comment: 'Great' });
    await expect(service.mine('student', 1)).resolves.toEqual({
      completed: true,
      review: {
        rating: 5,
        comment: 'Great',
      },
    });
  });

  it('rejects the author and students without access', async () => {
    const author = await setup(2, 2);
    await expect(author.service.save('author', 1, 5)).rejects.toThrow(
      ForbiddenException,
    );
    const expired = await setup(2, 2, false);
    await expect(expired.service.save('student', 1, 5)).rejects.toThrow(
      ForbiddenException,
    );
  });
});
