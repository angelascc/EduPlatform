export function getUserRoles(role?: string | string[] | null): string[] {
  return (Array.isArray(role) ? role : (role ?? '').split(','))
    .map((value) => value.trim())
    .filter(Boolean);
}

export function getEffectiveRole(role?: string | string[] | null): string {
  const roles = getUserRoles(role);
  return (
    ['admin', 'teacher'].find((value) => roles.includes(value)) ??
    roles[0] ??
    'user'
  );
}
