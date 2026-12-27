import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { formatDateID, formatNumber, formatRupiah } from "@/lib/utils";
import type {
  CashTransaction,
  DailyVisitorPoint,
  VillageDeposit,
} from "@/types";

function downloadWordDoc(filename: string, title: string, bodyHtml: string) {
  const html = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40" lang="id">
<head>
  <meta charset="utf-8" />
  <title>${title}</title>
  <style>
    @page { size: A4; margin: 20mm; }
    body { font-family: Calibri, Arial, sans-serif; color: #0f172a; font-size: 11pt; line-height: 1.45; }
    h1 { color: #006398; font-size: 18pt; margin: 0 0 4pt 0; }
    h2 { color: #0f172a; font-size: 13pt; margin: 16pt 0 6pt 0; border-bottom: 1pt solid #cbd5e1; padding-bottom: 3pt; }
    .subtitle { color: #475569; font-size: 10pt; margin: 0 0 14pt 0; }
    table { width: 100%; border-collapse: collapse; margin-top: 6pt; margin-bottom: 12pt; }
    th { background-color: #006398; color: #ffffff; font-weight: bold; text-align: left; padding: 6pt 8pt; border: 1pt solid #006398; font-size: 10pt; }
    td { padding: 6pt 8pt; border: 1pt solid #cbd5e1; font-size: 10pt; vertical-align: top; }
    tr:nth-child(even) td { background-color: #f8fafc; }
    .right { text-align: right; }
    .bold { font-weight: bold; }
    .income { color: #006c49; font-weight: bold; }
    .expense { color: #b91a24; font-weight: bold; }
    .footer { margin-top: 24pt; text-align: right; font-size: 10pt; color: #475569; }
  </style>
</head>
<body>
  ${bodyHtml}
  <div class="footer">
    Dicetak melalui Sistem Informasi Pantai Wedi Awu (Wedi Awu SIM) · ${formatDateID(new Date())}
  </div>
</body>
</html>`;

  const blob = new Blob(["\ufeff", html], {
    type: "application/msword;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename.endsWith(".doc") ? filename : `${filename}.doc`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ============================================================================
// 1. EKSPOR DASHBOARD OPERASIONAL (EXCEL, PDF, WORD)
// ============================================================================
export function exportDashboardExcel(
  visitors: DailyVisitorPoint[],
  transactions: CashTransaction[],
  periodLabel: string
) {
  const wb = XLSX.utils.book_new();

  const visitorRows = visitors.map((v) => ({
    Tanggal: v.fullDate,
    Hari: v.dayName,
    "Penumpang Motor": v.penumpangMotor,
    "Penumpang Mobil": v.penumpangMobil,
    "Total Pengunjung": v.total,
    "Asal Terbanyak": v.topOrigin,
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

  const nextY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY ?? 72;

  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text("Rekap Kunjungan 7 Hari Terakhir", 14, nextY + 10);

  autoTable(doc, {
    startY: nextY + 14,
    head: [
      [
        "Tanggal",
        "Penumpang Motor",
        "Penumpang Mobil",
        "Total Pengunjung",
        "Asal Terbanyak",
      ],
    ],
    body: visitors.map((v) => [
      v.fullDate,
      `${formatNumber(v.penumpangMotor)} orang`,
      `${formatNumber(v.penumpangMobil)} orang`,
      `${formatNumber(v.total)} orang`,
      v.topOrigin,
    ]),
    headStyles: { fillColor: [13, 148, 136] },
    styles: { fontSize: 9 },
  });

  const trxY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY ?? 150;

  doc.setFontSize(11);
  doc.text("Transaksi Terbaru", 14, trxY + 10);

  autoTable(doc, {
    startY: trxY + 14,
    head: [["Kategori", "Keterangan", "Metode", "Nominal", "Petugas"]],
    body: transactions.slice(0, 15).map((t) => [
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

export function exportDashboardWord(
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
  const visitorRowsHtml = visitors
    .map(
      (v) => `
      <tr>
        <td>${v.dayName}, ${v.fullDate}</td>
        <td class="right">${formatNumber(v.penumpangMotor)} orang</td>
        <td class="right">${formatNumber(v.penumpangMobil)} orang</td>
        <td class="right bold">${formatNumber(v.total)} orang</td>
        <td>${v.topOrigin}</td>
      </tr>`
    )
    .join("");

  const trxRowsHtml =
    transactions.length === 0
      ? `<tr><td colspan="5">Belum ada transaksi tercatat.</td></tr>`
      : transactions
          .slice(0, 20)
          .map(
            (t) => `
          <tr>
            <td>${t.category}</td>
            <td>${t.description}</td>
            <td>${t.paymentMethod.toUpperCase()}</td>
            <td class="right ${t.type === "income" ? "income" : "expense"}">${t.type === "income" ? "+" : "-"}${formatRupiah(t.amount)}</td>
            <td>${t.staffName}</td>
          </tr>`
          )
          .join("");

  const body = `
    <h1>Laporan Operasional — Pantai Wedi Awu</h1>
    <p class="subtitle">Periode: ${periodLabel} · Kabupaten Malang</p>

    <h2>Ringkasan Indikator Utama</h2>
    <table>
      <tr><th>Indikator</th><th class="right">Nilai</th></tr>
      <tr><td>Pengunjung Hari Ini</td><td class="right bold">${formatNumber(summary.todayVisitors)} orang</td></tr>
      <tr><td>Omzet Hari Ini</td><td class="right bold">${formatRupiah(summary.todayRevenue)}</td></tr>
      <tr><td>Alat Sedang Disewa</td><td class="right bold">${summary.activeRentals} unit</td></tr>
      <tr><td>Saldo Kas Aktif</td><td class="right bold">${formatRupiah(summary.cashBalance)}</td></tr>
    </table>

    <h2>Rekap Kunjungan 7 Hari Terakhir</h2>
    <table>
      <tr>
        <th>Tanggal</th>
        <th class="right">Penumpang Motor</th>
        <th class="right">Penumpang Mobil</th>
        <th class="right">Total Pengunjung</th>
        <th>Asal Terbanyak</th>
      </tr>
      ${visitorRowsHtml}
    </table>

    <h2>Transaksi Terbaru</h2>
    <table>
      <tr>
        <th>Kategori</th>
        <th>Keterangan</th>
        <th>Metode</th>
        <th class="right">Nominal</th>
        <th>Petugas</th>
      </tr>
      ${trxRowsHtml}
    </table>
  `;

  downloadWordDoc(
    "laporan-operasional-wedi-awu.doc",
    "Laporan Operasional Pantai Wedi Awu",
    body
  );
}

// ============================================================================
// 2. EKSPOR KEUANGAN / BUKU BESAR KAS (EXCEL, PDF, WORD)
// ============================================================================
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
  totals: {
    income: number;
    expense: number;
    balance: number;
    cash: number;
    nonCash: number;
  }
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

  const nextY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY ?? 76;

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

export function exportFinanceWord(
  transactions: CashTransaction[],
  totals: {
    income: number;
    expense: number;
    balance: number;
    cash: number;
    nonCash: number;
  }
) {
  const rowsHtml =
    transactions.length === 0
      ? `<tr><td colspan="6">Belum ada transaksi kas tercatat.</td></tr>`
      : transactions
          .map(
            (t) => `
          <tr>
            <td>${t.transactionCode}</td>
            <td>${formatDateID(t.occurredAt)}</td>
            <td>${t.category}</td>
            <td>${t.description}</td>
            <td>${t.paymentMethod.toUpperCase()}</td>
            <td class="right ${t.type === "income" ? "income" : "expense"}">${t.type === "income" ? "+" : "-"}${formatRupiah(t.amount)}</td>
          </tr>`
          )
          .join("");

  const body = `
    <h1>Buku Besar Keuangan (Kas) — Pantai Wedi Awu</h1>
    <p class="subtitle">Kabupaten Malang · Dicetak ${formatDateID(new Date())}</p>

    <h2>Ringkasan Arus Kas</h2>
    <table>
      <tr><th>Keterangan</th><th class="right">Nominal</th></tr>
      <tr><td>Total Pemasukan</td><td class="right income">${formatRupiah(totals.income)}</td></tr>
      <tr><td>Total Pengeluaran</td><td class="right expense">${formatRupiah(totals.expense)}</td></tr>
      <tr><td class="bold">Saldo Kas Aktif</td><td class="right bold">${formatRupiah(totals.balance)}</td></tr>
      <tr><td>Saldo Tunai (Cash)</td><td class="right">${formatRupiah(totals.cash)}</td></tr>
      <tr><td>Saldo Non-Tunai (QRIS &amp; Transfer)</td><td class="right">${formatRupiah(totals.nonCash)}</td></tr>
    </table>

    <h2>Rincian Buku Besar Kas</h2>
    <table>
      <tr>
        <th>Kode</th>
        <th>Tanggal</th>
        <th>Kategori</th>
        <th>Keterangan</th>
        <th>Metode</th>
        <th class="right">Nominal</th>
      </tr>
      ${rowsHtml}
    </table>
  `;

  downloadWordDoc(
    "buku-besar-kas-wedi-awu.doc",
    "Buku Besar Kas Pantai Wedi Awu",
    body
  );
}

// ============================================================================
// 3. EKSPOR PEMASUKAN DESA / PADes (EXCEL, PDF, WORD)
// ============================================================================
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

  const nextY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY ?? 74;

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

export function exportVillageRevenueWord(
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
  const rowsHtml =
    deposits.length === 0
      ? `<tr><td colspan="5">Belum ada riwayat setoran desa tercatat.</td></tr>`
      : deposits
          .map(
            (d) => `
          <tr>
            <td class="bold">${d.periodLabel}</td>
            <td>${d.depositDate}</td>
            <td class="right bold">${formatRupiah(d.amount)}</td>
            <td>${d.recipientName} (${d.recipientRole})</td>
            <td>${d.status === "paid" ? "Lunas" : "Belum Disetor"}</td>
          </tr>`
          )
          .join("");

  const body = `
    <h1>Laporan Pemasukan Desa (PADes) — Pantai Wedi Awu</h1>
    <p class="subtitle">Periode: ${summary.periodLabel} · Bagi Hasil ${summary.managerPct}% Pengelola / ${summary.villagePct}% Desa</p>

    <h2>Kalkulasi Bagi Hasil Otomatis</h2>
    <table>
      <tr><th>Komponen</th><th class="right">Porsi</th><th class="right">Nominal</th></tr>
      <tr><td>Total Pendapatan Bersih</td><td class="right">100%</td><td class="right bold">${formatRupiah(summary.netRevenue)}</td></tr>
      <tr><td>Bagian Pengelola (Pokdarwis)</td><td class="right">${summary.managerPct}%</td><td class="right bold">${formatRupiah(summary.managerAmount)}</td></tr>
      <tr><td>Bagian Desa / BUMDes (Wajib Setor)</td><td class="right">${summary.villagePct}%</td><td class="right bold">${formatRupiah(summary.villageAmount)}</td></tr>
    </table>

    <h2>Riwayat Setoran ke Pemerintah Desa / BUMDes</h2>
    <table>
      <tr>
        <th>Periode</th>
        <th>Tanggal Setor</th>
        <th class="right">Nominal Setor</th>
        <th>Penerima</th>
        <th>Status</th>
      </tr>
      ${rowsHtml}
    </table>
  `;

  downloadWordDoc(
    "laporan-pemasukan-desa-wedi-awu.doc",
    "Laporan Pemasukan Desa Pantai Wedi Awu",
    body
  );
}
