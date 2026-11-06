import { AppUser, ERPModule, PermissionAction, DEFAULT_ROLE_PERMISSIONS, RolePermissions } from '../types/auth';

export function canUserPerform(
  user: AppUser | null | undefined,
  module: ERPModule,
  action: PermissionAction,
  customRolePermissions?: Record<string, RolePermissions>
): boolean {
  if (!user) return false;

  // Deactivated or pending users have no active permissions
  if (user.status !== 'active') return false;

  // Super Admin has unrestricted permissions (except immutable payment deletes)
  if (user.role === 'super_admin') {
    if (module === 'payments' && action === 'delete') return false; // Strict ledger immutability
    return true;
  }

  // Check custom configured permissions from settings, else default matrix
  const permissionsMatrix = customRolePermissions?.[user.role] || DEFAULT_ROLE_PERMISSIONS[user.role];
  if (!permissionsMatrix) return false;

  const modulePerms = permissionsMatrix[module];
  if (!modulePerms) return false;

  return Boolean(modulePerms[action]);
}

export function canAccessModule(
  user: AppUser | null | undefined,
  module: ERPModule,
  customRolePermissions?: Record<string, RolePermissions>
): boolean {
  return canUserPerform(user, module, 'view', customRolePermissions);
}
