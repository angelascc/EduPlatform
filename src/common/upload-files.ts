import {
  BadRequestException,
  PayloadTooLargeException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { TigrisStorage } from './tigris-storage';
import type { Request } from 'express';
import type { LessonResourceType } from '../generated/client';

type Format = {
  type: LessonResourceType;
  ext: string;
  matches: (bytes: Buffer) => boolean;
};
const signature =
  (hex: string, offset = 0) =>
  (b: Buffer) =>
    b.subarray(offset, offset + hex.length / 2).equals(Buffer.from(hex, 'hex'));
const zip = signature('504b0304');
const riff = signature('52494646');
const formats: Record<string, Format> = {
  'video/mp4': { type: 'VIDEO', ext: 'mp4', matches: signature('66747970', 4) },
  'video/webm': { type: 'VIDEO', ext: 'webm', matches: signature('1a45dfa3') },
  'image/jpeg': { type: 'IMAGE', ext: 'jpg', matches: signature('ffd8ff') },
  'image/png': {
    type: 'IMAGE',
    ext: 'png',
    matches: signature('89504e470d0a1a0a'),
  },
  'image/webp': {
    type: 'IMAGE',
    ext: 'webp',
    matches: (b) => riff(b) && signature('57454250', 8)(b),
  },
  'image/gif': {
    type: 'IMAGE',
    ext: 'gif',
    matches: (b) => ['GIF87a', 'GIF89a'].includes(b.toString('latin1', 0, 6)),
  },
  'application/msword': {
    type: 'DOCUMENT',
    ext: 'doc',
    matches: signature('d0cf11e0a1b11ae1'),
  },
  'application/pdf': {
    type: 'PDF',
    ext: 'pdf',
    matches: signature('255044462d'),
  },
  'audio/mpeg': {
    type: 'AUDIO',
    ext: 'mp3',
    matches: (b) =>
      signature('494433')(b) || (b[0] === 255 && (b[1] & 224) === 224),
  },
  'audio/wav': {
    type: 'AUDIO',
    ext: 'wav',
    matches: (b) => riff(b) && signature('57415645', 8)(b),
  },
  'audio/ogg': { type: 'AUDIO', ext: 'ogg', matches: signature('4f676753') },
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': {
    type: 'DOCUMENT',
    ext: 'docx',
    matches: zip,
  },
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': {
    type: 'DOCUMENT',
    ext: 'pptx',
    matches: zip,
  },
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': {
    type: 'DOCUMENT',
    ext: 'xlsx',
    matches: zip,
  },
  'application/zip': { type: 'OTHER', ext: 'zip', matches: zip },
};
const imageFormats = Object.entries(formats).filter(
  ([, format]) => format.type === 'IMAGE',
);

export function validFileName(file: string) {
  return (
    /^[a-f0-9-]{36}\.[a-z0-9]+$/.test(file) &&
    Object.values(formats).some((f) => file.endsWith('.' + f.ext))
  );
}

export async function writeUpload(
  request: Request,
  storage: Pick<TigrisStorage, 'put'>,
  prefix: string,
  mode: 'image' | 'video' | 'main' | 'resource' = 'resource',
) {
  const mime =
    request.headers['content-type']?.split(';', 1)[0].trim().toLowerCase() ??
    '';
  const declared = Object.hasOwn(formats, mime) ? formats[mime] : undefined;
  const candidates: [string, Format][] =
    mode === 'image' ? imageFormats : declared ? [[mime, declared]] : [];
  const type = candidates[0]?.[1].type;
  if (
    !type ||
    (mode === 'image' &&
      !mime.startsWith('image/') &&
      mime !== 'application/octet-stream') ||
    (mode === 'video' && type !== 'VIDEO') ||
    (mode === 'main' && type === 'OTHER')
  ) {
    throw new UnsupportedMediaTypeException(
      mode === 'image'
        ? 'Envía una imagen JPG, PNG, WebP o GIF'
        : 'Formato de archivo no admitido',
    );
  }
  const length = Number(request.headers['content-length']);
  if (!Number.isSafeInteger(length) || length < 12)
    throw new BadRequestException();
  const limit = type === 'VIDEO' ? 500 : type === 'IMAGE' ? 10 : 50;
  if (length > limit * 1024 * 1024) throw new PayloadTooLargeException();

  const body = validateUpload(request, length);
  try {
    const header = await body.next();
    if (header.done) throw new BadRequestException();
    const match = candidates.find(([, format]) => format.matches(header.value));
    if (!match) {
      throw new UnsupportedMediaTypeException(
        mode === 'image'
          ? 'El archivo recibido debe contener una imagen JPG, PNG, WebP o GIF válida'
          : 'El contenido no coincide con el formato indicado',
      );
    }
    const [contentType, format] = match;
    const name = randomUUID() + '.' + format.ext;
    const key = `${prefix}/${name}`;
    await storage.put(key, includeHeader(header.value, body), contentType);
    return { name, key, type };
  } finally {
    await body.return(undefined);
  }
}

async function* includeHeader(header: Buffer, body: AsyncIterable<Buffer>) {
  yield header;
  yield* body;
}

async function* validateUpload(request: Request, length: number) {
  let received = 0;
  const header = Buffer.alloc(12);
  const chunks = request.iterator({
    destroyOnReturn: false,
  }) as AsyncIterable<Buffer>;
  for await (const chunk of chunks) {
    const headerBytes =
      received < header.length ? chunk.copy(header, received) : 0;
    received += chunk.length;
    if (received > length) throw new PayloadTooLargeException();
    if (received < header.length) continue;
    if (headerBytes) yield header;
    if (headerBytes < chunk.length) yield chunk.subarray(headerBytes);
  }
  if (received !== length) throw new BadRequestException();
}
