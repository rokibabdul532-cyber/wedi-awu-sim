import { formatDateID, formatRupiah, formatTimeShort } from "@/lib/utils";
import type { PaymentMethod, ReturnCondition, TicketOrder } from "@/types";

interface BluetoothDeviceLike {
  gatt?: {
    connect(): Promise<{
      getPrimaryServices(): Promise<
        Array<{
          getCharacteristics(): Promise<
            Array<{
              properties: { write?: boolean; writeWithoutResponse?: boolean };
              writeValue(data: BufferSource): Promise<void>;
            }>
          >;
        }>
      >;
      disconnect(): void;
    }>;
  };
}

interface NavigatorWithBluetooth extends Navigator {
  bluetooth?: {
    requestDevice(options: {
      acceptAllDevices: boolean;
      optionalServices: string[];
    }): Promise<BluetoothDeviceLike>;
  };
}

function getPaymentMethodLabel(
  method: PaymentMethod,
  bankName?: string
): string {
  if (method === "cash") return "Tunai (Cash)";
  if (method === "qris") return "QRIS";
  return `Transfer Bank${bankName ? ` ${bankName}` : ""}`;
}

function getConditionLabel(condition: ReturnCondition): string {
  if (condition === "baik") return "Baik / Aman";
  if (condition === "rusak_ringan") return "Rusak Ringan";
  return "Hilang";
}

async function tryBluetoothPrint(textPayload: string): Promise<boolean> {
  const nav = navigator as NavigatorWithBluetooth;
  if (!nav.bluetooth) return false;

  try {
    const device = await nav.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: ["000018f0-0000-1000-8000-00805f9b34fb"],
    });
    const server = await device.gatt?.connect();
    if (!server) return false;

    const services = await server.getPrimaryServices();
    for (const service of services) {
      const chars = await service.getCharacteristics();
      const writable = chars.find(
        (c) => c.properties.write || c.properties.writeWithoutResponse
      );
      if (writable) {
        const encoder = new TextEncoder();
        const bytes = encoder.encode(textPayload);
        await writable.writeValue(bytes as unknown as BufferSource);
        server.disconnect();
        return true;
      }
    }
    server.disconnect();
  } catch {
    // Fallback ke browser print jika user batal memilih printer Bluetooth
  }
  return false;
}

function openBrowserReceiptWindow(title: string, bodyHtml: string): void {
  const printWindow = window.open("", "_blank", "width=340,height=580");
  if (!printWindow) {
    window.print();
    return;
  }

  const html = `<!doctype html>
  <html lang="id">
    <head>
      <meta charset="utf-8" />
      <title>${title}</title>
      <style>
        body { font-family: 'Courier New', monospace; width: 280px; margin: 12px auto; color: #0f172a; font-size: 12px; line-height: 1.45; }
        .center { text-align: center; }
        .bold { font-weight: 700; }
        .muted { color: #475569; font-size: 11px; }
        .divider { border-top: 1px dashed #334155; margin: 8px 0; }
        .row { display: flex; justify-content: space-between; gap: 8px; margin: 3px 0; }
        .total { font-size: 15px; font-weight: 700; }
        .item-block { margin: 5px 0; }
      </style>
    </head>
    <body>
      ${bodyHtml}
    </body>
  </html>`;

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
  printWindow.focus();
  setTimeout(() => {
    printWindow.print();
    printWindow.close();
  }, 250);
}

// ============================================================================
// 1. STRUK LOKET PENITIPAN KENDARAAN
// ============================================================================
function buildEscPosTicketReceipt(order: TicketOrder): string {
  return [
    "================================",
    "       PANTAI WEDI AWU          ",
    "  Desa Purwodadi - Kab. Malang  ",
    "================================",
    `No. Struk : ${order.receiptCode}`,
    `Tanggal   : ${formatDateID(order.createdAt)} ${formatTimeShort(order.createdAt)}`,
    `Kasir     : ${order.cashierName}`,
    order.originCity ? `Asal Kota : ${order.originCity}` : "",
    "--------------------------------",
    order.motorCount > 0
      ? `Penitipan Motor x${order.motorCount}${order.motorPassengerCount ? ` (${order.motorPassengerCount} org)` : ""}`
      : "",
    order.carCount > 0
      ? `Penitipan Mobil x${order.carCount}${order.carPassengerCount ? ` (${order.carPassengerCount} org)` : ""}`
      : "",
    "--------------------------------",
    `TOTAL     : ${formatRupiah(order.totalAmount)}`,
    `Metode    : ${getPaymentMethodLabel(order.paymentMethod, order.bankName)}`,
    order.paymentMethod === "cash"
      ? `Diterima  : ${formatRupiah(order.cashReceived)}`
      : "",
    order.paymentMethod === "cash"
      ? `Kembalian : ${formatRupiah(order.changeAmount)}`
      : "",
    "================================",
    "  Terima kasih atas kunjungan   ",
    "  Jaga kebersihan pantai kita!  ",
    "\n\n\n",
  ]
    .filter(Boolean)
    .join("\n");
}

