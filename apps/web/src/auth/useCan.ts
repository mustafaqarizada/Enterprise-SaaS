import { useSession } from './AuthProvider';

/** True when the signed-in user holds the permission in the active organization. UI hint only: the API enforces it. */
export function useCan(permission: string): boolean {
  const { permissions } = useSession();
  return permissions.includes('*') || permissions.includes(permission);
}
