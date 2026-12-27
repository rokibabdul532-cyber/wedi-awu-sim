import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import imageCompression from "browser-image-compression";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Format angka menjadi format Rupiah Indonesia tanpa desimal `,00`
 * Contoh: 50000 -> "Rp 50.000", -15000 -> "-Rp 15.000"
 */
export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const isNegative = safe < 0;
  const formatted = Math.abs(safe)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${isNegative ? "-" : ""}Rp ${formatted}`;
}

/**
 * Format angka bulat dengan pemisah ribuan titik (contoh: 1480 -> "1.480")
 */
export function formatNumber(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  return safe.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export interface CompressedImageResult {
  file: File;
  dataUrl: string;
  originalKB: number;
  compressedKB: number;
}

export function fileToDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Gagal membaca file gambar"));
    reader.readAsDataURL(file);
  });
}

/**
 * Kompresi gambar otomatis ke ~150KB agar hemat kuota & cepat saat sinyal pantai lemah.
 */
export async function compressImage(
  file: File,
  targetSizeKB = 150
): Promise<CompressedImageResult> {
  const originalKB = Math.max(1, Math.round(file.size / 1024));

  try {
    const compressedBlob = await imageCompression(file, {
      maxSizeMB: targetSizeKB / 1024,
      maxWidthOrHeight: 1280,
      useWebWorker: true,
      initialQuality: 0.78,
    });

    const compressedFile = new File(
      [compressedBlob],
      file.name.replace(/\.[^.]+$/, ".jpg"),
      { type: compressedBlob.type || "image/jpeg" }
    );

    const dataUrl = await fileToDataUrl(compressedFile);
    const compressedKB = Math.max(1, Math.round(compressedFile.size / 1024));

    return {
      file: compressedFile,
      dataUrl,
      originalKB,
      compressedKB,
    };
  } catch {
    const dataUrl = await fileToDataUrl(file);
    return {
      file,
      dataUrl,
      originalKB,
      compressedKB: originalKB,
    };
  }
}

export function isWeekendDate(date: Date = new Date()): boolean {
  const day = date.getDay();
  return day === 0 || day === 6;
}

export function formatIndonesianDayLabel(date: Date = new Date()): string {
  const days = [
    "Minggu",
    "Senin",
    "Selasa",
    "Rabu",
    "Kamis",
    "Jumat",
    "Sabtu",
  ];
  const dayName = days[date.getDay()];
  const typeLabel = isWeekendDate(date) ? "Akhir Pekan" : "Hari Biasa";
  return `${dayName}, ${typeLabel}`;
}

export function generateReceiptCode(prefix = "WA"): string {
  const timePart = Date.now().toString(36).slice(-3).toUpperCase();
  const randPart = Math.floor(10 + Math.random() * 90);
  return `#${prefix}-${timePart}${randPart}`;
}

export function generateUniqueId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function formatTimeShort(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  return d.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function formatDateID(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  return d.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}
