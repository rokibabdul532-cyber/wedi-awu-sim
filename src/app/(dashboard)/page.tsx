"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  FileSpreadsheet,
  FileText,
  LifeBuoy,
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DashboardCharts } from "@/components/dashboard/dashboard-charts";
import {
  exportDashboardExcel,
  exportDashboardPDF,
  exportDashboardWord,
} from "@/lib/export";
import { formatDateID, formatNumber, formatRupiah, formatTimeShort } from "@/lib/utils";
import type { CashTransaction } from "@/types";

function getCategoryBadgeVariant(
  cat: CashTransaction["category"]
): "ocean" | "teal" | "amber" | "coral" | "emerald" | "neutral" {
  switch (cat) {
    case "Penitipan":
      return "ocean";
    case "Fasilitas MCK":
    case "Cas HP":
      return "teal";
    case "Sewa Alat":
    case "Denda Sewa":
      return "amber";
    case "Setoran Desa":
      return "emerald";
    default:
      return "coral";
  }
}

export default function DashboardPage() {
  const {
    visitorTrend,
    monthlyCashflow,
    transactions,
    rentals,
    services,
  } = useApp();

  const [periodFilter, setPeriodFilter] = useState<string>("7-hari");

  const periodLabel =
    periodFilter === "hari-ini"
      ? "Hari Ini"
      : periodFilter === "7-hari"
        ? "7 Hari Terakhir"
        : "Bulan Ini";

  const metrics = useMemo(() => {
    const latestDay = visitorTrend[visitorTrend.length - 1];
    const total7Days = visitorTrend.reduce((acc, v) => acc + v.total, 0);

    const nowMonth = new Date().toISOString().slice(0, 7);
    const totalMonthVisitors = visitorTrend
      .filter((v) => v.fullDate)
      .reduce((acc, v) => acc + v.total, 0);

    const displayedVisitors =
      periodFilter === "hari-ini"
        ? latestDay.total
        : periodFilter === "7-hari"
          ? total7Days
          : totalMonthVisitors;

    const totalIncome = transactions
      .filter((t) => t.type === "income")
      .reduce((acc, t) => acc + t.amount, 0);
    const totalExpense = transactions
      .filter((t) => t.type === "expense")
      .reduce((acc, t) => acc + t.amount, 0);

    const todayStr = new Date().toISOString().slice(0, 10);
    const todayRevenue = transactions
      .filter(
        (t) => t.type === "income" && t.occurredAt.slice(0, 10) === todayStr
      )
      .reduce((acc, t) => acc + t.amount, 0);

    const monthRevenue = transactions
      .filter(
        (t) => t.type === "income" && t.occurredAt.slice(0, 7) === nowMonth
      )
      .reduce((acc, t) => acc + t.amount, 0);

    const activeRentals = rentals.filter(
      (r) => r.status === "active" || r.status === "overdue"
    );
    const overdueCount = rentals.filter((r) => r.status === "overdue").length;
    const totalStock = services
      .filter((s) => s.isActive)
      .reduce((acc, s) => acc + s.totalStock, 0);

    const cashBalance = totalIncome - totalExpense;

    return {
      latestDay,
      displayedVisitors,
      todayRevenue,
      monthRevenue,
      activeRentalsCount: activeRentals.length,
      overdueCount,
      totalStock,
      cashBalance,
    };
  }, [periodFilter, rentals, services, transactions, visitorTrend]);

  function handleExportExcel() {
    exportDashboardExcel(visitorTrend, transactions, periodLabel);
    toast.success("Laporan operasional Excel (.xlsx) berhasil diunduh.");
  }

  function handleExportWord() {
    exportDashboardWord(
      visitorTrend,
      transactions,
      {
        todayVisitors: metrics.latestDay.total,
        todayRevenue: metrics.todayRevenue,
        activeRentals: metrics.activeRentalsCount,
        cashBalance: metrics.cashBalance,
      },
      periodLabel
    );
    toast.success("Laporan operasional Word (.doc) berhasil diunduh.");
  }

  function handleExportPdf() {
    exportDashboardPDF(
      visitorTrend,
      transactions,
      {
        todayVisitors: metrics.latestDay.total,
        todayRevenue: metrics.todayRevenue,
        activeRentals: metrics.activeRentalsCount,
        cashBalance: metrics.cashBalance,
      },
      periodLabel
    );
    toast.success("Laporan operasional PDF berhasil diunduh.");
  }

  return (
    <div className="space-y-6">
      {/* Header Dashboard */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-[26px] font-bold tracking-tight text-[#0F172A]">
            Ringkasan Operasional
          </h1>
          <p className="text-sm text-[#475569] mt-0.5">
            Pantau kunjungan wisatawan, omzet harian, penyewaan alat, dan arus
            kas Pantai Wedi Awu.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 w-full md:w-auto">
          <Select value={periodFilter} onValueChange={setPeriodFilter}>
            <SelectTrigger className="w-full sm:w-[165px] bg-white">
              <SelectValue placeholder="Pilih Periode" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="hari-ini">Hari Ini</SelectItem>
              <SelectItem value="7-hari">7 Hari Terakhir</SelectItem>
              <SelectItem value="bulan-ini">Bulan Ini</SelectItem>
            </SelectContent>
          </Select>

          <div className="grid grid-cols-3 sm:flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleExportExcel}
              className="gap-1.5 w-full sm:w-auto px-3"
            >
              <FileSpreadsheet className="h-4 w-4 text-[#006C49]" />
              <span>Excel</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={handleExportWord}
              className="gap-1.5 w-full sm:w-auto px-3"
            >
              <FileText className="h-4 w-4 text-[#0284C7]" />
              <span>Word</span>
            </Button>

            <Button
              type="button"
              onClick={handleExportPdf}
              className="gap-1.5 w-full sm:w-auto px-3"
            >
              <FileText className="h-4 w-4" />
              <span>PDF</span>
            </Button>
          </div>
        </div>
      </div>

      {/* 4 Kartu KPI */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* KPI 1: Pengunjung */}
        <Card className="p-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#475569]">
              {periodFilter === "hari-ini"
                ? "Pengunjung Hari Ini"
                : `Pengunjung (${periodLabel})`}
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#E7F2FF] text-[#0284C7]">
              <Users className="h-4 w-4" />
            </div>
          </div>
          <p className="font-display text-2xl sm:text-[28px] font-bold text-[#0F172A] tabular-nums">
            {formatNumber(metrics.displayedVisitors)}{" "}
            <span className="text-sm font-semibold text-[#64748B]">orang</span>
          </p>
          <p className="text-xs text-[#475569] tabular-nums">
            Hari ini: <strong>{metrics.latestDay.penumpangMotor}</strong> Motor ·{" "}
            <strong>{metrics.latestDay.penumpangMobil}</strong> Mobil
          </p>
        </Card>

        {/* KPI 2: Omzet Hari Ini */}
        <Card className="p-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#475569]">
              Omzet Hari Ini
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#BEFFDB] text-[#006C49]">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <p className="font-display text-2xl sm:text-[28px] font-bold text-[#0F172A] tabular-nums">
            {formatRupiah(metrics.todayRevenue)}
          </p>
          <p className="text-xs text-[#475569] tabular-nums">
            Bulan ini: <strong>{formatRupiah(metrics.monthRevenue)}</strong>
          </p>
        </Card>

        {/* KPI 3: Alat Sedang Disewa */}
        <Card className="p-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#475569]">
              Alat Sedang Disewa
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#FFEEDE] text-[#855300]">
              <LifeBuoy className="h-4 w-4" />
            </div>
          </div>
          <p className="font-display text-2xl sm:text-[28px] font-bold text-[#0F172A] tabular-nums">
            {metrics.activeRentalsCount}{" "}
            <span className="text-sm font-semibold text-[#64748B]">
              / {metrics.totalStock} unit
            </span>
          </p>
          <div className="flex items-center justify-between text-xs">
            <span
              className={
                metrics.overdueCount > 0
                  ? "font-semibold text-[#B91A24]"
                  : "font-semibold text-[#006C49]"
              }
            >
              {metrics.overdueCount > 0
                ? `${metrics.overdueCount} unit terlambat`
                : "Semua tepat waktu"}
            </span>
            <Link
              href="/sewa"
              className="inline-flex items-center gap-0.5 font-semibold text-[#006398] hover:underline"
            >
              Kelola <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </Card>

        {/* KPI 4: Saldo Kas Aktif */}
        <Card className="p-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#475569]">
              Saldo Kas Aktif
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#B3FFF3] text-[#006A61]">
              <Wallet className="h-4 w-4" />
            </div>
          </div>
          <p className="font-display text-2xl sm:text-[28px] font-bold text-[#0F172A] tabular-nums">
            {formatRupiah(metrics.cashBalance)}
          </p>
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#475569]">Tunai & Non-Tunai</span>
            <Link
              href="/keuangan"
              className="inline-flex items-center gap-0.5 font-semibold text-[#006398] hover:underline"
            >
              Buku Kas <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </Card>
      </div>

      {/* 2 Grafik Recharts */}
      <DashboardCharts
        visitorTrend={visitorTrend}
        monthlyCashflow={monthlyCashflow}
      />

      {/* Tabel Transaksi Terbaru */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-[#E2E8F0]">
          <div>
            <CardTitle className="text-base sm:text-lg">
              Transaksi Terbaru
            </CardTitle>
            <p className="text-xs text-[#64748B] mt-0.5">
              Aktivitas penitipan kendaraan, fasilitas MCK, penyewaan, dan
              pengeluaran kas terkini.
            </p>
          </div>
          <Link
            href="/keuangan"
            className="text-xs font-semibold text-[#006398] hover:underline shrink-0"
          >
            Lihat Semua Kas →
          </Link>
        </CardHeader>

        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Waktu</TableHead>
                <TableHead>Kategori</TableHead>
                <TableHead>Keterangan</TableHead>
                <TableHead>Metode</TableHead>
                <TableHead className="text-right">Nominal</TableHead>
                <TableHead>Petugas</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {transactions.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="py-10 text-center text-sm text-[#64748B]"
                  >
                    Belum ada transaksi tercatat. Mulai catat transaksi di Loket
                    Penitipan atau Penyewaan Jasa.
                  </TableCell>
                </TableRow>
              ) : (
                transactions.slice(0, 10).map((trx) => (
                  <TableRow key={trx.id}>
                    <TableCell className="whitespace-nowrap text-xs text-[#475569] tabular-nums">
                      <span className="block font-semibold text-[#0F172A]">
                        {formatTimeShort(trx.occurredAt)}
                      </span>
                      <span>{formatDateID(trx.occurredAt)}</span>
                    </TableCell>
                    <TableCell>
                      <Badge variant={getCategoryBadgeVariant(trx.category)}>
                        {trx.category}
                      </Badge>
                    </TableCell>
                    <TableCell className="max-w-[280px] truncate font-medium">
                      {trx.description}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <span className="rounded-sm bg-[#F1F5F9] px-2 py-0.5 text-xs font-semibold text-[#475569]">
                        {trx.paymentMethod === "cash"
                          ? "Tunai"
                          : trx.paymentMethod === "qris"
                            ? "QRIS"
                            : "Transfer"}
                      </span>
                    </TableCell>
                    <TableCell
                      className={`text-right font-display font-bold whitespace-nowrap tabular-nums ${
                        trx.type === "income"
                          ? "text-[#006C49]"
                          : "text-[#B91A24]"
                      }`}
                    >
                      {trx.type === "income" ? "+" : "-"}
                      {formatRupiah(trx.amount)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-[#475569]">
                      {trx.staffName}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
