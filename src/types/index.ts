export type UserRole = "admin" | "kasir";

export interface AppUser {
  id: string;
  fullName: string;
  username: string;
  email: string;
  role: UserRole;
  shift: string;
  phone?: string;
  isActive: boolean;
  lastPasswordUpdate?: string;
}

export type PaymentMethod = "cash" | "qris" | "transfer";

export interface TicketOrder {
  id: string;
  receiptCode: string;
  adultCount: number;
  childCount: number;
  motorCount: number;
  motorPassengerCount?: number;
  carCount: number;
  carPassengerCount?: number;
  carTotalPrice?: number;
  originCity: string;
  paymentMethod: PaymentMethod;
  bankName?: string;
  transferProofUrl?: string;
  totalAmount: number;
  cashReceived: number;
  changeAmount: number;
  itemsSummary: string;
  cashierName: string;
  isWeekend: boolean;
  createdAt: string;
}

export type FacilityType = "kencing" | "bab" | "mandi" | "cashp";

export interface FacilityUsageRecord {
  id: string;
  transactionId: string;
  type: FacilityType;
  label: string;
  unitPrice: number;
  staffName: string;
  createdAt: string;
}

export type ServiceCategory =
  | "Selancar"
  | "Snorkeling"
  | "Gazebo"
  | "Camping"
  | "Perahu"
  | "Pelampung"
  | "Lainnya";

export interface RentalService {
  id: string;
  code: string;
  name: string;
  category: ServiceCategory;
  description: string;
  unitLabel: string;
  defaultDurationHours: number;
  price: number;
  lateFeePerHour: number;
  totalStock: number;
  availableStock: number;
  isActive: boolean;
}

export type RentalStatus = "active" | "overdue" | "returned";
export type ReturnCondition = "baik" | "rusak_ringan" | "hilang";

export interface RentalRecord {
  id: string;
  rentalCode: string;
  serviceId: string;
  serviceName: string;
  serviceCategory: ServiceCategory;
  unitCode: string;
  customerName: string;
  customerPhone: string;
  durationValue: number;
  durationUnit: string;
  startTime: string;
  dueTime: string;
  returnedAt?: string;
  rentalFee: number;
  lateFeePerHour: number;
  lateFee: number;
  extraFee: number;
  totalPaid: number;
  paymentMethod: PaymentMethod;
  ktpPhotoUrl?: string;
  ktpReturned: boolean;
  conditionOnReturn?: ReturnCondition;
  status: RentalStatus;
  officerName: string;
  notes?: string;
}

export type TransactionType = "income" | "expense";

export interface CashTransaction {
  id: string;
  transactionCode: string;
  type: TransactionType;
  category:
    | "Penitipan"
    | "Fasilitas MCK"
    | "Cas HP"
    | "Sewa Alat"
    | "Denda Sewa"
    | "Listrik & Air"
    | "Kebersihan"
    | "BBM"
    | "Operasional"
    | "Gaji Karyawan"
    | "Setoran Desa";
  description: string;
  paymentMethod: PaymentMethod;
  amount: number;
  receiptPhotoUrl?: string;
  staffName: string;
  occurredAt: string;
}

export type WageScheme = "daily" | "monthly" | "custom_daily";
export type AttendanceStatus = "hadir" | "izin" | "alpha";

export interface EmployeePayroll {
  id: string;
  employeeName: string;
  position: string;
  phone: string;
  wageScheme: WageScheme;
  baseSalary: number;
  dailyRate: number;
  daysWorked: number;
  attendanceToday: AttendanceStatus;
  bonus: number;
  deduction: number;
  periodMonth: string;
  paymentStatus: "paid" | "unpaid";
  paidAt?: string;
  isActive: boolean;
}

export interface DailyWagePayment {
  id: string;
  date: string; // YYYY-MM-DD
  employeeId: string;
  employeeName: string;
  position: string;
  dailyRevenueSnapshot: number;
  amount: number;
  status: "paid" | "unpaid";
  notes?: string;
  paidAt?: string;
  transactionId?: string;
}

export interface VillageDeposit {
  id: string;
  periodLabel: string;
  depositDate: string;
  netRevenue: number;
  villageSharePct: number;
  amount: number;
  recipientName: string;
  recipientRole: string;
  receiptPhotoUrl?: string;
  status: "paid" | "pending";
  notes?: string;
}

export interface BankAccountSetting {
  id: string;
  shortName: string;
  bankName: string;
  bankCode: string;
  accountNumber: string;
  accountHolder: string;
  enabled: boolean;
}

export interface TariffConfig {
  adultWeekday: number;
  adultWeekend: number;
  childWeekday: number;
  childWeekend: number;
  motorWeekday: number;
  motorWeekend: number;
  carWeekday: number;
  carWeekend: number;
  toiletSmallPrice: number;
  toiletLargePrice: number;
  showerPrice: number;
  phoneChargePrice: number;
}

export interface QrisConfig {
  merchantName: string;
  nmid: string;
  provider: string;
  activeAllCounters: boolean;
  customQrImageUrl?: string;
}

export interface AppSettings {
  tariffs: TariffConfig;
  managerSharePct: number;
  villageSharePct: number;
  qris: QrisConfig;
  bankAccounts: BankAccountSetting[];
}

export interface DailyVisitorPoint {
  dateLabel: string;
  fullDate: string;
  dayName: string;
  penumpangMotor: number;
  penumpangMobil: number;
  motorCount: number;
  carCount: number;
  total: number;
  topOrigin: string;
  isWeekend: boolean;
}

export interface MonthlyCashPoint {
  month: string;
  pemasukan: number;
  pengeluaran: number;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: "Admin",
  kasir: "Kasir",
};
