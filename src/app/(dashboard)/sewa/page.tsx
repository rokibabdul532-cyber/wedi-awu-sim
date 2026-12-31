"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  LifeBuoy,
  Minus,
  PackagePlus,
  Pencil,
  Phone,
  Plus,
  PowerOff,
  Printer,
  RotateCcw,
  Search,
  ShoppingBag,
  Trash2,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/context/app-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  NewRentalModal,
  type RentalCartEntry,
} from "@/components/sewa/new-rental-modal";
import { ReturnRentalModal } from "@/components/sewa/return-rental-modal";
import { ServiceFormModal } from "@/components/sewa/service-form-modal";
import {
  printRentalPenaltyReceipt,
  printRentalReceipt,
} from "@/lib/printer";
import { cn, formatRupiah, formatTimeShort } from "@/lib/utils";
import type { RentalRecord, RentalService } from "@/types";

const CATEGORIES = [
  "Semua",
  "Selancar",
  "Snorkeling",
  "Gazebo",
  "Camping",
  "Perahu",
  "Pelampung",
  "Lainnya",
] as const;

interface CartStateItem {
  quantity: number;
  durationValue: number;
}

export default function SewaPage() {
  const {
    currentUser,
    services,
    rentals,
    createBulkRental,
    returnRental,
    addService,
    updateService,
    deleteService,
  } = useApp();

  const isAdmin = currentUser?.role === "admin";

  const [activeTab, setActiveTab] = useState<"katalog" | "disewa" | "terlambat">(
    "katalog"
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] =
    useState<(typeof CATEGORIES)[number]>("Semua");

  // Keranjang multi-item penyewaan
  const [cart, setCart] = useState<Record<string, CartStateItem>>({});
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  const [returningRental, setReturningRental] = useState<RentalRecord | null>(
    null
  );

  // State khusus Admin: CRUD Katalog Alat Sewa
  const [serviceModalOpen, setServiceModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<RentalService | null>(
    null
  );
  const [deletingService, setDeletingService] = useState<RentalService | null>(
    null
  );

  // Resolusi daftar item di keranjang secara reaktif terhadap data services terbaru
  const cartEntries = useMemo<RentalCartEntry[]>(() => {
    const list: RentalCartEntry[] = [];
    for (const [serviceId, item] of Object.entries(cart)) {
      const svc = services.find((s) => s.id === serviceId);
      if (svc && svc.isActive && svc.availableStock > 0 && item.quantity > 0) {
        list.push({
          service: svc,
          quantity: Math.min(item.quantity, svc.availableStock),
          durationValue: Math.max(1, item.durationValue),
        });
      }
    }
    return list;
  }, [cart, services]);

  const totalCartUnits = useMemo(
    () => cartEntries.reduce((sum, e) => sum + e.quantity, 0),
    [cartEntries]
  );

  const totalCartAmount = useMemo(
    () =>
      cartEntries.reduce(
        (sum, e) => sum + e.service.price * e.quantity * e.durationValue,
        0
      ),
    [cartEntries]
  );

  const activeRentals = useMemo(
    () => rentals.filter((r) => r.status === "active" || r.status === "overdue"),
    [rentals]
  );

  const overdueRentals = useMemo(
    () =>
      activeRentals.filter(
        (r) =>
          r.status === "overdue" || new Date(r.dueTime).getTime() < Date.now()
      ),
    [activeRentals]
  );

  const activeCountByService = useMemo(() => {
    const map: Record<string, number> = {};
    for (const r of activeRentals) {
      map[r.serviceId] = (map[r.serviceId] || 0) + 1;
    }
    return map;
  }, [activeRentals]);

  const totalStock = services
    .filter((s) => s.isActive)
    .reduce((sum, s) => sum + s.totalStock, 0);
  const rentedUnits = services
    .filter((s) => s.isActive)
    .reduce((sum, s) => sum + (s.totalStock - s.availableStock), 0);
  const totalRentalIncome = rentals.reduce((sum, r) => sum + r.totalPaid, 0);

  const filteredServices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return services.filter((s) => {
      if (!isAdmin && !s.isActive) return false;
      const matchCat =
        selectedCategory === "Semua" || s.category === selectedCategory;
      const matchQuery =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q);
      return matchCat && matchQuery;
    });
  }, [services, isAdmin, searchQuery, selectedCategory]);

  const filteredRentals = useMemo(() => {
    const base = activeTab === "terlambat" ? overdueRentals : activeRentals;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (r) =>
        r.customerName.toLowerCase().includes(q) ||
        r.serviceName.toLowerCase().includes(q) ||
        r.unitCode.toLowerCase().includes(q) ||
        r.rentalCode.toLowerCase().includes(q)
    );
  }, [activeTab, activeRentals, overdueRentals, searchQuery]);

  // === AKSI KERANJANG MULTI-ITEM ===
  function updateCartQuantity(serviceId: string, delta: number) {
    const svc = services.find((s) => s.id === serviceId);
    if (!svc || !svc.isActive) return;

    setCart((prev) => {
      const current = prev[serviceId] || { quantity: 0, durationValue: 1 };
      const nextQty = Math.min(
        svc.availableStock,
        Math.max(0, current.quantity + delta)
      );
      if (nextQty === 0) {
        const next = { ...prev };
        delete next[serviceId];
        return next;
      }
      return {
        ...prev,
        [serviceId]: { ...current, quantity: nextQty },
      };
    });
  }

  function updateCartDuration(serviceId: string, delta: number) {
    setCart((prev) => {
      const current = prev[serviceId];
      if (!current) return prev;
      return {
        ...prev,
        [serviceId]: {
          ...current,
          durationValue: Math.min(10, Math.max(1, current.durationValue + delta)),
        },
      };
    });
  }

  function removeCartItem(serviceId: string) {
    setCart((prev) => {
      const next = { ...prev };
      delete next[serviceId];
      return next;
    });
  }

  function clearCart() {
    setCart({});
  }

  // === AKSI ADMIN KELOLA ALAT ===
  function handleOpenAddService() {
    setEditingService(null);
    setServiceModalOpen(true);
  }

  function handleOpenEditService(item: RentalService) {
    setEditingService(item);
    setServiceModalOpen(true);
  }

  async function handleConfirmDeleteService() {
    if (!deletingService) return;
    const res = await deleteService(deletingService.id);
    if (res.ok) {
      removeCartItem(deletingService.id);
      toast.success(`Alat "${deletingService.name}" berhasil dihapus.`);
      setDeletingService(null);
    } else if (res.error) {
      toast.error(res.error);
    }
  }

  async function handleDeactivateInstead() {
    if (!deletingService) return;
    const res = await updateService(deletingService.id, {
      name: deletingService.name,
      category: deletingService.category,
      description: deletingService.description,
      price: deletingService.price,
      unitLabel: deletingService.unitLabel,
      defaultDurationHours: deletingService.defaultDurationHours,
      lateFeePerHour: deletingService.lateFeePerHour,
      totalStock: deletingService.totalStock,
      isActive: false,
    });
    if (res.ok) {
      removeCartItem(deletingService.id);
      toast.success(
        `"${deletingService.name}" dinonaktifkan dari katalog kasir.`
      );
      setDeletingService(null);
    }
  }

  const deletingActiveCount = deletingService
    ? activeCountByService[deletingService.id] || 0
    : 0;

  return (
    <div className={cn("space-y-6", totalCartUnits > 0 && "pb-28")}>
      {/* Header Halaman + Tombol "+ Tambah Alat" KHUSUS ADMIN */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0F172A]">
            Penyewaan Jasa & Perlengkapan
          </h1>
          <p className="text-sm text-[#475569] mt-0.5">
            {isAdmin
              ? "Pilih 1 atau beberapa alat sekaligus untuk disewa, serta kelola katalog, harga, dan stok."
              : "Pilih 1 atau beberapa perlengkapan pantai sekaligus dalam satu transaksi penyewaan."}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 w-full sm:w-auto">
          {totalCartUnits > 0 && (
            <Button
              type="button"
              variant="oceanOutline"
              onClick={() => setCheckoutOpen(true)}
              className="w-full sm:w-auto"
            >
              <ShoppingBag className="h-4 w-4" />
              Keranjang ({totalCartUnits})
            </Button>
          )}

          {isAdmin && (
            <Button
              type="button"
              onClick={handleOpenAddService}
              className="w-full sm:w-auto shrink-0"
            >
              <PackagePlus className="h-4 w-4" />
              Tambah Alat
            </Button>
          )}
        </div>
      </div>

      {/* Kartu KPI Ringkasan Penyewaan */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <Card className="p-5 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#475569]">
              Pemasukan Sewa
            </span>
            <Wallet className="h-4 w-4 text-[#0D9488]" />
          </div>
          <p className="font-display text-2xl font-bold text-[#0F172A] tabular-nums">
            {formatRupiah(totalRentalIncome)}
          </p>
          <p className="text-xs font-semibold text-[#006C49] tabular-nums">
            {rentals.length} unit transaksi tercatat
          </p>
        </Card>

        <Card className="p-5 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#475569]">
              Unit Sedang Disewa
            </span>
            <LifeBuoy className="h-4 w-4 text-[#0284C7]" />
          </div>
          <p className="font-display text-2xl font-bold text-[#0F172A] tabular-nums">
            {rentedUnits} / {totalStock} unit
          </p>
          <p className="text-xs text-[#64748B]">
            Total inventaris perlengkapan aktif
          </p>
        </Card>

        <Card className="p-5 space-y-1.5 sm:col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#475569]">
              Status Pengembalian
            </span>
            <AlertTriangle
              className={cn(
                "h-4 w-4",
                overdueRentals.length > 0 ? "text-[#B91A24]" : "text-[#006C49]"
              )}
            />
          </div>
          <p
            className={cn(
              "font-display text-2xl font-bold tabular-nums",
              overdueRentals.length > 0 ? "text-[#B91A24]" : "text-[#006C49]"
            )}
          >
            {overdueRentals.length} terlambat
          </p>
          <p className="text-xs text-[#64748B]">
            {overdueRentals.length > 0
              ? "Segera proses pengembalian & hitung denda"
              : "Semua penyewaan berjalan tepat waktu"}
          </p>
        </Card>
      </div>

      {/* Bar Filter Tab & Pencarian Lebar Penuh */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="grid grid-cols-3 gap-1 rounded-lg border border-[#E2E8F0] bg-[#F1F5F9] p-1 lg:w-auto lg:min-w-[440px]">
          <button
            type="button"
            onClick={() => setActiveTab("katalog")}
            className={cn(
              "flex min-h-10 flex-wrap items-center justify-center gap-1 rounded-md px-1.5 sm:px-3 py-1.5 text-center text-xs sm:text-sm leading-tight font-semibold transition-all",
              activeTab === "katalog"
                ? "bg-white text-[#006398] shadow-xs"
                : "text-[#475569] hover:text-[#0F172A]"
            )}
          >
            <span>Katalog Alat</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("disewa")}
            className={cn(
              "flex min-h-10 flex-wrap items-center justify-center gap-1 rounded-md px-1.5 sm:px-3 py-1.5 text-center text-xs sm:text-sm leading-tight font-semibold transition-all",
              activeTab === "disewa"
                ? "bg-white text-[#006398] shadow-xs"
                : "text-[#475569] hover:text-[#0F172A]"
            )}
          >
            <span>Disewa</span>
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#FFEEDE] px-1.5 text-[11px] font-bold text-[#855300] tabular-nums">
              {activeRentals.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("terlambat")}
            className={cn(
              "flex min-h-10 flex-wrap items-center justify-center gap-1 rounded-md px-1.5 sm:px-3 py-1.5 text-center text-xs sm:text-sm leading-tight font-semibold transition-all",
              activeTab === "terlambat"
                ? "bg-white text-[#B91A24] shadow-xs"
                : "text-[#475569] hover:text-[#0F172A]"
            )}
          >
            <span>Terlambat</span>
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#FFEDEB] px-1.5 text-[11px] font-bold text-[#B91A24] tabular-nums">
              {overdueRentals.length}
            </span>
          </button>
        </div>

        <div className="relative flex-1 lg:max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <Input
            placeholder={
              activeTab === "katalog"
                ? "Cari papan surfing, pelampung, gazebo, perahu..."
                : "Cari nama penyewa, kode unit, atau jenis alat..."
            }
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>

      {activeTab === "katalog" && (
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={cn(
                  "rounded-full border px-4 py-1.5 text-xs sm:text-sm font-semibold transition-all",
                  active
                    ? "border-[#006398] bg-[#006398] text-white"
                    : "border-[#E2E8F0] bg-white text-[#475569] hover:border-[#CBD5E1]"
                )}
              >
                {cat}
              </button>
            );
          })}
        </div>
      )}

      {/* TAB 1: KATALOG ALAT (MULTI-ITEM SELECTION) */}
      {activeTab === "katalog" && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredServices.length === 0 ? (
            <Card className="md:col-span-2 xl:col-span-3 p-10 text-center space-y-3">
              <p className="font-display text-base font-bold text-[#0F172A]">
                {services.length === 0
                  ? "Katalog alat sewa masih kosong"
                  : "Alat tidak ditemukan"}
              </p>
              <p className="text-sm text-[#475569]">
                {services.length === 0
                  ? isAdmin
                    ? "Tambahkan perlengkapan sewa pertama (misalnya papan surfing, pelampung, gazebo, atau tenda) untuk mulai menyewakan."
                    : "Hubungi Admin untuk menambahkan daftar alat sewa terlebih dahulu."
                  : "Coba ubah kata kunci pencarian atau kategori filter."}
              </p>
              {services.length === 0 && isAdmin && (
                <div className="pt-1">
                  <Button type="button" onClick={handleOpenAddService}>
                    <PackagePlus className="h-4 w-4" />
                    Tambah Alat Pertama
                  </Button>
                </div>
              )}
            </Card>
          ) : (
            filteredServices.map((item) => {
              const isOut = item.availableStock === 0;
              const isLow =
                item.availableStock > 0 && item.availableStock <= 2;
              const qtyInCart = cart[item.id]?.quantity || 0;
              const isSelected = qtyInCart > 0;

              return (
                <Card
                  key={item.id}
                  className={cn(
                    "p-5 flex flex-col justify-between gap-4 transition-all",
                    !item.isActive
                      ? "border-dashed border-[#CBD5E1] bg-[#F8FAFC] opacity-80"
                      : isSelected
                        ? "border-[#0284C7] bg-[#E7F2FF]/45 ring-1 ring-[#0284C7]/20"
                        : "hover:border-[#CBD5E1]"
                  )}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[11px] font-bold uppercase tracking-wide text-[#006398]">
                            {item.category}
                          </span>
                          <span className="text-[11px] text-[#94A3B8]">•</span>
                          <span className="text-[11px] font-semibold text-[#64748B] tabular-nums">
                            #{item.code}
                          </span>
                        </div>
                        <h2 className="font-display text-base sm:text-lg font-bold text-[#0F172A] leading-snug">
                          {item.name}
                        </h2>
                      </div>

                      {!item.isActive ? (
                        <Badge variant="neutral">Nonaktif</Badge>
                      ) : isOut ? (
                        <Badge variant="coral">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#EF4444]" />
                          Habis
                        </Badge>
                      ) : isLow ? (
                        <Badge variant="amber">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#F59E0B]" />
                          Sisa {item.availableStock}/{item.totalStock}
                        </Badge>
                      ) : (
                        <Badge variant="emerald">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                          Tersedia ({item.availableStock}/{item.totalStock})
                        </Badge>
                      )}
                    </div>

                    <p className="text-xs sm:text-sm text-[#475569]">
                      {item.description}
                    </p>
                  </div>

                  <div className="space-y-3 border-t border-[#F1F5F9] pt-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="font-display text-xl font-bold text-[#0F172A] tabular-nums">
                          {formatRupiah(item.price)}
                        </span>
                        <span className="text-xs text-[#64748B]">
                          {" "}
                          {item.unitLabel}
                        </span>
                      </div>

                      {/* Stepper Keranjang Multi-Item atau Tombol "+ Tambah" */}
                      {isSelected ? (
                        <div className="flex items-center gap-1.5 rounded-md border border-[#0284C7] bg-white p-1 shadow-xs">
                          <button
                            type="button"
                            onClick={() => updateCartQuantity(item.id, -1)}
                            aria-label={`Kurangi ${item.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-sm text-[#0F172A] hover:bg-[#F1F5F9]"
                          >
                            <Minus className="h-4 w-4" />
                          </button>
                          <span className="min-w-[2.5ch] text-center font-display text-sm font-bold text-[#006398] tabular-nums">
                            {qtyInCart}
                          </span>
                          <button
                            type="button"
                            disabled={qtyInCart >= item.availableStock}
                            onClick={() => updateCartQuantity(item.id, 1)}
                            aria-label={`Tambah ${item.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-sm bg-[#006398] text-white hover:bg-[#0284C7] disabled:opacity-40"
                          >
                            <Plus className="h-4 w-4" />
                          </button>
                        </div>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          disabled={isOut || !item.isActive}
                          onClick={() => updateCartQuantity(item.id, 1)}
                          className="h-10 px-4"
                        >
                          <Plus className="h-4 w-4" />
                          Tambah
                        </Button>
                      )}
                    </div>

                    {/* Tombol Kelola Alat (Edit & Hapus) KHUSUS ADMIN */}
                    {isAdmin && (
                      <div className="flex items-center justify-end gap-2 border-t border-[#F1F5F9] pt-2.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleOpenEditService(item)}
                          className="h-8 px-3 text-xs text-[#006398] border-[#0284C7]/30 hover:bg-[#E7F2FF]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setDeletingService(item)}
                          className="h-8 px-3 text-xs text-[#B91A24] border-[#EF4444]/30 hover:bg-[#FFEDEB]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Hapus
                        </Button>
                      </div>
                    )}
                  </div>
                </Card>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2 & 3: SEDANG DISEWA / TERLAMBAT */}
      {(activeTab === "disewa" || activeTab === "terlambat") && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredRentals.length === 0 ? (
            <Card className="md:col-span-2 xl:col-span-3 p-8 text-center space-y-2">
              <p className="font-display text-base font-bold text-[#0F172A]">
                {activeTab === "terlambat"
                  ? "Tidak ada penyewaan terlambat"
                  : "Belum ada unit yang sedang disewa"}
              </p>
              <p className="text-sm text-[#475569]">
                Semua perlengkapan pantai dalam kondisi aman dan terpantau.
              </p>
            </Card>
          ) : (
            filteredRentals.map((rental) => {
              const dueMs = new Date(rental.dueTime).getTime();
              const diffMin = Math.floor((Date.now() - dueMs) / 60000);
              const isOverdue = diffMin > 0 || rental.status === "overdue";

              return (
                <Card
                  key={rental.id}
                  className={cn(
                    "p-5 space-y-4",
                    isOverdue && "border-[#EF4444]/50 bg-[#FFEDEB]/25"
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                        {rental.rentalCode} · {rental.unitCode}
                      </p>
                      <h3 className="font-display text-base font-bold text-[#0F172A]">
                        {rental.serviceName}
                      </h3>
                      <p className="text-sm font-medium text-[#475569]">
                        Penyewa: {rental.customerName}
                      </p>
                    </div>

                    {isOverdue ? (
                      <Badge variant="coral">
                        <AlertTriangle className="h-3 w-3" />
                        Terlambat {Math.max(1, diffMin)} mnt
                      </Badge>
                    ) : (
                      <Badge variant="amber">
                        <Clock className="h-3 w-3" />
                        Sedang Disewa
                      </Badge>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 rounded-md border border-[#E2E8F0] bg-white p-3 text-xs tabular-nums">
                    <div>
                      <span className="block text-[#64748B]">Waktu Sewa</span>
                      <span className="font-bold text-[#0F172A]">
                        {formatTimeShort(rental.startTime)} →{" "}
                        {formatTimeShort(rental.dueTime)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[#64748B]">Kontak HP</span>
                      <span className="inline-flex items-center gap-1 font-bold text-[#0F172A]">
                        <Phone className="h-3 w-3 text-[#0D9488]" />
                        {rental.customerPhone}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <div>
                      <span className="text-xs text-[#64748B] block">
                        Biaya Sewa ({rental.durationValue}× {rental.durationUnit}
                        )
                      </span>
                      <span className="font-display text-base font-bold text-[#0F172A] tabular-nums">
                        {formatRupiah(rental.rentalFee)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        title="Cetak ulang struk sewa"
                        onClick={() =>
                          void printRentalReceipt({
                            bookingCode: rental.rentalCode,
                            customerName: rental.customerName,
                            customerPhone: rental.customerPhone,
                            officerName: rental.officerName,
                            paymentMethod: rental.paymentMethod,
                            totalAmount: rental.rentalFee,
                            createdAt: rental.startTime,
                            notes: rental.notes,
                            items: [
                              {
                                serviceName: `${rental.serviceName} (${rental.unitCode})`,
                                quantity: 1,
                                durationValue: rental.durationValue,
                                unitLabel: rental.durationUnit,
                                subtotal: rental.rentalFee,
                                dueTime: rental.dueTime,
                              },
                            ],
                          })
                        }
                        className="h-10 px-3"
                      >
                        <Printer className="h-4 w-4" />
                      </Button>

                      <Button
                        type="button"
                        variant={isOverdue ? "destructive" : "default"}
                        onClick={() => setReturningRental(rental)}
                      >
                        <RotateCcw className="h-4 w-4" />
                        Pengembalian
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })
          )}
        </div>
      )}

      {/* Sticky Bar Keranjang Sewa Multi-Item */}
      {totalCartUnits > 0 && activeTab === "katalog" && (
        <div className="fixed bottom-0 left-0 lg:left-[260px] right-0 z-20 border-t border-[#0284C7]/30 bg-white/95 backdrop-blur px-4 py-3.5 sm:px-6 lg:px-8 shadow-[0_-6px_24px_rgba(15,23,42,0.08)]">
          <div className="mx-auto flex max-w-[1600px] flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E7F2FF] px-2.5 py-0.5 text-xs font-bold text-[#006398] tabular-nums">
                  <ShoppingBag className="h-3.5 w-3.5" />
                  {totalCartUnits} Unit Dipilih ({cartEntries.length} jenis)
                </span>
                <span className="font-display text-xl sm:text-2xl font-bold text-[#0F172A] tabular-nums">
                  {formatRupiah(totalCartAmount)}
                </span>
              </div>
              <p className="truncate text-xs text-[#475569]">
                {cartEntries
                  .map((e) => `${e.quantity}× ${e.service.name}`)
                  .join(" • ")}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Button
                type="button"
                variant="outline"
                onClick={clearCart}
                className="h-11 px-4 text-xs sm:text-sm"
              >
                Kosongkan
              </Button>
              <Button
                type="button"
                size="lg"
                onClick={() => setCheckoutOpen(true)}
                className="h-11 px-5 sm:px-6 text-sm font-semibold"
              >
                Lanjut Sewa ({totalCartUnits})
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Checkout Sewa Baru (Multi-Item) */}
      <NewRentalModal
        entries={cartEntries}
        open={checkoutOpen}
        onOpenChange={setCheckoutOpen}
        onUpdateQuantity={updateCartQuantity}
        onUpdateDuration={updateCartDuration}
        onRemoveItem={removeCartItem}
        onSubmit={async (payload) => {
          const snapshotEntries = cartEntries;
          const res = await createBulkRental(payload);
          if (res.ok) {
            clearCart();
            const receiptItems = snapshotEntries.map((entry) => {
              const matched = res.records.find(
                (r) => r.serviceId === entry.service.id
              );
              return {
                serviceName: entry.service.name,
                quantity: entry.quantity,
                durationValue: entry.durationValue,
                unitLabel: entry.service.unitLabel,
                subtotal:
                  entry.service.price * entry.quantity * entry.durationValue,
                dueTime:
                  matched?.dueTime ||
                  new Date(
                    Date.now() +
                      entry.service.defaultDurationHours *
                        entry.durationValue *
                        3600000
                  ).toISOString(),
              };
            });
            const grandTotal = receiptItems.reduce(
              (sum, it) => sum + it.subtotal,
              0
            );

            toast.success(
              `Sewa ${res.bookingCode} (${res.records.length} unit alat) berhasil disimpan ke Supabase${
                payload.shouldPrint ? " • Struk sedang dicetak" : ""
              }.`
            );

            if (payload.shouldPrint) {
              void printRentalReceipt(
                {
                  bookingCode: res.bookingCode || "SW-0000",
                  customerName: payload.customerName,
                  customerPhone: payload.customerPhone,
                  officerName: currentUser?.fullName || "Kasir Loket",
                  paymentMethod: payload.paymentMethod,
                  totalAmount: grandTotal,
                  cashReceived: payload.cashReceived,
                  changeAmount: payload.changeAmount,
                  createdAt: new Date().toISOString(),
                  notes: payload.notes,
                  items: receiptItems,
                },
                payload.preferBluetooth
              );
            }
            setActiveTab("disewa");
            return true;
          }
          return false;
        }}
      />

      {/* Modal Pengembalian Alat */}
      <ReturnRentalModal
        rental={returningRental}
        open={Boolean(returningRental)}
        onOpenChange={(open) => {
          if (!open) setReturningRental(null);
        }}
        onCompleteReturn={async (payload) => {
          const returnedTarget = returningRental;
          const res = await returnRental(payload);
          if (!res.ok) return false;

          const totalPenalty = payload.lateFee + payload.extraFee;

          if (totalPenalty > 0 && payload.shouldPrint && returnedTarget) {
            toast.success(
              `Pengembalian selesai & tersimpan (Denda ${formatRupiah(totalPenalty)}) • Struk denda sedang dicetak.`
            );
            void printRentalPenaltyReceipt(
              {
                rentalCode: returnedTarget.rentalCode,
                serviceName: returnedTarget.serviceName,
                unitCode: returnedTarget.unitCode,
                customerName: returnedTarget.customerName,
                officerName: currentUser?.fullName || "Kasir Loket",
                startTime: returnedTarget.startTime,
                dueTime: returnedTarget.dueTime,
                returnedAt: new Date().toISOString(),
                overdueMinutes: payload.overdueMinutes,
                condition: payload.condition,
                lateFee: payload.lateFee,
                extraFee: payload.extraFee,
                totalPenalty,
              },
              payload.preferBluetooth
            );
          } else {
            toast.success(
              totalPenalty > 0
                ? `Alat diterima kembali (Denda ${formatRupiah(totalPenalty)}) & tersimpan ke Supabase.`
                : "Alat berhasil diterima kembali dan tersimpan ke Supabase."
            );
          }
          return true;
        }}
      />

      {/* Modal Tambah / Edit Alat Sewa (KHUSUS ADMIN) */}
      {isAdmin && (
        <ServiceFormModal
          open={serviceModalOpen}
          onOpenChange={setServiceModalOpen}
          editingService={editingService}
          activeRentedCount={
            editingService ? activeCountByService[editingService.id] || 0 : 0
          }
          onSubmit={async (formData) => {
            if (editingService) {
              const res = await updateService(editingService.id, formData);
              if (res.ok) {
                toast.success(
                  `Alat "${formData.name}" (${formatRupiah(formData.price)}) berhasil diperbarui.`
                );
              }
              return res;
            }
            const res = await addService(formData);
            if (res.ok) {
              toast.success(
                `Alat baru "${formData.name}" berhasil ditambahkan ke katalog.`
              );
            }
            return res;
          }}
        />
      )}

      {/* Dialog Konfirmasi Hapus / Nonaktifkan Alat (KHUSUS ADMIN) */}
      {isAdmin && (
        <Dialog
          open={Boolean(deletingService)}
          onOpenChange={(open) => {
            if (!open) setDeletingService(null);
          }}
        >
          <DialogContent className="max-w-md p-6">
            <DialogHeader>
              <DialogTitle>
                {deletingActiveCount > 0
                  ? "Alat Sedang Disewa"
                  : "Konfirmasi Hapus Alat"}
              </DialogTitle>
              <DialogDescription>
                {deletingService?.name} (#{deletingService?.code})
              </DialogDescription>
            </DialogHeader>

            {deletingActiveCount > 0 ? (
              <div className="space-y-4">
                <div className="flex items-start gap-3 rounded-lg border border-[#EF4444]/30 bg-[#FFEDEB] p-3.5 text-xs sm:text-sm text-[#7F1D1D]">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#B91A24]" />
                  <p>
                    Alat ini tidak dapat dihapus karena masih ada{" "}
                    <strong className="tabular-nums">
                      {deletingActiveCount} unit
                    </strong>{" "}
                    yang sedang disewa pengunjung. Selesaikan pengembalian alat
                    terlebih dahulu, atau nonaktifkan sementara agar tidak bisa
                    disewa baru.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setDeletingService(null)}
                  >
                    Tutup
                  </Button>
                  {deletingService?.isActive && (
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => void handleDeactivateInstead()}
                    >
                      <PowerOff className="h-4 w-4" />
                      Nonaktifkan Saja
                    </Button>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-sm text-[#475569]">
                  Apakah Anda yakin ingin menghapus{" "}
                  <strong className="text-[#0F172A]">
                    {deletingService?.name}
                  </strong>{" "}
                  dari katalog alat sewa? Tindakan ini tidak dapat dibatalkan.
                </p>

                <div className="flex flex-col sm:flex-row justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setDeletingService(null)}
                  >
                    Batal
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    onClick={() => void handleConfirmDeleteService()}
                  >
                    <Trash2 className="h-4 w-4" />
                    Hapus Permanen
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
