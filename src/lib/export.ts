import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { formatDateID, formatNumber, formatRupiah } from "@/lib/utils";
import type {
  CashTransaction,
  DailyVisitorPoint,
  VillageDeposit,
} from "@/types";

export function exportDashboardExcel(
  visitors: DailyVisitorPoint[],
  transactions: CashTransaction[],
  periodLabel: string
) {
  const wb = XLSX.utils.book_new();

  const visitorRows = visitors.map((v) => ({
    Tanggal: v.fullDate,
    Hari: v.dayName,
    Dewasa: v.dewasa,
    Anak: v.anak,
    "Total Pengunjung": v.total,
    "Asal Terbanyak": v.topOrigin,
    "Tren (%)": `${v.trendPct >= 0 ? "+" : ""}${v.trendPct}%`,
  }));

  const trxRows = transactions.map((t) => ({
    Kode: t.transactionCode,
    Waktu: formatDateID(t.occurredAt),
    Tipe: t.type === "income" ? "Pemasukan" : "Pengeluaran",
    Kategori: t.category,
    Keterangan: t.description,
    Metode:
      t.paymentMethod === "cash"
        ? "Tunai"
        : t.paymentMethod === "qris"
          ? "QRIS"
          : "Transfer",
    Nominal: t.amount,
    Petugas: t.staffName,
  }));

  const wsVisitors = XLSX.utils.json_to_sheet(visitorRows);
  const wsTrx = XLSX.utils.json_to_sheet(trxRows);

  XLSX.utils.book_append_sheet(wb, wsVisitors, "Kunjungan");
  XLSX.utils.book_append_sheet(wb, wsTrx, "Transaksi");

  const safePeriod = periodLabel.toLowerCase().replace(/\s+/g, "-");
  XLSX.writeFile(wb, `laporan-operasional-wedi-awu-${safePeriod}.xlsx`);
}

