import type { TigrisStorage } from '../common/tigris-storage';
import { publicMediaUrl, storedMediaFilename } from '../common/media-url';

export function lessonFilePrefix(lessonId: number) {
  return `lessons/${lessonId}`;
}

export function lessonFilePath(lessonId: number, file: string) {
  const folder = /\.(mp4|webm)$/.test(file) ? 'videos' : 'files';
  return `/api/lessons/${lessonId}/${folder}/${file}`;
}

export function fileUrl(lessonId: number, file: string) {
  return publicMediaUrl(lessonFilePath(lessonId, file));
}

export function lessonFileName(lessonId: number, reference: string) {
  return storedMediaFilename(reference, (file) =>
    lessonFilePath(lessonId, file),
  );
}

export function withLessonFileUrl<T extends { lessonId: number; url: string }>(
  resource: T,
): T {
  const filename = lessonFileName(resource.lessonId, resource.url);
  return filename
    ? { ...resource, url: fileUrl(resource.lessonId, filename) }
    : resource;
}

export async function discardFile(
  storage: Pick<TigrisStorage, 'remove'>,
  lessonId: number,
  reference: string,
) {
  const name = lessonFileName(lessonId, reference);
  if (name)
    await storage
      .remove(`${lessonFilePrefix(lessonId)}/${name}`)
      .catch(() => undefined);
}
