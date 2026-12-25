import type { UserRole } from "@/types";

export const ROLE_COOKIE_NAME = "wediawu_role";

export const KASIR_ALLOWED_PATHS = ["/loket", "/sewa"] as const;

export function normalizeRole(raw?: string | null): UserRole {
  if (raw === "admin" || raw === "super_admin") {
    return "admin";
  }
  return "kasir";
}

export function canAccessRoute(role: UserRole, pathname: string): boolean {
  if (role === "admin") return true;
  return KASIR_ALLOWED_PATHS.some(
    (allowed) => pathname === allowed || pathname.startsWith(`${allowed}/`)
  );
}

export function getDefaultHomeForRole(role: UserRole): string {
  return role === "admin" ? "/" : "/loket";
}

export function setRoleCookie(role: UserRole): void {
  if (typeof document === "undefined") return;
  document.cookie = `${ROLE_COOKIE_NAME}=${role}; path=/; max-age=604800; SameSite=Lax`;
}

export function clearRoleCookie(): void {
  if (typeof document === "undefined") return;
  document.cookie = `${ROLE_COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax`;
}
