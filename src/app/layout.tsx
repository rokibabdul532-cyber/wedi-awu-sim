import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppProvider } from "@/context/app-context";
import { Toaster } from "@/components/ui/sonner";

export const metadata: Metadata = {
  title: "Sistem Informasi Pantai Wedi Awu — Wedi Awu SIM",
  description:
    "Website Sistem Informasi Manajemen Pantai Wedi Awu untuk pengelolaan loket penitipan kendaraan, fasilitas MCK, penyewaan perlengkapan, keuangan kas, penggajian karyawan, dan bagi hasil desa.",
  icons: {
    icon: "/favicon.svg",
  },
};

export const viewport: Viewport = {
  themeColor: "#0284C7",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="min-h-screen bg-[#F8FAFC] text-[#0F172A] antialiased">
        <AppProvider>
          {children}
          <Toaster />
        </AppProvider>
      </body>
    </html>
  );
}
