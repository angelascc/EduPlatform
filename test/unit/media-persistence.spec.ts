import { Readable } from 'node:stream';
import { Test } from '@nestjs/testing';
import type { Request } from 'express';
import { LessonResourcesService } from '../../src/lesson-resources/lesson-resources.service';
import {
  fileUrl,
  withLessonFileUrl,
} from '../../src/lesson-resources/lesson-files';
import { PrismaService } from '../../src/prisma/prisma.service';
import { avatarImageUrl, avatarUrl } from '../../src/users/avatar-files';
import { ProfileController } from '../../src/users/profile.controller';
import { AccessService } from '../../src/common/services/access.service';
import { TigrisStorage } from '../../src/common/tigris-storage';

jest.mock('../../src/generated/client', () => ({ PrismaClient: class {} }));

function imageRequest() {
  const bytes = Buffer.from('89504e470d0a1a0a0000000049454e44', 'hex');
  return Object.assign(Readable.from([bytes]), {
    headers: {
      'content-type': 'image/png',
      'content-length': String(bytes.length),
    },
  }) as unknown as Request;
}

describe('Tigris reference persistence', () => {
  const actor = { id: 'teacher', role: 'teacher' };
  const oldName = '26d3049a-2eeb-4193-9224-5e1dcab8bced.jpg';
  const updateAvatar = jest.fn();
  const createResource = jest.fn(
    ({ data }: { data: { lessonId: number; url: string } }) =>
      Promise.resolve({ id: 1, ...data }),
  );
  const findResource = jest.fn();
  const remove = jest.fn().mockResolvedValue(undefined);

  async function setup() {
    findResource.mockReset().mockResolvedValue(null);
    return Test.createTestingModule({
      controllers: [ProfileController],
      providers: [
        LessonResourcesService,
        {
          provide: AccessService,
          useValue: { hasCourseAccess: async () => true },
        },
        {
          provide: PrismaService,
          useValue: {
            user: {
              findUniqueOrThrow: async () => ({ image: avatarUrl(oldName) }),
              update: updateAvatar,
            },
            lesson: {
              findUnique: async () => ({
                title: 'Lesson',
                module: { courseId: 1, course: { createdBy: actor.id } },
              }),
            },
            lessonResource: {
              create: createResource,
              findFirst: findResource,
            },
          },
        },
        {
          provide: TigrisStorage,
          useValue: {
            put: (_key: string, chunks: AsyncIterable<Buffer>) =>
              Readable.from(chunks).toArray(),
            remove,
          },
        },
      ],
    }).compile();
  }

  it('stores an avatar filename and reconstructs its URL for the account', async () => {
    const module = await setup();
    try {
      const result = await module
        .get(ProfileController)
        .upload(actor, imageRequest());
      const filename = updateAvatar.mock.calls[0][0].data.image as string;
      expect(filename).toMatch(/^[a-f0-9-]{36}\.png$/);
      expect(result.image).toBe(avatarUrl(filename));
      expect(avatarImageUrl(filename)).toBe(result.image);
    } finally {
      await module.close();
    }
  });

  it('can read old lesson references from another API origin without rewriting them', async () => {
    const module = await setup();
    try {
      const path = `/api/lessons/2/files/${oldName}`;
      const existing = { id: 1, url: `https://old.example.com${path}` };
      findResource.mockResolvedValue(existing);
      const service = module.get(LessonResourcesService);

      await expect(service.checkFile(2, oldName, actor)).resolves.toEqual(
        existing,
      );
      expect(findResource).toHaveBeenCalledWith({
        where: {
          lessonId: 2,
          OR: [{ url: oldName }, { url: { endsWith: path } }],
        },
      });
    } finally {
      await module.close();
    }
  });

  it('stores filenames for both a primary lesson file and an additional resource', async () => {
    const module = await setup();
    try {
      const service = module.get(LessonResourcesService);
      const primary = await service.uploadFile(2, imageRequest(), actor);
      const resource = await service.create(
        2,
        { name: 'Image' },
        actor,
        imageRequest(),
      );
      const files = createResource.mock.calls.map(([{ data }]) => data.url);
      expect(files).toHaveLength(2);
      for (const filename of files)
        expect(filename).toMatch(/^[a-f0-9-]{36}\.png$/);
      expect([primary.url, resource.url]).toEqual(
        files.map((name) => fileUrl(2, name)),
      );
      expect(withLessonFileUrl({ lessonId: 2, url: files[0] }).url).toBe(
        primary.url,
      );
    } finally {
      await module.close();
    }
  });
});
