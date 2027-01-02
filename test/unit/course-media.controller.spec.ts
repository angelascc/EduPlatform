import { Readable } from 'node:stream';
import { Test } from '@nestjs/testing';
import type { Request } from 'express';
import { TigrisStorage } from '../../src/common/tigris-storage';
import { PrismaService } from '../../src/prisma/prisma.service';
import {
  courseImageFilename,
  courseMediaUrl,
  withCourseImageUrl,
} from '../../src/courses/course-media';
import { CourseMediaController } from '../../src/courses/course-media.controller';
import { CoursesService } from '../../src/courses/courses.service';

jest.mock('../../src/generated/client', () => ({ PrismaClient: class {} }));

const filename = '26d3049a-2eeb-4193-9224-5e1dcab8bced.jpg';

describe('Course cover storage', () => {
  it('resolves a filename or a legacy URL for the same course', () => {
    const path = `/api/courses/1/media/image/${filename}`;
    expect(courseImageFilename(1, filename)).toBe(filename);
    expect(courseImageFilename(1, `https://old.example.com${path}`)).toBe(
      filename,
    );
    expect(courseImageFilename(2, `https://old.example.com${path}`)).toBeNull();
    expect(withCourseImageUrl({ id: 1, imageUrl: filename }).imageUrl).toBe(
      courseMediaUrl(1, 'image', filename),
    );
  });

  it.each([
    [
      'image',
      'imageUrl',
      filename,
      'image/png',
      '89504e470d0a1a0a0000000049454e44',
      'png',
    ],
    [
      'video',
      'videoUrl',
      filename.replace('.jpg', '.mp4'),
      'video/mp4',
      '00000014667479706d70343200000200',
      'mp4',
    ],
  ] as const)(
    'stores only the filename and returns a URL for %s',
    async (kind, field, previousFile, mime, hex, extension) => {
      const previous = `https://old.example.com/api/courses/1/media/${kind}/${previousFile}`;
      const update = jest.fn(
        async ({ data }: { data: Record<string, string> }) => ({
          id: 1,
          imageUrl: null,
          videoUrl: null,
          updatedAt: new Date(),
          ...data,
        }),
      );
      const remove = jest.fn().mockResolvedValue(undefined);
      const testing = await Test.createTestingModule({
        controllers: [CourseMediaController],
        providers: [
          { provide: PrismaService, useValue: { course: { update } } },
          {
            provide: CoursesService,
            useValue: {
              editableCourse: async () => ({
                imageUrl: null,
                videoUrl: null,
                [field]: previous,
              }),
            },
          },
          {
            provide: TigrisStorage,
            useValue: {
              async put(_key: string, stream: AsyncIterable<Buffer>) {
                await Readable.from(stream).toArray();
              },
              remove,
            },
          },
        ],
      }).compile();
      try {
        const bytes = Buffer.from(hex, 'hex');
        const request = Object.assign(Readable.from([bytes]), {
          headers: {
            'content-type': mime,
            'content-length': String(bytes.length),
          },
        }) as unknown as Request;
        const result = await testing
          .get(CourseMediaController)
          .upload(
            1,
            kind as Parameters<CourseMediaController['upload']>[1],
            { id: 'teacher', role: 'teacher' },
            request,
          );
        const stored = update.mock.calls[0][0].data[field];
        expect(stored).toMatch(
          new RegExp('^[a-f0-9-]{36}\\.' + extension + '$'),
        );
        expect(result[field]).toBe(courseMediaUrl(1, kind, stored));
        expect(remove).toHaveBeenCalledWith(`courses/1/${previousFile}`);
      } finally {
        await testing.close();
      }
    },
  );
});
