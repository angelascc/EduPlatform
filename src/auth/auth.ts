import 'dotenv/config';
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/client';
import { admin as adminPlugin } from 'better-auth/plugins';
import { ac, userRole, adminRole, teacherRole } from './permissions';
import { auditAdminActions } from './admin-audit';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

export function closeAuthDatabase() {
  return prisma.$disconnect();
}

export const frontendOrigin =
  process.env.FRONTEND_URL || 'http://localhost:3001';

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: 'postgresql',
  }),
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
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
});