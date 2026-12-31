"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  LifeBuoy,
  Printer,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { cn, formatRupiah, formatTimeShort } from "@/lib/utils";
import type { RentalRecord, ReturnCondition } from "@/types";

interface ReturnRentalModalProps {
  rental: RentalRecord | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCompleteReturn: (data: {
    rentalId: string;
    condition: ReturnCondition;
    lateFee: number;
    extraFee: number;
    overdueMinutes: number;
    ktpReturned: boolean;
    shouldPrint: boolean;
    preferBluetooth: boolean;
  }) => Promise<boolean> | boolean;
}

export function ReturnRentalModal({
  rental,
  open,
  onOpenChange,
  onCompleteReturn,
}: ReturnRentalModalProps) {
  const [condition, setCondition] = useState<ReturnCondition>("baik");
  const [extraFeeText, setExtraFeeText] = useState<string>("0");
  const [cashPenaltyText, setCashPenaltyText] = useState<string>("");
  const [ktpReturned, setKtpReturned] = useState<boolean>(false);
  const [preferBluetooth, setPreferBluetooth] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (open && rental) {
      setCondition("baik");
      setExtraFeeText("0");
      setCashPenaltyText("");
      setKtpReturned(false);
    }
  }, [open, rental]);

  if (!rental) return null;

  const overdueMs = Math.max(0, Date.now() - new Date(rental.dueTime).getTime());
  const overdueMinutes = Math.floor(overdueMs / 60000);
  const isOverdue = overdueMinutes > 0 || rental.status === "overdue";
  const overdueHours = Math.max(1, Math.ceil(overdueMinutes / 60));
  const autoLateFee = isOverdue
    ? rental.lateFee > 0
      ? rental.lateFee
      : overdueHours * rental.lateFeePerHour
    : 0;

  const extraFee = Math.max(0, Number(extraFeeText.replace(/\D/g, "")) || 0);
  const totalPenalty = autoLateFee + extraFee;
  const hasTypedPenaltyCash = cashPenaltyText.trim().length > 0;
  const numericPenaltyCash = hasTypedPenaltyCash
    ? Math.max(0, Number(cashPenaltyText.replace(/\D/g, "")) || 0)
    : totalPenalty;
  const penaltyChange = numericPenaltyCash - totalPenalty;
  const isPenaltyCashShort =
    totalPenalty > 0 && hasTypedPenaltyCash && numericPenaltyCash < totalPenalty;

  function handleConditionChange(next: ReturnCondition) {
    setCondition(next);
    if (next === "baik") setExtraFeeText("0");
    if (next === "rusak_ringan" && extraFee === 0) setExtraFeeText("50000");
    if (next === "hilang" && extraFee === 0) setExtraFeeText("250000");
  }

  async function handleConfirm(shouldPrint: boolean) {
    if (!rental || !ktpReturned || submitting) return;
    setSubmitting(true);
    try {
      const ok = await onCompleteReturn({
        rentalId: rental.id,
        condition,
        lateFee: autoLateFee,
        extraFee,
        overdueMinutes: Math.max(0, overdueMinutes),
        ktpReturned,
        shouldPrint: totalPenalty > 0 && shouldPrint,
        preferBluetooth,
      });
      if (ok) {
        onOpenChange(false);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg p-6">
        <div className="space-y-4">
          <DialogHeader>
            <DialogTitle>Pengembalian Alat</DialogTitle>
          </DialogHeader>

          {/* Kartu Info Unit & Penyewa */}
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-display text-base font-bold text-[#0F172A]">
                  {rental.serviceName} ({rental.unitCode})
                </p>
                <p className="text-sm text-[#475569]">
                  Penyewa: {rental.customerName}
                </p>
              </div>
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#CCFBF1] text-[#006A61]">
                <LifeBuoy className="h-5 w-5" />
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-2.5 text-xs sm:text-sm tabular-nums">
              <span className="text-[#475569]">
                Mulai: <strong>{formatTimeShort(rental.startTime)}</strong>
              </span>
              <ArrowRight className="h-4 w-4 text-[#64748B]" />
              <span className="font-bold text-[#0F172A]">
                Batas: {formatTimeShort(rental.dueTime)}
              </span>
            </div>
          </div>

          {/* Kotak Peringatan Merah Otomatis Jika Terlambat */}
          {isOverdue && (
            <div className="flex items-start gap-3 rounded-lg border border-[#EF4444]/30 bg-[#FFEDEB] p-3.5">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#B91A24]" />
              <div>
                <p className="font-display text-sm font-bold text-[#410004] tabular-nums">
                  Terlambat {Math.max(1, overdueMinutes)} Menit
                </p>
                <p className="text-xs sm:text-sm text-[#7F1D1D] tabular-nums">
                  Denda keterlambatan otomatis: {formatRupiah(autoLateFee)}
                </p>
              </div>
            </div>
          )}

          {/* Pilihan Kondisi Barang */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#0F172A]">
              Kondisi Barang Saat Kembali
            </p>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  {
                    id: "baik",
                    label: "Baik / Aman",
                    activeClass:
                      "border-[#10B981] bg-[#BEFFDB] text-[#006C49]",
                  },
                  {
                    id: "rusak_ringan",
                    label: "Rusak Ringan",
                    activeClass:
                      "border-[#F59E0B] bg-[#FFEEDE] text-[#855300]",
                  },
                  {
                    id: "hilang",
                    label: "Hilang",
                    activeClass:
                      "border-[#EF4444] bg-[#FFEDEB] text-[#B91A24]",
                  },
                ] as const
              ).map((opt) => {
                const active = condition === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleConditionChange(opt.id)}
                    className={cn(
                      "h-11 rounded-full border text-xs font-semibold transition-all",
                      active
                        ? opt.activeClass
                        : "border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC]"
                    )}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Input Biaya Tambahan / Kerusakan */}
          <div className="space-y-1.5">
            <label
              htmlFor="extra-fee"
              className="text-xs font-semibold text-[#475569]"
            >
              Biaya Tambahan / Kerusakan (Opsional)
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-display text-sm font-bold text-[#0F172A]">
                Rp
              </span>
              <Input
                id="extra-fee"
                inputMode="numeric"
                value={
                  extraFee > 0
                    ? extraFee.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")
                    : "0"
                }
                onChange={(e) =>
                  setExtraFeeText(e.target.value.replace(/\D/g, ""))
                }
                className="pl-10 font-display font-bold tabular-nums"
              />
            </div>
          </div>

          {/* Checkbox Wajib Jaminan KTP/SIM */}
          <label
            htmlFor="ktp-returned"
            className={cn(
              "flex cursor-pointer items-center gap-3 rounded-lg border p-3.5 transition-colors",
              ktpReturned
                ? "border-[#0284C7] bg-[#E7F2FF]"
                : "border-[#CBD5E1] bg-[#F8FAFC]"
            )}
          >
            <Checkbox
              id="ktp-returned"
              checked={ktpReturned}
              onCheckedChange={(checked) => setKtpReturned(Boolean(checked))}
            />
            <span className="text-xs sm:text-sm font-semibold text-[#0F172A] leading-snug">
              Jaminan KTP/SIM sudah dikembalikan ke penyewa
            </span>
          </label>

          {/* Input Uang Diterima & Kembalian Denda (jika ada denda) */}
          {totalPenalty > 0 && (
            <div className="space-y-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="penalty-cash"
                  className="text-xs font-semibold text-[#0F172A]"
                >
                  Uang Tunai Diterima (kosong = Uang Pas)
                </label>
                {hasTypedPenaltyCash && (
                  <button
                    type="button"
                    onClick={() => setCashPenaltyText("")}
                    className="text-[11px] font-semibold text-[#64748B] hover:text-[#0F172A]"
                  >
                    Uang Pas
                  </button>
                )}
              </div>

              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-display text-sm font-bold text-[#0F172A]">
                  Rp
                </span>
                <Input
                  id="penalty-cash"
                  inputMode="numeric"
                  placeholder={totalPenalty
                    .toString()
                    .replace(/\B(?=(\d{3})+(?!\d))/g, ".")}
                  value={
                    hasTypedPenaltyCash && numericPenaltyCash > 0
                      ? numericPenaltyCash
                          .toString()
                          .replace(/\B(?=(\d{3})+(?!\d))/g, ".")
                      : ""
                  }
                  onChange={(e) =>
                    setCashPenaltyText(e.target.value.replace(/\D/g, ""))
                  }
                  className="pl-10 font-display font-bold tabular-nums bg-white"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: "Uang Pas", val: totalPenalty },
                  { label: "Rp 50.000", val: 50000 },
                  { label: "Rp 100.000", val: 100000 },
                ].map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => setCashPenaltyText(String(chip.val))}
                    className={cn(
                      "rounded-full border px-3 py-1 text-xs font-semibold transition-colors tabular-nums",
                      hasTypedPenaltyCash && numericPenaltyCash === chip.val
                        ? "border-[#0284C7] bg-[#E7F2FF] text-[#006398]"
                        : "border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F1F5F9]"
                    )}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              {isPenaltyCashShort && (
                <div className="flex items-center justify-between rounded-md border border-[#EF4444]/30 bg-[#FFEDEB] px-3.5 py-2">
                  <span className="text-xs font-semibold text-[#410004]">
                    Uang Kurang
                  </span>
                  <span className="font-display text-base font-bold text-[#B91A24] tabular-nums">
                    {formatRupiah(Math.abs(penaltyChange))}
                  </span>
                </div>
              )}

              {!isPenaltyCashShort && penaltyChange > 0 && (
                <div className="flex items-center justify-between rounded-md border border-[#10B981]/40 bg-[#BEFFDB] px-3.5 py-2">
                  <span className="text-xs font-semibold text-[#002113]">
                    Kembalian
                  </span>
                  <span className="font-display text-lg font-bold text-[#006C49] tabular-nums">
                    {formatRupiah(penaltyChange)}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Opsi Printer Bluetooth (hanya tampil jika ada denda/biaya tambahan) */}
          {totalPenalty > 0 && (
            <label className="flex items-center justify-between rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-xs text-[#475569] cursor-pointer">
              <span>
                Hubungkan printer thermal Bluetooth (fallback cetak browser)
              </span>
              <input
                type="checkbox"
                checked={preferBluetooth}
                onChange={(e) => setPreferBluetooth(e.target.checked)}
                className="h-4 w-4 accent-[#006398]"
              />
            </label>
          )}

          {/* Ringkasan & Tombol Selesaikan */}
          <div className="border-t border-[#E2E8F0] pt-3 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-[#475569]">
                Total Denda / Tambahan:
              </span>
              <span className="font-display text-2xl font-bold text-[#0F172A] tabular-nums">
                {formatRupiah(totalPenalty)}
              </span>
            </div>

            {totalPenalty > 0 ? (
              <div className="space-y-2">
                <Button
                  type="button"
                  size="lg"
                  disabled={!ktpReturned || isPenaltyCashShort}
                  onClick={() => handleConfirm(true)}
                  className="w-full"
                >
                  <Printer className="h-4 w-4" />
                  Terima Alat & Cetak Struk Denda
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  disabled={!ktpReturned || isPenaltyCashShort}
                  onClick={() => handleConfirm(false)}
                  className="w-full font-semibold"
                >
                  <CheckCircle2 className="h-4 w-4 text-[#006C49]" />
                  Terima Tanpa Cetak
                </Button>
              </div>
            ) : (
              <Button
                type="button"
                size="lg"
                disabled={!ktpReturned}
                onClick={() => handleConfirm(false)}
                className="w-full"
              >
                Terima Alat & Selesaikan
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
