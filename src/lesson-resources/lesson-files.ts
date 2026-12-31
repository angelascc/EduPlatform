import { unlink } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Request } from 'express';
import { writeUpload, validFileName } from '../common/upload-files';
export { validFileName };

export const fileRoot = resolve(
  process.env.LESSON_VIDEO_DIR || 'uploads/lessons',
);
export function fileUrl(lessonId: number, file: string) {
  const origin =
    process.env.API_PUBLIC_URL ||
    process.env.BETTER_AUTH_URL ||
    'http://localhost:3000';
  const folder = /\.(mp4|webm)$/.test(file) ? 'videos' : 'files';
  return new URL('/api/lessons/' + lessonId + '/' + folder + '/' + file, origin)
    .href;
}

export async function storeFile(
  request: Request,
  lessonId: number,
  mode: 'video' | 'main' | 'resource' = 'resource',
) {
  const file = await writeUpload(
    request,
    resolve(fileRoot, String(lessonId)),
    mode,
  );
  return { url: fileUrl(lessonId, file.name), type: file.type };
}

export async function discardFile(lessonId: number, url: string) {
  const name = url.split('/').pop();
  if (name && validFileName(name) && url === fileUrl(lessonId, name))
    await unlink(resolve(fileRoot, String(lessonId), name)).catch(
      () => undefined,
    );
}