export async function printTicketReceipt(
  order: TicketOrder,
  preferBluetooth = false
): Promise<{ mode: "bluetooth" | "browser" }> {
  if (preferBluetooth) {
    const ok = await tryBluetoothPrint(buildEscPosTicketReceipt(order));
    if (ok) return { mode: "bluetooth" };
  }

  const methodLabel = getPaymentMethodLabel(order.paymentMethod, order.bankName);
  const bodyHtml = `
    <div class="center bold" style="font-size:15px;">PANTAI WEDI AWU</div>
    <div class="center">Desa Purwodadi · Kab. Malang</div>
    <div class="center muted">Wedi Awu SIM · Struk Penitipan</div>
    <div class="divider"></div>
    <div class="row"><span>No. Struk</span><span class="bold">${order.receiptCode}</span></div>
    <div class="row"><span>Waktu</span><span>${formatDateID(order.createdAt)} ${formatTimeShort(order.createdAt)}</span></div>
    <div class="row"><span>Kasir</span><span>${order.cashierName}</span></div>
    ${order.originCity ? `<div class="row"><span>Asal Kota</span><span>${order.originCity}</span></div>` : ""}
    <div class="divider"></div>
    <div class="bold" style="margin-bottom:4px;">Rincian Item:</div>
    <div>${order.itemsSummary}</div>
    <div class="divider"></div>
    <div class="row total"><span>TOTAL</span><span>${formatRupiah(order.totalAmount)}</span></div>
    <div class="row"><span>Metode</span><span>${methodLabel}</span></div>
    ${
      order.paymentMethod === "cash"
        ? `<div class="row"><span>Diterima</span><span>${formatRupiah(order.cashReceived)}</span></div>
           <div class="row bold"><span>Kembalian</span><span>${formatRupiah(order.changeAmount)}</span></div>`
        : ""
    }
    <div class="divider"></div>
    <div class="center" style="margin-top:8px;">Terima kasih atas kunjungan Anda!</div>
    <div class="center muted">Mari jaga kebersihan Pantai Wedi Awu</div>
  `;

  openBrowserReceiptWindow(`Struk ${order.receiptCode}`, bodyHtml);
  return { mode: "browser" };
}

// ============================================================================
// 2. STRUK PEMBAYARAN PENYEWAAN JASA / PERLENGKAPAN (SINGLE / MULTI-ITEM)
// ============================================================================
export interface RentalReceiptItem {
  serviceName: string;
  quantity: number;
  durationValue: number;
  unitLabel: string;
  subtotal: number;
  dueTime: string;
}

export interface RentalReceiptPayload {
  bookingCode: string;
  customerName: string;
  customerPhone: string;
  officerName: string;
  paymentMethod: PaymentMethod;
  totalAmount: number;
  cashReceived?: number;
  changeAmount?: number;
  createdAt: string;
  notes?: string;
  items: RentalReceiptItem[];
}

