/**
 * Role-based permission utilities for the admin portal.
 */

export type AdminRole = "super_admin" | "admin" | "moderator" | "user";

const ROLE_LEVEL: Record<string, number> = {
  super_admin: 3,
  admin: 2,
  moderator: 1,
  user: 0,
};

export const ADMIN_ROLES: AdminRole[] = ["super_admin", "admin", "moderator"];

export function isAdmin(role: string | undefined): boolean {
  return ADMIN_ROLES.includes(role as AdminRole);
}

export function hasPermission(userRole: string | undefined, minimumRole: AdminRole): boolean {
  return (ROLE_LEVEL[userRole || "user"] || 0) >= (ROLE_LEVEL[minimumRole] || 0);
}

export function getRoleBadgeColor(role: string | undefined): string {
  switch (role) {
    case "super_admin": return "bg-amber-500/20 text-amber-400 border-amber-500/30";
    case "admin": return "bg-blue-500/20 text-blue-400 border-blue-500/30";
    case "moderator": return "bg-emerald-500/20 text-emerald-400 border-emerald-500/30";
    default: return "bg-slate-500/20 text-slate-400 border-slate-500/30";
  }
}

export function getRoleLabel(role: string | undefined): string {
  switch (role) {
    case "super_admin": return "Super Admin";
    case "admin": return "Admin";
    case "moderator": return "Moderator";
    default: return "User";
  }
}
