export type AccountRole = "admin" | "editor" | "reader";

export function isStaffRole(role: AccountRole): role is "admin" | "editor" {
  return role === "admin" || role === "editor";
}

export function safeNextPath(value: string | null | undefined): string | null {
  if (!value) return null;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return null;
  if (value.includes("\\") || value.includes("://") || /[\u0000-\u001f]/.test(value)) return null;
  if (value.startsWith("/admin") || value.startsWith("/api") || value.startsWith("/login")) return null;
  return value;
}

export function destinationAfterLogin(role: AccountRole, nextPath?: string | null): string {
  if (isStaffRole(role)) return "/admin";
  return safeNextPath(nextPath) ?? "/";
}