function buildEscPosRentalReceipt(data: RentalReceiptPayload): string {
  const itemLines = data.items.flatMap((it) => [
    `${it.quantity}x ${it.serviceName}`,
    `   ${it.durationValue}x (${it.unitLabel}) -> ${formatRupiah(it.subtotal)}`,
    `   Batas kembali: ${formatTimeShort(it.dueTime)}`,
  ]);

  return [
    "================================",
    "       PANTAI WEDI AWU          ",
    "    STRUK SEWA PERLENGKAPAN     ",
    "================================",
    `Kode Sewa : ${data.bookingCode}`,
    `Waktu     : ${formatDateID(data.createdAt)} ${formatTimeShort(data.createdAt)}`,
    `Petugas   : ${data.officerName}`,
    `Penyewa   : ${data.customerName}`,
    `No. HP    : ${data.customerPhone}`,
    `Jaminan   : KTP/SIM Fisik`,
    "--------------------------------",
    ...itemLines,
    "--------------------------------",
    `TOTAL     : ${formatRupiah(data.totalAmount)}`,
    `Metode    : ${getPaymentMethodLabel(data.paymentMethod)}`,
    data.paymentMethod === "cash" &&
    data.cashReceived &&
    data.changeAmount &&
    data.changeAmount > 0
      ? `Diterima  : ${formatRupiah(data.cashReceived)}`
      : "",
    data.paymentMethod === "cash" &&
    data.changeAmount &&
    data.changeAmount > 0
      ? `Kembalian : ${formatRupiah(data.changeAmount)}`
      : "",
    `Status    : LUNAS`,
    data.notes ? `Catatan   : ${data.notes}` : "",
    "================================",
    " Simpan struk untuk pengambilan ",
    " jaminan KTP/SIM saat kembali.  ",
    "\n\n\n",
  ]
    .filter(Boolean)
    .join("\n");
}

export async function printRentalReceipt(
  data: RentalReceiptPayload,
  preferBluetooth = false
): Promise<{ mode: "bluetooth" | "browser" }> {
  if (preferBluetooth) {
    const ok = await tryBluetoothPrint(buildEscPosRentalReceipt(data));
    if (ok) return { mode: "bluetooth" };
  }

  const itemsHtml = data.items
    .map(
      (it) => `
      <div class="item-block">
        <div class="row bold">
          <span>${it.quantity}x ${it.serviceName}</span>
          <span>${formatRupiah(it.subtotal)}</span>
        </div>
        <div class="muted">${it.durationValue}× (${it.unitLabel}) · Batas kembali ${formatTimeShort(it.dueTime)}</div>
      </div>`
    )
    .join("");

  const bodyHtml = `
    <div class="center bold" style="font-size:15px;">PANTAI WEDI AWU</div>
    <div class="center">Desa Purwodadi · Kab. Malang</div>
    <div class="center bold" style="margin-top:2px;">STRUK SEWA PERLENGKAPAN</div>
    <div class="divider"></div>
    <div class="row"><span>Kode Sewa</span><span class="bold">${data.bookingCode}</span></div>
    <div class="row"><span>Waktu</span><span>${formatDateID(data.createdAt)} ${formatTimeShort(data.createdAt)}</span></div>
    <div class="row"><span>Petugas</span><span>${data.officerName}</span></div>
    <div class="row"><span>Penyewa</span><span class="bold">${data.customerName}</span></div>
    <div class="row"><span>No. HP</span><span>${data.customerPhone}</span></div>
    <div class="row"><span>Jaminan</span><span>KTP/SIM Fisik</span></div>
    <div class="divider"></div>
    <div class="bold" style="margin-bottom:4px;">Rincian Alat Disewa:</div>
    ${itemsHtml}
    <div class="divider"></div>
    <div class="row total"><span>TOTAL BAYAR</span><span>${formatRupiah(data.totalAmount)}</span></div>
    <div class="row"><span>Metode</span><span>${getPaymentMethodLabel(data.paymentMethod)}</span></div>
    ${
      data.paymentMethod === "cash" &&
      data.cashReceived &&
      data.changeAmount &&
      data.changeAmount > 0
        ? `<div class="row"><span>Diterima</span><span>${formatRupiah(data.cashReceived)}</span></div>
           <div class="row bold"><span>Kembalian</span><span>${formatRupiah(data.changeAmount)}</span></div>`
        : ""
    }
    <div class="row"><span>Status</span><span class="bold">LUNAS</span></div>
    ${data.notes ? `<div class="muted" style="margin-top:4px;">Catatan: ${data.notes}</div>` : ""}
    <div class="divider"></div>
    <div class="center muted" style="margin-top:6px;">Harap simpan struk ini untuk pengembalian alat & pengambilan jaminan KTP/SIM.</div>
  `;

  openBrowserReceiptWindow(`Struk Sewa ${data.bookingCode}`, bodyHtml);
  return { mode: "browser" };
}