export function exportDashboardPDF(
  visitors: DailyVisitorPoint[],
  transactions: CashTransaction[],
  summary: {
    todayVisitors: number;
    todayRevenue: number;
    activeRentals: number;
    cashBalance: number;
  },
  periodLabel: string
) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

  doc.setFontSize(16);
  doc.setTextColor(0, 99, 152);
  doc.text("Wedi Awu SIM — Laporan Operasional", 14, 18);

  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Pantai Wedi Awu, Kab. Malang · Periode: ${periodLabel} · Dicetak: ${formatDateID(new Date())}`,
    14,
    24
  );

  autoTable(doc, {
    startY: 30,
    head: [["Indikator KPI", "Nilai"]],
    body: [
      ["Pengunjung Hari Ini", `${formatNumber(summary.todayVisitors)} orang`],
      ["Omzet Hari Ini", formatRupiah(summary.todayRevenue)],
      ["Alat Sedang Disewa", `${summary.activeRentals} unit`],
      ["Saldo Kas Aktif", formatRupiah(summary.cashBalance)],
    ],
    headStyles: { fillColor: [2, 132, 199] },
    styles: { fontSize: 9 },
  });

  const nextY = (doc as unknown as { lastAutoTable?: { finalY: number } })
    .lastAutoTable?.finalY ?? 72;

  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text("Rekap Kunjungan 7 Hari Terakhir", 14, nextY + 10);

  autoTable(doc, {
    startY: nextY + 14,
    head: [["Tanggal", "Dewasa", "Anak", "Total", "Asal Terbanyak"]],
    body: visitors.map((v) => [
      v.fullDate,
      formatNumber(v.dewasa),
      formatNumber(v.anak),
      `${formatNumber(v.total)} orang`,
      v.topOrigin,
    ]),
    headStyles: { fillColor: [13, 148, 136] },
    styles: { fontSize: 9 },
  });

  const trxY = (doc as unknown as { lastAutoTable?: { finalY: number } })
    .lastAutoTable?.finalY ?? 150;

  doc.setFontSize(11);
  doc.text("Transaksi Terbaru", 14, trxY + 10);

  autoTable(doc, {
    startY: trxY + 14,
    head: [["Kategori", "Keterangan", "Metode", "Nominal", "Petugas"]],
    body: transactions.slice(0, 12).map((t) => [
      t.category,
      t.description,
      t.paymentMethod.toUpperCase(),
      `${t.type === "income" ? "+" : "-"}${formatRupiah(t.amount)}`,
      t.staffName,
    ]),
    headStyles: { fillColor: [0, 99, 152] },
    styles: { fontSize: 8.5 },
  });

  doc.save("laporan-operasional-wedi-awu.pdf");
}

export function exportFinanceExcel(transactions: CashTransaction[]) {
  const wb = XLSX.utils.book_new();
  const rows = transactions.map((t) => ({
    Kode: t.transactionCode,
    Tanggal: formatDateID(t.occurredAt),
    Tipe: t.type === "income" ? "Pemasukan" : "Pengeluaran",
    Kategori: t.category,
    Keterangan: t.description,
    "Metode Pembayaran":
      t.paymentMethod === "cash"
        ? "Tunai"
        : t.paymentMethod === "qris"
          ? "QRIS"
          : "Transfer Bank",
    "Nominal (Rp)": t.type === "income" ? t.amount : -t.amount,
    Petugas: t.staffName,
  }));

  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, "Buku Besar Kas");
  XLSX.writeFile(wb, "buku-besar-kas-wedi-awu.xlsx");
}

export function exportFinancePDF(
  transactions: CashTransaction[],
  totals: { income: number; expense: number; balance: number; cash: number; nonCash: number }
) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  doc.setFontSize(16);
  doc.setTextColor(0, 99, 152);
  doc.text("Buku Besar Keuangan (Kas) — Pantai Wedi Awu", 14, 18);

  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(`Dicetak pada: ${formatDateID(new Date())}`, 14, 24);

  autoTable(doc, {
    startY: 30,
    head: [["Ringkasan Kas", "Nominal"]],
    body: [
      ["Total Pemasukan", formatRupiah(totals.income)],
      ["Total Pengeluaran", formatRupiah(totals.expense)],
      ["Saldo Kas Aktif", formatRupiah(totals.balance)],
      ["  - Saldo Tunai (Cash)", formatRupiah(totals.cash)],
      ["  - Saldo Non-Tunai (QRIS & Transfer)", formatRupiah(totals.nonCash)],
    ],
    headStyles: { fillColor: [2, 132, 199] },
    styles: { fontSize: 9 },
  });

  const nextY = (doc as unknown as { lastAutoTable?: { finalY: number } })
    .lastAutoTable?.finalY ?? 76;

  autoTable(doc, {
    startY: nextY + 8,
    head: [["Kode", "Tanggal", "Kategori", "Keterangan", "Metode", "Nominal"]],
    body: transactions.map((t) => [
      t.transactionCode,
      formatDateID(t.occurredAt),
      t.category,
      t.description,
      t.paymentMethod.toUpperCase(),
      `${t.type === "income" ? "+" : "-"}${formatRupiah(t.amount)}`,
    ]),
    headStyles: { fillColor: [13, 148, 136] },
    styles: { fontSize: 8 },
  });

  doc.save("buku-besar-kas-wedi-awu.pdf");
}

export function exportVillageRevenueExcel(
  deposits: VillageDeposit[],
  summary: {
    netRevenue: number;
    managerPct: number;
    villagePct: number;
    managerAmount: number;
    villageAmount: number;
  }
) {
  const wb = XLSX.utils.book_new();
  const summarySheet = XLSX.utils.json_to_sheet([
    {
      Keterangan: "Total Pendapatan Bersih",
      Persentase: "100%",
      Nominal: summary.netRevenue,
    },
    {
      Keterangan: "Bagian Pengelola Wisata",
      Persentase: `${summary.managerPct}%`,
      Nominal: summary.managerAmount,
    },
    {
      Keterangan: "Bagian Desa / BUMDes (PADes)",
      Persentase: `${summary.villagePct}%`,
      Nominal: summary.villageAmount,
    },
  ]);

  const depositSheet = XLSX.utils.json_to_sheet(
    deposits.map((d) => ({
      Periode: d.periodLabel,
      "Tanggal Setor": d.depositDate,
      "Nominal Setor": d.amount,
      Penerima: `${d.recipientName} (${d.recipientRole})`,
      Status: d.status === "paid" ? "Lunas" : "Belum Disetor",
    }))
  );

  XLSX.utils.book_append_sheet(wb, summarySheet, "Bagi Hasil");
  XLSX.utils.book_append_sheet(wb, depositSheet, "Riwayat Setoran");
  XLSX.writeFile(wb, "laporan-pemasukan-desa-wedi-awu.xlsx");
}

export function exportVillageRevenuePDF(
  deposits: VillageDeposit[],
  summary: {
    periodLabel: string;
    netRevenue: number;
    managerPct: number;
    villagePct: number;
    managerAmount: number;
    villageAmount: number;
  }
) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  doc.setFontSize(16);
  doc.setTextColor(0, 99, 152);
  doc.text("Laporan Pemasukan Desa (PADes) — Pantai Wedi Awu", 14, 18);

  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Kalkulasi Bagi Hasil ${summary.periodLabel} (${summary.managerPct}% Pengelola / ${summary.villagePct}% Desa) · Dicetak: ${formatDateID(new Date())}`,
    14,
    24
  );

  autoTable(doc, {
    startY: 30,
    head: [["Komponen Bagi Hasil", "Porsi", "Nominal"]],
    body: [
      ["Total Pendapatan Bersih", "100%", formatRupiah(summary.netRevenue)],
      [
        "Bagian Pengelola (Pokdarwis)",
        `${summary.managerPct}%`,
        formatRupiah(summary.managerAmount),
      ],
      [
        "Bagian Desa / BUMDes (Wajib Setor)",
        `${summary.villagePct}%`,
        formatRupiah(summary.villageAmount),
      ],
    ],
    headStyles: { fillColor: [13, 148, 136] },
    styles: { fontSize: 9.5 },
  });

  const nextY = (doc as unknown as { lastAutoTable?: { finalY: number } })
    .lastAutoTable?.finalY ?? 74;

  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text("Riwayat Setoran ke Pemerintah Desa / BUMDes", 14, nextY + 10);

  autoTable(doc, {
    startY: nextY + 14,
    head: [["Periode", "Tanggal Setor", "Nominal", "Penerima", "Status"]],
    body: deposits.map((d) => [
      d.periodLabel,
      d.depositDate,
      formatRupiah(d.amount),
      `${d.recipientName} (${d.recipientRole})`,
      d.status === "paid" ? "Lunas" : "Belum Disetor",
    ]),
    headStyles: { fillColor: [2, 132, 199] },
    styles: { fontSize: 9 },
  });

  doc.save("laporan-pemasukan-desa-wedi-awu.pdf");
}
