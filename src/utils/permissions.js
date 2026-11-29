import { ROLE_PERMISSIONS } from "../constants/rolePermissions";

/**
 * Normalize legacy role labels before evaluating permissions.
 * Older APS profiles may store "manager" (or a display-style variant)
 * while the canonical role key is "branch_manager".
 * Unknown roles remain unknown and therefore fail closed.
 */
export const normalizeRole = (role) => {
  const normalized = typeof role === "string"
    ? role.trim().toLowerCase().replace(/[\s-]+/g, "_")
    : "";

  if (normalized === "manager" || normalized === "branch_manager") {
    return "branch_manager";
  }

  return normalized;
};

export const hasPermission = (user, permission) => {
  if (!user) return false;

  const role = normalizeRole(user.role);
  if (role === "owner") return true;

  const permissions = ROLE_PERMISSIONS[role] || [];
  return permissions.includes("*") || permissions.includes(permission);
};

export const hasAnyPermission = (user, permissions = []) => {
  if (!user) return false;

  const role = normalizeRole(user.role);
  if (role === "owner") return true;

  const rolePermissions = ROLE_PERMISSIONS[role] || [];
  return rolePermissions.includes("*") || permissions.some(
    (permission) => rolePermissions.includes(permission)
  );
};

export const hasBranchAccess = (user, branchId) => {
  if (!user) return false;

  if (normalizeRole(user.role) === "owner") return true;

  return Boolean(
    user.branchIds?.includes(branchId) || user.branchId === branchId
  );
};
