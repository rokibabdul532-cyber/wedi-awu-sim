"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Eye, EyeOff, MapPin, Waves } from "lucide-react";
import { useApp } from "@/context/app-context";
import { getDefaultHomeForRole } from "@/lib/rbac";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function LoginPage() {
  const router = useRouter();
  const { currentUser, authReady, supabaseConnected, loginWithCredentials } =
    useApp();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (authReady && currentUser) {
      router.replace(getDefaultHomeForRole(currentUser.role));
    }
  }, [authReady, currentUser, router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg("");
    setSubmitting(true);
    try {
      const res = await loginWithCredentials(identifier, password);
      if (res.ok && res.user) {
        router.replace(getDefaultHomeForRole(res.user.role));
      } else {
        setErrorMsg(res.error || "Gagal masuk ke akun.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-white">
      {/* Panel Kiri Desktop: Gradient Coastal Ocean ke Teal */}
      <div className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-gradient-to-br from-[#0284C7] via-[#0277B5] to-[#0D9488] p-12 text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 top-16 h-[380px] w-[380px] rounded-full border border-white/10"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-6 top-32 h-[240px] w-[240px] rounded-full border border-white/10"
        />

        <svg
          aria-hidden="true"
          viewBox="0 0 800 280"
          preserveAspectRatio="none"
          className="pointer-events-none absolute bottom-0 left-0 right-0 h-72 w-full opacity-20"
        >
          <path
            d="M0,120 C160,40 300,190 480,115 C610,60 720,105 800,85 L800,280 L0,280 Z"
            fill="#FFFFFF"
          />
          <path
            d="M0,195 C200,145 380,235 600,175 C700,148 760,165 800,158 L800,280 L0,280 Z"
            fill="#0F172A"
            opacity="0.28"
          />
        </svg>

        {/* Brand Atas */}
        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-md border border-white/25 bg-white/15 backdrop-blur-xs">
            <Waves className="h-6 w-6 text-white" />
          </div>
          <span className="font-display text-lg font-bold tracking-tight">
            Wedi Awu SIM
          </span>
        </div>

        {/* Hero Copy Tengah */}
        <div className="relative z-10 max-w-md space-y-4">
          <h1 className="font-display text-4xl font-bold leading-[1.18] tracking-tight">
            Sistem Informasi Terpadu Pantai Wedi Awu
          </h1>
          <p className="text-base leading-relaxed text-white/85">
            Kelola loket penitipan kendaraan, fasilitas MCK, penyewaan
            perlengkapan, keuangan kas, dan laporan bagi hasil desa dalam satu
            pintu website.
          </p>
        </div>

        {/* Lokasi Bawah */}
        <div className="relative z-10 flex items-center gap-2 text-xs font-medium text-white/85">
          <MapPin className="h-4 w-4 shrink-0" />
          <span>Pantai Wedi Awu · Kabupaten Malang</span>
        </div>
      </div>

      {/* Panel Kanan / Mobile Full-Screen: Form Login */}
      <div className="flex min-h-screen flex-col justify-center px-6 py-10 sm:px-12 bg-white">
        <div className="mx-auto w-full max-w-[400px]">
          {/* Mobile Brand Header */}
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="flex h-11 w-11 items-center justify-center rounded-md bg-gradient-to-br from-[#0284C7] to-[#0D9488] text-white shadow-sm">
              <Waves className="h-6 w-6" />
            </div>
            <div>
              <p className="font-display text-lg font-bold leading-tight text-[#0F172A]">
                Wedi Awu SIM
              </p>
              <p className="text-xs text-[#475569]">
                Sistem Informasi Pantai Wedi Awu
              </p>
            </div>
          </div>

          <div className="space-y-1.5 mb-7">
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#0F172A]">
              Masuk ke Akun
            </h2>
            <p className="text-sm text-[#475569]">
              Gunakan akun Admin atau Kasir yang terdaftar.
            </p>
          </div>

          {!supabaseConnected && (
            <div className="mb-5 flex items-start gap-2.5 rounded-md border border-[#EF4444]/30 bg-[#FFEDEB] p-3 text-xs text-[#B91A24]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Konfigurasi Supabase belum ditemukan. Pastikan environment
                variable <strong>NEXT_PUBLIC_SUPABASE_URL</strong> dan{" "}
                <strong>NEXT_PUBLIC_SUPABASE_ANON_KEY</strong> sudah diisi.
              </span>
            </div>
          )}

          {errorMsg && (
            <div className="mb-5 flex items-start gap-2.5 rounded-md border border-[#EF4444]/30 bg-[#FFEDEB] p-3 text-xs text-[#B91A24]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="identifier">Email / Username</Label>
              <Input
                id="identifier"
                type="text"
                autoComplete="username"
                placeholder="Contoh: admin@wediawu.id"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Kata Sandi</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Masukkan kata sandi"
                  className="pr-11"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A] p-1"
                  aria-label={
                    showPassword
                      ? "Sembunyikan kata sandi"
                      : "Tampilkan kata sandi"
                  }
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              disabled={submitting}
              className="w-full h-11 text-sm font-semibold mt-2"
            >
              {submitting ? "Memeriksa akun..." : "Masuk"}
            </Button>
          </form>

          <div className="mt-6 border-t border-[#E2E8F0] pt-5 text-center">
            <p className="text-xs text-[#64748B]">
              Hubungi Admin Pengelola jika lupa kata sandi.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
