import { createAccessControl } from 'better-auth/plugins/access';

import { defaultStatements, adminAc } from 'better-auth/plugins/admin/access';

const statement = {
  ...defaultStatements,
} as const;

export const ac = createAccessControl(statement);

export const userRole = ac.newRole({});
export const teacherRole = ac.newRole({});
export const adminRole = ac.newRole({
  ...adminAc.statements,
});