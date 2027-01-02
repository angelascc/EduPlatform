import { ROLES_KEY } from '../../src/auth/decorators/roles.decorator';
import { PrismaService } from '../../src/prisma/prisma.service';
import { NotificationsController } from '../../src/notifications/notifications.controller';
import { NotificationsService } from '../../src/notifications/notifications.service';

jest.mock('../../src/generated/client', () => ({ PrismaClient: class {} }));

it('scopes the teacher list and count to authored announcements only', async () => {
  const notification = {
    findMany: jest.fn().mockResolvedValue([]),
    count: jest.fn().mockResolvedValue(0),
  };
  const service = new NotificationsService({
    notification,
    $transaction: (queries: Promise<unknown>[]) => Promise.all(queries),
  } as unknown as PrismaService);
  const controller = new NotificationsController(service);
  expect(Reflect.getMetadata(ROLES_KEY, controller.authored)).toEqual([
    'teacher',
  ]);
  await controller.authored(
    { id: 'teacher-1', role: 'teacher' },
    { page: 2, limit: 10 },
  );
  const where = { authorId: 'teacher-1', type: 'notification.created' };
  expect(notification.findMany).toHaveBeenCalledWith(
    expect.objectContaining({
      where,
      skip: 10,
      take: 10,
      orderBy: { id: 'desc' },
    }),
  );
  expect(notification.count).toHaveBeenCalledWith({ where });
});
