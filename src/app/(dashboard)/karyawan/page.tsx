"use client";

import React, { useMemo, useState } from "react";
import {
  CalendarCheck2,
  CheckCircle2,
  Clock,
  Pencil,
  Phone,
  Plus,
  Trash2,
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
import { cn, formatRupiah } from "@/lib/utils";
import type { AttendanceStatus, EmployeePayroll, WageScheme } from "@/types";

function computeBasePay(emp: EmployeePayroll): number {
  return emp.wageScheme === "daily"
    ? emp.dailyRate * emp.daysWorked
    : emp.baseSalary;
}

function computeNetPay(emp: EmployeePayroll): number {
  return Math.max(0, computeBasePay(emp) + emp.bonus - emp.deduction);
}

export default function KaryawanPage() {
  const {
    employees,
    addEmployee,
    deleteEmployee,
    updateAttendance,
    updateEmployeePayroll,
  } = useApp();

  const currentMonthLabel = new Date().toLocaleDateString("id-ID", {
    month: "long",
    year: "numeric",
  });

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editingPayroll, setEditingPayroll] = useState<EmployeePayroll | null>(
    null
  );
  const [deletingEmployee, setDeletingEmployee] =
    useState<EmployeePayroll | null>(null);

  // Form tambah karyawan
  const [newName, setNewName] = useState("");
  const [newPosition, setNewPosition] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newScheme, setNewScheme] = useState<WageScheme>("daily");
  const [newWageAmount, setNewWageAmount] = useState("100000");

  // Form edit bonus / kasbon
  const [editDays, setEditDays] = useState("22");
  const [editBonus, setEditBonus] = useState("0");
  const [editDeduction, setEditDeduction] = useState("0");

  const stats = useMemo(() => {
    const presentCount = employees.filter(
      (e) => e.attendanceToday === "hadir"
    ).length;
    const totalPayroll = employees.reduce(
      (sum, e) => sum + computeNetPay(e),
      0
    );
    const unpaidCount = employees.filter(
      (e) => e.paymentStatus === "unpaid"
    ).length;

    return {
      totalEmployees: employees.length,
      presentCount,
      totalPayroll,
      unpaidCount,
    };
  }, [employees]);

  function openPayrollEditor(emp: EmployeePayroll) {
    setEditingPayroll(emp);
    setEditDays(String(emp.daysWorked));
    setEditBonus(String(emp.bonus));
    setEditDeduction(String(emp.deduction));
  }

  function handleSavePayrollEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingPayroll) return;
    updateEmployeePayroll(editingPayroll.id, {
      daysWorked: Math.max(0, Number(editDays) || 0),
      bonus: Math.max(0, Number(editBonus.replace(/\D/g, "")) || 0),
      deduction: Math.max(0, Number(editDeduction.replace(/\D/g, "")) || 0),
    });
    toast.success(`Rincian gaji ${editingPayroll.employeeName} diperbarui.`);
    setEditingPayroll(null);
  }

  function handleAddEmployee(e: React.FormEvent) {
    e.preventDefault();
    const wage = Number(newWageAmount.replace(/\D/g, "")) || 0;
    if (!newName.trim() || !newPosition.trim() || wage <= 0) {
      toast.error("Mohon lengkapi nama, jabatan, dan besaran upah.");
      return;
    }

    addEmployee({
      employeeName: newName.trim(),
      position: newPosition.trim(),
      phone: newPhone.trim() || "-",
      wageScheme: newScheme,
      baseSalary: newScheme === "monthly" ? wage : 0,
      dailyRate: newScheme === "daily" ? wage : 0,
      daysWorked: newScheme === "daily" ? 20 : 24,
      bonus: 0,
      deduction: 0,
      periodMonth: currentMonthLabel,
    });

    toast.success(`Karyawan ${newName.trim()} berhasil ditambahkan.`);
    setNewName("");
    setNewPosition("");
    setNewPhone("");
    setNewWageAmount("100000");
    setAddModalOpen(false);
  }

  function markAllPresent() {
    employees.forEach((emp) => updateAttendance(emp.id, "hadir"));
    toast.success("Seluruh karyawan ditandai Hadir untuk shift hari ini.");
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0F172A]">
            Karyawan, Absensi & Penggajian
          </h1>
          <p className="text-sm text-[#475569]">
            Kelola daftar petugas Pantai Wedi Awu, absensi harian, dan
            perhitungan gaji otomatis (Gaji Pokok + Bonus - Kasbon).
          </p>
        </div>

        <Button type="button" onClick={() => setAddModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Tambah Karyawan
        </Button>
      </div>

      {/* 4 Kartu Ringkasan */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <Card className="p-4 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#475569]">
              Total Karyawan
            </span>
            <Users className="h-4 w-4 text-[#0284C7]" />
          </div>
          <p className="font-display text-2xl font-bold text-[#0F172A] tabular-nums">
            {stats.totalEmployees} orang
          </p>
          <p className="text-xs text-[#64748B]">Aktif operasional pantai</p>
        </Card>

        <Card className="p-4 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#475569]">
              Hadir Hari Ini
            </span>
            <CalendarCheck2 className="h-4 w-4 text-[#006C49]" />
          </div>
          <p className="font-display text-2xl font-bold text-[#006C49] tabular-nums">
            {stats.presentCount} / {stats.totalEmployees}
          </p>
          <p className="text-xs text-[#64748B]">Shift harian tercatat</p>
        </Card>

        <Card className="p-4 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#475569]">
              Total Penggajian
            </span>
            <Wallet className="h-4 w-4 text-[#0D9488]" />
          </div>
          <p className="font-display text-xl sm:text-2xl font-bold text-[#0F172A] tabular-nums">
            {formatRupiah(stats.totalPayroll)}
          </p>
          <p className="text-xs text-[#64748B]">Periode {currentMonthLabel}</p>
        </Card>

        <Card className="p-4 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#475569]">
              Belum Dibayar
            </span>
            <Clock className="h-4 w-4 text-[#F59E0B]" />
          </div>
          <p className="font-display text-2xl font-bold text-[#855300] tabular-nums">
            {stats.unpaidCount} orang
          </p>
          <p className="text-xs text-[#64748B]">Menunggu pencairan gaji</p>
        </Card>
      </div>

      {/* Tabs: Daftar Karyawan | Absensi Sederhana | Penggajian (Payroll) */}
      <Tabs defaultValue="payroll" className="w-full">
        <TabsList className="w-full sm:w-auto grid grid-cols-3 sm:inline-flex">
          <TabsTrigger value="daftar">Daftar Karyawan</TabsTrigger>
          <TabsTrigger value="absensi">Absensi Sederhana</TabsTrigger>
          <TabsTrigger value="payroll">Penggajian (Payroll)</TabsTrigger>
        </TabsList>

        {/* TAB 1: DAFTAR KARYAWAN */}
        <TabsContent value="daftar">
          <Card>
            <CardHeader className="border-b border-[#E2E8F0]">
              <CardTitle className="text-base sm:text-lg">
                Daftar Karyawan & Skema Upah
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nama Karyawan</TableHead>
                    <TableHead>Jabatan</TableHead>
                    <TableHead>Kontak HP</TableHead>
                    <TableHead>Skema Upah</TableHead>
                    <TableHead className="text-right">Tarif / Pokok</TableHead>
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
                    employees.map((emp) => (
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
                          <Badge
                            variant={
                              emp.wageScheme === "monthly" ? "ocean" : "teal"
                            }
                          >
                            {emp.wageScheme === "monthly"
                              ? "Bulanan"
                              : "Harian"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right font-display font-bold tabular-nums whitespace-nowrap">
                          {emp.wageScheme === "monthly"
                            ? `${formatRupiah(emp.baseSalary)} / bln`
                            : `${formatRupiah(emp.dailyRate)} / hari`}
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
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 2: ABSENSI SEDERHANA */}
        <TabsContent value="absensi">
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E2E8F0]">
              <div>
                <CardTitle className="text-base sm:text-lg">
                  Absensi Harian Petugas
                </CardTitle>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Ketuk status kehadiran hari ini (Hadir / Izin / Alpha).
                </p>
              </div>
              <Button
                type="button"
                variant="oceanOutline"
                size="sm"
                onClick={markAllPresent}
              >
                <CheckCircle2 className="h-4 w-4" />
                Tandai Semua Hadir
              </Button>
            </CardHeader>

            <CardContent className="divide-y divide-[#E2E8F0] p-0">
              {employees.length === 0 ? (
                <div className="py-10 text-center text-sm text-[#64748B]">
                  Belum ada karyawan untuk diabsen.
                </div>
              ) : (
                employees.map((emp) => (
                  <div
                    key={emp.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4"
                  >
                    <div>
                      <p className="font-display text-sm font-bold text-[#0F172A]">
                        {emp.employeeName}
                      </p>
                      <p className="text-xs text-[#64748B]">
                        {emp.position} · Akumulasi bulan ini:{" "}
                        <strong className="tabular-nums">
                          {emp.daysWorked} hari kerja
                        </strong>
                      </p>
                    </div>

                    <div className="inline-grid grid-cols-3 gap-1.5 w-full sm:w-auto">
                      {(
                        [
                          {
                            id: "hadir",
                            label: "Hadir",
                            active:
                              "border-[#10B981] bg-[#BEFFDB] text-[#006C49]",
                          },
                          {
                            id: "izin",
                            label: "Izin",
                            active:
                              "border-[#F59E0B] bg-[#FFEEDE] text-[#855300]",
                          },
                          {
                            id: "alpha",
                            label: "Alpha",
                            active:
                              "border-[#EF4444] bg-[#FFEDEB] text-[#B91A24]",
                          },
                        ] as Array<{
                          id: AttendanceStatus;
                          label: string;
                          active: string;
                        }>
                      ).map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => {
                            updateAttendance(emp.id, st.id);
                            toast.success(
                              `Absensi ${emp.employeeName}: ${st.label}`
                            );
                          }}
                          className={cn(
                            "h-10 min-w-[76px] rounded-md border text-xs font-semibold transition-all",
                            emp.attendanceToday === st.id
                              ? st.active
                              : "border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]"
                          )}
                        >
                          {st.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 3: PENGGAJIAN (PAYROLL) */}
        <TabsContent value="payroll">
          <Card>
            <CardHeader className="border-b border-[#E2E8F0]">
              <CardTitle className="text-base sm:text-lg">
                Rekap Penggajian (Payroll) — {currentMonthLabel}
              </CardTitle>
              <p className="text-xs text-[#64748B]">
                Rumus otomatis: Gaji Pokok / (Upah Harian × Hari Kerja) + Bonus
                − Potongan/Kasbon.
              </p>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Karyawan</TableHead>
                    <TableHead className="text-right">Gaji Pokok</TableHead>
                    <TableHead className="text-right">Bonus (+)</TableHead>
                    <TableHead className="text-right">Kasbon (-)</TableHead>
                    <TableHead className="text-right">Total Diterima</TableHead>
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
                        Belum ada data penggajian karyawan.
                      </TableCell>
                    </TableRow>
                  ) : (
                    employees.map((emp) => {
                      const basePay = computeBasePay(emp);
                      const netPay = computeNetPay(emp);
                      const isPaid = emp.paymentStatus === "paid";

                      return (
                        <TableRow key={emp.id}>
                          <TableCell>
                            <p className="font-display font-bold text-[#0F172A]">
                              {emp.employeeName}
                            </p>
                            <p className="text-xs text-[#64748B]">
                              {emp.position} ·{" "}
                              {emp.wageScheme === "daily"
                                ? `${emp.daysWorked} hr × ${formatRupiah(emp.dailyRate)}`
                                : "Bulanan"}
                            </p>
                          </TableCell>
                          <TableCell className="text-right font-semibold tabular-nums whitespace-nowrap">
                            {formatRupiah(basePay)}
                          </TableCell>
                          <TableCell className="text-right font-semibold text-[#006C49] tabular-nums whitespace-nowrap">
                            +{formatRupiah(emp.bonus)}
                          </TableCell>
                          <TableCell className="text-right font-semibold text-[#B91A24] tabular-nums whitespace-nowrap">
                            -{formatRupiah(emp.deduction)}
                          </TableCell>
                          <TableCell className="text-right font-display font-bold text-[#0F172A] tabular-nums whitespace-nowrap">
                            {formatRupiah(netPay)}
                          </TableCell>
                          <TableCell>
                            <Badge variant={isPaid ? "emerald" : "amber"}>
                              <span
                                className={cn(
                                  "h-1.5 w-1.5 rounded-full",
                                  isPaid ? "bg-[#10B981]" : "bg-[#F59E0B]"
                                )}
                              />
                              {isPaid ? "Lunas" : "Belum"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => openPayrollEditor(emp)}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                Ubah
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant={isPaid ? "outline" : "emerald"}
                                onClick={() => {
                                  updateEmployeePayroll(emp.id, {
                                    paymentStatus: isPaid ? "unpaid" : "paid",
                                  });
                                  toast.success(
                                    isPaid
                                      ? `Status gaji ${emp.employeeName} diubah ke Belum.`
                                      : `Gaji ${emp.employeeName} (${formatRupiah(netPay)}) ditandai Lunas.`
                                  );
                                }}
                              >
                                {isPaid ? "Batalkan" : "Bayar Lunas"}
                              </Button>
                            </div>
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
      </Tabs>

      {/* Modal Tambah Karyawan */}
      <Dialog open={addModalOpen} onOpenChange={setAddModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Tambah Karyawan Baru</DialogTitle>
            <DialogDescription>
              Masukkan data petugas baru beserta skema pengupahan.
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
              <Label htmlFor="emp-pos">Jabatan</Label>
              <Input
                id="emp-pos"
                required
                placeholder="Contoh: Petugas Penitipan / Lifeguard"
                value={newPosition}
                onChange={(e) => setNewPosition(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="emp-phone">No. HP / WhatsApp</Label>
              <Input
                id="emp-phone"
                placeholder="0812-xxxx-xxxx"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Skema Upah</Label>
                <Select
                  value={newScheme}
                  onValueChange={(v) => setNewScheme(v as WageScheme)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="daily">Harian</SelectItem>
                    <SelectItem value="monthly">Bulanan</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="emp-wage">
                  {newScheme === "daily" ? "Tarif / Hari (Rp)" : "Gaji Pokok (Rp)"}
                </Label>
                <Input
                  id="emp-wage"
                  required
                  inputMode="numeric"
                  value={newWageAmount}
                  onChange={(e) =>
                    setNewWageAmount(e.target.value.replace(/\D/g, ""))
                  }
                  className="font-display font-bold tabular-nums"
                />
              </div>
            </div>

            <Button type="submit" size="lg" className="w-full">
              Simpan Karyawan
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Edit Bonus / Kasbon */}
      <Dialog
        open={Boolean(editingPayroll)}
        onOpenChange={(open) => {
          if (!open) setEditingPayroll(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              Atur Gaji — {editingPayroll?.employeeName}
            </DialogTitle>
            <DialogDescription>
              Sesuaikan jumlah hari kerja, bonus lembur, atau potongan kasbon.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSavePayrollEdit} className="space-y-4">
            {editingPayroll?.wageScheme === "daily" && (
              <div className="space-y-1.5">
                <Label htmlFor="edit-days">Jumlah Hari Kerja</Label>
                <Input
                  id="edit-days"
                  type="number"
                  min={0}
                  max={31}
                  value={editDays}
                  onChange={(e) => setEditDays(e.target.value)}
                  className="tabular-nums font-bold"
                />
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="edit-bonus">
                Bonus / Insentif Akhir Pekan (Rp)
              </Label>
              <Input
                id="edit-bonus"
                inputMode="numeric"
                value={editBonus}
                onChange={(e) =>
                  setEditBonus(e.target.value.replace(/\D/g, ""))
                }
                className="tabular-nums font-bold"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-deduction">Potongan / Kasbon (Rp)</Label>
              <Input
                id="edit-deduction"
                inputMode="numeric"
                value={editDeduction}
                onChange={(e) =>
                  setEditDeduction(e.target.value.replace(/\D/g, ""))
                }
                className="tabular-nums font-bold"
              />
            </div>
            <Button type="submit" size="lg" className="w-full">
              Simpan Perubahan Gaji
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
            dari daftar pekerja & penggajian?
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
              onClick={() => {
                if (deletingEmployee) {
                  deleteEmployee(deletingEmployee.id);
                  toast.success(
                    `Data karyawan ${deletingEmployee.employeeName} berhasil dihapus.`
                  );
                  setDeletingEmployee(null);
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
