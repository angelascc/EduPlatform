import { validFileName } from './upload-files';

/** Builds an absolute URL for a media API route using the configured backend origin. */
export function publicMediaUrl(path: string) {
  const origin =
    process.env.API_PUBLIC_URL ||
    process.env.BETTER_AUTH_URL ||
    'http://localhost:3000';
  return new URL(path, origin).href;
}

/**
 * Returns a valid filename from a stored reference. For legacy URLs, the
 * pathname must match the expected route returned by filePath.
 */
export function storedMediaFilename(
  reference: string | null | undefined,
  filePath: (filename: string) => string,
) {
  const filename = reference?.split('/').pop();
  if (!filename || !validFileName(filename)) return null;
  if (reference === filename) return filename;

  const path = /^https?:\/\/[^/?#]+(\/[^?#]*)$/i.exec(reference ?? '')?.[1];
  return path === filePath(filename) ? filename : null;
}
