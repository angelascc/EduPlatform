import 'dotenv/config';
import { createHash } from 'node:crypto';
import { Logger } from '@nestjs/common';
import { MailError, type Mailer } from '@nestjs/mail';
import { betterAuth, type BetterAuthOptions } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/client';
import { admin as adminPlugin, customSession } from 'better-auth/plugins';
import { avatarImageUrl } from '../users/avatar-files';
import { ac, userRole, adminRole, teacherRole } from './permissions';
import { auditAdminActions } from './admin-audit';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });
const logger = new Logger('Auth');

export function closeAuthDatabase() {
  return prisma.$disconnect();
}

export const frontendOrigin =
  process.env.FRONTEND_URL || 'http://localhost:3001';

export function createAuth(mailer?: Pick<Mailer, 'send'>) {
  const options = {
    database: prismaAdapter(prisma, {
      provider: 'postgresql',
    }),
    user: {
      additionalFields: {
        maidenName: { type: 'string', required: false, input: false },
        lastName: { type: 'string', required: false, input: false },
      },
    },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: false,
      sendResetPassword:
        mailer &&
        (async ({ user, url }) => {
          // Keep provider latency and failures out of the account lookup response.
          void mailer
            .send({
              to: user.email,
              subject: 'Restablece tu contraseña',
              text: `Abre este enlace para elegir una nueva contraseña.\n\n${url}\n\nSi no solicitaste este correo, puedes ignorarlo.`,
              idempotencyKey: createHash('sha256').update(url).digest('hex'),
            })
            .catch((error: unknown) => {
              const status =
                error instanceof MailError ? error.code : undefined;
              logger.error(
                status
                  ? `Resend (${status}) no pudo enviar el correo de restablecimiento`
                  : 'No se pudo enviar el correo de restablecimiento',
              );
            });
        }),
    },
    plugins: [
      adminPlugin({
        ac,
        roles: {
          user: userRole,
          admin: adminRole,
          teacher: teacherRole,
        },
        defaultRole: 'user',
        adminRoles: ['admin'],
      }),
    ],
    hooks: { after: auditAdminActions(prisma) },
    trustedOrigins: [frontendOrigin],
  } satisfies BetterAuthOptions;

  return betterAuth({
    ...options,
    plugins: [
      ...options.plugins,
      customSession(
        async ({ user, session }) => ({
          session,
          user: { ...user, image: avatarImageUrl(user.image) },
        }),
        options,
      ),
    ],
  });
}
