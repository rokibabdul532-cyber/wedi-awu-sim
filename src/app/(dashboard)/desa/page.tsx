"use client";

import React, { useMemo, useState } from "react";
import {
  Camera,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  PieChart,
  Plus,
  Upload,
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
import {
  exportVillageRevenueExcel,
  exportVillageRevenuePDF,
  exportVillageRevenueWord,
} from "@/lib/export";
import { cn, compressImage, formatRupiah } from "@/lib/utils";
import type { VillageDeposit } from "@/types";

type PeriodMode = "harian" | "mingguan" | "bulanan" | "rentang";

export default function PemasukanDesaPage() {
  const {
    settings,
    villageDeposits,
    transactions,
    addVillageDeposit,
    attachDepositReceipt,
  } = useApp();

  const todayIso = new Date().toISOString().slice(0, 10);
  const firstOfMonthIso = `${todayIso.slice(0, 7)}-01`;
  const currentMonthLabel = new Date().toLocaleDateString("id-ID", {
    month: "long",
    year: "numeric",
  });
  const currentDateLabel = new Date().toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const [periodMode, setPeriodMode] = useState<PeriodMode>("bulanan");
  const [startDate, setStartDate] = useState(firstOfMonthIso);
  const [endDate, setEndDate] = useState(todayIso);
  const [depositModalOpen, setDepositModalOpen] = useState(false);
  const [viewingDeposit, setViewingDeposit] = useState<VillageDeposit | null>(
    null
  );

  // Form catat setoran desa
  const [formPeriod, setFormPeriod] = useState(currentMonthLabel);
  const [formDate, setFormDate] = useState(currentDateLabel);
  const [formAmount, setFormAmount] = useState("");
  const [formRecipient, setFormRecipient] = useState("");
  const [formRole, setFormRole] = useState("Bendahara Desa");
  const [formStatus, setFormStatus] = useState<"paid" | "pending">("paid");
  const [formPhotoUrl, setFormPhotoUrl] = useState("");
  const [formCompressionInfo, setFormCompressionInfo] = useState("");

  const managerPct = settings.managerSharePct;
  const villagePct = settings.villageSharePct;

  const revenueCalc = useMemo(() => {
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    const weekAgo = new Date(now);
    weekAgo.setDate(now.getDate() - 6);
    const weekAgoStr = weekAgo.toISOString().slice(0, 10);
    const monthPrefix = todayStr.slice(0, 7);

    const periodTrx = transactions.filter((t) => {
      const dateStr = t.occurredAt.slice(0, 10);
      if (periodMode === "harian") return dateStr === todayStr;
      if (periodMode === "mingguan") return dateStr >= weekAgoStr;
      if (periodMode === "bulanan") return dateStr.startsWith(monthPrefix);
      return dateStr >= startDate && dateStr <= endDate;
    });

    const liveIncome = periodTrx
      .filter((t) => t.type === "income")
      .reduce((acc, t) => acc + t.amount, 0);
    const liveExpense = periodTrx
      .filter((t) => t.type === "expense" && t.category !== "Setoran Desa")
      .reduce((acc, t) => acc + t.amount, 0);

    const netRevenue = Math.max(0, liveIncome - liveExpense);
    const managerAmount = Math.round((netRevenue * managerPct) / 100);
    const villageAmount = netRevenue - managerAmount;

    const periodTitle =
      periodMode === "harian"
        ? `Harian — ${currentDateLabel}`
        : periodMode === "mingguan"
          ? "7 Hari Terakhir"
          : periodMode === "bulanan"
            ? currentMonthLabel
            : `${startDate} s.d. ${endDate}`;

    return {
      netRevenue,
      managerAmount,
      villageAmount,
      periodTitle,
      modeBadge:
        periodMode === "harian"
          ? "Harian"
          : periodMode === "mingguan"
            ? "Mingguan"
            : periodMode === "bulanan"
              ? "Bulanan"
              : "Rentang Waktu",
    };
  }, [
    transactions,
    periodMode,
    managerPct,
    startDate,
    endDate,
    currentDateLabel,
    currentMonthLabel,
  ]);

  function openNewDepositModal() {
    setFormAmount(String(revenueCalc.villageAmount));
    setFormPhotoUrl("");
    setFormCompressionInfo("");
    setDepositModalOpen(true);
  }

  async function handleFormPhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const res = await compressImage(file, 150);
    setFormPhotoUrl(res.dataUrl);
    setFormCompressionInfo(
      `Bukti dikompresi: ${res.originalKB} KB → ${res.compressedKB} KB`
    );
    toast.success("Foto bukti transfer/kuitansi siap diunggah.");
  }

  async function handleQuickAttachReceipt(
    depositId: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    const res = await compressImage(file, 150);
    const saved = await attachDepositReceipt(depositId, res.dataUrl);
    if (saved.ok) {
      toast.success(
        "Bukti kuitansi tersimpan di Supabase dan status setoran diperbarui Lunas."
      );
    }
  }

  async function handleSaveDeposit(e: React.FormEvent) {
    e.preventDefault();
    const numeric = Number(formAmount.replace(/\D/g, "")) || 0;
    if (!formPeriod.trim() || !formRecipient.trim() || numeric <= 0) {
      toast.error("Mohon lengkapi periode, penerima, dan nominal setoran.");
      return;
    }

    const res = await addVillageDeposit({
      periodLabel: formPeriod.trim(),
      depositDate: formDate.trim() || todayIso,
      amount: numeric,
      recipientName: formRecipient.trim(),
      recipientRole: formRole.trim() || "Bendahara Desa",
      receiptPhotoUrl: formPhotoUrl || undefined,
      status: formStatus,
    });

    if (!res.ok) return;

    toast.success(
      `Setoran desa periode ${formPeriod} (${formatRupiah(numeric)}) berhasil disimpan ke Supabase.`
    );
    setDepositModalOpen(false);
  }

  return (
    <div className="space-y-6">
      {/* Header Pemasukan Desa (PADes) */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-[26px] font-bold tracking-tight text-[#0F172A]">
            Pemasukan Desa (PADes)
          </h1>
          <p className="text-sm text-[#475569] mt-0.5">
            Kalkulasi bagi hasil otomatis dan riwayat setoran ke Pemerintah Desa
            / BUMDes.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 w-full md:w-auto">
          <div className="grid grid-cols-3 sm:flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              className="w-full sm:w-auto px-3"
              onClick={() => {
                exportVillageRevenuePDF(villageDeposits, {
                  periodLabel: revenueCalc.periodTitle,
                  netRevenue: revenueCalc.netRevenue,
                  managerPct,
                  villagePct,
                  managerAmount: revenueCalc.managerAmount,
                  villageAmount: revenueCalc.villageAmount,
                });
                toast.success("Laporan Pemasukan Desa (PDF) berhasil diunduh.");
              }}
            >
              <FileText className="h-4 w-4 text-[#B91A24]" />
              PDF
            </Button>
            <Button
              type="button"
              variant="outline"
              className="w-full sm:w-auto px-3"
              onClick={() => {
                exportVillageRevenueWord(villageDeposits, {
                  periodLabel: revenueCalc.periodTitle,
                  netRevenue: revenueCalc.netRevenue,
                  managerPct,
                  villagePct,
                  managerAmount: revenueCalc.managerAmount,
                  villageAmount: revenueCalc.villageAmount,
                });
                toast.success(
                  "Laporan Pemasukan Desa (Word) berhasil diunduh."
                );
              }}
            >
              <FileText className="h-4 w-4 text-[#0284C7]" />
              Word
            </Button>
            <Button
              type="button"
              variant="outline"
              className="w-full sm:w-auto px-3"
              onClick={() => {
                exportVillageRevenueExcel(villageDeposits, {
                  netRevenue: revenueCalc.netRevenue,
                  managerPct,
                  villagePct,
                  managerAmount: revenueCalc.managerAmount,
                  villageAmount: revenueCalc.villageAmount,
                });
                toast.success("Laporan Pemasukan Desa (Excel) berhasil diunduh.");
              }}
            >
              <FileSpreadsheet className="h-4 w-4 text-[#006C49]" />
              Excel
            </Button>
          </div>
          <Button
            type="button"
            onClick={openNewDepositModal}
            className="w-full sm:w-auto"
          >
            <Plus className="h-4 w-4" />
            Catat Setoran Desa
          </Button>
        </div>
      </div>

      {/* Bar Filter Periode ala desain pemasukan_desa_bagi_hasil */}
      <Card className="p-3.5 sm:p-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3.5">
          <div className="grid grid-cols-2 sm:inline-flex sm:items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F1F5F9] p-1 w-full sm:w-auto shrink-0">
            {(
              [
                { id: "harian", label: "Harian" },
                { id: "mingguan", label: "Mingguan" },
                { id: "bulanan", label: "Bulanan" },
                { id: "rentang", label: "Rentang Waktu" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPeriodMode(tab.id)}
                className={cn(
                  "rounded-md px-3 sm:px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all text-center sm:whitespace-nowrap",
                  periodMode === tab.id
                    ? "bg-white text-[#006398] shadow-xs"
                    : "text-[#475569] hover:text-[#0F172A]"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5 w-full xl:w-auto">
            <div className="space-y-1 sm:flex sm:items-center sm:gap-2 sm:space-y-0 min-w-0">
              <label
                htmlFor="desa-start-date"
                className="block text-xs font-semibold text-[#64748B]"
              >
                Dari
              </label>
              <Input
                id="desa-start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="h-10 w-full sm:w-[148px] text-xs px-2.5 tabular-nums"
              />
            </div>
            <div className="space-y-1 sm:flex sm:items-center sm:gap-2 sm:space-y-0 min-w-0">
              <label
                htmlFor="desa-end-date"
                className="block text-xs font-semibold text-[#64748B]"
              >
                Sampai
              </label>
              <Input
                id="desa-end-date"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="h-10 w-full sm:w-[148px] text-xs px-2.5 tabular-nums"
              />
            </div>
            <Button
              type="button"
              variant="oceanOutline"
              size="sm"
              className="col-span-2 sm:col-span-1 h-10 w-full sm:w-auto px-4"
              onClick={() =>
                toast.success("Filter periode kalkulasi bagi hasil diterapkan.")
              }
            >
              Terapkan
            </Button>
          </div>
        </div>
      </Card>

      {/* Kartu Sorotan Atas: Kalkulasi Bagi Hasil Otomatis */}
      <Card className="border-2 border-[#0D9488] p-4 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-start gap-2.5 min-w-0">
            <PieChart className="h-5 w-5 shrink-0 mt-0.5 text-[#0D9488]" />
            <h2 className="font-display text-base sm:text-lg font-bold text-[#0F172A] leading-snug">
              Kalkulasi Bagi Hasil Otomatis — {revenueCalc.periodTitle}
            </h2>
          </div>
          <Badge variant="teal" className="w-fit max-w-full tabular-nums">
            {revenueCalc.modeBadge} · {managerPct}% Pengelola · {villagePct}%
            Desa
          </Badge>
        </div>

        {/* 3 Kolom Metrik */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-1">
            <p className="text-xs font-semibold text-[#475569]">
              Total Pendapatan Bersih
            </p>
            <p className="font-display text-2xl sm:text-[28px] font-bold text-[#0F172A] tabular-nums">
              {formatRupiah(revenueCalc.netRevenue)}
            </p>
            <p className="text-xs text-[#64748B]">
              Penitipan, fasilitas MCK, Cas HP &amp; sewa dikurangi operasional
            </p>
          </div>

          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-1">
            <p className="text-xs font-semibold text-[#475569]">
              Bagian Pengelola ({managerPct}%)
            </p>
            <p className="font-display text-2xl sm:text-[28px] font-bold text-[#0D9488] tabular-nums">
              {formatRupiah(revenueCalc.managerAmount)}
            </p>
            <p className="text-xs text-[#64748B]">
              Kas operasional & pemeliharaan pantai
            </p>
          </div>

          <div className="rounded-lg border border-[#0284C7] bg-[#E7F2FF]/75 p-4 space-y-1">
            <p className="text-xs font-semibold text-[#001D31]">
              Bagian Desa / BUMDes ({villagePct}%)
            </p>
            <p className="font-display text-2xl sm:text-[28px] font-bold text-[#0284C7] tabular-nums">
              {formatRupiah(revenueCalc.villageAmount)}
            </p>
            <p className="text-xs font-semibold text-[#006398]">
              Wajib setor ke rekening kas desa
            </p>
          </div>
        </div>

        {/* Horizontal Stacked Progress Bar (Teal vs Ocean Blue) */}
        <div className="space-y-2.5">
          <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
            <div
              style={{ width: `${managerPct}%` }}
              className="h-full bg-[#0D9488] transition-all duration-300"
              title={`Pengelola ${managerPct}%`}
            />
            <div
              style={{ width: `${villagePct}%` }}
              className="h-full bg-[#0284C7] transition-all duration-300"
              title={`Desa / BUMDes ${villagePct}%`}
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs font-semibold tabular-nums">
            <span className="inline-flex items-center gap-2 text-[#0F172A]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#0D9488]" />
              Pengelola {managerPct}% ({formatRupiah(revenueCalc.managerAmount)})
            </span>
            <span className="inline-flex items-center gap-2 text-[#0F172A]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#0284C7]" />
              Desa / BUMDes {villagePct}% (
              {formatRupiah(revenueCalc.villageAmount)})
            </span>
          </div>
        </div>
      </Card>

      {/* Tabel Riwayat Setoran ke Desa */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between border-b border-[#E2E8F0]">
          <CardTitle className="text-base sm:text-lg">
            Riwayat Setoran ke Desa
          </CardTitle>
          <span className="text-xs font-medium text-[#64748B] tabular-nums">
            {villageDeposits.length} periode terakhir
          </span>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Periode</TableHead>
                <TableHead>Tanggal Setor</TableHead>
                <TableHead>Nominal Setor</TableHead>
                <TableHead>Penerima (Pihak Desa)</TableHead>
                <TableHead>Bukti Kuitansi</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {villageDeposits.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="py-10 text-center text-sm text-[#64748B]"
                  >
                    Belum ada riwayat setoran ke desa. Klik &ldquo;+ Catat
                    Setoran Desa&rdquo; untuk merekam setoran pertama.
                  </TableCell>
                </TableRow>
              ) : (
                villageDeposits.map((dep) => {
                  const isPaid = dep.status === "paid";
                  return (
                    <TableRow key={dep.id}>
                      <TableCell className="font-display font-bold text-[#0F172A] whitespace-nowrap">
                        {dep.periodLabel}
                      </TableCell>
                      <TableCell className="text-xs sm:text-sm text-[#475569] whitespace-nowrap">
                        {dep.depositDate}
                      </TableCell>
                      <TableCell className="font-display font-bold text-[#0F172A] tabular-nums whitespace-nowrap">
                        {formatRupiah(dep.amount)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <span className="font-medium text-[#0F172A]">
                          {dep.recipientName}
                        </span>{" "}
                        <span className="text-xs text-[#64748B]">
                          ({dep.recipientRole})
                        </span>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {dep.receiptPhotoUrl ? (
                          <button
                            type="button"
                            onClick={() => setViewingDeposit(dep)}
                            className="inline-flex items-center gap-1.5 rounded-md bg-[#E7F2FF] px-3 py-1.5 text-xs font-semibold text-[#006398] hover:bg-[#D6EBFF]"
                          >
                            <ImageIcon className="h-3.5 w-3.5" />
                            Lihat Foto
                          </button>
                        ) : (
                          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#475569] hover:border-[#0284C7] hover:text-[#006398]">
                            <Upload className="h-3.5 w-3.5" />
                            Unggah Foto
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) =>
                                void handleQuickAttachReceipt(dep.id, e)
                              }
                            />
                          </label>
                        )}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <Badge variant={isPaid ? "emerald" : "amber"}>
                          <span
                            className={cn(
                              "h-1.5 w-1.5 rounded-full",
                              isPaid ? "bg-[#10B981]" : "bg-[#F59E0B]"
                            )}
                          />
                          {isPaid ? "Lunas" : "Belum Disetor"}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Modal + Catat Setoran Desa */}
      <Dialog open={depositModalOpen} onOpenChange={setDepositModalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Catat Setoran Pemasukan Desa</DialogTitle>
            <DialogDescription>
              Rekam penyetoran bagian PADes / BUMDes lengkap dengan foto bukti
              transfer atau kuitansi resmi.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveDeposit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="dep-period">Periode Setoran</Label>
                <Input
                  id="dep-period"
                  required
                  value={formPeriod}
                  onChange={(e) => setFormPeriod(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="dep-date">Tanggal Setor</Label>
                <Input
                  id="dep-date"
                  required
                  value={formDate}
                  onChange={(e) => setFormDate(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="dep-amount">Nominal Setoran (Rp)</Label>
                <Input
                  id="dep-amount"
                  required
                  inputMode="numeric"
                  value={formAmount}
                  onChange={(e) =>
                    setFormAmount(e.target.value.replace(/\D/g, ""))
                  }
                  className="font-display font-bold tabular-nums"
                />
                {formAmount && (
                  <p className="text-xs font-semibold text-[#006398] tabular-nums">
                    {formatRupiah(Number(formAmount))}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label>Status Setoran</Label>
                <Select
                  value={formStatus}
                  onValueChange={(v) => setFormStatus(v as "paid" | "pending")}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="paid">Lunas (Sudah Disetor)</SelectItem>
                    <SelectItem value="pending">
                      Belum Disetor (Terjadwal)
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="dep-recipient">Nama Penerima</Label>
                <Input
                  id="dep-recipient"
                  required
                  value={formRecipient}
                  onChange={(e) => setFormRecipient(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="dep-role">Jabatan Pihak Desa</Label>
                <Input
                  id="dep-role"
                  value={formRole}
                  onChange={(e) => setFormRole(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Foto Bukti Transfer / Kuitansi (Kompresi ~150KB)</Label>
              <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-4 text-center hover:border-[#0284C7]">
                {formPhotoUrl ? (
                  <div className="space-y-2">
                    <img
                      src={formPhotoUrl}
                      alt="Bukti Setoran Desa"
                      className="mx-auto max-h-36 rounded-md border border-[#E2E8F0] object-contain"
                    />
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#BEFFDB] px-3 py-1 text-xs font-semibold text-[#006C49]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {formCompressionInfo}
                    </span>
                  </div>
                ) : (
                  <>
                    <Camera className="h-6 w-6 text-[#006398]" />
                    <span className="text-xs font-semibold text-[#0F172A]">
                      Unggah foto bukti transfer atau kuitansi desa
                    </span>
                  </>
                )}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => void handleFormPhotoUpload(e)}
                />
              </label>
            </div>

            <Button type="submit" size="lg" className="w-full">
              Simpan Catatan Setoran Desa
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Lihat Foto Bukti Kuitansi */}
      <Dialog
        open={Boolean(viewingDeposit)}
        onOpenChange={(open) => {
          if (!open) setViewingDeposit(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              Bukti Setoran — {viewingDeposit?.periodLabel}
            </DialogTitle>
            <DialogDescription>
              Penerima: {viewingDeposit?.recipientName} (
              {viewingDeposit?.recipientRole}) ·{" "}
              {viewingDeposit ? formatRupiah(viewingDeposit.amount) : ""}
            </DialogDescription>
          </DialogHeader>

          {viewingDeposit?.receiptPhotoUrl?.startsWith("data:") ? (
            <img
              src={viewingDeposit.receiptPhotoUrl}
              alt="Bukti Kuitansi Setoran Desa"
              className="w-full max-h-[60vh] rounded-lg border border-[#E2E8F0] object-contain"
            />
          ) : (
            <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-6 text-center space-y-2.5">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#BEFFDB] text-[#006C49]">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <p className="font-display text-sm font-bold text-[#0F172A]">
                Kuitansi Digital Terverifikasi
              </p>
              <p className="text-xs text-[#475569]">
                {viewingDeposit?.notes ||
                  "Bukti setoran resmi telah diterima dan diarsipkan oleh Bendahara Desa Purwodadi."}
              </p>
              <div className="rounded-md border border-[#E2E8F0] bg-white p-3 text-left text-xs space-y-1 tabular-nums">
                <p>
                  <span className="text-[#64748B]">Periode:</span>{" "}
                  <strong>{viewingDeposit?.periodLabel}</strong>
                </p>
                <p>
                  <span className="text-[#64748B]">Tanggal Setor:</span>{" "}
                  <strong>{viewingDeposit?.depositDate}</strong>
                </p>
                <p>
                  <span className="text-[#64748B]">Nominal:</span>{" "}
                  <strong className="text-[#006C49]">
                    {viewingDeposit ? formatRupiah(viewingDeposit.amount) : ""}
                  </strong>
                </p>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
