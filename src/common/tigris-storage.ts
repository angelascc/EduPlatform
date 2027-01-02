import { Readable } from 'node:stream';
import type { ReadableStream as NodeWebStream } from 'node:stream/web';
import {
  BadGatewayException,
  Global,
  HttpException,
  HttpStatus,
  Injectable,
  Module,
  NotFoundException,
  StreamableFile,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { get, head, put, remove } from '@tigrisdata/storage';
import type { Request, Response } from 'express';

type StorageError = Error & { $metadata?: { httpStatusCode?: number } };
type ByteRange = { start: number; end?: number };
const inlineMediaType =
  /^(image\/(jpeg|png|gif|webp)|application\/pdf|audio\/[\w.+-]+|video\/[\w.+-]+)(;|$)/i;

function errorStatus(error: StorageError) {
  const cause = error.cause as StorageError | undefined;
  return error.$metadata?.httpStatusCode ?? cause?.$metadata?.httpStatusCode;
}

@Injectable()
export class TigrisStorage {
  private readonly config;

  constructor(config: ConfigService) {
    this.config = {
      bucket: config.getOrThrow<string>('TIGRIS_STORAGE_BUCKET'),
      accessKeyId: config.getOrThrow<string>('TIGRIS_STORAGE_ACCESS_KEY_ID'),
      secretAccessKey: config.getOrThrow<string>(
        'TIGRIS_STORAGE_SECRET_ACCESS_KEY',
      ),
      endpoint: 'https://t3.storage.dev',
    };
  }

  async put(key: string, body: AsyncIterable<Buffer>, contentType: string) {
    const stream = Readable.from(body, { objectMode: false });
    // Node and DOM typings describe the same Web Streams API at runtime.
    const webStream = Readable.toWeb(
      stream,
    ) as unknown as ReadableStream<Uint8Array>;
    try {
      const { error } = await put(key, webStream, {
        config: this.config,
        access: 'private',
        contentType,
        multipart: true,
      });
      if (error instanceof HttpException) throw error;
      if (error)
        throw new BadGatewayException(
          'No se pudo guardar el archivo en Tigris',
          { cause: error },
        );
    } finally {
      stream.destroy();
    }
  }

  async remove(key: string) {
    const { error } = await remove(key, { config: this.config });
    if (error && errorStatus(error) !== 404) {
      throw new BadGatewayException(
        'No se pudo eliminar el archivo en Tigris',
        { cause: error },
      );
    }
  }

  async serve(
    key: string,
    request: Request,
    response: Response,
    disposition: 'inline' | 'attachment' = 'inline',
    cacheControl = 'private, no-store',
  ) {
    const range = await this.readRange(key, request);
    const result = await get(key, 'stream', {
      config: this.config,
      includeMetadata: true,
      range,
    });
    if (result.error) {
      if (errorStatus(result.error) === 416) {
        const { size } = await this.stat(key);
        response.setHeader('Content-Range', `bytes */${size}`);
        throw new HttpException(
          'Rango no disponible',
          HttpStatus.REQUESTED_RANGE_NOT_SATISFIABLE,
        );
      }
      this.throwReadError(result.error);
    }

    const { body, metadata } = result.data;
    if (response.destroyed) {
      await body.cancel().catch(() => undefined);
      return;
    }
    const { etag, modified, contentRange, contentType, size } = metadata;
    response.set({
      'Accept-Ranges': 'bytes',
      'Cache-Control': cacheControl,
      'Last-Modified': modified.toUTCString(),
      'X-Content-Type-Options': 'nosniff',
    });
    if (etag) response.setHeader('ETag', etag);

    const ifNoneMatch = request.headers['if-none-match'];
    if (
      etag &&
      (ifNoneMatch?.trim() === '*' ||
        ifNoneMatch
          ?.split(',')
          .some((value) => value.trim().replace(/^W\//, '') === etag))
    ) {
      await body.cancel().catch(() => undefined);
      response.status(HttpStatus.NOT_MODIFIED);
      return;
    }
    if (contentRange) {
      response.status(HttpStatus.PARTIAL_CONTENT);
      response.setHeader('Content-Range', contentRange);
    }
    const stream = Readable.fromWeb(
      body as unknown as NodeWebStream<Uint8Array>,
    );
    response.once('close', () => stream.destroy());
    const filename = key.split('/').pop();
    const safeDisposition = inlineMediaType.test(contentType)
      ? disposition
      : 'attachment';
    return new StreamableFile(stream, {
      type: contentType || 'application/octet-stream',
      length: size,
      disposition: `${safeDisposition}; filename="${filename}"`,
    });
  }

  private async readRange(
    key: string,
    request: Request,
  ): Promise<ByteRange | undefined> {
    const range = /^bytes=(\d*)-(\d*)$/.exec(
      request.headers.range?.trim() ?? '',
    );
    if (!range || (!range[1] && !range[2])) return;
    const start = range[1] ? Number(range[1]) : undefined;
    const end = range[2] ? Number(range[2]) : undefined;
    if (start !== undefined && !Number.isSafeInteger(start)) return;
    if (end !== undefined && !Number.isSafeInteger(end)) return;
    if (start !== undefined && end !== undefined && end < start) return;

    const ifRange = request.headers['if-range'];
    if (start === undefined || ifRange) {
      const file = await this.stat(key);
      if (
        ifRange &&
        ifRange !== file.etag &&
        ifRange !== file.modified.toUTCString()
      )
        return;
      if (start === undefined)
        return { start: end ? Math.max(0, file.size - end) : file.size };
    }
    return { start, end };
  }

  private async stat(key: string) {
    const result = await head(key, { config: this.config });
    if (result.error) this.throwReadError(result.error);
    if (!result.data) throw new NotFoundException('Archivo no encontrado');
    return result.data;
  }

  private throwReadError(error: StorageError): never {
    if (errorStatus(error) === 404)
      throw new NotFoundException('Archivo no encontrado');
    throw new BadGatewayException('No se pudo leer el archivo en Tigris', {
      cause: error,
    });
  }
}

@Global()
@Module({ providers: [TigrisStorage], exports: [TigrisStorage] })
export class TigrisStorageModule {}