// ============================================================================
// 3. STRUK DENDA / BIAYA TAMBAHAN PENGEMBALIAN ALAT SEWA
// ============================================================================
export interface RentalPenaltyReceiptPayload {
  rentalCode: string;
  serviceName: string;
  unitCode: string;
  customerName: string;
  officerName: string;
  startTime: string;
  dueTime: string;
  returnedAt: string;
  overdueMinutes: number;
  condition: ReturnCondition;
  lateFee: number;
  extraFee: number;
  totalPenalty: number;
}

function buildEscPosPenaltyReceipt(data: RentalPenaltyReceiptPayload): string {
  return [
    "================================",
    "       PANTAI WEDI AWU          ",
    "   STRUK DENDA PENGEMBALIAN     ",
    "================================",
    `Kode Sewa : ${data.rentalCode}`,
    `Kembali   : ${formatDateID(data.returnedAt)} ${formatTimeShort(data.returnedAt)}`,
    `Petugas   : ${data.officerName}`,
    `Penyewa   : ${data.customerName}`,
    `Alat      : ${data.serviceName} (${data.unitCode})`,
    `Kondisi   : ${getConditionLabel(data.condition)}`,
    `Jaminan   : KTP/SIM Dikembalikan`,
    "--------------------------------",
    data.lateFee > 0
      ? `Denda Telat (${data.overdueMinutes} mnt) : ${formatRupiah(data.lateFee)}`
      : "",
    data.extraFee > 0
      ? `Biaya Tambahan/Rusak : ${formatRupiah(data.extraFee)}`
      : "",
    "--------------------------------",
    `TOTAL DENDA : ${formatRupiah(data.totalPenalty)}`,
    `Status      : LUNAS`,
    "================================",
    " Terima kasih, jaminan KTP/SIM  ",
    " telah dikembalikan ke penyewa. ",
    "\n\n\n",
  ]
    .filter(Boolean)
    .join("\n");
}

export async function printRentalPenaltyReceipt(
  data: RentalPenaltyReceiptPayload,
  preferBluetooth = false
): Promise<{ mode: "bluetooth" | "browser" }> {
  if (preferBluetooth) {
    const ok = await tryBluetoothPrint(buildEscPosPenaltyReceipt(data));
    if (ok) return { mode: "bluetooth" };
  }

  const bodyHtml = `
    <div class="center bold" style="font-size:15px;">PANTAI WEDI AWU</div>
    <div class="center">Desa Purwodadi · Kab. Malang</div>
    <div class="center bold" style="margin-top:2px;">STRUK DENDA PENGEMBALIAN</div>
    <div class="divider"></div>
    <div class="row"><span>Kode Sewa</span><span class="bold">${data.rentalCode}</span></div>
    <div class="row"><span>Waktu Kembali</span><span>${formatDateID(data.returnedAt)} ${formatTimeShort(data.returnedAt)}</span></div>
    <div class="row"><span>Petugas</span><span>${data.officerName}</span></div>
    <div class="row"><span>Penyewa</span><span class="bold">${data.customerName}</span></div>
    <div class="divider"></div>
    <div class="bold">${data.serviceName} (${data.unitCode})</div>
    <div class="muted">Mulai ${formatTimeShort(data.startTime)} · Batas ${formatTimeShort(data.dueTime)}</div>
    <div class="row" style="margin-top:4px;"><span>Kondisi Alat</span><span class="bold">${getConditionLabel(data.condition)}</span></div>
    <div class="row"><span>Jaminan KTP/SIM</span><span>Sudah Dikembalikan</span></div>
    <div class="divider"></div>
    ${
      data.lateFee > 0
        ? `<div class="row"><span>Denda Terlambat (${data.overdueMinutes} mnt)</span><span class="bold">${formatRupiah(data.lateFee)}</span></div>`
        : ""
    }
    ${
      data.extraFee > 0
        ? `<div class="row"><span>Biaya Tambahan / Kerusakan</span><span class="bold">${formatRupiah(data.extraFee)}</span></div>`
        : ""
    }
    <div class="divider"></div>
    <div class="row total"><span>TOTAL DENDA</span><span>${formatRupiah(data.totalPenalty)}</span></div>
    <div class="row"><span>Status</span><span class="bold">LUNAS</span></div>
    <div class="divider"></div>
    <div class="center muted" style="margin-top:6px;">Terima kasih atas kunjungan Anda di Pantai Wedi Awu!</div>
  `;

  openBrowserReceiptWindow(`Struk Denda ${data.rentalCode}`, bodyHtml);
  return { mode: "browser" };
}
