import { createBrowserClient } from "@supabase/ssr";

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  return Boolean(
    url &&
      key &&
      url.startsWith("http") &&
      !url.includes("your-project-id") &&
      !url.includes("placeholder.supabase.co") &&
      !key.includes("your-supabase-anon-key") &&
      !key.includes("placeholder-anon-key")
  );
}

export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!url || !key) {
    throw new Error(
      "Environment variable NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY belum dikonfigurasi."
    );
  }

  return createBrowserClient(url, key);
}

export function formatSupabaseError(
  actionLabel: string,
  err: unknown
): string {
  const e = err as
    | { message?: string; code?: string; details?: string; hint?: string }
    | null
    | undefined;
  const rawMessage =
    e?.message ||
    (err instanceof Error ? err.message : String(err || "Kesalahan tidak diketahui"));
  const code = e?.code || "";
  const lower = rawMessage.toLowerCase();

  if (
    code === "42501" ||
    lower.includes("row-level security") ||
    lower.includes("permission denied")
  ) {
    return `Gagal ${actionLabel}: Akses ditolak oleh RLS Supabase (${rawMessage}). Pastikan akun Anda login melalui Supabase Auth dan terdaftar di tabel public.users dengan role yang sesuai.`;
  }

  if (
    code === "42P01" ||
    code === "PGRST205" ||
    lower.includes("does not exist") ||
    lower.includes("could not find the table")
  ) {
    return `Gagal ${actionLabel}: Tabel database belum tersedia di Supabase (${rawMessage}). Jalankan file supabase/schema.sql di SQL Editor Supabase.`;
  }

  if (
    code === "42703" ||
    code === "PGRST204" ||
    lower.includes("could not find the")
  ) {
    return `Gagal ${actionLabel}: Struktur kolom tabel Supabase belum diperbarui (${rawMessage}). Jalankan ulang file supabase/schema.sql di SQL Editor Supabase.`;
  }

  if (code === "23505" || lower.includes("duplicate key")) {
    return `Gagal ${actionLabel}: Data duplikat terdeteksi (${rawMessage}). Silakan coba lagi.`;
  }

  if (code === "23514" || lower.includes("check constraint")) {
    return `Gagal ${actionLabel}: Nilai tidak memenuhi aturan tabel database (${rawMessage}). Pastikan schema.sql terbaru sudah dijalankan.`;
  }

  if (
    lower.includes("failed to fetch") ||
    lower.includes("network") ||
    lower.includes("fetch")
  ) {
    return `Gagal ${actionLabel}: Koneksi ke Supabase terputus atau NEXT_PUBLIC_SUPABASE_URL tidak valid (${rawMessage}).`;
  }

  return `Gagal ${actionLabel}: ${rawMessage}${code ? ` [${code}]` : ""}`;
}
