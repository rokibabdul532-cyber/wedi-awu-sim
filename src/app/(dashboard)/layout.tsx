"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertTriangle,
  Globe,
  Landmark,
  LayoutGrid,
  LifeBuoy,
  LogOut,
  Menu,
  RefreshCw,
  Settings,
  ShieldCheck,
  Ticket,
  UserCheck,
  Users,
  Wallet,
  Waves,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/context/app-context";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { canAccessRoute, getDefaultHomeForRole } from "@/lib/rbac";
import { ROLE_LABELS, type UserRole } from "@/types";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  allowedRoles: UserRole[];
}

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Dashboard", icon: LayoutGrid, allowedRoles: ["admin"] },
  {
    href: "/loket",
    label: "Loket Penitipan",
    icon: Ticket,
    allowedRoles: ["admin", "kasir"],
  },
  {
    href: "/sewa",
    label: "Penyewaan Jasa",
    icon: LifeBuoy,
    allowedRoles: ["admin", "kasir"],
  },
  {
    href: "/keuangan",
    label: "Keuangan (Kas)",
    icon: Wallet,
    allowedRoles: ["admin"],
  },
  {
    href: "/karyawan",
    label: "Karyawan & Gaji",
    icon: Users,
    allowedRoles: ["admin"],
  },
  {
    href: "/desa",
    label: "Pemasukan Desa",
    icon: Landmark,
    allowedRoles: ["admin"],
  },
  {
    href: "/pengaturan",
    label: "Pengaturan",
    icon: Settings,
    allowedRoles: ["admin"],
  },
];

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    currentUser,
    authReady,
    supabaseConnected,
    dataLoading,
    dbError,
    clearDbError,
    refreshData,
    rentals,
    logout,
  } = useApp();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const lastDeniedRef = useRef<string>("");

  const overdueCount = rentals.filter((r) => r.status === "overdue").length;

  const isAuthorized = currentUser
    ? canAccessRoute(currentUser.role, pathname)
    : false;

  const visibleNavItems = useMemo(() => {
    if (!currentUser) return [];
    return NAV_ITEMS.filter((item) =>
      item.allowedRoles.includes(currentUser.role)
    );
  }, [currentUser]);

  // Proteksi autentikasi & hak akses rute sisi klien
  useEffect(() => {
    if (!authReady) return;
    if (!currentUser) {
      router.replace("/login");
      return;
    }

    if (!canAccessRoute(currentUser.role, pathname)) {
      if (lastDeniedRef.current !== pathname) {
        lastDeniedRef.current = pathname;
        toast.error("Anda tidak memiliki akses ke halaman ini");
      }
      router.replace("/loket");
      return;
    }

    lastDeniedRef.current = "";

    // Tangkap parameter ?denied=1 dari redirect middleware
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("denied") === "1") {
        toast.error("Anda tidak memiliki akses ke halaman ini");
        router.replace(pathname);
      }
    }
  }, [authReady, currentUser, pathname, router]);

  async function handleLogout() {
    await logout();
    setDrawerOpen(false);
    router.replace("/login");
  }

  if (!authReady || !currentUser || !isAuthorized) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F8FAFC] gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-[#E7F2FF] text-[#006398] animate-pulse">
          <Waves className="h-6 w-6" />
        </div>
        <p className="text-sm font-medium text-[#475569]">
          Memeriksa hak akses Sistem Informasi Pantai Wedi Awu...
        </p>
      </div>
    );
  }

  const homeHref = getDefaultHomeForRole(currentUser.role);
  const currentNav =
    visibleNavItems.find((n) =>
      n.href === "/" ? pathname === "/" : pathname.startsWith(n.href)
    ) || visibleNavItems[0];

  const isAdmin = currentUser.role === "admin";

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col lg:flex-row overflow-x-clip">
      {/* Desktop Sidebar (260px) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[260px] lg:shrink-0 lg:fixed lg:inset-y-0 lg:left-0 z-30 border-r border-[#E2E8F0] bg-white px-4 py-5 justify-between">
        <div className="space-y-6">
          {/* Logo Brand */}
          <Link href={homeHref} className="flex items-center gap-3 px-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-[#E7F2FF] text-[#006398]">
              <Waves className="h-5 w-5" />
            </div>
            <div>
              <p className="font-display text-base font-bold leading-tight text-[#0F172A]">
                Wedi Awu SIM
              </p>
              <p className="text-xs text-[#64748B]">Sistem Informasi Pantai</p>
            </div>
          </Link>

          {/* Menu Navigasi Sesuai Role */}
          <nav className="space-y-1" aria-label="Navigasi Utama Website">
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center justify-between rounded-md px-3.5 py-2.5 text-sm font-medium transition-all duration-150",
                    isActive
                      ? "bg-[#E7F2FF] text-[#006398] font-semibold border border-[#0284C7]/70 shadow-xs"
                      : "text-[#475569] border border-transparent hover:bg-[#F8FAFC] hover:text-[#0F172A]"
                  )}
                >
                  <span className="flex items-center gap-3">
                    <Icon
                      className={cn(
                        "h-[18px] w-[18px]",
                        isActive ? "text-[#006398]" : "text-[#64748B]"
                      )}
                    />
                    {item.label}
                  </span>
                  {item.href === "/sewa" && overdueCount > 0 && (
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#FFEDEB] px-1.5 text-[11px] font-bold text-[#B91A24] tabular-nums">
                      {overdueCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Kartu Profil, Role & Tombol Keluar */}
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-3.5 shadow-card space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold",
                isAdmin
                  ? "bg-[#E7F2FF] text-[#006398]"
                  : "bg-[#B3FFF3] text-[#006A61]"
              )}
            >
              {isAdmin ? (
                <ShieldCheck className="h-3.5 w-3.5" />
              ) : (
                <UserCheck className="h-3.5 w-3.5" />
              )}
              {ROLE_LABELS[currentUser.role]}
            </span>

            <span
              className={cn(
                "inline-flex items-center gap-1 text-[11px] font-medium",
                supabaseConnected ? "text-[#006C49]" : "text-[#B91A24]"
              )}
            >
              <Globe className="h-3 w-3" />
              {supabaseConnected ? "Supabase" : "Offline"}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-[#F1F5F9] pt-2.5">
            <div className="min-w-0">
              <p className="truncate font-display text-xs font-bold text-[#0F172A]">
                {currentUser.fullName}
              </p>
              <p className="truncate text-[11px] text-[#64748B]">
                {currentUser.shift}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleLogout()}
              title="Keluar dari akun"
              className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-semibold text-[#64748B] hover:bg-[#FFEDEB] hover:text-[#B91A24] transition-colors"
              aria-label="Keluar"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile & Tablet Top Navbar Website + Tombol Hamburger Menu */}
      <header className="lg:hidden sticky top-0 z-30 flex h-16 items-center justify-between gap-2 border-b border-[#E2E8F0] bg-white/95 backdrop-blur px-4 sm:px-6">
        <Link href={homeHref} className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#E7F2FF] text-[#006398]">
            <Waves className="h-5 w-5" />
          </div>
          <div className="leading-tight min-w-0">
            <p className="font-display text-sm font-bold text-[#0F172A] truncate">
              Wedi Awu SIM
            </p>
            <p className="text-[11px] text-[#64748B] truncate">
              {currentNav?.label || "Loket Penitipan"} ·{" "}
              {ROLE_LABELS[currentUser.role]}
            </p>
          </div>
        </Link>

        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="inline-flex shrink-0 items-center gap-2 rounded-md border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] shadow-xs hover:bg-[#F8FAFC]"
          aria-label="Buka menu navigasi website"
        >
          <Menu className="h-4 w-4 text-[#006398]" />
          <span>Menu</span>
          {overdueCount > 0 && (
            <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#EF4444] px-1 text-[10px] font-bold text-white tabular-nums">
              {overdueCount}
            </span>
          )}
        </button>
      </header>

      {/* Drawer Navigasi Website untuk Mobile & Tablet */}
      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent side="right" className="flex flex-col justify-between p-5">
          <div className="space-y-5">
            <SheetHeader className="pr-8">
              <SheetTitle className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-md bg-[#E7F2FF] text-[#006398]">
                  <Waves className="h-5 w-5" />
                </span>
                <span>
                  <span className="block text-base leading-tight">
                    Wedi Awu SIM
                  </span>
                  <span className="block text-xs font-normal text-[#64748B]">
                    Akses {ROLE_LABELS[currentUser.role]}
                  </span>
                </span>
              </SheetTitle>
            </SheetHeader>

            <nav className="space-y-1" aria-label="Menu Website Mobile">
              {visibleNavItems.map((item) => {
                const Icon = item.icon;
                const isActive =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.href);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setDrawerOpen(false)}
                    className={cn(
                      "flex items-center justify-between rounded-md px-3.5 py-2.5 text-sm font-medium transition-colors",
                      isActive
                        ? "bg-[#E7F2FF] text-[#006398] font-semibold border border-[#0284C7]/70"
                        : "text-[#475569] hover:bg-[#F8FAFC]"
                    )}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="h-[18px] w-[18px]" />
                      {item.label}
                    </span>
                    {item.href === "/sewa" && overdueCount > 0 && (
                      <span className="rounded-full bg-[#FFEDEB] px-2 py-0.5 text-[11px] font-bold text-[#B91A24] tabular-nums">
                        {overdueCount}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="space-y-3 border-t border-[#E2E8F0] pt-4">
            <div className="flex items-center justify-between">
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-[#0F172A]">
                  {currentUser.fullName}
                </p>
                <p className="truncate text-xs text-[#64748B]">
                  {ROLE_LABELS[currentUser.role]} · {currentUser.shift}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#EF4444]/30 bg-[#FFEDEB] px-3 py-1.5 text-xs font-semibold text-[#B91A24]"
              >
                <LogOut className="h-3.5 w-3.5" />
                Keluar
              </button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* Konten Utama Lebar Penuh Desktop */}
      <main className="flex-1 lg:pl-[260px] min-w-0">
        <div className="w-full max-w-[1600px] mx-auto px-4 py-6 sm:px-6 lg:px-8 pb-10 space-y-4">
          {(!supabaseConnected || dbError) && (
            <div
              role="alert"
              className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 rounded-xl border border-[#EF4444]/40 bg-[#FFEDEB] p-4 text-xs sm:text-sm text-[#7F1D1D] shadow-xs"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#B91A24]" />
                <div className="space-y-1 min-w-0">
                  <p className="font-display font-bold text-[#991B1B]">
                    Gangguan Koneksi / Simpan Database Supabase
                  </p>
                  <p className="leading-relaxed break-words">
                    {dbError ||
                      "Konfigurasi Supabase belum terpasang. Pastikan NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY sudah diisi."}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0 self-end sm:self-start">
                {supabaseConnected && (
                  <button
                    type="button"
                    disabled={dataLoading}
                    onClick={() => void refreshData()}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#EF4444]/40 bg-white px-3 py-1.5 text-xs font-semibold text-[#991B1B] hover:bg-[#FFF5F5] disabled:opacity-50"
                  >
                    <RefreshCw
                      className={cn("h-3.5 w-3.5", dataLoading && "animate-spin")}
                    />
                    Muat Ulang
                  </button>
                )}
                {dbError && (
                  <button
                    type="button"
                    onClick={clearDbError}
                    aria-label="Tutup peringatan"
                    className="rounded-md p-1.5 text-[#991B1B] hover:bg-white/60"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          )}
          {children}
        </div>
      </main>
    </div>
  );
}
