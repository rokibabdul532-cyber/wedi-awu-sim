"use client";

import React, { useEffect, useState } from "react";
import {
  Building2,
  CheckCircle2,
  Clock,
  Copy,
  Pencil,
  Printer,
  QrCode,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { QrCodeSvg } from "@/components/shared/qr-code-svg";
import { compressImage, cn, formatRupiah } from "@/lib/utils";
import type { BankAccountSetting, PaymentMethod, QrisConfig } from "@/types";

interface PaymentSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  method: PaymentMethod;
  onSwitchMethod: (next: PaymentMethod) => void;
  totalAmount: number;
  itemsSummary: string;
  qrisConfig: QrisConfig;
  bankAccounts: BankAccountSetting[];
  onConfirmPayment: (opts: {
    paymentMethod: PaymentMethod;
    cashReceived: number;
    changeAmount: number;
    shouldPrint: boolean;
    preferBluetooth: boolean;
    bankName?: string;
    transferProofUrl?: string;
  }) => Promise<void>;
}

export function PaymentSheets({
  open,
  onOpenChange,
  method,
  onSwitchMethod,
  totalAmount,
  itemsSummary,
  qrisConfig,
  bankAccounts,
  onConfirmPayment,
}: PaymentSheetProps) {
  const [cashInput, setCashInput] = useState<string>("");
  const [customCashFocus, setCustomCashFocus] = useState(false);
  const [preferBluetooth, setPreferBluetooth] = useState(false);
  const [selectedBankId, setSelectedBankId] = useState<string>(
    bankAccounts.find((b) => b.enabled)?.id || "bri"
  );
  const [proofUrl, setProofUrl] = useState<string>("");
  const [proofLabel, setProofLabel] = useState<string>("");
  const [processing, setProcessing] = useState(false);

  const enabledBanks = bankAccounts.filter((b) => b.enabled);
  const activeBank =
    enabledBanks.find((b) => b.id === selectedBankId) || enabledBanks[0];

  useEffect(() => {
    if (open) {
      const suggested =
        totalAmount <= 50000
          ? 50000
          : totalAmount <= 100000
            ? 100000
            : totalAmount;
      setCashInput(String(suggested));
      setCustomCashFocus(false);
      setProofUrl("");
      setProofLabel("");
    }
  }, [open, totalAmount]);

  const numericCash = Math.max(0, Number(cashInput.replace(/\D/g, "")) || 0);
  const changeAmount = numericCash - totalAmount;
  const isCashEnough = numericCash >= totalAmount && totalAmount > 0;

  async function handleCopy(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} berhasil disalin.`);
    } catch {
      toast.info(`${label}: ${text}`);
    }
  }

  async function handleProofUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImage(file, 150);
    setProofUrl(compressed.dataUrl);
    setProofLabel(`${file.name} (${compressed.compressedKB} KB)`);
    toast.success(
      `Bukti transfer dikompresi (${compressed.originalKB}KB → ${compressed.compressedKB}KB)`
    );
  }

  async function handleFinalize(shouldPrint: boolean) {
    if (method === "cash" && !isCashEnough) {
      toast.error("Nominal uang diterima kurang dari total tagihan.");
      return;
    }
    setProcessing(true);
    try {
      await onConfirmPayment({
        paymentMethod: method,
        cashReceived: method === "cash" ? numericCash : totalAmount,
        changeAmount: method === "cash" ? Math.max(0, changeAmount) : 0,
        shouldPrint,
        preferBluetooth,
        bankName: method === "transfer" ? activeBank?.bankName : undefined,
        transferProofUrl:
          method === "transfer" ? proofUrl || undefined : undefined,
      });
    } finally {
      setProcessing(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg p-6">
        {/* === 1. PEMBAYARAN TUNAI === */}
        {method === "cash" && (
          <div className="space-y-4">
            <DialogHeader>
              <DialogTitle>Konfirmasi Pembayaran Tunai</DialogTitle>
            </DialogHeader>

            {/* Box Total Tagihan */}
            <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-[#475569]">
                  Total Tagihan
                </span>
                <span className="font-display text-2xl font-bold text-[#0284C7] tabular-nums">
                  {formatRupiah(totalAmount)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs sm:text-sm text-[#475569] truncate">
                  {itemsSummary}
                </p>
                <button
                  type="button"
                  onClick={() => onOpenChange(false)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#E7F2FF] px-3 py-1 text-xs font-semibold text-[#006398] hover:bg-[#D6EBFF]"
                >
                  <Pencil className="h-3 w-3" />
                  Edit Orderan
                </button>
              </div>
            </div>

            {/* Input Uang Diterima */}
            <div className="space-y-2">
              <label
                htmlFor="cash-received"
                className="text-xs font-semibold text-[#0F172A]"
              >
                Uang Diterima
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-display text-lg font-bold text-[#0F172A]">
                  Rp
                </span>
                <Input
                  id="cash-received"
                  inputMode="numeric"
                  autoFocus={customCashFocus}
                  value={
                    numericCash > 0
                      ? numericCash
                          .toString()
                          .replace(/\B(?=(\d{3})+(?!\d))/g, ".")
                      : ""
                  }
                  onChange={(e) =>
                    setCashInput(e.target.value.replace(/\D/g, ""))
                  }
                  placeholder="0"
                  className="h-14 pl-12 font-display text-xl font-bold tabular-nums"
                />
              </div>

              {/* Quick Chips */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                {[
                  { label: "Uang Pas", value: totalAmount },
                  { label: "Rp 50.000", value: 50000 },
                  { label: "Rp 100.000", value: 100000 },
                ].map((chip) => {
                  const selected = numericCash === chip.value;
                  return (
                    <button
                      key={chip.label}
                      type="button"
                      onClick={() => setCashInput(String(chip.value))}
                      className={cn(
                        "h-11 rounded-full border px-2 text-xs font-semibold transition-all tabular-nums",
                        selected
                          ? "border-[#0284C7] bg-[#E7F2FF] text-[#006398]"
                          : "border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC]"
                      )}
                    >
                      {chip.label}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    setCashInput("");
                    setCustomCashFocus(true);
                    document.getElementById("cash-received")?.focus();
                  }}
                  className="h-11 rounded-full border border-[#E2E8F0] bg-white px-2 text-xs font-semibold text-[#475569] hover:bg-[#F8FAFC]"
                >
                  Lainnya
                </button>
              </div>
            </div>

            {/* Banner Kembalian (tampil nominal kembalian jika uang lebih, atau info Uang Pas / Kurang) */}
            {!isCashEnough ? (
              <div className="flex items-center justify-between rounded-lg border border-[#EF4444]/30 bg-[#FFEDEB] px-4 py-3.5">
                <span className="text-sm font-semibold text-[#410004]">
                  Uang Kurang
                </span>
                <span className="font-display text-2xl font-bold text-[#B91A24] tabular-nums">
                  {formatRupiah(Math.abs(changeAmount))}
                </span>
              </div>
            ) : changeAmount > 0 ? (
              <div className="flex items-center justify-between rounded-lg border border-[#10B981]/40 bg-[#BEFFDB] px-4 py-3.5">
                <span className="text-sm font-semibold text-[#002113]">
                  Kembalian
                </span>
                <span className="font-display text-2xl font-bold text-[#006C49] tabular-nums">
                  {formatRupiah(changeAmount)}
                </span>
              </div>
            ) : (
              <div className="flex items-center justify-between rounded-lg border border-[#10B981]/30 bg-[#ECFDF5] px-4 py-2.5">
                <span className="text-xs font-semibold text-[#006C49]">
                  Pembayaran Uang Pas
                </span>
                <span className="text-xs font-bold text-[#006C49]">
                  Tidak ada kembalian
                </span>
              </div>
            )}

            {/* Opsi Cetak */}
            <label className="flex items-center justify-between rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-xs text-[#475569] cursor-pointer">
              <span>Hubungkan printer thermal Bluetooth (fallback cetak browser)</span>
              <input
                type="checkbox"
                checked={preferBluetooth}
                onChange={(e) => setPreferBluetooth(e.target.checked)}
                className="h-4 w-4 accent-[#006398]"
              />
            </label>

            {/* Tombol Aksi: Pilih Cetak Struk atau Tanpa Cetak */}
            <div className="space-y-2 pt-1">
              <Button
                type="button"
                size="lg"
                disabled={!isCashEnough || processing}
                onClick={() => void handleFinalize(true)}
                className="w-full"
              >
                <Printer className="h-4 w-4" />
                {processing ? "Menyimpan..." : "Selesaikan & Cetak Struk"}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="lg"
                disabled={!isCashEnough || processing}
                onClick={() => void handleFinalize(false)}
                className="w-full font-semibold"
              >
                <CheckCircle2 className="h-4 w-4 text-[#006C49]" />
                {processing ? "Menyimpan..." : "Simpan Tanpa Cetak"}
              </Button>
            </div>
          </div>
        )}

        {/* === 2. PEMBAYARAN QRIS === */}
        {method === "qris" && (
          <div className="space-y-4">
            <DialogHeader>
              <DialogTitle>Pembayaran QRIS</DialogTitle>
            </DialogHeader>

            <div className="text-center space-y-1">
              <p className="text-xs font-medium text-[#475569]">
                Total yang harus dibayar
              </p>
              <p className="font-display text-3xl font-bold text-[#0F172A] tabular-nums">
                {formatRupiah(totalAmount)}
              </p>
            </div>

            {/* Kartu QR Code */}
            <div className="mx-auto max-w-xs rounded-lg border border-[#E2E8F0] bg-white p-5 text-center shadow-card space-y-3">
              <div className="inline-flex items-center gap-1.5 rounded-sm bg-[#F1F5F9] px-3 py-1 text-xs font-bold text-[#0F172A]">
                <QrCode className="h-3.5 w-3.5" />
                QRIS
              </div>

              <div className="mx-auto flex items-center justify-center rounded-lg border border-[#E2E8F0] bg-white p-2.5 w-fit">
                {qrisConfig.customQrImageUrl ? (
                  <img
                    src={qrisConfig.customQrImageUrl}
                    alt="QRIS Pantai Wedi Awu"
                    className="h-44 w-44 object-contain"
                  />
                ) : (
                  <QrCodeSvg className="h-44 w-44" />
                )}
              </div>

              <div>
                <p className="font-display text-sm font-bold text-[#0F172A]">
                  {qrisConfig.merchantName || "Pantai Wedi Awu - Malang"}
                </p>
                <p className="text-[11px] text-[#64748B] tabular-nums">
                  NMID: {qrisConfig.nmid}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-center">
              <span className="inline-flex items-center gap-2 rounded-full bg-[#FFEEDE] px-4 py-1.5 text-xs font-semibold text-[#855300]">
                <Clock className="h-3.5 w-3.5" />
                Menunggu pembayaran pengunjung...
              </span>
            </div>

            <label className="flex items-center justify-between rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-xs text-[#475569] cursor-pointer">
              <span>Hubungkan printer thermal Bluetooth (fallback cetak browser)</span>
              <input
                type="checkbox"
                checked={preferBluetooth}
                onChange={(e) => setPreferBluetooth(e.target.checked)}
                className="h-4 w-4 accent-[#006398]"
              />
            </label>

            <div className="space-y-2 pt-1">
              <Button
                type="button"
                variant="emerald"
                size="lg"
                disabled={processing}
                onClick={() => void handleFinalize(true)}
                className="w-full"
              >
                <Printer className="h-4 w-4" />
                {processing ? "Memproses..." : "Konfirmasi & Cetak Struk"}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="lg"
                disabled={processing}
                onClick={() => void handleFinalize(false)}
                className="w-full font-semibold"
              >
                <CheckCircle2 className="h-4 w-4 text-[#006C49]" />
                {processing ? "Memproses..." : "Konfirmasi Tanpa Cetak"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => onSwitchMethod("cash")}
                className="w-full text-xs text-[#475569]"
              >
                Ganti ke Tunai / Transfer Bank
              </Button>
            </div>
          </div>
        )}

        {/* === 3. PEMBAYARAN TRANSFER BANK === */}
        {method === "transfer" && (
          <div className="space-y-4">
            <DialogHeader>
              <DialogTitle>Transfer Bank</DialogTitle>
            </DialogHeader>

            <div className="text-center space-y-1.5">
              <p className="text-xs font-medium text-[#475569]">
                Total yang harus ditransfer
              </p>
              <div className="flex items-center justify-center gap-2.5">
                <span className="font-display text-3xl font-bold text-[#0F172A] tabular-nums">
                  {formatRupiah(totalAmount)}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    void handleCopy(String(totalAmount), "Nominal transfer")
                  }
                  className="inline-flex items-center gap-1 rounded-md bg-[#E7F2FF] px-2.5 py-1 text-xs font-semibold text-[#006398] hover:bg-[#D6EBFF]"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Salin
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#475569]">
                Pilih Bank Tujuan
              </p>
              <div className="grid grid-cols-4 gap-2">
                {enabledBanks.map((bank) => {
                  const active = activeBank?.id === bank.id;
                  return (
                    <button
                      key={bank.id}
                      type="button"
                      onClick={() => setSelectedBankId(bank.id)}
                      className={cn(
                        "h-10 rounded-md border text-xs font-semibold transition-all",
                        active
                          ? "border-[#0284C7] bg-[#E7F2FF] text-[#006398]"
                          : "border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]"
                      )}
                    >
                      {bank.shortName}
                    </button>
                  );
                })}
              </div>
            </div>

            {activeBank && (
              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#E7F2FF] text-[#006398]">
                      <Building2 className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="font-display text-sm font-bold text-[#0F172A]">
                        {activeBank.bankName}
                      </p>
                      <p className="text-[11px] text-[#64748B]">
                        Rekening Resmi Wisata
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-[#E7F2FF] px-2.5 py-1 text-[11px] font-semibold text-[#006398] tabular-nums">
                    Kode: {activeBank.bankCode}
                  </span>
                </div>

                <div className="flex items-center justify-between rounded-md border border-[#E2E8F0] bg-white px-3.5 py-2.5">
                  <div>
                    <p className="text-[11px] text-[#64748B]">Nomor Rekening</p>
                    <p className="font-display text-base sm:text-lg font-bold tracking-tight text-[#0F172A] tabular-nums">
                      {activeBank.accountNumber}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopy(
                        activeBank.accountNumber.replace(/-/g, ""),
                        "Nomor rekening"
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-md bg-[#E7F2FF] px-3 py-1.5 text-xs font-semibold text-[#006398] hover:bg-[#D6EBFF]"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Salin
                  </button>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#64748B]">Atas Nama</span>
                  <span className="font-semibold text-[#0F172A]">
                    {activeBank.accountHolder}
                  </span>
                </div>
              </div>
            )}

            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-[#94A3B8] bg-white px-4 py-3 text-xs font-semibold text-[#475569] hover:border-[#0284C7] hover:text-[#006398] transition-colors">
              <Upload className="h-4 w-4" />
              <span>
                {proofLabel
                  ? `Terlampir: ${proofLabel}`
                  : "Lampirkan Bukti Transfer (Opsional)"}
              </span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => void handleProofUpload(e)}
              />
            </label>

            <div className="flex items-center justify-center">
              <span className="inline-flex items-center gap-2 rounded-full bg-[#FFEEDE] px-4 py-1.5 text-xs font-semibold text-[#855300]">
                <Clock className="h-3.5 w-3.5" />
                Menunggu konfirmasi transfer pengunjung...
              </span>
            </div>

            <label className="flex items-center justify-between rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-xs text-[#475569] cursor-pointer">
              <span>Hubungkan printer thermal Bluetooth (fallback cetak browser)</span>
              <input
                type="checkbox"
                checked={preferBluetooth}
                onChange={(e) => setPreferBluetooth(e.target.checked)}
                className="h-4 w-4 accent-[#006398]"
              />
            </label>

            <div className="space-y-2">
              <Button
                type="button"
                variant="emerald"
                size="lg"
                disabled={processing}
                onClick={() => void handleFinalize(true)}
                className="w-full"
              >
                <Printer className="h-4 w-4" />
                {processing ? "Memproses..." : "Konfirmasi & Cetak Struk"}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="lg"
                disabled={processing}
                onClick={() => void handleFinalize(false)}
                className="w-full font-semibold"
              >
                <CheckCircle2 className="h-4 w-4 text-[#006C49]" />
                {processing ? "Memproses..." : "Konfirmasi Tanpa Cetak"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => onSwitchMethod("qris")}
                className="w-full text-xs text-[#475569]"
              >
                Ganti ke Tunai / QRIS
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
