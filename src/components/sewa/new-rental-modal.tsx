"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  IdCard,
  Minus,
  Plus,
  Printer,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn, formatRupiah } from "@/lib/utils";
import type { PaymentMethod, RentalService } from "@/types";

export interface RentalCartEntry {
  service: RentalService;
  quantity: number;
  durationValue: number;
}

interface NewRentalModalProps {
  entries: RentalCartEntry[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdateQuantity: (serviceId: string, delta: number) => void;
  onUpdateDuration: (serviceId: string, delta: number) => void;
  onRemoveItem: (serviceId: string) => void;
  onSubmit: (data: {
    items: Array<{
      serviceId: string;
      quantity: number;
      durationValue: number;
    }>;
    customerName: string;
    customerPhone: string;
    paymentMethod: PaymentMethod;
    cashReceived: number;
    changeAmount: number;
    notes?: string;
    shouldPrint: boolean;
    preferBluetooth: boolean;
  }) => Promise<boolean> | boolean;
}

export function NewRentalModal({
  entries,
  open,
  onOpenChange,
  onUpdateQuantity,
  onUpdateDuration,
  onRemoveItem,
  onSubmit,
}: NewRentalModalProps) {
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [cashInput, setCashInput] = useState<string>("");
  const [notes, setNotes] = useState("");
  const [ktpHandedOver, setKtpHandedOver] = useState(false);
  const [preferBluetooth, setPreferBluetooth] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const totalUnits = entries.reduce((sum, e) => sum + e.quantity, 0);
  const grandTotal = entries.reduce(
    (sum, e) => sum + e.service.price * e.quantity * e.durationValue,
    0
  );

  const hasTypedCash = cashInput.trim().length > 0;
  const numericCash = hasTypedCash
    ? Math.max(0, Number(cashInput.replace(/\D/g, "")) || 0)
    : grandTotal;
  const cashChange = paymentMethod === "cash" ? numericCash - grandTotal : 0;
  const isCashShort =
    paymentMethod === "cash" && hasTypedCash && numericCash < grandTotal;

  async function submitWithPrintOption(shouldPrint: boolean) {
    if (submitting) return;
    if (entries.length === 0) {
      toast.error("Pilih minimal 1 alat untuk disewa.");
      return;
    }
    if (!customerName.trim() || !customerPhone.trim()) {
      toast.error("Nama penyewa dan nomor HP wajib diisi.");
      return;
    }
    if (!ktpHandedOver) {
      toast.error(
        "Pastikan jaminan fisik KTP / SIM penyewa sudah diserahkan ke petugas."
      );
      return;
    }
    if (isCashShort) {
      toast.error("Nominal uang diterima kurang dari total biaya sewa.");
      return;
    }

    setSubmitting(true);
    try {
      const ok = await onSubmit({
        items: entries.map((entry) => ({
          serviceId: entry.service.id,
          quantity: entry.quantity,
          durationValue: entry.durationValue,
        })),
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        paymentMethod,
        cashReceived: paymentMethod === "cash" ? numericCash : grandTotal,
        changeAmount: paymentMethod === "cash" ? Math.max(0, cashChange) : 0,
        notes: notes.trim() || undefined,
        shouldPrint,
        preferBluetooth,
      });

      if (!ok) return;

      setCustomerName("");
      setCustomerPhone("");
      setPaymentMethod("cash");
      setCashInput("");
      setNotes("");
      setKtpHandedOver(false);
      onOpenChange(false);
    } finally {
      setSubmitting(false);
    }
  }

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    void submitWithPrintOption(true);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl p-6">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-[#0284C7]" />
            Konfirmasi Sewa Baru ({totalUnits} Unit)
          </DialogTitle>
          <DialogDescription>
            Atur jumlah unit & durasi tiap alat, lalu lengkapi identitas penyewa.
            Jaminan KTP/SIM fisik diserahkan langsung ke petugas.
          </DialogDescription>
        </DialogHeader>

        {/* Daftar Multi-Item dalam Keranjang */}
        <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1">
          {entries.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-5 text-center text-sm text-[#64748B]">
              Belum ada alat di keranjang. Tutup modal ini untuk memilih alat
              dari katalog.
            </div>
          ) : (
            entries.map(({ service, quantity, durationValue }) => {
              const subtotal = service.price * quantity * durationValue;
              const totalHours = service.defaultDurationHours * durationValue;

              return (
                <div
                  key={service.id}
                  className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-display text-sm font-bold text-[#0F172A] truncate">
                        {service.name}
                      </p>
                      <p className="text-xs text-[#475569] tabular-nums">
                        {formatRupiah(service.price)} · {service.unitLabel} ·
                        Tersedia {service.availableStock} unit
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-display text-sm font-bold text-[#006398] tabular-nums">
                        {formatRupiah(subtotal)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(service.id)}
                        className="rounded-md p-1.5 text-[#64748B] hover:bg-[#FFEDEB] hover:text-[#B91A24] transition-colors"
                        aria-label={`Hapus ${service.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Stepper Jumlah Unit & Durasi per Item */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="flex items-center justify-between rounded-md border border-[#E2E8F0] bg-white px-2.5 h-9">
                      <span className="text-[11px] font-semibold text-[#64748B]">
                        Jumlah
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(service.id, -1)}
                          className="flex h-6 w-6 items-center justify-center rounded-sm border border-[#E2E8F0] hover:bg-[#F1F5F9]"
                          aria-label="Kurangi jumlah unit"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="font-display text-xs font-bold tabular-nums min-w-[3ch] text-center">
                          {quantity} unit
                        </span>
                        <button
                          type="button"
                          disabled={quantity >= service.availableStock}
                          onClick={() => onUpdateQuantity(service.id, 1)}
                          className="flex h-6 w-6 items-center justify-center rounded-sm border border-[#0284C7] text-[#006398] hover:bg-[#E7F2FF] disabled:opacity-40"
                          aria-label="Tambah jumlah unit"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between rounded-md border border-[#E2E8F0] bg-white px-2.5 h-9">
                      <span className="text-[11px] font-semibold text-[#64748B]">
                        Durasi ({totalHours}j)
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={durationValue <= 1}
                          onClick={() => onUpdateDuration(service.id, -1)}
                          className="flex h-6 w-6 items-center justify-center rounded-sm border border-[#E2E8F0] hover:bg-[#F1F5F9] disabled:opacity-40"
                          aria-label="Kurangi durasi"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="font-display text-xs font-bold tabular-nums min-w-[2.5ch] text-center">
                          {durationValue}×
                        </span>
                        <button
                          type="button"
                          disabled={durationValue >= 10}
                          onClick={() => onUpdateDuration(service.id, 1)}
                          className="flex h-6 w-6 items-center justify-center rounded-sm border border-[#0284C7] text-[#006398] hover:bg-[#E7F2FF] disabled:opacity-40"
                          aria-label="Tambah durasi"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <form onSubmit={handleFormSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <Label htmlFor="rental-name">Nama Penyewa</Label>
              <Input
                id="rental-name"
                required
                placeholder="Contoh: Andi Pratama"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rental-phone">No. HP / WhatsApp</Label>
              <Input
                id="rental-phone"
                required
                inputMode="tel"
                placeholder="0812-xxxx-xxxx"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <Label>Metode Pembayaran</Label>
              <div className="grid grid-cols-3 gap-1 rounded-md border border-[#E2E8F0] bg-[#F1F5F9] p-1 h-11">
                {(
                  [
                    { id: "cash", label: "Tunai" },
                    { id: "qris", label: "QRIS" },
                    { id: "transfer", label: "Transfer" },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPaymentMethod(m.id)}
                    className={cn(
                      "rounded-sm text-xs font-semibold transition-all",
                      paymentMethod === m.id
                        ? "bg-white text-[#006398] shadow-xs"
                        : "text-[#475569]"
                    )}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rental-notes">Catatan (Opsional)</Label>
              <Input
                id="rental-notes"
                placeholder="Misal: Rombongan keluarga 6 orang"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>

          {/* Konfirmasi Penyerahan Jaminan Fisik KTP / SIM ke Petugas (Tanpa Upload) */}
          <label
            htmlFor="ktp-handed-over"
            className={cn(
              "flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition-colors",
              ktpHandedOver
                ? "border-[#0284C7] bg-[#E7F2FF]"
                : "border-[#CBD5E1] bg-[#F8FAFC]"
            )}
          >
            <Checkbox
              id="ktp-handed-over"
              checked={ktpHandedOver}
              onCheckedChange={(checked) => setKtpHandedOver(Boolean(checked))}
              className="mt-0.5"
            />
            <div className="space-y-0.5">
              <span className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#0F172A]">
                <IdCard className="h-4 w-4 text-[#006398]" />
                Jaminan fisik KTP / SIM sudah diserahkan ke petugas
              </span>
              <span className="block text-[11px] text-[#475569]">
                KTP/SIM disimpan di loket sewa dan dikembalikan saat seluruh
                alat selesai disewa.
              </span>
            </div>
          </label>

          {/* Opsi Printer Bluetooth */}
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

          {/* Grand Total & Kalkulasi Uang Diterima / Kembalian Tunai */}
          <div className="flex items-center justify-between rounded-lg border border-[#0284C7]/30 bg-[#E7F2FF]/60 px-4 py-3">
            <div>
              <span className="text-xs font-semibold text-[#001D31] block">
                Total Biaya Sewa ({totalUnits} unit · {entries.length} jenis)
              </span>
              <span className="text-[11px] text-[#475569]">
                Dicatat sebagai 1 transaksi pembayaran sewa
              </span>
            </div>
            <span className="font-display text-2xl font-bold text-[#006398] tabular-nums">
              {formatRupiah(grandTotal)}
            </span>
          </div>

          {paymentMethod === "cash" && grandTotal > 0 && (
            <div className="space-y-2.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="rental-cash-received" className="text-xs">
                  Uang Tunai Diterima (kosong = Uang Pas)
                </Label>
                {hasTypedCash && (
                  <button
                    type="button"
                    onClick={() => setCashInput("")}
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
                  id="rental-cash-received"
                  inputMode="numeric"
                  placeholder={grandTotal
                    .toString()
                    .replace(/\B(?=(\d{3})+(?!\d))/g, ".")}
                  value={
                    hasTypedCash && numericCash > 0
                      ? numericCash
                          .toString()
                          .replace(/\B(?=(\d{3})+(?!\d))/g, ".")
                      : ""
                  }
                  onChange={(e) =>
                    setCashInput(e.target.value.replace(/\D/g, ""))
                  }
                  className="h-11 pl-10 font-display text-lg font-bold tabular-nums bg-white"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: "Uang Pas", val: grandTotal },
                  { label: "Rp 100.000", val: 100000 },
                  { label: "Rp 200.000", val: 200000 },
                  { label: "Rp 500.000", val: 500000 },
                ].map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => setCashInput(String(chip.val))}
                    className={cn(
                      "rounded-full border px-3 py-1 text-xs font-semibold transition-colors tabular-nums",
                      hasTypedCash && numericCash === chip.val
                        ? "border-[#0284C7] bg-[#E7F2FF] text-[#006398]"
                        : "border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F1F5F9]"
                    )}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              {isCashShort && (
                <div className="flex items-center justify-between rounded-md border border-[#EF4444]/30 bg-[#FFEDEB] px-3.5 py-2.5">
                  <span className="text-xs font-semibold text-[#410004]">
                    Uang Kurang
                  </span>
                  <span className="font-display text-lg font-bold text-[#B91A24] tabular-nums">
                    {formatRupiah(Math.abs(cashChange))}
                  </span>
                </div>
              )}

              {!isCashShort && cashChange > 0 && (
                <div className="flex items-center justify-between rounded-md border border-[#10B981]/40 bg-[#BEFFDB] px-3.5 py-2.5">
                  <span className="text-xs font-semibold text-[#002113]">
                    Kembalian
                  </span>
                  <span className="font-display text-xl font-bold text-[#006C49] tabular-nums">
                    {formatRupiah(cashChange)}
                  </span>
                </div>
              )}
            </div>
          )}

          <div className="space-y-2">
            <Button
              type="submit"
              size="lg"
              disabled={entries.length === 0 || !ktpHandedOver || isCashShort}
              className="w-full"
            >
              <Printer className="h-4 w-4" />
              Selesaikan & Cetak Struk ({totalUnits} Unit)
            </Button>
            <Button
              type="button"
              variant="outline"
              size="lg"
              disabled={entries.length === 0 || !ktpHandedOver || isCashShort}
              onClick={() => submitWithPrintOption(false)}
              className="w-full font-semibold"
            >
              <CheckCircle2 className="h-4 w-4 text-[#006C49]" />
              Simpan Tanpa Cetak
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
