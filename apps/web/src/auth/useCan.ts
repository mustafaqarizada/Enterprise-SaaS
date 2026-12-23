import { useSession } from './AuthProvider';

/** Pure check used by useCan and by navigation filtering. */
export function hasPermission(permissions: readonly string[], permission: string): boolean {
  if (permissions.includes('*') || permissions.includes(permission)) return true;
  // Mirrors the API: "x:write" also lets you read x.
  return permission.endsWith(':read') && permissions.includes(`${permission.slice(0, -5)}:write`);
}

/** True when the signed-in user holds the permission in the active organization. UI hint only: the API enforces it. */
export function useCan(permission: string): boolean {
  const { permissions } = useSession();
  return hasPermission(permissions, permission);
}
