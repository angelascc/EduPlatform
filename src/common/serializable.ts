import { ConflictException } from '@nestjs/common';
import { Prisma } from '../generated/client';
import type { PrismaService } from '../prisma/prisma.service';

export function hasPrismaCode(error: unknown, code: string) {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === code
  );
}

export async function serializable<T>(
  prisma: PrismaService,
  operation: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      return await prisma.$transaction(operation, {
        isolationLevel: 'Serializable',
      });
    } catch (error) {
      if (!hasPrismaCode(error, 'P2034')) throw error;
    }
  }
  throw new ConflictException(
    'La operación tuvo cambios concurrentes. Vuelve a intentarlo.',
  );
}
