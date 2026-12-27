"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  Camera,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Plus,
  Search,
  Smartphone,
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
  exportFinanceExcel,
  exportFinancePDF,
  exportFinanceWord,
} from "@/lib/export";
import {
  cn,
  compressImage,
  formatDateID,
  formatRupiah,
  formatTimeShort,
} from "@/lib/utils";
import type { CashTransaction, PaymentMethod } from "@/types";

const EXPENSE_CATEGORIES: CashTransaction["category"][] = [
  "Listrik & Air",
  "Kebersihan",
  "BBM",
  "Operasional",
  "Gaji Karyawan",
];

const ALL_CATEGORIES = [
  "Semua",
  "Penitipan",
  "Fasilitas MCK",
  "Sewa Alat",
  "Denda Sewa",
  "Listrik & Air",
  "Kebersihan",
  "BBM",
  "Operasional",
  "Gaji Karyawan",
  "Setoran Desa",
];

export default function KeuanganPage() {
  const { transactions, addExpense } = useApp();

  const [typeFilter, setTypeFilter] = useState<"all" | "income" | "expense">(
    "all"
  );
  const [categoryFilter, setCategoryFilter] = useState("Semua");
  const [searchQuery, setSearchQuery] = useState("");
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [viewingPhoto, setViewingPhoto] = useState<{
    title: string;
    url: string;
  } | null>(null);

  // State form pengeluaran baru
  const [expCategory, setExpCategory] =
    useState<CashTransaction["category"]>("Kebersihan");
  const [expDescription, setExpDescription] = useState("");
  const [expAmount, setExpAmount] = useState("");
  const [expMethod, setExpMethod] = useState<PaymentMethod>("cash");
  const [expPhotoUrl, setExpPhotoUrl] = useState("");
  const [expCompressionText, setExpCompressionText] = useState("");
  const [compressing, setCompressing] = useState(false);

  const summary = useMemo(() => {
    const income = transactions
      .filter((t) => t.type === "income")
      .reduce((acc, t) => acc + t.amount, 0);
    const expense = transactions
      .filter((t) => t.type === "expense")
      .reduce((acc, t) => acc + t.amount, 0);

    const cashIncome = transactions
      .filter((t) => t.type === "income" && t.paymentMethod === "cash")
      .reduce((acc, t) => acc + t.amount, 0);
    const cashExpense = transactions
      .filter((t) => t.type === "expense" && t.paymentMethod === "cash")
      .reduce((acc, t) => acc + t.amount, 0);

    const nonCashIncome = transactions
      .filter((t) => t.type === "income" && t.paymentMethod !== "cash")
      .reduce((acc, t) => acc + t.amount, 0);
    const nonCashExpense = transactions
      .filter((t) => t.type === "expense" && t.paymentMethod !== "cash")
      .reduce((acc, t) => acc + t.amount, 0);

    const cashBalance = cashIncome - cashExpense;
    const nonCashBalance = nonCashIncome - nonCashExpense;

    return {
      income,
      expense,
      balance: cashBalance + nonCashBalance,
      cash: cashBalance,
      nonCash: nonCashBalance,
    };
  }, [transactions]);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((t) => {
      const matchType = typeFilter === "all" || t.type === typeFilter;
      const matchCat =
        categoryFilter === "Semua" || t.category === categoryFilter;
      const matchSearch =
        !q ||
        t.description.toLowerCase().includes(q) ||
        t.transactionCode.toLowerCase().includes(q) ||
        t.staffName.toLowerCase().includes(q);
      return matchType && matchCat && matchSearch;
    });
  }, [transactions, typeFilter, categoryFilter, searchQuery]);

  async function handleReceiptUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setCompressing(true);
    try {
      const res = await compressImage(file, 150);
      setExpPhotoUrl(res.dataUrl);
      setExpCompressionText(
        `Nota dikompresi: ${res.originalKB} KB → ${res.compressedKB} KB`
      );
      toast.success(
        `Foto nota siap (${res.originalKB}KB → ${res.compressedKB}KB)`
      );
    } finally {
      setCompressing(false);
    }
  }

  function handleSaveExpense(e: React.FormEvent) {
    e.preventDefault();
    const numeric = Number(expAmount.replace(/\D/g, "")) || 0;
    if (!expDescription.trim() || numeric <= 0) {
      toast.error("Mohon isi keterangan dan nominal pengeluaran yang valid.");
      return;
    }

    addExpense({
      category: expCategory,
      description: expDescription.trim(),
      amount: numeric,
      paymentMethod: expMethod,
      receiptPhotoUrl: expPhotoUrl || undefined,
    });

    toast.success(
      `Pengeluaran ${expCategory} sebesar ${formatRupiah(numeric)} berhasil dicatat.`
    );
    setExpDescription("");
    setExpAmount("");
    setExpPhotoUrl("");
    setExpCompressionText("");
    setExpenseModalOpen(false);
  }

  return (
    <div className="space-y-6">
      {/* Header Keuangan */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0F172A]">
            Keuangan & Buku Besar Kas
          </h1>
          <p className="text-sm text-[#475569]">
            Pantau arus kas masuk, catat pengeluaran operasional, dan pisahkan
            saldo Tunai vs Non-Tunai (QRIS/Transfer).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              exportFinanceExcel(filteredTransactions);
              toast.success("Buku besar kas Excel (.xlsx) berhasil diunduh.");
            }}
          >
            <FileSpreadsheet className="h-4 w-4 text-[#006C49]" />
            Excel
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              exportFinanceWord(filteredTransactions, summary);
              toast.success("Buku besar kas Word (.doc) berhasil diunduh.");
            }}
          >
            <FileText className="h-4 w-4 text-[#0284C7]" />
            Word
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              exportFinancePDF(filteredTransactions, summary);
              toast.success("Buku besar kas PDF berhasil diunduh.");
            }}
          >
            <FileText className="h-4 w-4 text-[#B91A24]" />
            PDF
          </Button>
          <Button
            type="button"
            onClick={() => setExpenseModalOpen(true)}
          >
            <Plus className="h-4 w-4" />
            Catat Pengeluaran
          </Button>
        </div>
      </div>

      {/* Ringkasan Kas (3 Kartu Utama + Pisah Tunai vs Non-Tunai) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#475569]">
              Total Pemasukan Tercatat
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-md bg-[#BEFFDB] text-[#006C49]">
              <ArrowDownLeft className="h-4 w-4" />
            </span>
          </div>
          <p className="font-display text-2xl font-bold text-[#006C49] tabular-nums">
            {formatRupiah(summary.income)}
          </p>
          <p className="text-xs text-[#64748B]">
            Akumulasi penitipan kendaraan, fasilitas MCK, dan sewa perlengkapan
          </p>
        </Card>

        <Card className="p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#475569]">
              Total Pengeluaran Tercatat
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-md bg-[#FFEDEB] text-[#B91A24]">
              <ArrowUpRight className="h-4 w-4" />
            </span>
          </div>
          <p className="font-display text-2xl font-bold text-[#B91A24] tabular-nums">
            {formatRupiah(summary.expense)}
          </p>
          <p className="text-xs text-[#64748B]">
            Operasional pantai, listrik, kebersihan, BBM & setoran
          </p>
        </Card>

        <Card className="p-5 border-[#0284C7]/50 bg-[#E7F2FF]/35 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#001D31]">
              Saldo Kas Aktif
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-md bg-[#0284C7] text-white">
              <Wallet className="h-4 w-4" />
            </span>
          </div>
          <p className="font-display text-2xl font-bold text-[#006398] tabular-nums">
            {formatRupiah(summary.balance)}
          </p>
          <div className="grid grid-cols-2 gap-2 pt-1">
            <div className="rounded-md border border-[#E2E8F0] bg-white px-2.5 py-2">
              <p className="flex items-center gap-1 text-[11px] font-medium text-[#64748B]">
                <Banknote className="h-3 w-3 text-[#006C49]" />
                Tunai (Cash)
              </p>
              <p className="font-display text-xs sm:text-sm font-bold text-[#0F172A] tabular-nums mt-0.5">
                {formatRupiah(summary.cash)}
              </p>
            </div>
            <div className="rounded-md border border-[#E2E8F0] bg-white px-2.5 py-2">
              <p className="flex items-center gap-1 text-[11px] font-medium text-[#64748B]">
                <Smartphone className="h-3 w-3 text-[#0284C7]" />
                Non-Tunai
              </p>
              <p className="font-display text-xs sm:text-sm font-bold text-[#0F172A] tabular-nums mt-0.5">
                {formatRupiah(summary.nonCash)}
              </p>
            </div>
          </div>
        </Card>
      </div>

      {/* Filter Bar Buku Besar */}
      <Card>
        <CardHeader className="border-b border-[#E2E8F0] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <CardTitle className="text-base sm:text-lg">
              Buku Besar Kas ({filteredTransactions.length} transaksi)
            </CardTitle>

            {/* Filter Tipe: Semua / Masuk / Keluar */}
            <div className="inline-grid grid-cols-3 gap-1 rounded-md border border-[#E2E8F0] bg-[#F1F5F9] p-1 w-full sm:w-auto">
              {(
                [
                  { id: "all", label: "Semua" },
                  { id: "income", label: "Masuk" },
                  { id: "expense", label: "Keluar" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTypeFilter(tab.id)}
                  className={cn(
                    "rounded-sm px-3.5 py-1.5 text-xs font-semibold transition-all",
                    typeFilter === tab.id
                      ? "bg-white text-[#006398] shadow-xs"
                      : "text-[#475569]"
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
              <Input
                placeholder="Cari kode transaksi, keterangan, atau petugas..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>

            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="w-full sm:w-[210px]">
                <SelectValue placeholder="Filter Kategori" />
              </SelectTrigger>
              <SelectContent>
                {ALL_CATEGORIES.map((cat) => (
                  <SelectItem key={cat} value={cat}>
                    {cat === "Semua" ? "Semua Kategori" : cat}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Waktu & Kode</TableHead>
                <TableHead>Tipe</TableHead>
                <TableHead>Kategori</TableHead>
                <TableHead>Keterangan</TableHead>
                <TableHead>Metode</TableHead>
                <TableHead className="text-right">Nominal</TableHead>
                <TableHead>Nota / Petugas</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredTransactions.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="py-10 text-center text-sm text-[#64748B]"
                  >
                    Belum ada catatan transaksi kas yang sesuai filter.
                  </TableCell>
                </TableRow>
              ) : (
                filteredTransactions.map((trx) => (
                  <TableRow key={trx.id}>
                    <TableCell className="whitespace-nowrap text-xs tabular-nums">
                      <span className="block font-semibold text-[#0F172A]">
                        {trx.transactionCode}
                      </span>
                      <span className="text-[#64748B]">
                        {formatDateID(trx.occurredAt)} ·{" "}
                        {formatTimeShort(trx.occurredAt)}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={trx.type === "income" ? "emerald" : "coral"}
                      >
                        {trx.type === "income" ? "Masuk" : "Keluar"}
                      </Badge>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <Badge variant="outline">{trx.category}</Badge>
                    </TableCell>
                    <TableCell className="max-w-[280px]">
                      <p className="truncate font-medium text-[#0F172A]">
                        {trx.description}
                      </p>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs font-semibold text-[#475569]">
                      {trx.paymentMethod === "cash"
                        ? "Tunai"
                        : trx.paymentMethod === "qris"
                          ? "QRIS"
                          : "Transfer"}
                    </TableCell>
                    <TableCell
                      className={cn(
                        "text-right font-display font-bold whitespace-nowrap tabular-nums",
                        trx.type === "income"
                          ? "text-[#006C49]"
                          : "text-[#B91A24]"
                      )}
                    >
                      {trx.type === "income" ? "+" : "-"}
                      {formatRupiah(trx.amount)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-[#475569]">
                          {trx.staffName}
                        </span>
                        {trx.receiptPhotoUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              setViewingPhoto({
                                title: `Nota ${trx.transactionCode}`,
                                url: trx.receiptPhotoUrl || "",
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-sm bg-[#E7F2FF] px-2 py-1 text-[11px] font-semibold text-[#006398]"
                          >
                            <ImageIcon className="h-3 w-3" />
                            Nota
                          </button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Modal + Catat Pengeluaran */}
      <Dialog open={expenseModalOpen} onOpenChange={setExpenseModalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Catat Pengeluaran Operasional</DialogTitle>
            <DialogDescription>
              Lampirkan foto nota pembelian agar pembukuan kas Pantai Wedi Awu
              transparan dan rapi.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveExpense} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <Label>Kategori Pengeluaran</Label>
                <Select
                  value={expCategory}
                  onValueChange={(v) =>
                    setExpCategory(v as CashTransaction["category"])
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {EXPENSE_CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Sumber Dana</Label>
                <Select
                  value={expMethod}
                  onValueChange={(v) => setExpMethod(v as PaymentMethod)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cash">Kas Tunai (Cash)</SelectItem>
                    <SelectItem value="transfer">Transfer Bank</SelectItem>
                    <SelectItem value="qris">QRIS / E-Wallet</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="exp-nominal">Nominal Pengeluaran (Rp)</Label>
              <Input
                id="exp-nominal"
                required
                inputMode="numeric"
                placeholder="Contoh: 250000"
                value={expAmount}
                onChange={(e) =>
                  setExpAmount(e.target.value.replace(/\D/g, ""))
                }
                className="font-display font-bold tabular-nums"
              />
              {expAmount && (
                <p className="text-xs font-semibold text-[#006398] tabular-nums">
                  {formatRupiah(Number(expAmount))}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="exp-desc">Keterangan Pengeluaran</Label>
              <Input
                id="exp-desc"
                required
                placeholder="Contoh: Beli BBM Pertalite genset & alat kebersihan"
                value={expDescription}
                onChange={(e) => setExpDescription(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Upload Foto Nota (Kompresi Otomatis ~150KB)</Label>
              <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-4 text-center hover:border-[#0284C7]">
                {expPhotoUrl ? (
                  <div className="space-y-2">
                    <img
                      src={expPhotoUrl}
                      alt="Pratinjau Nota"
                      className="mx-auto max-h-36 rounded-md border border-[#E2E8F0] object-contain"
                    />
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#BEFFDB] px-3 py-1 text-xs font-semibold text-[#006C49] tabular-nums">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {expCompressionText}
                    </span>
                  </div>
                ) : (
                  <>
                    <Camera className="h-6 w-6 text-[#006398]" />
                    <span className="text-xs font-semibold text-[#0F172A]">
                      {compressing
                        ? "Mengompresi gambar nota..."
                        : "Pilih atau ambil foto nota pengeluaran"}
                    </span>
                  </>
                )}
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => void handleReceiptUpload(e)}
                />
              </label>
            </div>

            <Button type="submit" size="lg" className="w-full">
              Simpan Pengeluaran ke Buku Kas
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Pratinjau Foto Nota */}
      <Dialog
        open={Boolean(viewingPhoto)}
        onOpenChange={(open) => {
          if (!open) setViewingPhoto(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{viewingPhoto?.title}</DialogTitle>
          </DialogHeader>
          {viewingPhoto?.url && (
            <img
              src={viewingPhoto.url}
              alt={viewingPhoto.title}
              className="w-full rounded-lg border border-[#E2E8F0] object-contain max-h-[60vh]"
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
