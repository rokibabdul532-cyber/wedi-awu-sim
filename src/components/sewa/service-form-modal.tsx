"use client";

import React, { useEffect, useState } from "react";
import { PackagePlus, Pencil, Save } from "lucide-react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ServiceFormInput } from "@/context/app-context";
import { cn, formatRupiah } from "@/lib/utils";
import type { RentalService, ServiceCategory } from "@/types";

const SERVICE_CATEGORIES: ServiceCategory[] = [
  "Selancar",
  "Snorkeling",
  "Gazebo",
  "Camping",
  "Perahu",
  "Pelampung",
  "Lainnya",
];

const DURATION_PRESETS = [
  { label: "per jam", hours: 1 },
  { label: "per 2 jam", hours: 2 },
  { label: "per 3 jam", hours: 3 },
  { label: "per paket", hours: 3 },
  { label: "per hari", hours: 8 },
  { label: "per malam", hours: 12 },
];

interface ServiceFormModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingService: RentalService | null;
  activeRentedCount: number;
  onSubmit: (data: ServiceFormInput) => Promise<{ ok: boolean; error?: string }>;
}

export function ServiceFormModal({
  open,
  onOpenChange,
  editingService,
  activeRentedCount,
  onSubmit,
}: ServiceFormModalProps) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState<ServiceCategory>("Selancar");
  const [priceText, setPriceText] = useState("100000");
  const [unitLabel, setUnitLabel] = useState("per 2 jam");
  const [durationHours, setDurationHours] = useState("2");
  const [lateFeeText, setLateFeeText] = useState("20000");
  const [totalStockText, setTotalStockText] = useState("5");
  const [description, setDescription] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;

    if (editingService) {
      setName(editingService.name);
      setCategory(editingService.category);
      setPriceText(String(editingService.price));
      setUnitLabel(editingService.unitLabel);
      setDurationHours(String(editingService.defaultDurationHours));
      setLateFeeText(String(editingService.lateFeePerHour));
      setTotalStockText(String(editingService.totalStock));
      setDescription(editingService.description);
      setIsActive(editingService.isActive);
    } else {
      setName("");
      setCategory("Pelampung");
      setPriceText("50000");
      setUnitLabel("per 3 jam");
      setDurationHours("3");
      setLateFeeText("15000");
      setTotalStockText("5");
      setDescription("");
      setIsActive(true);
    }
  }, [open, editingService]);

  const numericPrice = Math.max(0, Number(priceText.replace(/\D/g, "")) || 0);
  const numericLateFee = Math.max(
    0,
    Number(lateFeeText.replace(/\D/g, "")) || 0
  );
  const numericStock = Math.max(0, Number(totalStockText.replace(/\D/g, "")) || 0);
  const numericHours = Math.max(1, Number(durationHours) || 1);

  const lockedRented = editingService
    ? Math.max(
        activeRentedCount,
        editingService.totalStock - editingService.availableStock
      )
    : 0;
  const previewAvailable = Math.max(0, numericStock - lockedRented);
  const stockTooLow = Boolean(editingService && numericStock < lockedRented);

  async function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!name.trim()) {
      toast.error("Nama alat atau jasa sewa wajib diisi.");
      return;
    }
    if (numericPrice <= 0) {
      toast.error("Harga sewa harus lebih dari Rp 0.");
      return;
    }
    if (!unitLabel.trim()) {
      toast.error("Satuan / durasi wajib diisi.");
      return;
    }
    if (numericStock < 1) {
      toast.error("Stok total minimal 1 unit.");
      return;
    }
    if (stockTooLow) {
      toast.error(
        `Stok total tidak boleh kurang dari jumlah sedang disewa (${lockedRented} unit).`
      );
      return;
    }

    setSaving(true);
    try {
      const res = await onSubmit({
        name: name.trim(),
        category,
        description: description.trim(),
        price: numericPrice,
        unitLabel: unitLabel.trim(),
        defaultDurationHours: numericHours,
        lateFeePerHour: numericLateFee,
        totalStock: numericStock,
        isActive,
      });

      if (res.ok) {
        onOpenChange(false);
      } else if (res.error) {
        toast.error(res.error);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg p-6">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {editingService ? (
              <Pencil className="h-5 w-5 text-[#0284C7]" />
            ) : (
              <PackagePlus className="h-5 w-5 text-[#0284C7]" />
            )}
            {editingService
              ? "Edit Alat & Harga Sewa"
              : "Tambah Alat Sewa Baru"}
          </DialogTitle>
          <DialogDescription>
            {editingService
              ? "Perubahan nama, harga, durasi, dan stok langsung tampil di katalog kasir."
              : "Tambahkan perlengkapan atau jasa wisata baru ke katalog penyewaan Pantai Wedi Awu."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={(e) => void handleFormSubmit(e)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="svc-name">Nama Alat / Jasa</Label>
              <Input
                id="svc-name"
                required
                placeholder="Contoh: Papan Surfing, Pelampung, Gazebo, Perahu"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Kategori</Label>
              <Select
                value={category}
                onValueChange={(v) => setCategory(v as ServiceCategory)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SERVICE_CATEGORIES.map((cat) => (
                    <SelectItem key={cat} value={cat}>
                      {cat}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="svc-price">Harga Sewa (Rp)</Label>
              <Input
                id="svc-price"
                required
                inputMode="numeric"
                placeholder="150000"
                value={priceText}
                onChange={(e) =>
                  setPriceText(e.target.value.replace(/\D/g, ""))
                }
                className="font-display font-bold tabular-nums"
              />
              <p className="text-xs font-semibold text-[#006398] tabular-nums">
                {formatRupiah(numericPrice)} {unitLabel}
              </p>
            </div>
          </div>

          {/* Preset Satuan / Durasi */}
          <div className="space-y-2">
            <Label>Pilih Satuan / Durasi Cepat</Label>
            <div className="flex flex-wrap gap-1.5">
              {DURATION_PRESETS.map((preset) => {
                const active =
                  unitLabel.toLowerCase() === preset.label.toLowerCase();
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setUnitLabel(preset.label);
                      setDurationHours(String(preset.hours));
                    }}
                    className={cn(
                      "rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                      active
                        ? "border-[#006398] bg-[#E7F2FF] text-[#006398]"
                        : "border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]"
                    )}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="svc-unit">Label Satuan</Label>
              <Input
                id="svc-unit"
                required
                placeholder="per 3 jam"
                value={unitLabel}
                onChange={(e) => setUnitLabel(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="svc-hours">Durasi (Jam)</Label>
              <Input
                id="svc-hours"
                type="number"
                min={1}
                max={72}
                value={durationHours}
                onChange={(e) => setDurationHours(e.target.value)}
                className="font-display font-bold tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="svc-late">Denda / Jam (Rp)</Label>
              <Input
                id="svc-late"
                inputMode="numeric"
                value={lateFeeText}
                onChange={(e) =>
                  setLateFeeText(e.target.value.replace(/\D/g, ""))
                }
                className="font-display font-bold tabular-nums"
              />
            </div>
          </div>

          {/* Stok Total & Info Penyesuaian Aman */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-start">
            <div className="space-y-1.5">
              <Label htmlFor="svc-stock">Stok Total (Unit)</Label>
              <Input
                id="svc-stock"
                type="number"
                min={Math.max(1, lockedRented)}
                required
                value={totalStockText}
                onChange={(e) =>
                  setTotalStockText(e.target.value.replace(/\D/g, ""))
                }
                className={cn(
                  "font-display font-bold tabular-nums",
                  stockTooLow && "border-[#EF4444] focus-visible:ring-[#EF4444]"
                )}
              />
              {editingService ? (
                <p
                  className={cn(
                    "text-[11px] font-medium tabular-nums",
                    stockTooLow ? "text-[#B91A24]" : "text-[#475569]"
                  )}
                >
                  Sedang disewa: <strong>{lockedRented}</strong> unit · Tersedia
                  baru: <strong>{previewAvailable}</strong> unit
                </p>
              ) : (
                <p className="text-[11px] text-[#64748B]">
                  Seluruh unit awal akan langsung berstatus tersedia.
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="svc-desc">Keterangan Singkat (Opsional)</Label>
              <Input
                id="svc-desc"
                placeholder="Misal: Termasuk pelampung & dayung"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>

          {/* Status Aktif / Tersedia */}
          <label
            htmlFor="svc-active"
            className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5"
          >
            <div>
              <p className="text-sm font-semibold text-[#0F172A]">
                Status Aktif / Tersedia
              </p>
              <p className="text-xs text-[#64748B]">
                Tampilkan alat ini di daftar katalog penyewaan yang dilihat
                Kasir
              </p>
            </div>
            <Checkbox
              id="svc-active"
              checked={isActive}
              onCheckedChange={(checked) => setIsActive(Boolean(checked))}
            />
          </label>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Batal
            </Button>
            <Button type="submit" disabled={saving || stockTooLow}>
              <Save className="h-4 w-4" />
              {saving
                ? "Menyimpan..."
                : editingService
                  ? "Simpan Perubahan"
                  : "Tambah ke Katalog"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
