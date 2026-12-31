"use client";

import React, { useEffect, useState } from "react";
import {
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  Info,
  KeyRound,
  Percent,
  Plus,
  QrCode,
  RotateCcw,
  Save,
  ShieldCheck,
  Ticket,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/context/app-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { QrCodeSvg } from "@/components/shared/qr-code-svg";
import { cn, compressImage, formatRupiah } from "@/lib/utils";
import { ROLE_LABELS, type AppSettings, type AppUser, type UserRole } from "@/types";

export default function PengaturanPage() {
  const {
    currentUser,
    settings,
    users,
    updateSettings,
    updateOwnPassword,
    addUserAccount,
    updateUserRole,
    toggleUserActive,
    deleteUserAccount,
  } = useApp();

  const [draft, setDraft] = useState<AppSettings>(settings);
  const [selectedBankId, setSelectedBankId] = useState<string>(
    settings.bankAccounts[0]?.id || "bri"
  );

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  // Password management forms (sesuai desain pengaturan_qris_pembayaran)
  const [adminCurrentPass, setAdminCurrentPass] = useState("");
  const [adminNewPass, setAdminNewPass] = useState("");
  const [adminConfirmPass, setAdminConfirmPass] = useState("");
  const [showAdminPass, setShowAdminPass] = useState(false);

  const cashierUsers = users.filter((u) => u.role === "kasir");
  const [selectedCashierId, setSelectedCashierId] = useState<string>(
    cashierUsers[0]?.id || ""
  );
  const [cashierNewPass, setCashierNewPass] = useState("");
  const [cashierConfirmPass, setCashierConfirmPass] = useState("");

  // Modal tambah & hapus user
  const [addUserOpen, setAddUserOpen] = useState(false);
  const [deletingUser, setDeletingUser] = useState<AppUser | null>(null);
  const [newUserName, setNewUserName] = useState("");
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserUsername, setNewUserUsername] = useState("");
  const [newUserRole, setNewUserRole] = useState<UserRole>("kasir");
  const [newUserShift, setNewUserShift] = useState("Loket Shift Pagi");

  const activeBank =
    draft.bankAccounts.find((b) => b.id === selectedBankId) ||
    draft.bankAccounts[0];

  function updateTariff(key: keyof AppSettings["tariffs"], raw: string) {
    const val = Math.max(0, Number(raw.replace(/\D/g, "")) || 0);
    setDraft((prev) => ({
      ...prev,
      tariffs: { ...prev.tariffs, [key]: val },
    }));
  }

  function updateVillageShare(villagePct: number) {
    const clamped = Math.min(90, Math.max(5, villagePct));
    setDraft((prev) => ({
      ...prev,
      villageSharePct: clamped,
      managerSharePct: 100 - clamped,
    }));
  }

  function updateBankField(
    field: "bankName" | "bankCode" | "accountNumber" | "accountHolder" | "enabled",
    value: string | boolean
  ) {
    setDraft((prev) => ({
      ...prev,
      bankAccounts: prev.bankAccounts.map((b) =>
        b.id === activeBank.id ? { ...b, [field]: value } : b
      ),
    }));
  }

  async function handleQrisUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const res = await compressImage(file, 180);
    setDraft((prev) => ({
      ...prev,
      qris: { ...prev.qris, customQrImageUrl: res.dataUrl },
    }));
    toast.success("Gambar QRIS baru siap diterapkan.");
  }

  async function handleSaveTariffsAndShare() {
    const res = await updateSettings(draft);
    if (res.ok) {
      toast.success(
        "Tarif penitipan, fasilitas MCK, Cas HP, dan persentase bagi hasil desa berhasil disimpan ke Supabase!"
      );
    }
  }

  async function handleSaveQris() {
    const res = await updateSettings(draft);
    if (res.ok) {
      toast.success(
        "Pengaturan QRIS berhasil disimpan ke Supabase dan diterapkan ke seluruh loket."
      );
    }
  }

  async function handleSaveBank() {
    const res = await updateSettings(draft);
    if (res.ok) {
      toast.success(
        `Rekening ${activeBank.bankName} berhasil disimpan ke Supabase.`
      );
    }
  }

  async function handleSaveAdminPass(e: React.FormEvent) {
    e.preventDefault();
    if (adminNewPass.length < 8) {
      toast.error("Kata sandi admin minimal 8 karakter.");
      return;
    }
    if (adminNewPass !== adminConfirmPass) {
      toast.error("Konfirmasi kata sandi tidak cocok.");
      return;
    }
    const res = await updateOwnPassword(adminNewPass);
    if (!res.ok) return;

    setAdminCurrentPass("");
    setAdminNewPass("");
    setAdminConfirmPass("");
    toast.success("Kata sandi Admin berhasil diperbarui di Supabase Auth.");
  }

  function handleSaveCashierPass(e: React.FormEvent) {
    e.preventDefault();
    if (cashierNewPass.length < 6) {
      toast.error("Kata sandi petugas minimal 6 karakter.");
      return;
    }
    if (cashierNewPass !== cashierConfirmPass) {
      toast.error("Konfirmasi kata sandi petugas tidak cocok.");
      return;
    }
    setCashierNewPass("");
    setCashierConfirmPass("");
    toast.info(
      "Demi keamanan Supabase Auth, ubah kata sandi petugas lain melalui Dashboard Supabase -> Authentication -> Users."
    );
  }

  async function handleAddUser(e: React.FormEvent) {
    e.preventDefault();
    if (!newUserName.trim() || !newUserEmail.trim()) {
      toast.error("Nama lengkap dan email wajib diisi.");
      return;
    }
    const res = await addUserAccount({
      fullName: newUserName.trim(),
      email: newUserEmail.trim(),
      username:
        newUserUsername.trim() || newUserEmail.split("@")[0].toLowerCase(),
      role: newUserRole,
      shift: newUserShift.trim() || "Operasional",
      isActive: true,
    });
    if (!res.ok) return;

    toast.success(
      `Profil akun ${newUserName.trim()} tersimpan di Supabase. Pastikan email juga terdaftar di Supabase Authentication agar dapat login.`
    );
    setNewUserName("");
    setNewUserEmail("");
    setNewUserUsername("");
    setAddUserOpen(false);
  }

  const activeCashier =
    cashierUsers.find((u) => u.id === selectedCashierId) || cashierUsers[0];

  return (
    <div className="space-y-6">
      {/* Header Pengaturan */}
      <div className="space-y-1">
        <h1 className="font-display text-2xl sm:text-[26px] font-bold tracking-tight text-[#0F172A]">
          Pengaturan Sistem & Pembayaran
        </h1>
        <p className="text-sm text-[#475569]">
          Atur tarif penitipan kendaraan, fasilitas MCK &amp; Cas HP, persentase
          bagi hasil desa, QRIS, rekening bank, serta manajemen akun pekerja.
        </p>
      </div>

      <Tabs defaultValue="tarif" className="w-full">
        <TabsList className="grid w-full grid-cols-3 sm:inline-flex sm:w-auto">
          <TabsTrigger value="tarif">Tarif &amp; Bagi Hasil</TabsTrigger>
          <TabsTrigger value="pembayaran">QRIS &amp; Rekening</TabsTrigger>
          <TabsTrigger value="akun">Manajemen Akun</TabsTrigger>
        </TabsList>

        {/* === TAB 1: TARIF & BAGI HASIL === */}
        <TabsContent value="tarif" className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Tarif Penitipan Kendaraan */}
            <Card className="lg:col-span-7">
              <CardHeader className="border-b border-[#E2E8F0]">
                <CardTitle className="flex items-start gap-2 text-base sm:text-lg">
                  <Ticket className="h-5 w-5 shrink-0 mt-0.5 text-[#0284C7]" />
                  <span>Tarif Loket Penitipan Kendaraan</span>
                </CardTitle>
                <p className="text-xs text-[#64748B]">
                  Perubahan tarif penitipan motor, fasilitas MCK &amp; Cas HP
                  langsung berlaku di halaman Loket Penitipan.
                </p>
              </CardHeader>
              <CardContent className="p-4 sm:p-5 space-y-4">
                <div className="hidden sm:grid sm:grid-cols-3 gap-3 text-xs font-bold text-[#475569] border-b border-[#F1F5F9] pb-2">
                  <span>Jenis Kendaraan</span>
                  <span>Hari Biasa (Rp)</span>
                  <span>Akhir Pekan (Rp)</span>
                </div>

                <div className="space-y-3 sm:space-y-0 sm:grid sm:grid-cols-3 sm:items-center sm:gap-3">
                  <div>
                    <span className="text-sm font-semibold text-[#0F172A] block">
                      Penitipan Motor
                    </span>
                    <span className="text-[11px] text-[#64748B]">
                      Tarif tetap per motor
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:contents">
                    <div className="space-y-1 sm:space-y-0">
                      <Label
                        htmlFor="motor-weekday"
                        className="text-xs text-[#475569] sm:hidden"
                      >
                        Hari Biasa (Rp)
                      </Label>
                      <Input
                        id="motor-weekday"
                        inputMode="numeric"
                        value={draft.tariffs.motorWeekday}
                        onChange={(e) =>
                          updateTariff("motorWeekday", e.target.value)
                        }
                        className="font-display font-bold tabular-nums"
                      />
                    </div>
                    <div className="space-y-1 sm:space-y-0">
                      <Label
                        htmlFor="motor-weekend"
                        className="text-xs text-[#475569] sm:hidden"
                      >
                        Akhir Pekan (Rp)
                      </Label>
                      <Input
                        id="motor-weekend"
                        inputMode="numeric"
                        value={draft.tariffs.motorWeekend}
                        onChange={(e) =>
                          updateTariff("motorWeekend", e.target.value)
                        }
                        className="font-display font-bold tabular-nums"
                      />
                    </div>
                  </div>
                </div>

                <div className="rounded-lg border border-[#0D9488]/30 bg-[#F0FDFA] p-3.5 text-xs text-[#006A61] space-y-1">
                  <p className="font-semibold text-[#0F172A]">
                    Penitipan Mobil — Tarif Fleksibel oleh Kasir
                  </p>
                  <p>
                    Harga penitipan mobil tidak dikunci di sini karena
                    ditentukan langsung oleh kasir di halaman Loket Penitipan
                    berdasarkan jumlah isi penumpang kendaraan.
                  </p>
                </div>

                {/* Tarif Custom Fasilitas MCK & Cas HP */}
                <div className="border-t border-[#E2E8F0] pt-4 space-y-3">
                  <div>
                    <p className="font-display text-sm font-bold text-[#0F172A]">
                      Tarif Fasilitas MCK & Cas HP (Klik Cepat Tanpa Struk)
                    </p>
                    <p className="text-xs text-[#64748B]">
                      Harga custom untuk tombol klik cepat (+1) di halaman Loket
                      Penitipan.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3.5">
                    <div className="space-y-1.5">
                      <Label htmlFor="mck-kencing">
                        Buang Air Kecil (Rp)
                      </Label>
                      <Input
                        id="mck-kencing"
                        inputMode="numeric"
                        value={draft.tariffs.toiletSmallPrice}
                        onChange={(e) =>
                          updateTariff("toiletSmallPrice", e.target.value)
                        }
                        className="font-display font-bold tabular-nums"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="mck-bab">Buang Air Besar (Rp)</Label>
                      <Input
                        id="mck-bab"
                        inputMode="numeric"
                        value={draft.tariffs.toiletLargePrice}
                        onChange={(e) =>
                          updateTariff("toiletLargePrice", e.target.value)
                        }
                        className="font-display font-bold tabular-nums"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="mck-mandi">Mandi / Bilas (Rp)</Label>
                      <Input
                        id="mck-mandi"
                        inputMode="numeric"
                        value={draft.tariffs.showerPrice}
                        onChange={(e) =>
                          updateTariff("showerPrice", e.target.value)
                        }
                        className="font-display font-bold tabular-nums"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="mck-cashp">Cas HP (Rp)</Label>
                      <Input
                        id="mck-cashp"
                        inputMode="numeric"
                        value={draft.tariffs.phoneChargePrice}
                        onChange={(e) =>
                          updateTariff("phoneChargePrice", e.target.value)
                        }
                        className="font-display font-bold tabular-nums"
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-2 flex justify-end">
                  <Button
                    type="button"
                    onClick={handleSaveTariffsAndShare}
                    className="w-full sm:w-auto"
                  >
                    <Save className="h-4 w-4" />
                    Simpan Tarif
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Persentase Bagi Hasil Desa */}
            <Card className="lg:col-span-5">
              <CardHeader className="border-b border-[#E2E8F0]">
                <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
                  <Percent className="h-5 w-5 text-[#0D9488]" />
                  Persentase Bagi Hasil Desa
                </CardTitle>
                <p className="text-xs text-[#64748B]">
                  Default 70% Pengelola (Pokdarwis) dan 30% Desa / BUMDes.
                </p>
              </CardHeader>
              <CardContent className="p-5 space-y-5">
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-sm font-semibold">
                    <span className="text-[#0D9488]">
                      Pengelola: {draft.managerSharePct}%
                    </span>
                    <span className="text-[#0284C7]">
                      Desa / BUMDes: {draft.villageSharePct}%
                    </span>
                  </div>

                  <input
                    type="range"
                    min={10}
                    max={60}
                    step={5}
                    value={draft.villageSharePct}
                    onChange={(e) => updateVillageShare(Number(e.target.value))}
                    className="w-full accent-[#0284C7] cursor-pointer"
                  />

                  <div className="flex h-3 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                    <div
                      style={{ width: `${draft.managerSharePct}%` }}
                      className="bg-[#0D9488] transition-all"
                    />
                    <div
                      style={{ width: `${draft.villageSharePct}%` }}
                      className="bg-[#0284C7] transition-all"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Bagian Pengelola (%)</Label>
                    <Input
                      type="number"
                      min={10}
                      max={95}
                      value={draft.managerSharePct}
                      onChange={(e) =>
                        updateVillageShare(100 - Number(e.target.value))
                      }
                      className="font-display font-bold tabular-nums"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Bagian Desa (%)</Label>
                    <Input
                      type="number"
                      min={5}
                      max={90}
                      value={draft.villageSharePct}
                      onChange={(e) =>
                        updateVillageShare(Number(e.target.value))
                      }
                      className="font-display font-bold tabular-nums"
                    />
                  </div>
                </div>

                <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs text-[#475569] tabular-nums">
                  Simulasi dari <strong>Rp 10.000.000</strong> pendapatan
                  bersih: Pengelola{" "}
                  <strong className="text-[#0D9488]">
                    {formatRupiah((10000000 * draft.managerSharePct) / 100)}
                  </strong>{" "}
                  · Desa{" "}
                  <strong className="text-[#0284C7]">
                    {formatRupiah((10000000 * draft.villageSharePct) / 100)}
                  </strong>
                  .
                </div>

                <Button
                  type="button"
                  onClick={handleSaveTariffsAndShare}
                  className="w-full"
                >
                  <Save className="h-4 w-4" />
                  Simpan Skema Bagi Hasil
                </Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* === TAB 2: QRIS & REKENING BANK (Desain pengaturan_qris_pembayaran) === */}
        <TabsContent value="pembayaran" className="space-y-5">
          {/* Baris 1: QRIS + Live Preview */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <Card className="lg:col-span-7 p-4 sm:p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h2 className="flex items-start gap-2 font-display text-base sm:text-lg font-bold text-[#0F172A]">
                  <QrCode className="h-5 w-5 shrink-0 mt-0.5 text-[#0284C7]" />
                  <span>Unggah &amp; Ganti QRIS Wisata Pantai</span>
                </h2>
                <Badge variant="emerald" className="w-fit">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                  Aktif di 4 Loket
                </Badge>
              </div>

              <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-4 py-7 text-center hover:border-[#0284C7] hover:bg-[#E7F2FF]/35 transition-colors">
                <div className="flex h-10 w-10 items-center justify-center rounded-md bg-[#E7F2FF] text-[#006398]">
                  <Upload className="h-5 w-5" />
                </div>
                <p className="text-sm font-semibold text-[#0F172A]">
                  Klik untuk unggah gambar QRIS wisata
                </p>
                <p className="text-xs text-[#64748B]">
                  Format PNG, JPG, atau SVG · Maksimal 2 MB · Pastikan kode QR
                  jelas
                </p>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => void handleQrisUpload(e)}
                />
              </label>

              <div className="space-y-1.5">
                <Label>Nama Merchant Wisata (Tampil di Layar Kasir)</Label>
                <Input
                  value={draft.qris.merchantName}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      qris: { ...prev.qris, merchantName: e.target.value },
                    }))
                  }
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <Label>NMID (National Merchant ID)</Label>
                  <Input
                    value={draft.qris.nmid}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        qris: { ...prev.qris, nmid: e.target.value },
                      }))
                    }
                    className="tabular-nums"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Bank / Penyelenggara QRIS</Label>
                  <Select
                    value={draft.qris.provider}
                    onValueChange={(v) =>
                      setDraft((prev) => ({
                        ...prev,
                        qris: { ...prev.qris, provider: v },
                      }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Bank Jatim · QRIS Statis">
                        Bank Jatim · QRIS Statis
                      </SelectItem>
                      <SelectItem value="Bank BRI · QRIS Merchant">
                        Bank BRI · QRIS Merchant
                      </SelectItem>
                      <SelectItem value="Bank BCA · QRIS Statis">
                        Bank BCA · QRIS Statis
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <label className="flex items-center justify-between gap-3 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 cursor-pointer">
                <div>
                  <p className="text-xs sm:text-sm font-semibold text-[#0F172A]">
                    Aktifkan untuk semua loket & kasir sewa
                  </p>
                  <p className="text-xs text-[#64748B]">
                    Pembayaran QRIS pengunjung akan langsung menggunakan kode ini
                  </p>
                </div>
                <Checkbox
                  checked={draft.qris.activeAllCounters}
                  onCheckedChange={(checked) =>
                    setDraft((prev) => ({
                      ...prev,
                      qris: {
                        ...prev.qris,
                        activeAllCounters: Boolean(checked),
                      },
                    }))
                  }
                />
              </label>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  className="w-full sm:w-auto"
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      qris: { ...prev.qris, customQrImageUrl: "" },
                    }))
                  }
                >
                  <RotateCcw className="h-4 w-4" />
                  Reset ke Bawaan
                </Button>
                <Button
                  type="button"
                  onClick={handleSaveQris}
                  className="w-full sm:w-auto"
                >
                  <Save className="h-4 w-4" />
                  Simpan &amp; Terapkan QRIS
                </Button>
              </div>
            </Card>

            {/* Live Preview QRIS */}
            <Card className="lg:col-span-5 p-5 flex flex-col justify-between space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-[#0F172A]">
                  Pratinjau di Layar Kasir
                </h3>
                <Badge variant="teal">Live Preview</Badge>
              </div>

              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-5 text-center space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-display font-bold text-[#0F172A]">
                    QRIS
                  </span>
                  <span className="text-[#64748B]">{draft.qris.provider}</span>
                </div>

                <div className="mx-auto w-fit rounded-lg border border-[#E2E8F0] bg-white p-3">
                  {draft.qris.customQrImageUrl ? (
                    <img
                      src={draft.qris.customQrImageUrl}
                      alt="Pratinjau QRIS"
                      className="h-40 w-40 object-contain"
                    />
                  ) : (
                    <QrCodeSvg className="h-40 w-40" />
                  )}
                </div>

                <div>
                  <p className="font-display text-sm font-bold text-[#0F172A]">
                    {draft.qris.merchantName}
                  </p>
                  <p className="text-xs text-[#64748B] tabular-nums">
                    NMID: {draft.qris.nmid}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-md border border-[#0284C7]/25 bg-[#E7F2FF]/60 p-3 text-xs text-[#001D31]">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#0284C7]" />
                <span>
                  Setelah disimpan, seluruh halaman loket penitipan dan kasir
                  sewa di website ini akan otomatis menampilkan QRIS wisata
                  pantai terbaru.
                </span>
              </div>
            </Card>
          </div>

          {/* Baris 2: Rekening Transfer Bank + Live Preview */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <Card className="lg:col-span-7 p-4 sm:p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h2 className="flex items-start gap-2 font-display text-base sm:text-lg font-bold text-[#0F172A]">
                  <Building2 className="h-5 w-5 shrink-0 mt-0.5 text-[#0284C7]" />
                  <span>Edit Rekening Transfer Bank</span>
                </h2>
                <Badge variant="ocean" className="w-fit">
                  {draft.bankAccounts.length} Rekening Tersimpan
                </Badge>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {draft.bankAccounts.map((bank) => {
                  const active = bank.id === activeBank.id;
                  return (
                    <button
                      key={bank.id}
                      type="button"
                      onClick={() => setSelectedBankId(bank.id)}
                      className={cn(
                        "h-10 rounded-md border text-xs font-semibold transition-all",
                        active
                          ? "border-[#0284C7] bg-[#E7F2FF] text-[#006398]"
                          : "border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]"
                      )}
                    >
                      {bank.bankName}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <Label>Nama Bank</Label>
                  <Input
                    value={activeBank.bankName}
                    onChange={(e) =>
                      updateBankField("bankName", e.target.value)
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Kode Bank</Label>
                  <Input
                    value={activeBank.bankCode}
                    onChange={(e) =>
                      updateBankField("bankCode", e.target.value)
                    }
                    className="tabular-nums"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Nomor Rekening</Label>
                  <Input
                    value={activeBank.accountNumber}
                    onChange={(e) =>
                      updateBankField("accountNumber", e.target.value)
                    }
                    className="font-display font-bold tabular-nums"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Atas Nama Pemilik Rekening</Label>
                  <Input
                    value={activeBank.accountHolder}
                    onChange={(e) =>
                      updateBankField("accountHolder", e.target.value)
                    }
                  />
                </div>
              </div>

              <label className="flex items-center justify-between gap-3 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 cursor-pointer">
                <div>
                  <p className="text-xs sm:text-sm font-semibold text-[#0F172A]">
                    Tampilkan rekening ini di layar Transfer Bank kasir
                  </p>
                  <p className="text-xs text-[#64748B]">
                    Petugas dapat menyalin nomor rekening saat pengunjung
                    memilih transfer
                  </p>
                </div>
                <Checkbox
                  checked={activeBank.enabled}
                  onCheckedChange={(checked) =>
                    updateBankField("enabled", Boolean(checked))
                  }
                />
              </label>

              <div className="flex justify-end">
                <Button
                  type="button"
                  onClick={handleSaveBank}
                  className="w-full sm:w-auto"
                >
                  <Save className="h-4 w-4" />
                  Simpan Rekening Bank
                </Button>
              </div>
            </Card>

            {/* Live Preview Rekening Kasir */}
            <Card className="lg:col-span-5 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-[#0F172A]">
                  Pratinjau Transfer Kasir
                </h3>
                <Badge variant="teal">Live Preview</Badge>
              </div>

              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#E7F2FF] text-[#006398]">
                      <Building2 className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="font-display text-sm font-bold text-[#0F172A]">
                        {activeBank.bankName}
                      </p>
                      <p className="text-[11px] text-[#64748B]">
                        Rekening Resmi Wisata
                      </p>
                    </div>
                  </div>
                  <Badge variant="ocean" className="tabular-nums">
                    Kode: {activeBank.bankCode}
                  </Badge>
                </div>

                <div className="rounded-md border border-[#E2E8F0] bg-white px-3.5 py-3">
                  <p className="text-[11px] text-[#64748B]">Nomor Rekening</p>
                  <p className="font-display text-lg font-bold text-[#0F172A] tabular-nums">
                    {activeBank.accountNumber}
                  </p>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#64748B]">Atas Nama</span>
                  <span className="font-bold text-[#0F172A]">
                    {activeBank.accountHolder}
                  </span>
                </div>
              </div>
            </Card>
          </div>
        </TabsContent>

        {/* === TAB 3: MANAJEMEN AKUN & KEAMANAN === */}
        <TabsContent value="akun" className="space-y-5">
          {/* Tabel Manajemen Akun User */}
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E2E8F0]">
              <div>
                <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
                  <Users className="h-5 w-5 text-[#0284C7]" />
                  Manajemen Akun Pengguna ({users.length} akun)
                </CardTitle>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Tambah akun baru atau ubah peran akses antara Admin (akses
                  penuh) dan Kasir (loket & penyewaan).
                </p>
              </div>
              <Button
                type="button"
                onClick={() => setAddUserOpen(true)}
                className="w-full sm:w-auto"
              >
                <Plus className="h-4 w-4" />
                Tambah Akun
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nama & Username</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Role Akses</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((u) => (
                    <TableRow key={u.id}>
                      <TableCell>
                        <p className="font-display font-bold text-[#0F172A]">
                          {u.fullName}
                        </p>
                        <p className="text-xs text-[#64748B]">
                          {u.username} · {u.shift}
                        </p>
                      </TableCell>
                      <TableCell className="text-xs sm:text-sm text-[#475569]">
                        {u.email}
                      </TableCell>
                      <TableCell className="min-w-[190px]">
                        <Select
                          value={u.role}
                          onValueChange={async (v) => {
                            const res = await updateUserRole(
                              u.id,
                              v as UserRole
                            );
                            if (res.ok) {
                              toast.success(
                                `Role ${u.fullName} diubah menjadi ${ROLE_LABELS[v as UserRole]} di Supabase.`
                              );
                            }
                          }}
                        >
                          <SelectTrigger className="h-9 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {(Object.keys(ROLE_LABELS) as UserRole[]).map(
                              (roleKey) => (
                                <SelectItem key={roleKey} value={roleKey}>
                                  {ROLE_LABELS[roleKey]}
                                </SelectItem>
                              )
                            )}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell>
                        <Badge variant={u.isActive ? "emerald" : "neutral"}>
                          {u.isActive ? "Aktif" : "Nonaktif"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={currentUser?.id === u.id}
                            title={
                              currentUser?.id === u.id
                                ? "Akun yang sedang login tidak dapat dinonaktifkan"
                                : undefined
                            }
                            onClick={async () => {
                              const res = await toggleUserActive(u.id);
                              if (res.ok) {
                                toast.success(
                                  `Status akun ${u.fullName} diperbarui di Supabase.`
                                );
                              }
                            }}
                          >
                            {u.isActive ? "Nonaktifkan" : "Aktifkan"}
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={currentUser?.id === u.id}
                            title={
                              currentUser?.id === u.id
                                ? "Akun yang sedang login tidak dapat dihapus"
                                : `Hapus akun ${u.fullName}`
                            }
                            onClick={() => setDeletingUser(u)}
                            className="text-[#B91A24] border-[#EF4444]/30 hover:bg-[#FFEDEB] disabled:opacity-40"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Hapus
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* Edit Kata Sandi Admin & Kelola Kata Sandi Kasir */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <Card className="lg:col-span-7 p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 font-display text-base font-bold text-[#0F172A]">
                  <KeyRound className="h-5 w-5 shrink-0 text-[#0284C7]" />
                  Edit Kata Sandi Admin
                </h3>
                <Badge variant="ocean">Akun Pengelola</Badge>
              </div>
              <form onSubmit={handleSaveAdminPass} className="space-y-3.5">
                <div className="space-y-1.5">
                  <Label>Kata Sandi Saat Ini</Label>
                  <div className="relative">
                    <Input
                      type={showAdminPass ? "text" : "password"}
                      placeholder="Masukkan kata sandi saat ini"
                      value={adminCurrentPass}
                      onChange={(e) => setAdminCurrentPass(e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={() => setShowAdminPass((p) => !p)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B]"
                    >
                      {showAdminPass ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Kata Sandi Baru</Label>
                    <Input
                      type={showAdminPass ? "text" : "password"}
                      placeholder="Minimal 8 karakter"
                      value={adminNewPass}
                      onChange={(e) => setAdminNewPass(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Konfirmasi Kata Sandi Baru</Label>
                    <Input
                      type={showAdminPass ? "text" : "password"}
                      placeholder="Ulangi kata sandi baru"
                      value={adminConfirmPass}
                      onChange={(e) => setAdminConfirmPass(e.target.value)}
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <Button type="submit" className="w-full sm:w-auto">
                    Perbarui Kata Sandi
                  </Button>
                </div>
              </form>
            </Card>

            <Card className="lg:col-span-5 p-5 space-y-3">
              <h3 className="flex items-center gap-2 font-display text-base font-bold text-[#0F172A]">
                <ShieldCheck className="h-5 w-5 text-[#0D9488]" />
                Keamanan Akses Admin
              </h3>
              <ul className="space-y-2.5 text-xs text-[#475569]">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0D9488]" />
                  <span>
                    Gunakan minimal 8 karakter dengan kombinasi huruf dan angka.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0D9488]" />
                  <span>
                    Jangan bagikan sandi Admin ke akun petugas loket atau kasir
                    sewa.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0D9488]" />
                  <span>
                    Perbarui sandi secara berkala untuk menjaga keamanan data
                    setoran PADes.
                  </span>
                </li>
              </ul>

              {activeCashier && (
                <form
                  onSubmit={handleSaveCashierPass}
                  className="border-t border-[#E2E8F0] pt-4 space-y-3"
                >
                  <p className="text-xs font-bold text-[#0F172A]">
                    Reset Cepat Sandi Petugas ({activeCashier.fullName})
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {cashierUsers.slice(0, 3).map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setSelectedCashierId(c.id)}
                        className={cn(
                          "rounded-md border px-2.5 py-1 text-[11px] font-semibold",
                          c.id === activeCashier.id
                            ? "border-[#0284C7] bg-[#E7F2FF] text-[#006398]"
                            : "border-[#E2E8F0] bg-white text-[#475569]"
                        )}
                      >
                        {c.fullName.split(" ")[0]}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <Input
                      type="password"
                      placeholder="Sandi baru (min 6)"
                      value={cashierNewPass}
                      onChange={(e) => setCashierNewPass(e.target.value)}
                      className="h-9 text-xs"
                    />
                    <Input
                      type="password"
                      placeholder="Ulangi sandi"
                      value={cashierConfirmPass}
                      onChange={(e) => setCashierConfirmPass(e.target.value)}
                      className="h-9 text-xs"
                    />
                  </div>
                  <Button type="submit" size="sm" className="w-full">
                    Simpan Sandi Petugas
                  </Button>
                </form>
              )}
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* Modal Tambah Akun User */}
      <Dialog open={addUserOpen} onOpenChange={setAddUserOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Tambah Akun Pengguna Baru</DialogTitle>
            <DialogDescription>
              Buat akun akses baru dengan peran Admin atau Kasir untuk
              operasional Pantai Wedi Awu.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddUser} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="usr-name">Nama Lengkap</Label>
              <Input
                id="usr-name"
                required
                placeholder="Contoh: Dika Pratama"
                value={newUserName}
                onChange={(e) => setNewUserName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="usr-email">Email</Label>
              <Input
                id="usr-email"
                type="email"
                required
                placeholder="dika@wediawu.id"
                value={newUserEmail}
                onChange={(e) => setNewUserEmail(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="usr-uname">Username</Label>
                <Input
                  id="usr-uname"
                  placeholder="kasir_dika"
                  value={newUserUsername}
                  onChange={(e) => setNewUserUsername(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Peran (Role)</Label>
                <Select
                  value={newUserRole}
                  onValueChange={(v) => setNewUserRole(v as UserRole)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(ROLE_LABELS) as UserRole[]).map((roleKey) => (
                      <SelectItem key={roleKey} value={roleKey}>
                        {ROLE_LABELS[roleKey]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="usr-shift">Unit / Shift Tugas</Label>
              <Input
                id="usr-shift"
                value={newUserShift}
                onChange={(e) => setNewUserShift(e.target.value)}
              />
            </div>

            <Button type="submit" size="lg" className="w-full">
              Buat Akun Pengguna
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Konfirmasi Hapus Akun Pekerja */}
      <Dialog
        open={Boolean(deletingUser)}
        onOpenChange={(open) => {
          if (!open) setDeletingUser(null);
        }}
      >
        <DialogContent className="max-w-md p-6">
          <DialogHeader>
            <DialogTitle>Konfirmasi Hapus Akun Pekerja</DialogTitle>
            <DialogDescription>
              {deletingUser?.fullName} ({deletingUser?.email})
            </DialogDescription>
          </DialogHeader>
          <p className="text-sm text-[#475569]">
            Apakah Anda yakin ingin menghapus permanen akun{" "}
            <strong className="text-[#0F172A]">{deletingUser?.fullName}</strong>
            ? Pekerja ini tidak akan dapat login lagi ke sistem.
          </p>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeletingUser(null)}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={async () => {
                if (!deletingUser) return;
                const res = await deleteUserAccount(deletingUser.id);
                if (res.ok) {
                  toast.success(
                    `Akun pekerja ${deletingUser.fullName} berhasil dihapus dari Supabase.`
                  );
                  setDeletingUser(null);
                } else if (res.error) {
                  toast.error(res.error);
                }
              }}
            >
              <Trash2 className="h-4 w-4" />
              Hapus Permanen
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
