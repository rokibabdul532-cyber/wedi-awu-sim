"use client";

import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  Banknote,
  BatteryCharging,
  Bike,
  Building2,
  CalendarDays,
  Car,
  DoorClosed,
  Droplets,
  Minus,
  Pencil,
  Plus,
  QrCode,
  ReceiptText,
  RotateCcw,
  ShowerHead,
  Ticket,
  Undo2,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/context/app-context";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PaymentSheets } from "@/components/loket/payment-sheets";
import { showTicketSavedToast } from "@/components/shared/coastal-toasts";
import { printTicketReceipt } from "@/lib/printer";
import {
  cn,
  formatIndonesianDayLabel,
  formatRupiah,
  isWeekendDate,
} from "@/lib/utils";
import type { FacilityType, PaymentMethod } from "@/types";

const ORIGIN_CITIES = ["Malang", "Surabaya", "Blitar", "Sidoarjo", "Lainnya"];
const MOTOR_PASSENGER_PRESETS = [1, 2, 3, 4, 5, 6];
const CAR_PASSENGER_PRESETS = [2, 3, 4, 5, 6, 8];
const CAR_PRICE_PRESETS = [20000, 30000, 40000, 50000, 75000, 100000];

export default function LoketPage() {
  const {
    settings,
    tickets,
    facilityUsages,
    createTicketOrder,
    recordFacilityUsage,
    undoLastFacilityUsage,
  } = useApp();

  const [useWeekendTariff, setUseWeekendTariff] = useState<boolean>(() =>
    isWeekendDate()
  );
  const [motorCount, setMotorCount] = useState<number>(0);
  const [motorPassengersText, setMotorPassengersText] = useState<string>("");
  const [carCount, setCarCount] = useState<number>(0);
  const [carPassengersText, setCarPassengersText] = useState<string>("");
  const [carPriceText, setCarPriceText] = useState<string>("");

  const [originCity, setOriginCity] = useState<string>("");
  const [customCity, setCustomCity] = useState<string>("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [editingOrderId, setEditingOrderId] = useState<string | undefined>();

  const tariffs = settings.tariffs;
  const motorPrice = useWeekendTariff
    ? tariffs.motorWeekend
    : tariffs.motorWeekday;

  const motorPassengers =
    motorCount > 0
      ? Math.max(0, Number(motorPassengersText.replace(/\D/g, "")) || 0)
      : 0;

  const carPassengers =
    carCount > 0
      ? Math.min(
          50,
          Math.max(0, Number(carPassengersText.replace(/\D/g, "")) || 0)
        )
      : 0;

  const numericCarPrice =
    carCount > 0 ? Math.max(0, Number(carPriceText.replace(/\D/g, "")) || 0) : 0;

  const motorSubtotal = motorCount * motorPrice;
  const totalVehicles = motorCount + carCount;
  const totalAmount = motorSubtotal + numericCarPrice;

  const needsMotorPassengers = motorCount > 0 && motorPassengers <= 0;
  const needsCarPassengers = carCount > 0 && carPassengers <= 0;
  const needsCarPrice = carCount > 0 && numericCarPrice <= 0;

  // Hitungan harian Fasilitas MCK (Buang Air Kecil, Buang Air Besar, Mandi)
  const todayKey = new Date().toISOString().slice(0, 10);
  const todayMckStats = useMemo(() => {
    const todayRows = facilityUsages.filter(
      (u) => u.createdAt.slice(0, 10) === todayKey
    );
    const byType: Record<FacilityType, { count: number; total: number }> = {
      kencing: { count: 0, total: 0 },
      bab: { count: 0, total: 0 },
      mandi: { count: 0, total: 0 },
      cashp: { count: 0, total: 0 },
    };

    for (const row of todayRows) {
      if (byType[row.type]) {
        byType[row.type].count += 1;
        byType[row.type].total += row.unitPrice;
      }
    }

    const totalCount =
      byType.kencing.count +
      byType.bab.count +
      byType.mandi.count +
      byType.cashp.count;
    const totalRevenue =
      byType.kencing.total +
      byType.bab.total +
      byType.mandi.total +
      byType.cashp.total;

    return { byType, totalCount, totalRevenue };
  }, [facilityUsages, todayKey]);

  const mckItems: Array<{
    type: FacilityType;
    label: string;
    subtitle: string;
    price: number;
    icon: React.ComponentType<{ className?: string }>;
    iconBg: string;
    iconColor: string;
    buttonClass: string;
  }> = [
    {
      type: "kencing",
      label: "Buang Air Kecil",
      subtitle: "Kencing · 1 klik (+1)",
      price: tariffs.toiletSmallPrice,
      icon: Droplets,
      iconBg: "bg-[#E7F2FF]",
      iconColor: "text-[#0284C7]",
      buttonClass: "bg-[#006398] hover:bg-[#0284C7] text-white",
    },
    {
      type: "bab",
      label: "Buang Air Besar",
      subtitle: "BAB · 1 klik (+1)",
      price: tariffs.toiletLargePrice,
      icon: DoorClosed,
      iconBg: "bg-[#FFEEDE]",
      iconColor: "text-[#855300]",
      buttonClass: "bg-[#0F172A] hover:bg-[#1E293B] text-white",
    },
    {
      type: "mandi",
      label: "Mandi / Bilas",
      subtitle: "Kamar bilas · 1 klik (+1)",
      price: tariffs.showerPrice,
      icon: ShowerHead,
      iconBg: "bg-[#CCFBF1]",
      iconColor: "text-[#006A61]",
      buttonClass: "bg-[#006A61] hover:bg-[#0D9488] text-white",
    },
    {
      type: "cashp",
      label: "Cas HP",
      subtitle: "Isi daya HP · 1 klik (+1)",
      price: tariffs.phoneChargePrice,
      icon: BatteryCharging,
      iconBg: "bg-[#BEFFDB]",
      iconColor: "text-[#006C49]",
      buttonClass: "bg-[#006C49] hover:bg-[#059669] text-white",
    },
  ];

  const itemsSummary = useMemo(() => {
    const parts: string[] = [];
    if (motorCount > 0) {
      parts.push(
        motorPassengers > 0
          ? `${motorCount}x Penitipan Motor (${motorPassengers} orang)`
          : `${motorCount}x Penitipan Motor`
      );
    }
    if (carCount > 0) {
      parts.push(
        carPassengers > 0
          ? `${carCount}x Penitipan Mobil (${carPassengers} orang)`
          : `${carCount}x Penitipan Mobil`
      );
    }
    return parts.join(", ") || "Belum ada kendaraan dipilih";
  }, [motorCount, motorPassengers, carCount, carPassengers]);

  const lastOrder = tickets[0];

  function adjustMotor(delta: number) {
    setMotorCount((prev) => {
      const next = Math.max(0, prev + delta);
      if (next === 0) {
        setMotorPassengersText("");
      }
      return next;
    });
  }

  function handleMotorPassengerInput(raw: string) {
    const digits = raw.replace(/\D/g, "");
    if (!digits) {
      setMotorPassengersText("");
      return;
    }
    const parsed = Math.min(99, Number(digits));
    setMotorPassengersText(parsed > 0 ? String(parsed) : "");
  }

  function adjustMotorPassengers(delta: number) {
    const next = Math.max(0, Math.min(99, motorPassengers + delta));
    setMotorPassengersText(next > 0 ? String(next) : "");
  }

  function adjustCar(delta: number) {
    setCarCount((prev) => {
      const next = Math.max(0, prev + delta);
      if (next === 0) {
        setCarPassengersText("");
        setCarPriceText("");
      }
      return next;
    });
  }

  function handleCarPassengerInput(raw: string) {
    const digits = raw.replace(/\D/g, "");
    if (!digits) {
      setCarPassengersText("");
      return;
    }
    const clamped = Math.min(50, Number(digits));
    setCarPassengersText(clamped > 0 ? String(clamped) : "");
  }

  function adjustCarPassengers(delta: number) {
    const next = Math.max(0, Math.min(50, carPassengers + delta));
    setCarPassengersText(next > 0 ? String(next) : "");
  }

  function resetCounter() {
    setMotorCount(0);
    setMotorPassengersText("");
    setCarCount(0);
    setCarPassengersText("");
    setCarPriceText("");
    setEditingOrderId(undefined);
  }

  async function handleQuickMckTap(type: FacilityType) {
    const res = await recordFacilityUsage(type);
    if (res.ok && res.usage) {
      toast.success(
        `${res.usage.label} +1 (${formatRupiah(res.usage.unitPrice)}) tersimpan ke Supabase`,
        { duration: 1800 }
      );
    }
  }

  async function handleUndoMck(type: FacilityType, label: string) {
    const res = await undoLastFacilityUsage(type);
    if (res.ok) {
      toast.info(`1 catatan ${label} hari ini dibatalkan di Supabase.`);
    }
  }

  function handleEditLastOrder() {
    if (!lastOrder) return;
    setMotorCount(lastOrder.motorCount);
    setMotorPassengersText(
      lastOrder.motorCount > 0 && lastOrder.motorPassengerCount
        ? String(lastOrder.motorPassengerCount)
        : ""
    );
    setCarCount(lastOrder.carCount);
    setCarPassengersText(
      lastOrder.carCount > 0 && lastOrder.carPassengerCount
        ? String(lastOrder.carPassengerCount)
        : ""
    );
    if (lastOrder.carCount > 0) {
      const inferredCarTotal =
        lastOrder.carTotalPrice ??
        Math.max(0, lastOrder.totalAmount - lastOrder.motorCount * motorPrice);
      setCarPriceText(inferredCarTotal > 0 ? String(inferredCarTotal) : "");
    } else {
      setCarPriceText("");
    }

    if (ORIGIN_CITIES.includes(lastOrder.originCity)) {
      setOriginCity(lastOrder.originCity);
    } else if (lastOrder.originCity) {
      setOriginCity("Lainnya");
      setCustomCity(lastOrder.originCity);
    } else {
      setOriginCity("");
    }
    setPaymentMethod(lastOrder.paymentMethod);
    setEditingOrderId(lastOrder.id);
  }

  async function handleConfirmPayment(opts: {
    paymentMethod: PaymentMethod;
    cashReceived: number;
    changeAmount: number;
    shouldPrint: boolean;
    preferBluetooth: boolean;
    bankName?: string;
    transferProofUrl?: string;
  }) {
    const resolvedCity =
      originCity === "Lainnya" ? customCity.trim() || "Lainnya" : originCity;

    const res = await createTicketOrder({
      adultCount: 0,
      childCount: 0,
      motorCount,
      motorPassengerCount: motorCount > 0 ? motorPassengers : undefined,
      carCount,
      carPassengerCount: carCount > 0 ? carPassengers : undefined,
      carTotalPrice: carCount > 0 ? numericCarPrice : undefined,
      originCity: resolvedCity,
      paymentMethod: opts.paymentMethod,
      bankName: opts.bankName,
      transferProofUrl: opts.transferProofUrl,
      totalAmount,
      cashReceived: opts.cashReceived,
      changeAmount: opts.changeAmount,
      itemsSummary,
      isWeekend: useWeekendTariff,
      editingOrderId,
    });

    if (!res.ok || !res.order) {
      return;
    }

    setPaymentOpen(false);
    resetCounter();

    showTicketSavedToast({
      receiptCode: res.order.receiptCode,
      totalFormatted: formatRupiah(res.order.totalAmount),
      printed: opts.shouldPrint,
    });

    if (opts.shouldPrint) {
      await printTicketReceipt(res.order, opts.preferBluetooth);
    }
  }

  const canCheckout =
    totalVehicles > 0 &&
    !needsMotorPassengers &&
    !needsCarPassengers &&
    !needsCarPrice;

  return (
    <div className="space-y-6 pb-24 xl:pb-6">
      {/* Header Loket Penitipan */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-[#E2E8F0] bg-white p-4 sm:p-5 shadow-card">
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          <div className="flex h-11 w-11 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-md bg-[#E7F2FF] text-[#006398]">
            <Ticket className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#0F172A] leading-tight">
              Loket Penitipan, MCK & Cas HP
            </h1>
            <p className="text-xs sm:text-sm text-[#475569] mt-0.5">
              Penitipan motor ({formatRupiah(motorPrice)}, wajib isi penumpang),
              penitipan mobil sesuai penumpang, serta klik cepat fasilitas MCK
              & Cas HP tanpa cetak struk.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F1F5F9] px-3 py-1.5 text-xs font-semibold text-[#475569]">
            <CalendarDays className="h-3.5 w-3.5 text-[#006398]" />
            {formatIndonesianDayLabel()}
          </span>
          <button
            type="button"
            onClick={() => setUseWeekendTariff((prev) => !prev)}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors",
              useWeekendTariff
                ? "border-[#0284C7] bg-[#E7F2FF] text-[#006398]"
                : "border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]"
            )}
          >
            {useWeekendTariff ? "Tarif Akhir Pekan" : "Tarif Hari Biasa"}
          </button>
        </div>
      </div>

      {/* === FASILITAS MCK & CAS HP: KLIK CEPAT 1+1+1 TANPA CETAK STRUK === */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#F1F5F9] pb-3.5">
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-[#0F172A]">
              Fasilitas MCK & Cas HP — Klik Cepat (+1 Tanpa Cetak Struk)
            </h2>
            <p className="text-xs text-[#475569]">
              Tinggal klik +1 setiap pengunjung memakai fasilitas; langsung
              tercatat ke kas harian tanpa mencetak struk.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full border border-[#0D9488]/30 bg-[#F0FDFA] px-3.5 py-1.5 text-xs font-bold text-[#006A61] tabular-nums w-fit">
            <span>Hari Ini: {todayMckStats.totalCount} kali</span>
            <span>•</span>
            <span>{formatRupiah(todayMckStats.totalRevenue)}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-4 gap-3.5">
          {mckItems.map((item) => {
            const Icon = item.icon;
            const stat = todayMckStats.byType[item.type];

            return (
              <div
                key={item.type}
                className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 flex flex-col justify-between gap-4 hover:border-[#CBD5E1] transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={cn(
                        "flex h-10 w-10 shrink-0 items-center justify-center rounded-md",
                        item.iconBg
                      )}
                    >
                      <Icon className={cn("h-5 w-5", item.iconColor)} />
                    </div>
                    <div>
                      <h3 className="font-display text-base font-bold text-[#0F172A] leading-tight">
                        {item.label}
                      </h3>
                      <p className="text-[11px] text-[#64748B]">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>

                  <span className="rounded-full bg-white border border-[#E2E8F0] px-2.5 py-1 font-display text-xs font-bold text-[#0F172A] tabular-nums shrink-0">
                    {formatRupiah(item.price)}
                  </span>
                </div>

                {/* Counter Harian */}
                <div className="flex items-baseline justify-between rounded-md border border-[#E2E8F0] bg-white px-3.5 py-2.5">
                  <div>
                    <span className="text-[11px] font-medium text-[#64748B] block">
                      Pengguna Hari Ini
                    </span>
                    <span className="font-display text-2xl font-bold text-[#0F172A] tabular-nums">
                      {stat.count}{" "}
                      <span className="text-xs font-semibold text-[#64748B]">
                        orang
                      </span>
                    </span>
                  </div>
                  <span className="font-display text-sm font-bold text-[#006C49] tabular-nums">
                    {formatRupiah(stat.total)}
                  </span>
                </div>

                {/* Tombol Klik Cepat +1 & Undo -1 */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleQuickMckTap(item.type)}
                    className={cn(
                      "flex-1 h-12 rounded-md font-display text-sm font-bold shadow-xs transition-all active:scale-[0.97] inline-flex items-center justify-center gap-1.5",
                      item.buttonClass
                    )}
                  >
                    <Plus className="h-5 w-5 stroke-[2.5]" />
                    <span>+1 {item.label}</span>
                  </button>

                  <button
                    type="button"
                    disabled={stat.count === 0}
                    onClick={() => void handleUndoMck(item.type, item.label)}
                    title={`Batalkan 1 catatan terakhir ${item.label}`}
                    aria-label={`Batalkan 1 ${item.label}`}
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md border border-[#E2E8F0] bg-white text-[#475569] hover:border-[#EF4444]/40 hover:bg-[#FFEDEB] hover:text-[#B91A24] disabled:opacity-40 transition-colors"
                  >
                    <Undo2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Indikator Edit Orderan */}
      {editingOrderId && (
        <div className="flex items-center justify-between rounded-md border border-[#0284C7]/40 bg-[#E7F2FF] px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#006398]">
          <span>Sedang mengedit order terakhir ({lastOrder?.receiptCode})</span>
          <button
            type="button"
            onClick={resetCounter}
            className="inline-flex items-center gap-1 hover:underline"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Batal Edit
          </button>
        </div>
      )}

      {/* === PENITIPAN KENDARAAN (MOTOR & MOBIL) === */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Kolom Kiri (8/12) */}
        <div className="xl:col-span-8 space-y-5">
          {/* Grid 2 Kartu Kendaraan: Penitipan Motor & Penitipan Mobil */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* 1. KARTU PENITIPAN MOTOR (Rp 10.000, Wajib Jumlah Penumpang maks 4) */}
            <div
              className={cn(
                "rounded-lg border p-5 transition-all duration-150 select-none flex flex-col justify-between gap-5 shadow-card",
                motorCount > 0
                  ? "border-[#0284C7] bg-[#E7F2FF]/75 ring-1 ring-[#0284C7]/20"
                  : "border-[#E2E8F0] bg-white hover:border-[#CBD5E1]"
              )}
            >
              <div
                onClick={() => adjustMotor(1)}
                className="cursor-pointer space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div
                    className={cn(
                      "flex h-12 w-12 items-center justify-center rounded-md",
                      motorCount > 0 ? "bg-white shadow-xs" : "bg-[#E7F2FF]"
                    )}
                  >
                    <Bike className="h-6 w-6 text-[#0284C7]" />
                  </div>
                  <span className="rounded-full bg-white border border-[#E2E8F0] px-3 py-1 font-display text-sm font-bold text-[#0F172A] tabular-nums shadow-xs">
                    {formatRupiah(motorPrice)}
                  </span>
                </div>

                <div>
                  <h2 className="font-display text-xl font-bold text-[#0F172A]">
                    Penitipan Motor
                  </h2>
                  <p className="text-xs text-[#475569] mt-0.5">
                    Tarif tetap {formatRupiah(motorPrice)} / motor · Wajib isi
                    jumlah penumpang
                  </p>
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => adjustMotor(-1)}
                    disabled={motorCount === 0}
                    aria-label="Kurangi Penitipan Motor"
                    className="flex h-12 w-12 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#0F172A] shadow-xs transition-all active:scale-95 disabled:opacity-40 hover:border-[#CBD5E1]"
                  >
                    <Minus className="h-5 w-5" />
                  </button>

                  <span className="font-display text-3xl font-bold text-[#0F172A] tabular-nums min-w-[2ch] text-center">
                    {motorCount}
                  </span>

                  <button
                    type="button"
                    onClick={() => adjustMotor(1)}
                    aria-label="Tambah Penitipan Motor"
                    className="flex h-12 w-12 items-center justify-center rounded-full border border-[#0284C7] bg-white text-[#006398] shadow-xs transition-all active:scale-95 hover:bg-[#006398] hover:text-white"
                  >
                    <Plus className="h-5 w-5" />
                  </button>
                </div>

                <div className="flex items-center justify-between border-t border-[#E2E8F0]/70 pt-2.5 text-xs">
                  <span className="text-[#475569]">Subtotal Motor</span>
                  <span className="font-display font-bold text-[#006398] tabular-nums">
                    {formatRupiah(motorSubtotal)}
                  </span>
                </div>
              </div>
            </div>

            {/* 2. KARTU PENITIPAN MOBIL (Wajib Jumlah Penumpang + Harga Kasir) */}
            <div
              className={cn(
                "rounded-lg border p-5 transition-all duration-150 select-none flex flex-col justify-between gap-5 shadow-card",
                carCount > 0
                  ? "border-[#0D9488] bg-[#CCFBF1]/45 ring-1 ring-[#0D9488]/25"
                  : "border-[#E2E8F0] bg-white hover:border-[#CBD5E1]"
              )}
            >
              <div
                onClick={() => adjustCar(1)}
                className="cursor-pointer space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div
                    className={cn(
                      "flex h-12 w-12 items-center justify-center rounded-md",
                      carCount > 0 ? "bg-white shadow-xs" : "bg-[#CCFBF1]"
                    )}
                  >
                    <Car className="h-6 w-6 text-[#0D9488]" />
                  </div>
                  <span className="rounded-full bg-[#B3FFF3] px-3 py-1 text-xs font-bold text-[#006A61]">
                    Sesuai Penumpang
                  </span>
                </div>

                <div>
                  <h2 className="font-display text-xl font-bold text-[#0F172A]">
                    Penitipan Mobil
                  </h2>
                  <p className="text-xs text-[#475569] mt-0.5">
                    Wajib isi jumlah penumpang · Harga ditentukan kasir
                  </p>
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => adjustCar(-1)}
                    disabled={carCount === 0}
                    aria-label="Kurangi Penitipan Mobil"
                    className="flex h-12 w-12 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#0F172A] shadow-xs transition-all active:scale-95 disabled:opacity-40 hover:border-[#CBD5E1]"
                  >
                    <Minus className="h-5 w-5" />
                  </button>

                  <span className="font-display text-3xl font-bold text-[#0F172A] tabular-nums min-w-[2ch] text-center">
                    {carCount}
                  </span>

                  <button
                    type="button"
                    onClick={() => adjustCar(1)}
                    aria-label="Tambah Penitipan Mobil"
                    className="flex h-12 w-12 items-center justify-center rounded-full border border-[#0D9488] bg-white text-[#006A61] shadow-xs transition-all active:scale-95 hover:bg-[#006A61] hover:text-white"
                  >
                    <Plus className="h-5 w-5" />
                  </button>
                </div>

                <div className="flex items-center justify-between border-t border-[#E2E8F0]/70 pt-2.5 text-xs">
                  <span className="text-[#475569]">Subtotal Mobil</span>
                  <span
                    className={cn(
                      "font-display font-bold tabular-nums",
                      carCount > 0 && numericCarPrice <= 0
                        ? "text-[#855300]"
                        : "text-[#006A61]"
                    )}
                  >
                    {carCount === 0
                      ? "Rp 0"
                      : numericCarPrice > 0
                        ? formatRupiah(numericCarPrice)
                        : "Isi harga di bawah"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* PANEL PENUMPANG MOTOR (Wajib Diisi) */}
          {motorCount > 0 && (
            <Card className="border-2 border-[#0284C7]/60 bg-white p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9] pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#E7F2FF] text-[#006398]">
                    <Users className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-bold text-[#0F172A]">
                      Jumlah Penumpang Motor ({motorCount} motor){" "}
                      <span className="text-[#B91A24]">*</span>
                    </h3>
                    <p className="text-xs text-[#475569]">
                      Wajib diisi untuk pencatatan jumlah pengunjung motor.
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-[#FFEDEB] px-2.5 py-0.5 text-[11px] font-bold text-[#B91A24]">
                  Wajib Diisi
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => adjustMotorPassengers(-1)}
                    disabled={motorPassengers <= 0}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-[#F1F5F9] disabled:opacity-40"
                    aria-label="Kurangi penumpang motor"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <div className="relative flex-1">
                    <Input
                      id="motor-passengers"
                      inputMode="numeric"
                      placeholder="Jumlah orang..."
                      value={motorPassengersText}
                      onChange={(e) =>
                        handleMotorPassengerInput(e.target.value)
                      }
                      className={cn(
                        "h-11 pr-14 text-center font-display text-lg font-bold tabular-nums",
                        needsMotorPassengers &&
                          "border-[#F59E0B] focus-visible:ring-[#F59E0B]"
                      )}
                    />
                    <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#64748B]">
                      orang
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => adjustMotorPassengers(1)}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-[#0284C7] bg-[#E7F2FF] text-[#006398] hover:bg-[#D6EBFF]"
                    aria-label="Tambah penumpang motor"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {MOTOR_PASSENGER_PRESETS.map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setMotorPassengersText(String(num))}
                      className={cn(
                        "h-10 rounded-full border px-3.5 text-xs font-semibold transition-colors tabular-nums",
                        motorPassengers === num
                          ? "border-[#006398] bg-[#006398] text-white"
                          : "border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC]"
                      )}
                    >
                      {num} Orang
                    </button>
                  ))}
                </div>
              </div>

              {needsMotorPassengers && (
                <div className="flex items-center gap-2 rounded-md border border-[#F59E0B]/40 bg-[#FFEEDE] px-3.5 py-2 text-xs font-semibold text-[#855300]">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>
                    Wajib memasukkan jumlah penumpang motor terlebih dahulu
                    sebelum melanjutkan pembayaran.
                  </span>
                </div>
              )}
            </Card>
          )}

          {/* PANEL PENUMPANG & HARGA MOBIL (Wajib Isi Penumpang & Harga Kasir — SERASI dengan Motor) */}
          {carCount > 0 && (
            <Card className="border-2 border-[#0D9488]/60 bg-white p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9] pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#CCFBF1] text-[#006A61]">
                    <Users className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-bold text-[#0F172A]">
                      Penumpang & Tarif Penitipan Mobil ({carCount} mobil){" "}
                      <span className="text-[#B91A24]">*</span>
                    </h3>
                    <p className="text-xs text-[#475569]">
                      Wajib isi jumlah penumpang dan tentukan nominal tarif
                      mobil.
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-[#FFEDEB] px-2.5 py-0.5 text-[11px] font-bold text-[#B91A24]">
                  Wajib Diisi
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                {/* Input Jumlah Penumpang Mobil (Identik & Serasi dengan Motor) */}
                <div className="space-y-2.5">
                  <label
                    htmlFor="car-passengers"
                    className="text-xs font-semibold text-[#0F172A]"
                  >
                    Jumlah Penumpang Mobil{" "}
                    <span className="text-[#B91A24]">*</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => adjustCarPassengers(-1)}
                      disabled={carPassengers <= 0}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-[#F1F5F9] disabled:opacity-40"
                      aria-label="Kurangi penumpang mobil"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <div className="relative flex-1">
                      <Input
                        id="car-passengers"
                        inputMode="numeric"
                        placeholder="Jumlah orang..."
                        value={carPassengersText}
                        onChange={(e) =>
                          handleCarPassengerInput(e.target.value)
                        }
                        className={cn(
                          "h-11 pr-14 text-center font-display text-lg font-bold tabular-nums",
                          needsCarPassengers &&
                            "border-[#F59E0B] focus-visible:ring-[#F59E0B]"
                        )}
                      />
                      <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#64748B]">
                        orang
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => adjustCarPassengers(1)}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-[#0D9488] bg-[#CCFBF1] text-[#006A61] hover:bg-[#99F6E4]"
                      aria-label="Tambah penumpang mobil"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {CAR_PASSENGER_PRESETS.map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setCarPassengersText(String(num))}
                        className={cn(
                          "h-9 rounded-full border px-3 text-xs font-semibold transition-colors tabular-nums",
                          carPassengers === num
                            ? "border-[#006A61] bg-[#006A61] text-white"
                            : "border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC]"
                        )}
                      >
                        {num} Orang
                      </button>
                    ))}
                  </div>
                </div>

                {/* Input Bebas Harga Mobil oleh Kasir */}
                <div className="space-y-2.5">
                  <label
                    htmlFor="car-custom-price"
                    className="text-xs font-semibold text-[#0F172A]"
                  >
                    Total Harga Mobil Ditentukan Kasir (Rp){" "}
                    <span className="text-[#B91A24]">*</span>
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-display text-base font-bold text-[#0F172A]">
                      Rp
                    </span>
                    <Input
                      id="car-custom-price"
                      inputMode="numeric"
                      placeholder="Masukkan nominal harga..."
                      value={
                        numericCarPrice > 0
                          ? numericCarPrice
                              .toString()
                              .replace(/\B(?=(\d{3})+(?!\d))/g, ".")
                          : ""
                      }
                      onChange={(e) =>
                        setCarPriceText(e.target.value.replace(/\D/g, ""))
                      }
                      className={cn(
                        "h-11 pl-11 font-display text-lg font-bold tabular-nums",
                        needsCarPrice &&
                          "border-[#F59E0B] focus-visible:ring-[#F59E0B]"
                      )}
                    />
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {CAR_PRICE_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setCarPriceText(String(preset))}
                        className={cn(
                          "h-9 rounded-full border px-3 text-xs font-semibold transition-colors tabular-nums",
                          numericCarPrice === preset
                            ? "border-[#0284C7] bg-[#E7F2FF] text-[#006398]"
                            : "border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC]"
                        )}
                      >
                        {formatRupiah(preset)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {(needsCarPassengers || needsCarPrice) && (
                <div className="flex items-center gap-2 rounded-md border border-[#F59E0B]/40 bg-[#FFEEDE] px-3.5 py-2 text-xs font-semibold text-[#855300]">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>
                    {needsCarPassengers && needsCarPrice
                      ? "Wajib mengisi jumlah penumpang mobil dan menentukan harga penitipan mobil terlebih dahulu."
                      : needsCarPassengers
                        ? "Wajib mengisi jumlah penumpang mobil terlebih dahulu."
                        : "Silakan pilih nominal cepat atau ketik harga penitipan mobil sesuai isi penumpang."}
                  </span>
                </div>
              )}
            </Card>
          )}

          {/* Asal Kota & Metode Pembayaran */}
          <Card className="p-5 space-y-5">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="font-display text-sm font-bold text-[#0F172A]">
                  Asal Kota Pengunjung (Opsional)
                </p>
                {totalVehicles > 0 && (
                  <button
                    type="button"
                    onClick={resetCounter}
                    className="text-xs font-semibold text-[#64748B] hover:text-[#B91A24]"
                  >
                    Reset Hitungan
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {ORIGIN_CITIES.map((city) => {
                  const active = originCity === city;
                  return (
                    <button
                      key={city}
                      type="button"
                      onClick={() =>
                        setOriginCity((prev) => (prev === city ? "" : city))
                      }
                      className={cn(
                        "rounded-full border px-4 py-2 text-sm font-semibold transition-all duration-150",
                        active
                          ? "border-[#006398] bg-[#006398] text-white shadow-xs"
                          : "border-[#E2E8F0] bg-white text-[#0F172A] hover:border-[#CBD5E1]"
                      )}
                    >
                      {city}
                    </button>
                  );
                })}
              </div>

              {originCity === "Lainnya" && (
                <Input
                  placeholder="Ketik asal kota pengunjung (misal: Kediri, Jakarta)"
                  value={customCity}
                  onChange={(e) => setCustomCity(e.target.value)}
                  className="max-w-sm mt-2"
                />
              )}
            </div>

            <div className="space-y-2.5 border-t border-[#F1F5F9] pt-4">
              <p className="font-display text-sm font-bold text-[#0F172A]">
                Metode Pembayaran
              </p>
              <div className="grid grid-cols-3 gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F1F5F9] p-1.5">
                {[
                  {
                    id: "cash" as const,
                    label: "Tunai (Cash)",
                    shortLabel: "Tunai",
                    icon: Banknote,
                  },
                  {
                    id: "qris" as const,
                    label: "QRIS",
                    shortLabel: "QRIS",
                    icon: QrCode,
                  },
                  {
                    id: "transfer" as const,
                    label: "Transfer Bank",
                    shortLabel: "Transfer",
                    icon: Building2,
                  },
                ].map((m) => {
                  const Icon = m.icon;
                  const active = paymentMethod === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPaymentMethod(m.id)}
                      className={cn(
                        "flex h-11 items-center justify-center gap-2 rounded-md px-2 text-xs sm:text-sm font-semibold transition-all",
                        active
                          ? "bg-white text-[#006398] shadow-xs border border-[#E2E8F0]"
                          : "text-[#475569] hover:text-[#0F172A]"
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="hidden sm:inline">{m.label}</span>
                      <span className="sm:hidden">{m.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </Card>
        </div>

        {/* Kolom Kanan Desktop (4/12): Panel Ringkasan Order & Order Terakhir */}
        <div className="xl:col-span-4 space-y-4 xl:sticky xl:top-6">
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <h2 className="font-display text-base font-bold text-[#0F172A]">
                Ringkasan Penitipan
              </h2>
              <span className="rounded-full bg-[#E7F2FF] px-2.5 py-0.5 text-xs font-bold text-[#006398] tabular-nums">
                {totalVehicles} kendaraan
              </span>
            </div>

            {totalVehicles === 0 ? (
              <p className="py-6 text-center text-sm text-[#64748B]">
                Pilih Penitipan Motor atau Penitipan Mobil di sebelah kiri untuk
                memulai transaksi.
              </p>
            ) : (
              <div className="space-y-2.5 text-sm">
                {motorCount > 0 && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#475569]">
                      <strong className="text-[#0F172A] tabular-nums">
                        {motorCount}x
                      </strong>{" "}
                      Penitipan Motor{" "}
                      <span
                        className={cn(
                          "text-xs",
                          motorPassengers > 0
                            ? "text-[#64748B]"
                            : "font-semibold text-[#B91A24]"
                        )}
                      >
                        (
                        {motorPassengers > 0
                          ? `${motorPassengers} orang`
                          : "wajib isi penumpang"}
                        )
                      </span>
                    </span>
                    <span className="font-semibold text-[#0F172A] tabular-nums">
                      {formatRupiah(motorSubtotal)}
                    </span>
                  </div>
                )}

                {carCount > 0 && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#475569]">
                      <strong className="text-[#0F172A] tabular-nums">
                        {carCount}x
                      </strong>{" "}
                      Penitipan Mobil{" "}
                      <span
                        className={cn(
                          "text-xs",
                          carPassengers > 0
                            ? "text-[#64748B]"
                            : "font-semibold text-[#B91A24]"
                        )}
                      >
                        (
                        {carPassengers > 0
                          ? `${carPassengers} orang`
                          : "wajib isi penumpang"}
                        )
                      </span>
                    </span>
                    <span
                      className={cn(
                        "font-semibold tabular-nums",
                        numericCarPrice > 0
                          ? "text-[#0F172A]"
                          : "text-[#855300]"
                      )}
                    >
                      {numericCarPrice > 0
                        ? formatRupiah(numericCarPrice)
                        : "Belum diisi"}
                    </span>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-1.5 border-t border-[#E2E8F0] pt-3.5 text-xs text-[#475569]">
              <div className="flex items-center justify-between">
                <span>Asal Kota</span>
                <span className="font-semibold text-[#0F172A]">
                  {originCity === "Lainnya"
                    ? customCity || "Lainnya"
                    : originCity || "-"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Metode Bayar</span>
                <span className="font-semibold text-[#006398]">
                  {paymentMethod === "cash"
                    ? "Tunai (Cash)"
                    : paymentMethod === "qris"
                      ? "QRIS"
                      : "Transfer Bank"}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-[#0284C7]/30 bg-[#E7F2FF]/60 px-4 py-3">
              <span className="text-sm font-semibold text-[#001D31]">
                Total Bayar
              </span>
              <span className="font-display text-2xl font-bold text-[#006398] tabular-nums">
                {formatRupiah(totalAmount)}
              </span>
            </div>

            <Button
              type="button"
              size="lg"
              disabled={!canCheckout}
              onClick={() => setPaymentOpen(true)}
              className="w-full h-12 text-base font-semibold"
            >
              <Banknote className="h-4 w-4" />
              Lanjut Pembayaran
            </Button>
          </Card>

          {/* Order Terakhir */}
          {lastOrder && (
            <Card className="p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <ReceiptText className="h-4 w-4 shrink-0 text-[#006398]" />
                  <p className="font-display text-sm font-bold text-[#0F172A] truncate">
                    Order Terakhir ({lastOrder.receiptCode})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleEditLastOrder}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#0284C7] bg-[#E7F2FF] px-3 py-1 text-xs font-semibold text-[#006398] hover:bg-[#D6EBFF]"
                >
                  <Pencil className="h-3 w-3" />
                  Edit Orderan
                </button>
              </div>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-[#475569] truncate">
                  {lastOrder.itemsSummary} ·{" "}
                  {lastOrder.paymentMethod === "cash"
                    ? "Tunai"
                    : lastOrder.paymentMethod === "qris"
                      ? "QRIS"
                      : "Transfer"}
                </span>
                <span className="font-display font-bold text-[#0F172A] tabular-nums shrink-0">
                  {formatRupiah(lastOrder.totalAmount)}
                </span>
              </div>
            </Card>
          )}
        </div>
      </div>

      {/* Bar Checkout Bawah Khusus Mobile/Tablet (< xl) */}
      <div className="xl:hidden fixed bottom-0 left-0 lg:left-[260px] right-0 z-20 border-t border-[#E2E8F0] bg-white/95 backdrop-blur px-4 py-3 sm:px-6 shadow-[0_-4px_16px_rgba(15,23,42,0.06)]">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#475569] tabular-nums truncate">
              Total Bayar ({totalVehicles} kendaraan)
            </p>
            <p className="font-display text-lg sm:text-xl font-bold text-[#0F172A] tabular-nums truncate">
              {formatRupiah(totalAmount)}
            </p>
          </div>

          <Button
            type="button"
            size="lg"
            disabled={!canCheckout}
            onClick={() => setPaymentOpen(true)}
            className="h-11 sm:h-12 shrink-0 px-5 sm:px-7 text-sm sm:text-base font-semibold"
          >
            <Banknote className="h-4 w-4" />
            Bayar
          </Button>
        </div>
      </div>

      {/* Modal Pembayaran (Tunai / QRIS / Transfer Bank) */}
      <PaymentSheets
        open={paymentOpen}
        onOpenChange={setPaymentOpen}
        method={paymentMethod}
        onSwitchMethod={setPaymentMethod}
        totalAmount={totalAmount}
        itemsSummary={itemsSummary}
        qrisConfig={settings.qris}
        bankAccounts={settings.bankAccounts}
        onConfirmPayment={handleConfirmPayment}
      />
    </div>
  );
}
