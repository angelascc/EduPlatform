import { Readable } from 'node:stream';
import {
  BadRequestException,
  PayloadTooLargeException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { put } from '@tigrisdata/storage';
import type { Request } from 'express';
import { writeUpload } from '../../src/common/upload-files';
import { TigrisStorage } from '../../src/common/tigris-storage';

jest.mock('@tigrisdata/storage', () => ({ put: jest.fn() }));

function upload(body: Buffer, length = body.length, mime = 'image/png') {
  return Object.assign(
    Readable.from([
      body.subarray(0, 4),
      body.subarray(4, 12),
      body.subarray(12),
    ]),
    {
      headers: {
        'content-type': mime,
        'content-length': String(length),
      },
    },
  ) as unknown as Request;
}

describe('Streaming uploads', () => {
  const png = Buffer.from('89504e470d0a1a0a0000000049454e44', 'hex');

  const storage = new TigrisStorage(
    new ConfigService({
      TIGRIS_STORAGE_BUCKET: 'test-bucket',
      TIGRIS_STORAGE_ACCESS_KEY_ID: 'test-key',
      TIGRIS_STORAGE_SECRET_ACCESS_KEY: 'test-secret',
    }),
  );
  const stored = new Map<string, Buffer>();

  beforeEach(() => {
    stored.clear();
    jest
      .mocked(put)
      .mockReset()
      .mockImplementation(async (key, body) => {
        try {
          if (!(body instanceof ReadableStream))
            throw new Error('Expected a stream');
          const bytes = Buffer.from(await new Response(body).arrayBuffer());
          stored.set(key, bytes);
          return {
            data: {
              path: key,
              size: bytes.length,
              url: '',
              etag: '',
              modified: new Date(),
              cacheControl: undefined,
              contentType: undefined,
              contentDisposition: undefined,
              metadata: undefined,
            },
          };
        } catch (error) {
          return { error: error as Error };
        }
      });
  });

  it.each(['image/jpeg', 'application/octet-stream'])(
    'stores the detected format for a course image sent as %s',
    async (mime) => {
      const file = await writeUpload(
        upload(png, png.length, mime),
        storage,
        'courses/1',
        'image',
      );

      expect(file.key).toMatch(/^courses\/1\/.+\.png$/);
      expect(stored.get(file.key)).toEqual(png);
      expect(put).toHaveBeenCalledWith(
        file.key,
        expect.any(ReadableStream),
        expect.objectContaining({ contentType: 'image/png' }),
      );
    },
  );

  it('rejects text sent as a course image before calling Tigris', async () => {
    const text = Buffer.from('This is not an image');

    await expect(
      writeUpload(
        upload(text, text.length, 'image/jpeg'),
        storage,
        'courses/1',
        'image',
      ),
    ).rejects.toThrow(UnsupportedMediaTypeException);
    expect(put).not.toHaveBeenCalled();
  });

  it('validates a split signature and passes the original bytes to the SDK', async () => {
    const file = await writeUpload(
      upload(png),
      storage,
      'avatars/user',
      'image',
    );

    expect(file).toMatchObject({
      type: 'IMAGE',
      key: `avatars/user/${file.name}`,
    });
    expect(stored.get(file.key)).toEqual(png);
    expect(put).toHaveBeenCalledWith(
      file.key,
      expect.any(ReadableStream),
      expect.objectContaining({
        access: 'private',
        contentType: 'image/png',
        multipart: true,
        config: expect.objectContaining({ bucket: 'test-bucket' }),
      }),
    );
  });

  it.each([
    [Buffer.alloc(png.length), png.length, UnsupportedMediaTypeException],
    [png, png.length + 1, BadRequestException],
    [png, png.length - 1, PayloadTooLargeException],
  ])(
    'leaves no file when upload validation fails',
    async (body, length, error) => {
      await expect(
        writeUpload(upload(body, length), storage, 'avatars/user', 'image'),
      ).rejects.toThrow(error);
      expect(stored.size).toBe(0);
    },
  );
});
