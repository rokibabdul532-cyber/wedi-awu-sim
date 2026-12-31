"use client";

import React, { useMemo, useState } from "react";
import {
  Banknote,
  Calendar,
  CalendarCheck2,
  CheckCheck,
  CheckCircle2,
  History,
  Info,
  Phone,
  Plus,
  RotateCcw,
  Trash2,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/context/app-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn, formatRupiah, formatTimeShort } from "@/lib/utils";
import type {
  AttendanceStatus,
  DailyWagePayment,
  EmployeePayroll,
} from "@/types";

function getTodayYMD(): string {
  return new Date().toISOString().slice(0, 10);
}

function formatDateLongID(ymd: string): string {
  const parts = ymd.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return ymd;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return d.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function formatDateShortID(ymd: string): string {
  const parts = ymd.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return ymd;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return d.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

const ATTENDANCE_OPTIONS: Array<{
  id: AttendanceStatus;
  label: string;
  active: string;
}> = [
  {
    id: "hadir",
    label: "Hadir",
    active: "border-[#10B981] bg-[#BEFFDB] text-[#006C49]",
  },
  {
    id: "izin",
    label: "Izin",
    active: "border-[#F59E0B] bg-[#FFEEDE] text-[#855300]",
  },
  {
    id: "alpha",
    label: "Alpha",
    active: "border-[#EF4444] bg-[#FFEDEB] text-[#B91A24]",
  },
];

const QUICK_EQUAL_PRESETS = [50000, 75000, 100000, 150000];

export default function KaryawanPage() {
  const {
    employees,
    transactions,
    dailyWagePayments,
    addEmployee,
    deleteEmployee,
    updateAttendance,
    saveDailyWagePayment,
    deleteDailyWagePayment,
  } = useApp();

  const todayYMD = useMemo(() => getTodayYMD(), []);
  const currentMonthLabel = useMemo(
    () =>
      new Date().toLocaleDateString("id-ID", {
        month: "long",
        year: "numeric",
      }),
    []
  );

  const [selectedDate, setSelectedDate] = useState<string>(todayYMD);
  const [equalPayInput, setEqualPayInput] = useState<string>("");
  const [draftEdits, setDraftEdits] = useState<
    Record<string, { amount?: string; notes?: string }>
  >({});

  // Modals
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [deletingEmployee, setDeletingEmployee] =
    useState<EmployeePayroll | null>(null);
  const [deletingPayment, setDeletingPayment] =
    useState<DailyWagePayment | null>(null);

  // Form tambah karyawan (tanpa gaji tetap — bayaran ditentukan harian oleh Admin)
  const [newName, setNewName] = useState("");
  const [newPosition, setNewPosition] = useState("");
  const [newPhone, setNewPhone] = useState("");

  // Pendapatan harian untuk tanggal terpilih
  const dailyRevenueSummary = useMemo(() => {
    const dayIncomeTrx = transactions.filter(
      (t) => t.type === "income" && t.occurredAt.slice(0, 10) === selectedDate
    );

    let totalRevenue = 0;
    let penitipan = 0;
    let mckDanCasHp = 0;
    let sewaAlat = 0;

    for (const trx of dayIncomeTrx) {
      totalRevenue += trx.amount;
      if (trx.category === "Penitipan") {
        penitipan += trx.amount;
      } else if (
        trx.category === "Fasilitas MCK" ||
        trx.category === "Cas HP"
      ) {
        mckDanCasHp += trx.amount;
      } else if (
        trx.category === "Sewa Alat" ||
        trx.category === "Denda Sewa"
      ) {
        sewaAlat += trx.amount;
      }
    }

    return {
      totalRevenue,
      transactionCount: dayIncomeTrx.length,
      penitipan,
      mckDanCasHp,
      sewaAlat,
    };
  }, [selectedDate, transactions]);

  // Map pembayaran untuk tanggal terpilih berdasarkan employeeId
  const paymentsOnDateMap = useMemo(() => {
    const map = new Map<string, DailyWagePayment>();
    for (const p of dailyWagePayments) {
      if (p.date === selectedDate) {
        map.set(p.employeeId, p);
      }
    }
    return map;
  }, [dailyWagePayments, selectedDate]);

  // Ringkasan total diterima per karyawan sepanjang riwayat
  const employeeHistoryMap = useMemo(() => {
    const map = new Map<string, { totalPaid: number; paidDays: number }>();
    for (const p of dailyWagePayments) {
      if (p.status !== "paid") continue;
      const prev = map.get(p.employeeId) || { totalPaid: 0, paidDays: 0 };
      map.set(p.employeeId, {
        totalPaid: prev.totalPaid + p.amount,
        paidDays: prev.paidDays + 1,
      });
    }
    return map;
  }, [dailyWagePayments]);

  function getRowKey(employeeId: string): string {
    return `${selectedDate}::${employeeId}`;
  }

  function getAmountDraft(employeeId: string): string {
    const key = getRowKey(employeeId);
    if (draftEdits[key]?.amount !== undefined) {
      return draftEdits[key].amount;
    }
    const existing = paymentsOnDateMap.get(employeeId);
    return existing && existing.amount > 0 ? String(existing.amount) : "";
  }

  function getNotesDraft(employeeId: string): string {
    const key = getRowKey(employeeId);
    if (draftEdits[key]?.notes !== undefined) {
      return draftEdits[key].notes;
    }
    const existing = paymentsOnDateMap.get(employeeId);
    return existing?.notes ?? "";
  }

  function setRowDraft(
    employeeId: string,
    patch: { amount?: string; notes?: string }
  ) {
    const key = getRowKey(employeeId);
    setDraftEdits((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        ...patch,
      },
    }));
  }

  function clearRowDraft(employeeId: string) {
    const key = getRowKey(employeeId);
    setDraftEdits((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  // Statistik KPI untuk tanggal terpilih
  const stats = useMemo(() => {
    const presentCount = employees.filter(
      (e) => e.attendanceToday === "hadir"
    ).length;

    let totalPaidToday = 0;
    let paidCountToday = 0;
    let totalPlannedToday = 0;
    let readyToPayCount = 0;

    for (const emp of employees) {
      const existing = paymentsOnDateMap.get(emp.id);
      const isPaid = existing?.status === "paid";
      const key = `${selectedDate}::${emp.id}`;
      const rawAmount =
        draftEdits[key]?.amount !== undefined
          ? draftEdits[key].amount
          : existing && existing.amount > 0
            ? String(existing.amount)
            : "";
      const parsedAmount = Number(rawAmount.replace(/\D/g, "")) || 0;

      if (isPaid && existing) {
        totalPaidToday += existing.amount;
        paidCountToday += 1;
        totalPlannedToday += parsedAmount > 0 ? parsedAmount : existing.amount;
      } else {
        totalPlannedToday += parsedAmount;
        if (parsedAmount > 0) {
          readyToPayCount += 1;
        }
      }
    }

    const netRemaining = dailyRevenueSummary.totalRevenue - totalPaidToday;
    const totalAllHistoryPaid = dailyWagePayments
      .filter((p) => p.status === "paid")
      .reduce((acc, p) => acc + p.amount, 0);

    return {
      totalEmployees: employees.length,
      presentCount,
      totalPaidToday,
      paidCountToday,
      totalPlannedToday,
      readyToPayCount,
      netRemaining,
      totalAllHistoryPaid,
    };
  }, [
    dailyRevenueSummary.totalRevenue,
    dailyWagePayments,
    draftEdits,
    employees,
    paymentsOnDateMap,
    selectedDate,
  ]);

  // Daftar riwayat terurut dari tanggal terbaru
  const sortedHistory = useMemo(() => {
    return [...dailyWagePayments].sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return (b.paidAt || "").localeCompare(a.paidAt || "");
    });
  }, [dailyWagePayments]);

  function handleApplyEqualAmount(overrideAmount?: number) {
    const numeric =
      overrideAmount !== undefined
        ? overrideAmount
        : Number(equalPayInput.replace(/\D/g, "")) || 0;

    if (numeric <= 0) {
      toast.error("Masukkan nominal bayaran sama rata terlebih dahulu.");
      return;
    }

    const presentEmployees = employees.filter(
      (e) => e.attendanceToday === "hadir"
    );
    const targets = presentEmployees.length > 0 ? presentEmployees : employees;

    if (targets.length === 0) {
      toast.error("Belum ada karyawan untuk diisi bayarannya.");
      return;
    }

    setEqualPayInput(String(numeric));
    setDraftEdits((prev) => {
      const next = { ...prev };
      for (const emp of targets) {
        const existing = paymentsOnDateMap.get(emp.id);
        if (existing?.status === "paid") continue;
        const key = `${selectedDate}::${emp.id}`;
        next[key] = {
          ...next[key],
          amount: String(numeric),
        };
      }
      return next;
    });

    toast.success(
      `Nominal ${formatRupiah(numeric)} diterapkan ke ${targets.length} karyawan yang hadir.`
    );
  }

  async function handlePayEmployee(emp: EmployeePayroll) {
    const rawAmount = getAmountDraft(emp.id);
    const amount = Number(rawAmount.replace(/\D/g, "")) || 0;
    if (amount <= 0) {
      toast.error(
        `Masukkan nominal bayaran (Rp) untuk ${emp.employeeName} terlebih dahulu.`
      );
      return;
    }

    const notes = getNotesDraft(emp.id).trim();
    const existing = paymentsOnDateMap.get(emp.id);
    const wasPaid = existing?.status === "paid";

    const res = await saveDailyWagePayment({
      date: selectedDate,
      employeeId: emp.id,
      amount,
      dailyRevenueSnapshot: dailyRevenueSummary.totalRevenue,
      status: "paid",
      notes: notes || undefined,
    });
    if (!res.ok) return;

    clearRowDraft(emp.id);

    toast.success(
      wasPaid
        ? `Bayaran ${emp.employeeName} diperbarui menjadi ${formatRupiah(amount)} (tersimpan di Supabase).`
        : `Bayaran ${emp.employeeName} sebesar ${formatRupiah(amount)} dicatat Lunas & tersimpan di Supabase.`
    );
  }

  async function handleCancelEmployeePayment(emp: EmployeePayroll) {
    const existing = paymentsOnDateMap.get(emp.id);
    if (!existing) return;

    const res = await saveDailyWagePayment({
      date: selectedDate,
      employeeId: emp.id,
      amount: existing.amount,
      dailyRevenueSnapshot: dailyRevenueSummary.totalRevenue,
      status: "unpaid",
      notes: existing.notes,
    });
    if (!res.ok) return;

    clearRowDraft(emp.id);
    toast.success(
      `Status bayaran ${emp.employeeName} dibatalkan (pengeluaran kas terkait dihapus di Supabase).`
    );
  }

  async function handlePayAllFilled() {
    let paidNow = 0;
    let totalAmount = 0;
    let attempted = 0;

    for (const emp of employees) {
      const existing = paymentsOnDateMap.get(emp.id);
      if (existing?.status === "paid") continue;
      const amount = Number(getAmountDraft(emp.id).replace(/\D/g, "")) || 0;
      if (amount <= 0) continue;

      attempted += 1;
      const notes = getNotesDraft(emp.id).trim();
      const res = await saveDailyWagePayment({
        date: selectedDate,
        employeeId: emp.id,
        amount,
        dailyRevenueSnapshot: dailyRevenueSummary.totalRevenue,
        status: "paid",
        notes: notes || undefined,
      });
      if (!res.ok) return;

      clearRowDraft(emp.id);
      paidNow += 1;
      totalAmount += amount;
    }

    if (attempted === 0) {
      toast.error(
        "Belum ada karyawan berstatus belum dibayar yang diisi nominalnya."
      );
      return;
    }

    if (paidNow > 0) {
      toast.success(
        `${paidNow} karyawan berhasil dibayar lunas (Total ${formatRupiah(totalAmount)} tersimpan di Supabase).`
      );
    }
  }

  async function markAllPresent() {
    if (employees.length === 0) return;
    const results = await Promise.all(
      employees.map((emp) => updateAttendance(emp.id, "hadir"))
    );
    if (results.every((r) => r.ok)) {
      toast.success("Seluruh karyawan ditandai Hadir di Supabase.");
    }
  }

  async function handleAddEmployee(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim() || !newPosition.trim()) {
      toast.error("Mohon lengkapi nama lengkap dan jabatan karyawan.");
      return;
    }

    const res = await addEmployee({
      employeeName: newName.trim(),
      position: newPosition.trim(),
      phone: newPhone.trim() || "-",
      wageScheme: "custom_daily",
      baseSalary: 0,
      dailyRate: 0,
      daysWorked: 0,
      bonus: 0,
      deduction: 0,
      periodMonth: currentMonthLabel,
    });

    if (!res.ok) return;

    toast.success(
      `Karyawan ${newName.trim()} berhasil ditambahkan ke Supabase.`
    );
    setNewName("");
    setNewPosition("");
    setNewPhone("");
    setAddModalOpen(false);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0F172A]">
            Karyawan &amp; Bayaran Harian
          </h1>
          <p className="text-sm text-[#475569]">
            Besaran bayaran karyawan mengikuti pendapatan harian pantai dan
            nominalnya ditentukan langsung oleh Admin.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 w-full lg:w-auto">
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="flex flex-1 sm:flex-none items-center justify-between sm:justify-start gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-[#0284C7] shrink-0" />
                <label
                  htmlFor="wage-date-picker"
                  className="text-xs font-semibold text-[#475569] whitespace-nowrap"
                >
                  Tanggal:
                </label>
              </div>
              <input
                id="wage-date-picker"
                type="date"
                value={selectedDate}
                onChange={(e) => {
                  if (e.target.value) setSelectedDate(e.target.value);
                }}
                className="text-sm font-semibold text-[#0F172A] bg-transparent outline-none tabular-nums"
              />
            </div>

            {selectedDate !== todayYMD && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="shrink-0"
                onClick={() => setSelectedDate(todayYMD)}
              >
                Hari Ini
              </Button>
            )}
          </div>

          <Button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="w-full sm:w-auto"
          >
            <Plus className="h-4 w-4" />
            Tambah Karyawan
          </Button>
        </div>
      </div>

      {/* 4 Kartu Ringkasan Operasional & Bayaran Harian */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <Card className="p-4 space-y-1.5 border-[#10B981]/30 bg-gradient-to-br from-white to-[#F0FDF9]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#475569]">
              Pendapatan Hari Ini
            </span>
            <TrendingUp className="h-4 w-4 text-[#006C49]" />
          </div>
          <p className="font-display text-xl sm:text-2xl font-bold text-[#006C49] tabular-nums">
            {formatRupiah(dailyRevenueSummary.totalRevenue)}
          </p>
          <p className="text-xs text-[#64748B] tabular-nums">
            {dailyRevenueSummary.transactionCount} transaksi ·{" "}
            {formatDateShortID(selectedDate)}
          </p>
        </Card>

        <Card className="p-4 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#475569]">
              Total Bayaran Dibayar
            </span>
            <Banknote className="h-4 w-4 text-[#0284C7]" />
          </div>
          <p className="font-display text-xl sm:text-2xl font-bold text-[#0284C7] tabular-nums">
            {formatRupiah(stats.totalPaidToday)}
          </p>
          <p className="text-xs text-[#64748B] tabular-nums">
            {stats.paidCountToday} dari {stats.totalEmployees} karyawan lunas
          </p>
        </Card>

        <Card className="p-4 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#475569]">
              Sisa Pendapatan Harian
            </span>
            <Wallet
              className={cn(
                "h-4 w-4",
                stats.netRemaining < 0 ? "text-[#EF4444]" : "text-[#0D9488]"
              )}
            />
          </div>
          <p
            className={cn(
              "font-display text-xl sm:text-2xl font-bold tabular-nums",
              stats.netRemaining < 0 ? "text-[#B91A24]" : "text-[#0F172A]"
            )}
          >
            {formatRupiah(stats.netRemaining)}
          </p>
          <p className="text-xs text-[#64748B]">
            Pendapatan − bayaran karyawan lunas
          </p>
        </Card>

        <Card className="p-4 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#475569]">
              Karyawan Hadir
            </span>
            <CalendarCheck2 className="h-4 w-4 text-[#0D9488]" />
          </div>
          <p className="font-display text-xl sm:text-2xl font-bold text-[#0F172A] tabular-nums">
            {stats.presentCount} / {stats.totalEmployees} orang
          </p>
          <p className="text-xs text-[#64748B]">
            {stats.readyToPayCount > 0
              ? `${stats.readyToPayCount} nominal siap dibayarkan`
              : "Tentukan bayaran di tabel bawah"}
          </p>
        </Card>
      </div>

      {/* Tabs: Bayaran Harian | Daftar Karyawan | Riwayat Bayaran */}
      <Tabs defaultValue="bayaran" className="w-full">
        <TabsList className="grid w-full grid-cols-3 sm:inline-flex sm:w-auto">
          <TabsTrigger value="bayaran">Bayaran Harian</TabsTrigger>
          <TabsTrigger value="daftar">Daftar Karyawan</TabsTrigger>
          <TabsTrigger value="riwayat">Riwayat Bayaran</TabsTrigger>
        </TabsList>

        {/* TAB 1: BAYARAN HARIAN OLEH ADMIN */}
        <TabsContent value="bayaran" className="space-y-4">
          <Card>
            <CardHeader className="border-b border-[#E2E8F0] space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-base sm:text-lg">
                    Penentuan Bayaran Harian — {formatDateLongID(selectedDate)}
                  </CardTitle>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    Rincian pemasukan tanggal ini: Penitipan{" "}
                    <strong className="text-[#0F172A] tabular-nums">
                      {formatRupiah(dailyRevenueSummary.penitipan)}
                    </strong>{" "}
                    · MCK &amp; Cas HP{" "}
                    <strong className="text-[#0F172A] tabular-nums">
                      {formatRupiah(dailyRevenueSummary.mckDanCasHp)}
                    </strong>{" "}
                    · Sewa Alat{" "}
                    <strong className="text-[#0F172A] tabular-nums">
                      {formatRupiah(dailyRevenueSummary.sewaAlat)}
                    </strong>
                  </p>
                </div>

                {employees.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="oceanOutline"
                      size="sm"
                      onClick={markAllPresent}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Tandai Semua Hadir
                    </Button>
                    {stats.readyToPayCount > 0 && (
                      <Button
                        type="button"
                        variant="emerald"
                        size="sm"
                        onClick={handlePayAllFilled}
                      >
                        <CheckCheck className="h-4 w-4" />
                        Bayar Semua Terisi ({stats.readyToPayCount})
                      </Button>
                    )}
                  </div>
                )}
              </div>

              {/* Alat Bantu Isi Nominal Sama Rata */}
              {employees.length > 0 && (
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-[#0F172A]">
                      Isi Cepat Nominal Sama Rata (Opsional)
                    </p>
                    <p className="text-xs text-[#64748B]">
                      Terapkan nominal yang sama ke karyawan yang hadir, lalu
                      Anda tetap bisa ubah per orang secara manual di tabel.
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 w-full xl:w-auto">
                    <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-1.5">
                      {QUICK_EQUAL_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => handleApplyEqualAmount(preset)}
                          className="rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-2 sm:py-1.5 text-xs font-semibold text-[#0F172A] hover:border-[#0284C7] hover:bg-[#E0F2FE]/50 hover:text-[#0284C7] transition-colors tabular-nums text-center"
                        >
                          {formatRupiah(preset)}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-1.5 w-full sm:w-auto">
                      <div className="relative flex-1 sm:flex-none">
                        <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#64748B]">
                          Rp
                        </span>
                        <Input
                          inputMode="numeric"
                          placeholder="Nominal lain..."
                          value={equalPayInput}
                          onChange={(e) =>
                            setEqualPayInput(e.target.value.replace(/\D/g, ""))
                          }
                          className="h-9 w-full sm:w-36 pl-8 text-xs font-bold tabular-nums bg-white"
                        />
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        className="shrink-0"
                        onClick={() => handleApplyEqualAmount()}
                      >
                        Terapkan
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </CardHeader>

            <CardContent className="p-0">
              {employees.length === 0 ? (
                <div className="py-12 px-6 text-center space-y-3">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E0F2FE] text-[#0284C7]">
                    <Users className="h-6 w-6" />
                  </div>
                  <div className="space-y-1">
                    <p className="font-display text-base font-bold text-[#0F172A]">
                      Belum Ada Karyawan Terdaftar
                    </p>
                    <p className="text-sm text-[#64748B] max-w-md mx-auto">
                      Tambahkan daftar petugas pantai terlebih dahulu agar Admin
                      dapat menentukan dan mencatat bayaran harian berdasarkan
                      pendapatan hari ini.
                    </p>
                  </div>
                  <Button type="button" onClick={() => setAddModalOpen(true)}>
                    <Plus className="h-4 w-4" />
                    Tambah Karyawan Pertama
                  </Button>
                </div>
              ) : (
                <>
                  {/* Tampilan Kartu Mobile (< md) agar nyaman tanpa scroll horizontal */}
                  <div className="md:hidden divide-y divide-[#E2E8F0]">
                    {employees.map((emp) => {
                      const existing = paymentsOnDateMap.get(emp.id);
                      const isPaid = existing?.status === "paid";
                      const amountStr = getAmountDraft(emp.id);
                      const notesStr = getNotesDraft(emp.id);
                      const numericAmount =
                        Number(amountStr.replace(/\D/g, "")) || 0;
                      const isEditedAfterPaid =
                        isPaid &&
                        existing &&
                        (numericAmount !== existing.amount ||
                          notesStr.trim() !== (existing.notes || ""));

                      return (
                        <div key={emp.id} className="p-4 space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-display font-bold text-[#0F172A] truncate">
                                {emp.employeeName}
                              </p>
                              <p className="text-xs text-[#64748B]">
                                {emp.position}
                              </p>
                            </div>
                            <Badge
                              variant={isPaid ? "emerald" : "amber"}
                              className="shrink-0"
                            >
                              <span
                                className={cn(
                                  "h-1.5 w-1.5 rounded-full",
                                  isPaid ? "bg-[#10B981]" : "bg-[#F59E0B]"
                                )}
                              />
                              {isPaid ? "Lunas" : "Belum Dibayar"}
                            </Badge>
                          </div>

                          <div className="grid grid-cols-3 gap-1.5">
                            {ATTENDANCE_OPTIONS.map((st) => (
                              <button
                                key={st.id}
                                type="button"
                                onClick={async () => {
                                  const res = await updateAttendance(
                                    emp.id,
                                    st.id
                                  );
                                  if (res.ok) {
                                    toast.success(
                                      `Kehadiran ${emp.employeeName}: ${st.label}`
                                    );
                                  }
                                }}
                                className={cn(
                                  "h-9 rounded-md border text-xs font-semibold transition-all",
                                  emp.attendanceToday === st.id
                                    ? st.active
                                    : "border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]"
                                )}
                              >
                                {st.label}
                              </button>
                            ))}
                          </div>

                          <div className="space-y-2">
                            <div className="relative">
                              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[#64748B]">
                                Rp
                              </span>
                              <Input
                                inputMode="numeric"
                                placeholder="Nominal bayaran Admin..."
                                value={
                                  numericAmount > 0
                                    ? numericAmount
                                        .toString()
                                        .replace(/\B(?=(\d{3})+(?!\d))/g, ".")
                                    : ""
                                }
                                onChange={(e) =>
                                  setRowDraft(emp.id, {
                                    amount: e.target.value.replace(/\D/g, ""),
                                  })
                                }
                                className={cn(
                                  "h-10 pl-9 font-display font-bold tabular-nums",
                                  isPaid && !isEditedAfterPaid
                                    ? "border-[#10B981]/50 bg-[#F0FDF9] text-[#006C49]"
                                    : "bg-white text-[#0F172A]"
                                )}
                              />
                            </div>
                            {numericAmount > 0 && (
                              <p className="text-[11px] font-medium text-[#64748B] tabular-nums">
                                {formatRupiah(numericAmount)}
                                {dailyRevenueSummary.totalRevenue > 0
                                  ? ` · ${Math.round((numericAmount / dailyRevenueSummary.totalRevenue) * 100)}% dari pendapatan`
                                  : ""}
                              </p>
                            )}
                            <Input
                              placeholder="Catatan opsional (misal: shift penuh)"
                              value={notesStr}
                              onChange={(e) =>
                                setRowDraft(emp.id, {
                                  notes: e.target.value,
                                })
                              }
                              className="h-9 text-xs bg-white"
                            />
                          </div>

                          <div className="flex items-center gap-2 pt-0.5">
                            {!isPaid ? (
                              <Button
                                type="button"
                                size="sm"
                                variant="emerald"
                                className="w-full"
                                onClick={() => handlePayEmployee(emp)}
                              >
                                Bayar Lunas
                              </Button>
                            ) : (
                              <>
                                {isEditedAfterPaid && (
                                  <Button
                                    type="button"
                                    size="sm"
                                    className="flex-1"
                                    onClick={() => handlePayEmployee(emp)}
                                  >
                                    Simpan Ubah
                                  </Button>
                                )}
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  className="flex-1"
                                  onClick={() =>
                                    handleCancelEmployeePayment(emp)
                                  }
                                >
                                  <RotateCcw className="h-3.5 w-3.5" />
                                  Batalkan
                                </Button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Tampilan Tabel Desktop (>= md) */}
                  <div className="hidden md:block">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="min-w-[140px]">
                            Karyawan
                          </TableHead>
                          <TableHead className="min-w-[215px]">
                            Kehadiran
                          </TableHead>
                          <TableHead className="min-w-[215px]">
                            Bayaran Ditentukan Admin (Rp)
                          </TableHead>
                          <TableHead className="min-w-[180px]">
                            Catatan (Opsional)
                          </TableHead>
                          <TableHead className="min-w-[125px]">
                            Status
                          </TableHead>
                          <TableHead className="text-right min-w-[120px]">
                            Aksi
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {employees.map((emp) => {
                          const existing = paymentsOnDateMap.get(emp.id);
                          const isPaid = existing?.status === "paid";
                          const amountStr = getAmountDraft(emp.id);
                          const notesStr = getNotesDraft(emp.id);
                          const numericAmount =
                            Number(amountStr.replace(/\D/g, "")) || 0;
                          const isEditedAfterPaid =
                            isPaid &&
                            existing &&
                            (numericAmount !== existing.amount ||
                              notesStr.trim() !== (existing.notes || ""));

                          return (
                            <TableRow key={emp.id}>
                              <TableCell className="align-top pt-4">
                                <p className="font-display font-bold text-[#0F172A] leading-tight">
                                  {emp.employeeName}
                                </p>
                                <p className="text-xs text-[#64748B] mt-0.5">
                                  {emp.position}
                                </p>
                              </TableCell>

                              <TableCell className="align-top whitespace-nowrap">
                                <div className="inline-flex h-10 items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-1">
                                  {ATTENDANCE_OPTIONS.map((st) => (
                                    <button
                                      key={st.id}
                                      type="button"
                                      onClick={async () => {
                                        const res = await updateAttendance(
                                          emp.id,
                                          st.id
                                        );
                                        if (res.ok) {
                                          toast.success(
                                            `Kehadiran ${emp.employeeName}: ${st.label}`
                                          );
                                        }
                                      }}
                                      className={cn(
                                        "h-8 shrink-0 whitespace-nowrap rounded-md border px-3 text-xs font-semibold transition-all",
                                        emp.attendanceToday === st.id
                                          ? st.active
                                          : "border-transparent bg-transparent text-[#475569] hover:bg-white hover:text-[#0F172A]"
                                      )}
                                    >
                                      {st.label}
                                    </button>
                                  ))}
                                </div>
                              </TableCell>

                              <TableCell className="align-top">
                                <div className="relative">
                                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[#64748B]">
                                    Rp
                                  </span>
                                  <Input
                                    inputMode="numeric"
                                    placeholder="0"
                                    value={
                                      numericAmount > 0
                                        ? numericAmount
                                            .toString()
                                            .replace(
                                              /\B(?=(\d{3})+(?!\d))/g,
                                              "."
                                            )
                                        : ""
                                    }
                                    onChange={(e) =>
                                      setRowDraft(emp.id, {
                                        amount: e.target.value.replace(
                                          /\D/g,
                                          ""
                                        ),
                                      })
                                    }
                                    className={cn(
                                      "h-10 pl-9 font-display font-bold tabular-nums",
                                      isPaid && !isEditedAfterPaid
                                        ? "border-[#10B981]/50 bg-[#F0FDF9] text-[#006C49]"
                                        : "bg-white text-[#0F172A]"
                                    )}
                                  />
                                </div>
                                {numericAmount > 0 && (
                                  <p className="mt-1.5 text-[11px] font-medium text-[#64748B] tabular-nums">
                                    {formatRupiah(numericAmount)}
                                    {dailyRevenueSummary.totalRevenue > 0
                                      ? ` · ${Math.round((numericAmount / dailyRevenueSummary.totalRevenue) * 100)}% dari pendapatan`
                                      : ""}
                                  </p>
                                )}
                              </TableCell>

                              <TableCell className="align-top">
                                <Input
                                  placeholder="Misal: Shift penuh / ramai"
                                  value={notesStr}
                                  onChange={(e) =>
                                    setRowDraft(emp.id, {
                                      notes: e.target.value,
                                    })
                                  }
                                  className="h-10 text-xs bg-white"
                                />
                              </TableCell>

                              <TableCell className="align-top pt-4 whitespace-nowrap">
                                <Badge variant={isPaid ? "emerald" : "amber"}>
                                  <span
                                    className={cn(
                                      "h-1.5 w-1.5 rounded-full",
                                      isPaid ? "bg-[#10B981]" : "bg-[#F59E0B]"
                                    )}
                                  />
                                  {isPaid ? "Lunas" : "Belum Dibayar"}
                                </Badge>
                                {isPaid && existing?.paidAt && (
                                  <p className="mt-1.5 text-[11px] text-[#64748B] tabular-nums">
                                    Pukul {formatTimeShort(existing.paidAt)}
                                  </p>
                                )}
                              </TableCell>

                              <TableCell className="align-top text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                  {!isPaid ? (
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="emerald"
                                      className="h-10 px-3.5"
                                      onClick={() => handlePayEmployee(emp)}
                                    >
                                      Bayar Lunas
                                    </Button>
                                  ) : (
                                    <>
                                      {isEditedAfterPaid && (
                                        <Button
                                          type="button"
                                          size="sm"
                                          className="h-10 px-3.5"
                                          onClick={() => handlePayEmployee(emp)}
                                        >
                                          Simpan Ubah
                                        </Button>
                                      )}
                                      <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        className="h-10 px-3.5"
                                        onClick={() =>
                                          handleCancelEmployeePayment(emp)
                                        }
                                      >
                                        <RotateCcw className="h-3.5 w-3.5" />
                                        Batalkan
                                      </Button>
                                    </>
                                  )}
                                </div>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>

                  {/* Ringkasan Kaki Tabel */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3.5 text-xs">
                    <p className="text-[#475569]">
                      Setiap bayaran yang ditandai{" "}
                      <strong className="text-[#006C49]">Lunas</strong> otomatis
                      tercatat sebagai pengeluaran{" "}
                      <strong className="text-[#0F172A]">Gaji Karyawan</strong>{" "}
                      di halaman Keuangan / Kas.
                    </p>
                    <div className="flex flex-wrap items-center gap-4 tabular-nums">
                      <span className="text-[#475569]">
                        Rencana Hari Ini:{" "}
                        <strong className="text-[#0F172A]">
                          {formatRupiah(stats.totalPlannedToday)}
                        </strong>
                      </span>
                      <span className="text-[#006C49]">
                        Sudah Lunas:{" "}
                        <strong className="font-display text-sm">
                          {formatRupiah(stats.totalPaidToday)}
                        </strong>
                      </span>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 2: DAFTAR KARYAWAN */}
        <TabsContent value="daftar">
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E2E8F0]">
              <div>
                <CardTitle className="text-base sm:text-lg">
                  Daftar Karyawan Operasional
                </CardTitle>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Semua karyawan menggunakan sistem bayaran harian fleksibel
                  sesuai pendapatan pantai yang ditentukan Admin.
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={() => setAddModalOpen(true)}
              >
                <Plus className="h-4 w-4" />
                Tambah Karyawan
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nama Karyawan</TableHead>
                    <TableHead>Jabatan</TableHead>
                    <TableHead>Kontak HP</TableHead>
                    <TableHead>Sistem Bayaran</TableHead>
                    <TableHead className="text-right">
                      Akumulasi Diterima
                    </TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {employees.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={7}
                        className="py-10 text-center text-sm text-[#64748B]"
                      >
                        Belum ada data karyawan. Klik &ldquo;+ Tambah
                        Karyawan&rdquo; untuk menambahkan pekerja.
                      </TableCell>
                    </TableRow>
                  ) : (
                    employees.map((emp) => {
                      const hist = employeeHistoryMap.get(emp.id) || {
                        totalPaid: 0,
                        paidDays: 0,
                      };
                      return (
                        <TableRow key={emp.id}>
                          <TableCell className="font-display font-bold text-[#0F172A]">
                            {emp.employeeName}
                          </TableCell>
                          <TableCell className="text-[#475569]">
                            {emp.position}
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-xs text-[#475569] tabular-nums">
                            <span className="inline-flex items-center gap-1">
                              <Phone className="h-3.5 w-3.5 text-[#0D9488]" />
                              {emp.phone}
                            </span>
                          </TableCell>
                          <TableCell>
                            <Badge variant="teal">
                              Harian · Sesuai Pendapatan
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap tabular-nums">
                            <p className="font-display font-bold text-[#0F172A]">
                              {formatRupiah(hist.totalPaid)}
                            </p>
                            <p className="text-[11px] text-[#64748B]">
                              {hist.paidDays} hari dibayar
                            </p>
                          </TableCell>
                          <TableCell>
                            <Badge variant="emerald">Aktif</Badge>
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => setDeletingEmployee(emp)}
                              className="h-8 px-2.5 text-xs text-[#B91A24] border-[#EF4444]/30 hover:bg-[#FFEDEB]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Hapus
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 3: RIWAYAT BAYARAN HARIAN */}
        <TabsContent value="riwayat">
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E2E8F0]">
              <div>
                <CardTitle className="text-base sm:text-lg flex items-center gap-2">
                  <History className="h-4 w-4 text-[#0284C7]" />
                  Riwayat Pembayaran Karyawan Harian
                </CardTitle>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Catatan seluruh bayaran harian yang sudah ditetapkan Admin
                  beserta nilai pendapatan pantai pada tanggal tersebut.
                </p>
              </div>
              <Badge variant="ocean" className="self-start sm:self-auto">
                Total Lunas: {formatRupiah(stats.totalAllHistoryPaid)}
              </Badge>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tanggal</TableHead>
                    <TableHead>Karyawan</TableHead>
                    <TableHead className="text-right">
                      Pendapatan Hari Itu
                    </TableHead>
                    <TableHead className="text-right">
                      Nominal Bayaran
                    </TableHead>
                    <TableHead>Catatan</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sortedHistory.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={7}
                        className="py-10 text-center text-sm text-[#64748B]"
                      >
                        Belum ada riwayat pembayaran harian karyawan.
                      </TableCell>
                    </TableRow>
                  ) : (
                    sortedHistory.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell className="whitespace-nowrap font-semibold text-[#0F172A] tabular-nums">
                          {formatDateShortID(item.date)}
                        </TableCell>
                        <TableCell>
                          <p className="font-display font-bold text-[#0F172A]">
                            {item.employeeName}
                          </p>
                          <p className="text-xs text-[#64748B]">
                            {item.position}
                          </p>
                        </TableCell>
                        <TableCell className="text-right whitespace-nowrap text-xs font-semibold text-[#475569] tabular-nums">
                          {formatRupiah(item.dailyRevenueSnapshot)}
                        </TableCell>
                        <TableCell className="text-right whitespace-nowrap font-display font-bold text-[#0284C7] tabular-nums">
                          {formatRupiah(item.amount)}
                        </TableCell>
                        <TableCell className="text-xs text-[#475569] max-w-[200px] truncate">
                          {item.notes || "-"}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <Badge
                            variant={
                              item.status === "paid" ? "emerald" : "amber"
                            }
                          >
                            {item.status === "paid" ? "Lunas" : "Dibatalkan"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right whitespace-nowrap">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setDeletingPayment(item)}
                            className="h-8 px-2.5 text-xs text-[#B91A24] border-[#EF4444]/30 hover:bg-[#FFEDEB]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Hapus
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Modal Tambah Karyawan */}
      <Dialog open={addModalOpen} onOpenChange={setAddModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Tambah Karyawan Baru</DialogTitle>
            <DialogDescription>
              Masukkan data petugas Pantai Wedi Awu. Nominal bayaran tidak
              dipatok tetap, melainkan ditentukan Admin setiap hari sesuai
              pendapatan.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddEmployee} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="emp-name">Nama Lengkap</Label>
              <Input
                id="emp-name"
                required
                placeholder="Contoh: Fajar Nugroho"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="emp-pos">Jabatan / Tugas</Label>
              <Input
                id="emp-pos"
                required
                placeholder="Contoh: Petugas Penitipan / Penjaga Pantai"
                value={newPosition}
                onChange={(e) => setNewPosition(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="emp-phone">No. HP / WhatsApp (Opsional)</Label>
              <Input
                id="emp-phone"
                placeholder="0812-xxxx-xxxx"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
              />
            </div>

            <div className="rounded-xl border border-[#0284C7]/25 bg-[#E0F2FE]/45 p-3 flex items-start gap-2.5 text-xs text-[#0F172A]">
              <Info className="h-4 w-4 text-[#0284C7] shrink-0 mt-0.5" />
              <p>
                Sistem bayaran bersifat <strong>fleksibel harian</strong>{" "}
                berdasarkan pendapatan pantai hari itu, dan besarannya langsung
                ditentukan oleh Admin pada tab{" "}
                <strong>Bayaran Harian (Admin)</strong>.
              </p>
            </div>

            <Button type="submit" size="lg" className="w-full">
              Simpan Karyawan
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Konfirmasi Hapus Karyawan */}
      <Dialog
        open={Boolean(deletingEmployee)}
        onOpenChange={(open) => {
          if (!open) setDeletingEmployee(null);
        }}
      >
        <DialogContent className="max-w-md p-6">
          <DialogHeader>
            <DialogTitle>Konfirmasi Hapus Karyawan</DialogTitle>
            <DialogDescription>
              {deletingEmployee?.employeeName} · {deletingEmployee?.position}
            </DialogDescription>
          </DialogHeader>
          <p className="text-sm text-[#475569]">
            Apakah Anda yakin ingin menghapus data karyawan{" "}
            <strong className="text-[#0F172A]">
              {deletingEmployee?.employeeName}
            </strong>{" "}
            dari daftar pekerja? Riwayat pembayaran yang sudah tercatat akan
            tetap tersimpan sebagai arsip.
          </p>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeletingEmployee(null)}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={async () => {
                if (deletingEmployee) {
                  const res = await deleteEmployee(deletingEmployee.id);
                  if (res.ok) {
                    toast.success(
                      `Data karyawan ${deletingEmployee.employeeName} berhasil dihapus dari Supabase.`
                    );
                    setDeletingEmployee(null);
                  }
                }
              }}
            >
              <Trash2 className="h-4 w-4" />
              Hapus Permanen
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal Konfirmasi Hapus Riwayat Bayaran */}
      <Dialog
        open={Boolean(deletingPayment)}
        onOpenChange={(open) => {
          if (!open) setDeletingPayment(null);
        }}
      >
        <DialogContent className="max-w-md p-6">
          <DialogHeader>
            <DialogTitle>Hapus Catatan Bayaran</DialogTitle>
            <DialogDescription>
              {deletingPayment?.employeeName} ·{" "}
              {deletingPayment ? formatDateShortID(deletingPayment.date) : ""}
            </DialogDescription>
          </DialogHeader>
          <p className="text-sm text-[#475569]">
            Hapus catatan bayaran sebesar{" "}
            <strong className="text-[#0F172A] tabular-nums">
              {deletingPayment ? formatRupiah(deletingPayment.amount) : ""}
            </strong>
            ? Transaksi pengeluaran Gaji Karyawan terkait di Buku Besar Kas juga
            akan ikut dihapus.
          </p>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeletingPayment(null)}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={async () => {
                if (deletingPayment) {
                  const res = await deleteDailyWagePayment(deletingPayment.id);
                  if (res.ok) {
                    toast.success(
                      `Catatan bayaran ${deletingPayment.employeeName} dihapus dari Supabase.`
                    );
                    setDeletingPayment(null);
                  }
                }
              }}
            >
              <Trash2 className="h-4 w-4" />
              Hapus Catatan
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
