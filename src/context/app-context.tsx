"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { User as SupabaseAuthUser } from "@supabase/supabase-js";
import { toast } from "sonner";
import {
  createClient,
  formatSupabaseError,
  isSupabaseConfigured,
} from "@/lib/supabase/client";
import { DEFAULT_SETTINGS } from "@/lib/default-settings";
import {
  clearRoleCookie,
  normalizeRole,
  setRoleCookie,
} from "@/lib/rbac";
import { generateReceiptCode } from "@/lib/utils";
import type {
  AppSettings,
  AppUser,
  AttendanceStatus,
  CashTransaction,
  DailyVisitorPoint,
  DailyWagePayment,
  EmployeePayroll,
  FacilityType,
  FacilityUsageRecord,
  MonthlyCashPoint,
  PaymentMethod,
  RentalRecord,
  RentalService,
  ReturnCondition,
  ServiceCategory,
  TicketOrder,
  UserRole,
  VillageDeposit,
  WageScheme,
} from "@/types";

interface AppDataState {
  tickets: TicketOrder[];
  services: RentalService[];
  rentals: RentalRecord[];
  transactions: CashTransaction[];
  employees: EmployeePayroll[];
  dailyWagePayments: DailyWagePayment[];
  villageDeposits: VillageDeposit[];
  users: AppUser[];
  settings: AppSettings;
}

export interface ActionResult {
  ok: boolean;
  error?: string;
}

interface NewTicketInput {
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
  isWeekend: boolean;
  editingOrderId?: string;
}

interface NewRentalInput {
  serviceId: string;
  customerName: string;
  customerPhone: string;
  durationValue: number;
  paymentMethod: PaymentMethod;
  ktpPhotoUrl?: string;
  notes?: string;
}

export interface BulkRentalItemInput {
  serviceId: string;
  quantity: number;
  durationValue: number;
}

export interface NewBulkRentalInput {
  items: BulkRentalItemInput[];
  customerName: string;
  customerPhone: string;
  paymentMethod: PaymentMethod;
  ktpPhotoUrl?: string;
  notes?: string;
}

interface ReturnRentalInput {
  rentalId: string;
  condition: ReturnCondition;
  lateFee: number;
  extraFee: number;
  ktpReturned: boolean;
}

export interface ServiceFormInput {
  name: string;
  category: ServiceCategory;
  description: string;
  price: number;
  unitLabel: string;
  defaultDurationHours: number;
  lateFeePerHour: number;
  totalStock: number;
  isActive: boolean;
}

interface NewExpenseInput {
  category: CashTransaction["category"];
  description: string;
  amount: number;
  paymentMethod: PaymentMethod;
  receiptPhotoUrl?: string;
}

interface NewDepositInput {
  periodLabel: string;
  depositDate: string;
  amount: number;
  recipientName: string;
  recipientRole: string;
  receiptPhotoUrl?: string;
  status: "paid" | "pending";
  notes?: string;
}

interface AppContextValue {
  currentUser: AppUser | null;
  authReady: boolean;
  supabaseConnected: boolean;
  dataLoading: boolean;
  dbError: string | null;
  clearDbError: () => void;
  refreshData: () => Promise<void>;

  loginWithCredentials: (
    identifier: string,
    password: string
  ) => Promise<{ ok: boolean; user?: AppUser; error?: string }>;
  logout: () => Promise<void>;
  updateOwnPassword: (newPassword: string) => Promise<ActionResult>;

  tickets: TicketOrder[];
  facilityUsages: FacilityUsageRecord[];
  services: RentalService[];
  rentals: RentalRecord[];
  transactions: CashTransaction[];
  employees: EmployeePayroll[];
  dailyWagePayments: DailyWagePayment[];
  villageDeposits: VillageDeposit[];
  users: AppUser[];
  settings: AppSettings;
  visitorTrend: DailyVisitorPoint[];
  monthlyCashflow: MonthlyCashPoint[];

  createTicketOrder: (
    input: NewTicketInput
  ) => Promise<{ ok: boolean; order?: TicketOrder; error?: string }>;
  recordFacilityUsage: (
    type: FacilityType
  ) => Promise<{ ok: boolean; usage?: FacilityUsageRecord; error?: string }>;
  undoLastFacilityUsage: (type: FacilityType) => Promise<ActionResult>;
  createRental: (input: NewRentalInput) => Promise<RentalRecord | null>;
  createBulkRental: (input: NewBulkRentalInput) => Promise<{
    ok: boolean;
    records: RentalRecord[];
    bookingCode?: string;
    error?: string;
  }>;
  returnRental: (input: ReturnRentalInput) => Promise<ActionResult>;

  // CRUD Katalog Alat Sewa (Khusus Admin)
  addService: (input: ServiceFormInput) => Promise<ActionResult>;
  updateService: (
    serviceId: string,
    input: ServiceFormInput
  ) => Promise<ActionResult>;
  deleteService: (serviceId: string) => Promise<ActionResult>;

  addExpense: (input: NewExpenseInput) => Promise<ActionResult>;
  addEmployee: (
    emp: Omit<
      EmployeePayroll,
      "id" | "isActive" | "attendanceToday" | "paymentStatus"
    >
  ) => Promise<ActionResult>;
  deleteEmployee: (employeeId: string) => Promise<ActionResult>;
  updateAttendance: (
    employeeId: string,
    status: AttendanceStatus
  ) => Promise<ActionResult>;
  updateEmployeePayroll: (
    employeeId: string,
    updates: Partial<
      Pick<
        EmployeePayroll,
        "bonus" | "deduction" | "daysWorked" | "paymentStatus"
      >
    >
  ) => Promise<ActionResult>;
  saveDailyWagePayment: (input: {
    date: string;
    employeeId: string;
    amount: number;
    dailyRevenueSnapshot: number;
    status: "paid" | "unpaid";
    notes?: string;
  }) => Promise<ActionResult>;
  deleteDailyWagePayment: (paymentId: string) => Promise<ActionResult>;
  addVillageDeposit: (input: NewDepositInput) => Promise<ActionResult>;
  attachDepositReceipt: (
    depositId: string,
    photoDataUrl: string
  ) => Promise<ActionResult>;
  updateSettings: (next: AppSettings) => Promise<ActionResult>;
  addUserAccount: (user: Omit<AppUser, "id">) => Promise<ActionResult>;
  updateUserRole: (userId: string, role: UserRole) => Promise<ActionResult>;
  toggleUserActive: (userId: string) => Promise<ActionResult>;
  deleteUserAccount: (userId: string) => Promise<ActionResult>;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

function getEmptyState(): AppDataState {
  return {
    tickets: [],
    services: [],
    rentals: [],
    transactions: [],
    employees: [],
    dailyWagePayments: [],
    villageDeposits: [],
    users: [],
    settings: DEFAULT_SETTINGS,
  };
}

function generateServiceCode(name: string, existingCount: number): string {
  const letters = name
    .replace(/[^a-zA-Z]/g, "")
    .slice(0, 2)
    .toUpperCase()
    .padEnd(2, "A");
  const rand = Math.floor(10 + Math.random() * 89);
  return `${letters}-${String(existingCount + 1).padStart(2, "0")}${rand}`;
}

function toIsoDateOnly(raw?: string | null): string {
  const fallback = new Date().toISOString().slice(0, 10);
  if (!raw || !raw.trim()) return fallback;
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    return trimmed.slice(0, 10);
  }
  const monthMap: Record<string, string> = {
    jan: "01",
    januari: "01",
    feb: "02",
    februari: "02",
    mar: "03",
    maret: "03",
    apr: "04",
    april: "04",
    mei: "05",
    jun: "06",
    juni: "06",
    jul: "07",
    juli: "07",
    agu: "08",
    agustus: "08",
    sep: "09",
    september: "09",
    okt: "10",
    oktober: "10",
    nov: "11",
    november: "11",
    des: "12",
    desember: "12",
  };
  const match = trimmed.toLowerCase().match(/^(\d{1,2})\s+([a-z]+)\s+(\d{4})$/);
  if (match) {
    const day = match[1].padStart(2, "0");
    const mon = monthMap[match[2]];
    const year = match[3];
    if (mon) return `${year}-${mon}-${day}`;
  }
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return fallback;
}

function formatDateDisplayID(isoDate?: string | null): string {
  if (!isoDate) return "-";
  const datePart = isoDate.slice(0, 10);
  const parts = datePart.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return isoDate;
  }
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return d.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function mergeSettingsWithDefaults(raw: unknown): AppSettings {
  const parsed = (raw && typeof raw === "object"
    ? raw
    : {}) as Partial<AppSettings>;
  return {
    ...DEFAULT_SETTINGS,
    ...parsed,
    tariffs: {
      ...DEFAULT_SETTINGS.tariffs,
      ...(parsed.tariffs || {}),
    },
    qris: {
      ...DEFAULT_SETTINGS.qris,
      ...(parsed.qris || {}),
    },
    bankAccounts:
      parsed.bankAccounts && parsed.bankAccounts.length > 0
        ? parsed.bankAccounts
        : DEFAULT_SETTINGS.bankAccounts,
  };
}

function mapUserRow(row: Record<string, unknown>): AppUser {
  return {
    id: String(row.id),
    fullName: String(row.full_name || "Staf Wedi Awu"),
    username: String(row.username || ""),
    email: String(row.email || ""),
    role: normalizeRole(row.role as string | undefined),
    shift: String(row.shift || "Operasional"),
    phone: row.phone ? String(row.phone) : undefined,
    isActive: Boolean(row.is_active ?? true),
    lastPasswordUpdate: row.updated_at
      ? formatDateDisplayID(String(row.updated_at))
      : undefined,
  };
}

function mapTicketRow(row: Record<string, unknown>): TicketOrder {
  const motorCount = Number(row.motor_count || 0);
  const carCount = Number(row.car_count || 0);
  const motorPassengerCount = Number(row.motor_passenger_count || 0);
  const carPassengerCount = Number(row.car_passenger_count || 0);
  const carTotalPrice =
    row.car_total_price !== undefined && row.car_total_price !== null
      ? Number(row.car_total_price)
      : carCount * Number(row.car_unit_price || 0);

  const fallbackParts: string[] = [];
  if (motorCount > 0) {
    fallbackParts.push(
      `${motorCount} Motor${motorPassengerCount > 0 ? ` (${motorPassengerCount} org)` : ""}`
    );
  }
  if (carCount > 0) {
    fallbackParts.push(
      `${carCount} Mobil${carPassengerCount > 0 ? ` (${carPassengerCount} org)` : ""}`
    );
  }

  return {
    id: String(row.id),
    receiptCode: String(row.receipt_code || ""),
    adultCount: Number(row.adult_count || 0),
    childCount: Number(row.child_count || 0),
    motorCount,
    motorPassengerCount: motorPassengerCount > 0 ? motorPassengerCount : undefined,
    carCount,
    carPassengerCount: carPassengerCount > 0 ? carPassengerCount : undefined,
    carTotalPrice: carCount > 0 ? carTotalPrice : undefined,
    originCity: String(row.origin_city || ""),
    paymentMethod: (row.payment_method || "cash") as PaymentMethod,
    bankName: row.bank_name ? String(row.bank_name) : undefined,
    transferProofUrl: row.transfer_proof_url
      ? String(row.transfer_proof_url)
      : undefined,
    totalAmount: Number(row.total_amount || 0),
    cashReceived: Number(row.cash_received || 0),
    changeAmount: Number(row.change_amount || 0),
    itemsSummary: String(
      row.items_summary || fallbackParts.join(" + ") || "Penitipan Kendaraan"
    ),
    cashierName: String(row.cashier_name || "Kasir Loket"),
    isWeekend: Boolean(row.is_weekend),
    createdAt: String(row.created_at || new Date().toISOString()),
  };
}

function mapServiceRow(row: Record<string, unknown>): RentalService {
  return {
    id: String(row.id),
    code: String(row.code || ""),
    name: String(row.name || ""),
    category: (row.category || "Lainnya") as ServiceCategory,
    description: String(row.description || ""),
    unitLabel: String(row.unit_label || "per jam"),
    defaultDurationHours: Number(row.default_duration_hours || 2),
    price: Number(row.price || 0),
    lateFeePerHour: Number(row.late_fee_per_hour || 0),
    totalStock: Number(row.total_stock || 0),
    availableStock: Number(row.available_stock || 0),
    isActive: Boolean(row.is_active ?? true),
  };
}

function mapRentalRow(
  row: Record<string, unknown>,
  servicesLookup: RentalService[]
): RentalRecord {
  const joinedService = row.services as Record<string, unknown> | null | undefined;
  const fallbackService = servicesLookup.find(
    (s) => s.id === String(row.service_id)
  );
  const rawStatus = String(row.status || "active") as RentalRecord["status"];
  const dueTime = String(row.due_time || new Date().toISOString());
  const computedStatus: RentalRecord["status"] =
    rawStatus === "active" && new Date(dueTime).getTime() < Date.now()
      ? "overdue"
      : rawStatus;

  return {
    id: String(row.id),
    rentalCode: String(row.rental_code || ""),
    serviceId: String(row.service_id),
    serviceName: String(
      joinedService?.name || fallbackService?.name || "Alat Sewa"
    ),
    serviceCategory: (joinedService?.category ||
      fallbackService?.category ||
      "Lainnya") as ServiceCategory,
    unitCode: String(row.unit_code || "Unit #01"),
    customerName: String(row.customer_name || ""),
    customerPhone: String(row.customer_phone || ""),
    durationValue: Number(row.duration_value || 1),
    durationUnit: String(row.duration_unit || "sesi"),
    startTime: String(row.start_time || row.created_at || new Date().toISOString()),
    dueTime,
    returnedAt: row.returned_at ? String(row.returned_at) : undefined,
    rentalFee: Number(row.rental_fee || 0),
    lateFeePerHour: Number(
      joinedService?.late_fee_per_hour ?? fallbackService?.lateFeePerHour ?? 25000
    ),
    lateFee: Number(row.late_fee || 0),
    extraFee: Number(row.extra_fee || 0),
    totalPaid: Number(row.total_paid || 0),
    paymentMethod: (row.payment_method || "cash") as PaymentMethod,
    ktpPhotoUrl: row.ktp_photo_url ? String(row.ktp_photo_url) : undefined,
    ktpReturned: Boolean(row.ktp_returned),
    conditionOnReturn: row.condition_on_return
      ? (String(row.condition_on_return) as ReturnCondition)
      : undefined,
    status: computedStatus,
    officerName: String(row.officer_name || "Petugas Sewa"),
    notes: row.notes ? String(row.notes) : undefined,
  };
}

function mapTransactionRow(row: Record<string, unknown>): CashTransaction {
  return {
    id: String(row.id),
    transactionCode: String(row.transaction_code || ""),
    type: row.type === "expense" ? "expense" : "income",
    category: (row.category || "Penitipan") as CashTransaction["category"],
    description: String(row.description || ""),
    paymentMethod: (row.payment_method || "cash") as PaymentMethod,
    amount: Number(row.amount || 0),
    receiptPhotoUrl: row.receipt_photo_url
      ? String(row.receipt_photo_url)
      : undefined,
    staffName: String(row.staff_name || "Petugas"),
    occurredAt: String(
      row.occurred_at || row.created_at || new Date().toISOString()
    ),
  };
}

function mapEmployeeRow(row: Record<string, unknown>): EmployeePayroll {
  return {
    id: String(row.id),
    employeeName: String(row.employee_name || ""),
    position: String(row.position || ""),
    phone: String(row.phone || "-"),
    wageScheme: (row.wage_scheme || "custom_daily") as WageScheme,
    baseSalary: Number(row.base_salary || 0),
    dailyRate: Number(row.daily_rate || 0),
    daysWorked: Number(row.days_worked || 0),
    attendanceToday: (row.attendance_today || "hadir") as AttendanceStatus,
    bonus: Number(row.bonus || 0),
    deduction: Number(row.deduction || 0),
    periodMonth: String(row.period_month || ""),
    paymentStatus: row.payment_status === "paid" ? "paid" : "unpaid",
    paidAt: row.paid_at ? String(row.paid_at) : undefined,
    isActive: Boolean(row.is_active ?? true),
  };
}

function mapDailyWageRow(row: Record<string, unknown>): DailyWagePayment {
  return {
    id: String(row.id),
    date: String(row.work_date || "").slice(0, 10),
    employeeId: row.employee_id ? String(row.employee_id) : "",
    employeeName: String(row.employee_name || ""),
    position: String(row.position || ""),
    dailyRevenueSnapshot: Number(row.daily_revenue_snapshot || 0),
    amount: Number(row.amount || 0),
    status: row.status === "paid" ? "paid" : "unpaid",
    notes: row.notes ? String(row.notes) : undefined,
    paidAt: row.paid_at ? String(row.paid_at) : undefined,
    transactionId: row.transaction_id ? String(row.transaction_id) : undefined,
  };
}

function mapVillageDepositRow(row: Record<string, unknown>): VillageDeposit {
  return {
    id: String(row.id),
    periodLabel: String(row.period_label || ""),
    depositDate: formatDateDisplayID(
      row.deposit_date
        ? String(row.deposit_date)
        : row.created_at
          ? String(row.created_at)
          : undefined
    ),
    netRevenue: Number(row.net_revenue || 0),
    villageSharePct: Number(row.village_share_pct || 30),
    amount: Number(row.village_amount || 0),
    recipientName: String(row.recipient_name || ""),
    recipientRole: String(row.recipient_role || "Bendahara Desa"),
    receiptPhotoUrl: row.receipt_photo_url
      ? String(row.receipt_photo_url)
      : undefined,
    status: row.status === "paid" ? "paid" : "pending",
    notes: row.notes ? String(row.notes) : undefined,
  };
}

function deriveFacilityUsages(
  transactions: CashTransaction[]
): FacilityUsageRecord[] {
  const result: FacilityUsageRecord[] = [];
  for (const trx of transactions) {
    if (trx.type !== "income") continue;
    let type: FacilityType | null = null;
    let label = "";

    if (trx.transactionCode.startsWith("FAS-BAK-")) {
      type = "kencing";
      label = "Buang Air Kecil";
    } else if (trx.transactionCode.startsWith("FAS-BAB-")) {
      type = "bab";
      label = "Buang Air Besar";
    } else if (trx.transactionCode.startsWith("FAS-MND-")) {
      type = "mandi";
      label = "Mandi / Bilas";
    } else if (trx.transactionCode.startsWith("FAS-CHP-")) {
      type = "cashp";
      label = "Cas HP";
    } else if (trx.category === "Cas HP") {
      type = "cashp";
      label = "Cas HP";
    } else if (trx.category === "Fasilitas MCK") {
      const desc = trx.description.toLowerCase();
      if (desc.includes("kecil")) {
        type = "kencing";
        label = "Buang Air Kecil";
      } else if (desc.includes("besar")) {
        type = "bab";
        label = "Buang Air Besar";
      } else if (desc.includes("mandi") || desc.includes("bilas")) {
        type = "mandi";
        label = "Mandi / Bilas";
      }
    }

    if (type) {
      result.push({
        id: trx.id,
        transactionId: trx.id,
        type,
        label,
        unitPrice: trx.amount,
        staffName: trx.staffName,
        createdAt: trx.occurredAt,
      });
    }
  }
  return result;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppDataState>(getEmptyState);
  const [currentUser, setCurrentUser] = useState<AppUser | null>(null);
  const [dbUserId, setDbUserId] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [dataLoading, setDataLoading] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);

  const supabaseConnected = isSupabaseConfigured();
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearDbError = useCallback(() => setDbError(null), []);

  const reportDbError = useCallback((actionLabel: string, err: unknown): string => {
    const message = formatSupabaseError(actionLabel, err);
    setDbError(message);
    toast.error(message, { duration: 7000 });
    return message;
  }, []);

  const ensureSupabaseReady = useCallback(
    (actionLabel: string): { ok: true } | { ok: false; error: string } => {
      if (!supabaseConnected) {
        const error = `Gagal ${actionLabel}: Konfigurasi Supabase belum diisi. Pastikan NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY tersedia di .env.local atau Environment Variables Vercel.`;
        setDbError(error);
        toast.error(error, { duration: 7000 });
        return { ok: false, error };
      }
      return { ok: true };
    },
    [supabaseConnected]
  );

  // Hapus sisa service worker lama di browser jika pernah terpasang sebelumnya
  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker
        .getRegistrations()
        .then((registrations) => {
          registrations.forEach((registration) => {
            void registration.unregister();
          });
        })
        .catch(() => {
          // Abaikan jika browser tidak mengizinkan
        });
    }
  }, []);

  // Resolusi profil & role pengguna dari tabel public.users berdasarkan sesi Supabase Auth
  const resolveAuthUserProfile = useCallback(
    async (
      authUser: SupabaseAuthUser
    ): Promise<{ user: AppUser | null; publicUserId: string | null; error?: string }> => {
      const supabase = createClient();
      const email = (authUser.email || "").trim();

      let profileRow: Record<string, unknown> | null = null;

      const byAuthRes = await supabase
        .from("users")
        .select("*")
        .eq("auth_id", authUser.id)
        .maybeSingle();

      if (byAuthRes.data) {
        profileRow = byAuthRes.data as Record<string, unknown>;
      } else if (email) {
        const byEmailRes = await supabase
          .from("users")
          .select("*")
          .ilike("email", email)
          .maybeSingle();
        if (byEmailRes.data) {
          profileRow = byEmailRes.data as Record<string, unknown>;
        }
      }

      if (profileRow) {
        const mapped = mapUserRow(profileRow);
        if (!mapped.isActive) {
          await supabase.auth.signOut();
          return {
            user: null,
            publicUserId: null,
            error: "Akun Anda telah dinonaktifkan oleh Admin.",
          };
        }
        return { user: mapped, publicUserId: mapped.id };
      }

      const rawMetaRole =
        (authUser.app_metadata?.role as string | undefined) ||
        (authUser.user_metadata?.role as string | undefined);
      const resolvedRole = normalizeRole(rawMetaRole);
      const fallbackUser: AppUser = {
        id: authUser.id,
        fullName:
          (authUser.user_metadata?.full_name as string) ||
          email.split("@")[0] ||
          "Staf Wedi Awu",
        username: email.split("@")[0] || "staf",
        email,
        role: resolvedRole,
        shift: "Operasional",
        isActive: true,
      };
      return { user: fallbackUser, publicUserId: null };
    },
    []
  );

  // Muat seluruh data operasional langsung dari database Supabase
  const refreshDataForUser = useCallback(
    async (user: AppUser | null) => {
      if (!supabaseConnected) {
        setDbError(
          "Konfigurasi Supabase belum terpasang. Pastikan NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY sudah diisi."
        );
        return;
      }
      if (!user) {
        setState(getEmptyState());
        return;
      }

      setDataLoading(true);
      try {
        const supabase = createClient();
        const isAdmin = user.role === "admin";

        const [
          servicesRes,
          rentalsRes,
          ticketsRes,
          transactionsRes,
          settingsRes,
          employeesRes,
          dailyWagesRes,
          villageRes,
          usersRes,
        ] = await Promise.all([
          supabase
            .from("services")
            .select("*")
            .order("created_at", { ascending: false }),
          supabase
            .from("rentals")
            .select("*, services(name, category, late_fee_per_hour)")
            .order("start_time", { ascending: false })
            .limit(500),
          supabase
            .from("visitors_tickets")
            .select("*")
            .order("created_at", { ascending: false })
            .limit(500),
          supabase
            .from("transactions")
            .select("*")
            .order("occurred_at", { ascending: false })
            .limit(500),
          supabase
            .from("app_settings")
            .select("config")
            .eq("id", "default")
            .maybeSingle(),
          isAdmin
            ? supabase
                .from("employees_payroll")
                .select("*")
                .order("created_at", { ascending: false })
            : Promise.resolve({ data: [], error: null }),
          isAdmin
            ? supabase
                .from("daily_wage_payments")
                .select("*")
                .order("work_date", { ascending: false })
                .limit(500)
            : Promise.resolve({ data: [], error: null }),
          isAdmin
            ? supabase
                .from("village_revenues")
                .select("*")
                .order("created_at", { ascending: false })
            : Promise.resolve({ data: [], error: null }),
          isAdmin
            ? supabase
                .from("users")
                .select("*")
                .order("created_at", { ascending: true })
            : Promise.resolve({ data: [], error: null }),
        ]);

        const queryErrors: Array<{ label: string; error: unknown }> = [];
        if (servicesRes.error) queryErrors.push({ label: "memuat katalog alat (services)", error: servicesRes.error });
        if (rentalsRes.error) queryErrors.push({ label: "memuat penyewaan (rentals)", error: rentalsRes.error });
        if (ticketsRes.error) queryErrors.push({ label: "memuat loket penitipan (visitors_tickets)", error: ticketsRes.error });
        if (transactionsRes.error) queryErrors.push({ label: "memuat buku kas (transactions)", error: transactionsRes.error });
        if (settingsRes.error) queryErrors.push({ label: "memuat pengaturan (app_settings)", error: settingsRes.error });
        if (employeesRes.error) queryErrors.push({ label: "memuat karyawan (employees_payroll)", error: employeesRes.error });
        if (dailyWagesRes.error) queryErrors.push({ label: "memuat bayaran harian (daily_wage_payments)", error: dailyWagesRes.error });
        if (villageRes.error) queryErrors.push({ label: "memuat pemasukan desa (village_revenues)", error: villageRes.error });
        if (usersRes.error) queryErrors.push({ label: "memuat akun pengguna (users)", error: usersRes.error });

        const mappedServices = (servicesRes.data || []).map((r) =>
          mapServiceRow(r as Record<string, unknown>)
        );

        setState((prev) => ({
          services: servicesRes.error ? prev.services : mappedServices,
          rentals: rentalsRes.error
            ? prev.rentals
            : (rentalsRes.data || []).map((r) =>
                mapRentalRow(r as Record<string, unknown>, mappedServices)
              ),
          tickets: ticketsRes.error
            ? prev.tickets
            : (ticketsRes.data || []).map((r) =>
                mapTicketRow(r as Record<string, unknown>)
              ),
          transactions: transactionsRes.error
            ? prev.transactions
            : (transactionsRes.data || []).map((r) =>
                mapTransactionRow(r as Record<string, unknown>)
              ),
          settings: settingsRes.error
            ? prev.settings
            : mergeSettingsWithDefaults(settingsRes.data?.config),
          employees: employeesRes.error
            ? prev.employees
            : (employeesRes.data || []).map((r) =>
                mapEmployeeRow(r as Record<string, unknown>)
              ),
          dailyWagePayments: dailyWagesRes.error
            ? prev.dailyWagePayments
            : (dailyWagesRes.data || []).map((r) =>
                mapDailyWageRow(r as Record<string, unknown>)
              ),
          villageDeposits: villageRes.error
            ? prev.villageDeposits
            : (villageRes.data || []).map((r) =>
                mapVillageDepositRow(r as Record<string, unknown>)
              ),
          users: usersRes.error
            ? prev.users
            : (usersRes.data || []).map((r) =>
                mapUserRow(r as Record<string, unknown>)
              ),
        }));

        if (queryErrors.length > 0) {
          const first = queryErrors[0];
          const formatted = formatSupabaseError(first.label, first.error);
          setDbError(formatted);
        } else {
          setDbError(null);
        }
      } catch (err) {
        reportDbError("memuat data dari Supabase", err);
      } finally {
        setDataLoading(false);
      }
    },
    [reportDbError, supabaseConnected]
  );

  const refreshData = useCallback(async () => {
    await refreshDataForUser(currentUser);
  }, [currentUser, refreshDataForUser]);

  // Inisialisasi sesi Supabase Auth + listener perubahan sesi (tanpa localStorage)
  useEffect(() => {
    if (!supabaseConnected) {
      setDbError(
        "Konfigurasi Supabase belum terpasang. Pastikan NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY sudah diisi."
      );
      setAuthReady(true);
      return;
    }

    const supabase = createClient();
    let active = true;

    async function bootstrapSession() {
      try {
        const { data, error } = await supabase.auth.getUser();
        if (!active) return;

        if (error || !data.user) {
          setCurrentUser(null);
          setDbUserId(null);
          clearRoleCookie();
          setState(getEmptyState());
          return;
        }

        const resolved = await resolveAuthUserProfile(data.user);
        if (!active) return;

        if (resolved.error || !resolved.user) {
          setCurrentUser(null);
          setDbUserId(null);
          clearRoleCookie();
          if (resolved.error) toast.error(resolved.error);
          return;
        }

        setCurrentUser(resolved.user);
        setDbUserId(resolved.publicUserId);
        setRoleCookie(resolved.user.role);
        await refreshDataForUser(resolved.user);
      } catch (err) {
        if (active) {
          reportDbError("memeriksa sesi login Supabase", err);
        }
      } finally {
        if (active) setAuthReady(true);
      }
    }

    void bootstrapSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === "SIGNED_OUT" || !session?.user) {
        setCurrentUser(null);
        setDbUserId(null);
        clearRoleCookie();
        setState(getEmptyState());
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [refreshDataForUser, reportDbError, resolveAuthUserProfile, supabaseConnected]);

  // Sinkronisasi Realtime lintas perangkat langsung dari database Supabase
  useEffect(() => {
    if (!supabaseConnected || !currentUser) return;
    const supabase = createClient();

    const scheduleRefresh = () => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = setTimeout(() => {
        void refreshDataForUser(currentUser);
      }, 350);
    };

    const tables =
      currentUser.role === "admin"
        ? [
            "visitors_tickets",
            "services",
            "rentals",
            "transactions",
            "employees_payroll",
            "daily_wage_payments",
            "village_revenues",
            "users",
            "app_settings",
          ]
        : [
            "visitors_tickets",
            "services",
            "rentals",
            "transactions",
            "app_settings",
          ];

    let channel = supabase.channel(`wediawu-sync-${currentUser.id}`);
    for (const table of tables) {
      channel = channel.on(
        "postgres_changes",
        { event: "*", schema: "public", table },
        scheduleRefresh
      );
    }
    channel.subscribe();

    return () => {
      if (refreshTimerRef.current) {
        clearTimeout(refreshTimerRef.current);
        refreshTimerRef.current = null;
      }
      void supabase.removeChannel(channel);
    };
  }, [currentUser, refreshDataForUser, supabaseConnected]);

  const loginWithCredentials = useCallback(
    async (
      identifier: string,
      password: string
    ): Promise<{ ok: boolean; user?: AppUser; error?: string }> => {
      const trimmed = identifier.trim().toLowerCase();
      if (!trimmed || !password.trim()) {
        return {
          ok: false,
          error: "Mohon isi Email/Username dan Kata Sandi terlebih dahulu.",
        };
      }

      if (!supabaseConnected) {
        return {
          ok: false,
          error:
            "Konfigurasi Supabase belum terpasang! Pastikan NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY sudah diisi di .env.local atau Vercel.",
        };
      }

      try {
        const supabase = createClient();
        let emailToUse = trimmed;

        if (!trimmed.includes("@")) {
          const { data: resolvedEmail, error: rpcErr } = await supabase.rpc(
            "lookup_login_email",
            { p_identifier: trimmed }
          );
          if (rpcErr || !resolvedEmail) {
            return {
              ok: false,
              error:
                "Gunakan alamat Email akun Supabase Anda untuk masuk (contoh: admin@wediawu.id).",
            };
          }
          emailToUse = String(resolvedEmail).trim().toLowerCase();
        }

        const { data, error } = await supabase.auth.signInWithPassword({
          email: emailToUse,
          password,
        });

        if (error || !data.user) {
          return {
            ok: false,
            error: `Gagal login Supabase Auth: ${error?.message || "Email atau kata sandi tidak cocok."}`,
          };
        }

        const resolved = await resolveAuthUserProfile(data.user);
        if (resolved.error || !resolved.user) {
          return {
            ok: false,
            error: resolved.error || "Profil akun tidak ditemukan atau nonaktif.",
          };
        }

        setCurrentUser(resolved.user);
        setDbUserId(resolved.publicUserId);
        setRoleCookie(resolved.user.role);
        await refreshDataForUser(resolved.user);

        return { ok: true, user: resolved.user };
      } catch (err) {
        return {
          ok: false,
          error: formatSupabaseError("login ke Supabase", err),
        };
      }
    },
    [refreshDataForUser, resolveAuthUserProfile, supabaseConnected]
  );

  const logout = useCallback(async () => {
    if (supabaseConnected) {
      try {
        const supabase = createClient();
        await supabase.auth.signOut();
      } catch {
        // Abaikan error jaringan saat logout
      }
    }
    setCurrentUser(null);
    setDbUserId(null);
    clearRoleCookie();
    setState(getEmptyState());
    setDbError(null);
  }, [supabaseConnected]);

  const updateOwnPassword = useCallback(
    async (newPassword: string): Promise<ActionResult> => {
      const ready = ensureSupabaseReady("memperbarui kata sandi");
      if (!ready.ok) return ready;

      try {
        const supabase = createClient();
        const { error } = await supabase.auth.updateUser({
          password: newPassword,
        });
        if (error) {
          return {
            ok: false,
            error: reportDbError("memperbarui kata sandi", error),
          };
        }
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: reportDbError("memperbarui kata sandi", err),
        };
      }
    },
    [ensureSupabaseReady, reportDbError]
  );

  // === 1. LOKET PENITIPAN (INSERT / UPDATE ke visitors_tickets + transactions) ===
  const createTicketOrder = useCallback(
    async (
      input: NewTicketInput
    ): Promise<{ ok: boolean; order?: TicketOrder; error?: string }> => {
      const ready = ensureSupabaseReady("menyimpan transaksi loket");
      if (!ready.ok) return ready;

      const supabase = createClient();
      const nowIso = new Date().toISOString();
      const cashierName = currentUser?.fullName || "Kasir Loket";
      const t = state.settings.tariffs;
      const resolvedCarUnitPrice =
        input.carCount > 0 && input.carTotalPrice !== undefined
          ? Math.round(input.carTotalPrice / input.carCount)
          : input.isWeekend
            ? t.carWeekend
            : t.carWeekday;

      try {
        if (input.editingOrderId) {
          const existingOrder = state.tickets.find(
            (tk) => tk.id === input.editingOrderId
          );
          const receiptCode =
            existingOrder?.receiptCode || generateReceiptCode("WA");

          const { data: updatedTicketRow, error: updTicketErr } = await supabase
            .from("visitors_tickets")
            .update({
              adult_count: input.adultCount,
              child_count: input.childCount,
              motor_count: input.motorCount,
              motor_passenger_count: input.motorPassengerCount ?? 0,
              car_count: input.carCount,
              car_passenger_count: input.carPassengerCount ?? 0,
              car_total_price: input.carTotalPrice ?? 0,
              items_summary: input.itemsSummary,
              adult_unit_price: input.isWeekend
                ? t.adultWeekend
                : t.adultWeekday,
              child_unit_price: input.isWeekend
                ? t.childWeekend
                : t.childWeekday,
              motor_unit_price: input.isWeekend
                ? t.motorWeekend
                : t.motorWeekday,
              car_unit_price: resolvedCarUnitPrice,
              origin_city: input.originCity || null,
              payment_method: input.paymentMethod,
              bank_name: input.bankName || null,
              transfer_proof_url: input.transferProofUrl || null,
              total_amount: input.totalAmount,
              cash_received: input.cashReceived,
              change_amount: input.changeAmount,
              is_weekend: input.isWeekend,
              cashier_name: cashierName,
            })
            .eq("id", input.editingOrderId)
            .select("*")
            .single();

          if (updTicketErr || !updatedTicketRow) {
            return {
              ok: false,
              error: reportDbError(
                "memperbarui transaksi loket penitipan",
                updTicketErr || new Error("Data tidak dikembalikan Supabase")
              ),
            };
          }

          const description = `${receiptCode} · ${input.itemsSummary}${input.originCity ? ` (${input.originCity})` : ""}`;
          const { data: updatedTrxRows, error: updTrxErr } = await supabase
            .from("transactions")
            .update({
              description,
              payment_method: input.paymentMethod,
              amount: input.totalAmount,
              staff_name: cashierName,
            })
            .eq("reference_id", input.editingOrderId)
            .eq("reference_type", "visitors_tickets")
            .select("*");

          if (updTrxErr) {
            return {
              ok: false,
              error: reportDbError(
                "memperbarui kas transaksi loket",
                updTrxErr
              ),
            };
          }

          const mappedOrder = mapTicketRow(
            updatedTicketRow as Record<string, unknown>
          );
          const mappedUpdatedTrx = updatedTrxRows?.[0]
            ? mapTransactionRow(updatedTrxRows[0] as Record<string, unknown>)
            : null;

          setState((prev) => ({
            ...prev,
            tickets: prev.tickets.map((tk) =>
              tk.id === mappedOrder.id ? mappedOrder : tk
            ),
            transactions: mappedUpdatedTrx
              ? prev.transactions.map((tr) =>
                  tr.id === mappedUpdatedTrx.id ? mappedUpdatedTrx : tr
                )
              : prev.transactions,
          }));

          setDbError(null);
          return { ok: true, order: mappedOrder };
        }

        // Insert transaksi baru ke visitors_tickets
        const receiptCode = generateReceiptCode("WA");
        const { data: insertedTicketRow, error: ticketErr } = await supabase
          .from("visitors_tickets")
          .insert({
            receipt_code: receiptCode,
            adult_count: input.adultCount,
            child_count: input.childCount,
            motor_count: input.motorCount,
            motor_passenger_count: input.motorPassengerCount ?? 0,
            car_count: input.carCount,
            car_passenger_count: input.carPassengerCount ?? 0,
            car_total_price: input.carTotalPrice ?? 0,
            items_summary: input.itemsSummary,
            adult_unit_price: input.isWeekend ? t.adultWeekend : t.adultWeekday,
            child_unit_price: input.isWeekend ? t.childWeekend : t.childWeekday,
            motor_unit_price: input.isWeekend ? t.motorWeekend : t.motorWeekday,
            car_unit_price: resolvedCarUnitPrice,
            origin_city: input.originCity || null,
            payment_method: input.paymentMethod,
            bank_name: input.bankName || null,
            transfer_proof_url: input.transferProofUrl || null,
            total_amount: input.totalAmount,
            cash_received: input.cashReceived,
            change_amount: input.changeAmount,
            is_weekend: input.isWeekend,
            cashier_id: dbUserId,
            cashier_name: cashierName,
            created_at: nowIso,
          })
          .select("*")
          .single();

        if (ticketErr || !insertedTicketRow) {
          return {
            ok: false,
            error: reportDbError(
              "menyimpan transaksi ke visitors_tickets",
              ticketErr || new Error("Data tidak dikembalikan Supabase")
            ),
          };
        }

        // Insert catatan kas masuk ke tabel transactions
        const trxCode = `TRX-${receiptCode.replace("#", "")}-${Math.floor(10 + Math.random() * 89)}`;
        const trxDescription = `${receiptCode} · ${input.itemsSummary}${input.originCity ? ` (${input.originCity})` : ""}`;

        const { data: insertedTrxRow, error: trxErr } = await supabase
          .from("transactions")
          .insert({
            transaction_code: trxCode,
            type: "income",
            category: "Penitipan",
            description: trxDescription,
            payment_method: input.paymentMethod,
            amount: input.totalAmount,
            reference_type: "visitors_tickets",
            reference_id: insertedTicketRow.id,
            staff_id: dbUserId,
            staff_name: cashierName,
            occurred_at: nowIso,
          })
          .select("*")
          .single();

        if (trxErr || !insertedTrxRow) {
          // Rollback tiket jika kas gagal dicatat
          await supabase
            .from("visitors_tickets")
            .delete()
            .eq("id", insertedTicketRow.id);
          return {
            ok: false,
            error: reportDbError(
              "menyimpan pemasukan loket ke tabel transactions",
              trxErr || new Error("Data transaksi kas tidak dikembalikan")
            ),
          };
        }

        const mappedOrder = mapTicketRow(
          insertedTicketRow as Record<string, unknown>
        );
        const mappedTrx = mapTransactionRow(
          insertedTrxRow as Record<string, unknown>
        );

        setState((prev) => ({
          ...prev,
          tickets: [mappedOrder, ...prev.tickets],
          transactions: [mappedTrx, ...prev.transactions],
        }));

        setDbError(null);
        return { ok: true, order: mappedOrder };
      } catch (err) {
        return {
          ok: false,
          error: reportDbError("menyimpan transaksi loket", err),
        };
      }
    },
    [
      currentUser?.fullName,
      dbUserId,
      ensureSupabaseReady,
      reportDbError,
      state.settings.tariffs,
      state.tickets,
    ]
  );

  // === 2. FASILITAS MCK & CAS HP (INSERT / DELETE langsung di transactions) ===
  const recordFacilityUsage = useCallback(
    async (
      type: FacilityType
    ): Promise<{ ok: boolean; usage?: FacilityUsageRecord; error?: string }> => {
      const ready = ensureSupabaseReady("mencatat fasilitas MCK / Cas HP");
      if (!ready.ok) return ready;

      const t = state.settings.tariffs;
      const meta: Record<
        FacilityType,
        {
          label: string;
          price: number;
          code: string;
          category: CashTransaction["category"];
        }
      > = {
        kencing: {
          label: "Buang Air Kecil",
          price: t.toiletSmallPrice,
          code: "BAK",
          category: "Fasilitas MCK",
        },
        bab: {
          label: "Buang Air Besar",
          price: t.toiletLargePrice,
          code: "BAB",
          category: "Fasilitas MCK",
        },
        mandi: {
          label: "Mandi / Bilas",
          price: t.showerPrice,
          code: "MND",
          category: "Fasilitas MCK",
        },
        cashp: {
          label: "Cas HP",
          price: t.phoneChargePrice,
          code: "CHP",
          category: "Cas HP",
        },
      };

      const picked = meta[type];
      const nowIso = new Date().toISOString();
      const staffName = currentUser?.fullName || "Kasir Loket";
      const trxCode = `FAS-${picked.code}-${Date.now().toString(36).slice(-4).toUpperCase()}${Math.floor(10 + Math.random() * 89)}`;

      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from("transactions")
          .insert({
            transaction_code: trxCode,
            type: "income",
            category: picked.category,
            description: `1x ${picked.label} (Klik Cepat)`,
            payment_method: "cash",
            amount: picked.price,
            reference_type: `facility_${type}`,
            staff_id: dbUserId,
            staff_name: staffName,
            occurred_at: nowIso,
          })
          .select("*")
          .single();

        if (error || !data) {
          return {
            ok: false,
            error: reportDbError(
              `mencatat ${picked.label}`,
              error || new Error("Data tidak dikembalikan Supabase")
            ),
          };
        }

        const mappedTrx = mapTransactionRow(data as Record<string, unknown>);
        setState((prev) => ({
          ...prev,
          transactions: [mappedTrx, ...prev.transactions],
        }));

        const usage: FacilityUsageRecord = {
          id: mappedTrx.id,
          transactionId: mappedTrx.id,
          type,
          label: picked.label,
          unitPrice: mappedTrx.amount,
          staffName: mappedTrx.staffName,
          createdAt: mappedTrx.occurredAt,
        };

        setDbError(null);
        return { ok: true, usage };
      } catch (err) {
        return {
          ok: false,
          error: reportDbError(`mencatat ${picked.label}`, err),
        };
      }
    },
    [
      currentUser?.fullName,
      dbUserId,
      ensureSupabaseReady,
      reportDbError,
      state.settings.tariffs,
    ]
  );

  const facilityUsages = useMemo(
    () => deriveFacilityUsages(state.transactions),
    [state.transactions]
  );

  const undoLastFacilityUsage = useCallback(
    async (type: FacilityType): Promise<ActionResult> => {
      const ready = ensureSupabaseReady("membatalkan catatan fasilitas");
      if (!ready.ok) return ready;

      const todayKey = new Date().toISOString().slice(0, 10);
      const target = facilityUsages.find(
        (u) => u.type === type && u.createdAt.slice(0, 10) === todayKey
      );
      if (!target) {
        return { ok: false, error: "Tidak ada catatan hari ini untuk dibatalkan." };
      }

      try {
        const supabase = createClient();
        const { error } = await supabase
          .from("transactions")
          .delete()
          .eq("id", target.transactionId);

        if (error) {
          return {
            ok: false,
            error: reportDbError("membatalkan catatan fasilitas", error),
          };
        }

        setState((prev) => ({
          ...prev,
          transactions: prev.transactions.filter(
            (trx) => trx.id !== target.transactionId
          ),
        }));
        setDbError(null);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: reportDbError("membatalkan catatan fasilitas", err),
        };
      }
    },
    [ensureSupabaseReady, facilityUsages, reportDbError]
  );

  // === 3. CRUD KATALOG ALAT SEWA (Khusus Admin — tabel services) ===
  const addService = useCallback(
    async (input: ServiceFormInput): Promise<ActionResult> => {
      if (currentUser?.role !== "admin") {
        return {
          ok: false,
          error: "Hanya Admin yang dapat menambahkan katalog alat sewa.",
        };
      }
      const ready = ensureSupabaseReady("menambahkan alat sewa");
      if (!ready.ok) return ready;

      const code = generateServiceCode(input.name, state.services.length);
      const totalStock = Math.max(1, input.totalStock);
      const description =
        input.description.trim() ||
        `${input.unitLabel} · Durasi standar ${input.defaultDurationHours} jam`;

      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from("services")
          .insert({
            code,
            name: input.name.trim(),
            category: input.category,
            description,
            unit_label: input.unitLabel.trim(),
            default_duration_hours: Math.max(1, input.defaultDurationHours),
            price: Math.max(0, input.price),
            late_fee_per_hour: Math.max(0, input.lateFeePerHour),
            total_stock: totalStock,
            available_stock: totalStock,
            is_active: input.isActive,
          })
          .select("*")
          .single();

        if (error || !data) {
          return {
            ok: false,
            error: reportDbError(
              "menyimpan alat sewa baru",
              error || new Error("Data tidak dikembalikan Supabase")
            ),
          };
        }

        const mapped = mapServiceRow(data as Record<string, unknown>);
        setState((prev) => ({
          ...prev,
          services: [mapped, ...prev.services],
        }));
        setDbError(null);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: reportDbError("menyimpan alat sewa baru", err),
        };
      }
    },
    [
      currentUser?.role,
      ensureSupabaseReady,
      reportDbError,
      state.services.length,
    ]
  );

  const updateService = useCallback(
    async (
      serviceId: string,
      input: ServiceFormInput
    ): Promise<ActionResult> => {
      if (currentUser?.role !== "admin") {
        return {
          ok: false,
          error: "Hanya Admin yang dapat mengubah harga atau stok alat sewa.",
        };
      }
      const ready = ensureSupabaseReady("memperbarui alat sewa");
      if (!ready.ok) return ready;

      const existing = state.services.find((s) => s.id === serviceId);
      if (!existing) {
        return { ok: false, error: "Data alat tidak ditemukan." };
      }

      const activeRentedCount = state.rentals.filter(
        (r) =>
          r.serviceId === serviceId &&
          (r.status === "active" || r.status === "overdue")
      ).length;

      const minAllowedStock = Math.max(
        activeRentedCount,
        existing.totalStock - existing.availableStock
      );

      if (input.totalStock < minAllowedStock) {
        return {
          ok: false,
          error: `Stok total tidak boleh kurang dari jumlah unit yang sedang disewa (${minAllowedStock} unit).`,
        };
      }

      const nextAvailableStock = Math.max(
        0,
        input.totalStock - minAllowedStock
      );

      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from("services")
          .update({
            name: input.name.trim(),
            category: input.category,
            description: input.description.trim() || existing.description,
            unit_label: input.unitLabel.trim(),
            default_duration_hours: Math.max(1, input.defaultDurationHours),
            price: Math.max(0, input.price),
            late_fee_per_hour: Math.max(0, input.lateFeePerHour),
            total_stock: input.totalStock,
            available_stock: nextAvailableStock,
            is_active: input.isActive,
            updated_at: new Date().toISOString(),
          })
          .eq("id", serviceId)
          .select("*")
          .single();

        if (error || !data) {
          return {
            ok: false,
            error: reportDbError(
              "memperbarui alat sewa",
              error || new Error("Data tidak dikembalikan Supabase")
            ),
          };
        }

        const updated = mapServiceRow(data as Record<string, unknown>);
        setState((prev) => ({
          ...prev,
          services: prev.services.map((s) => (s.id === serviceId ? updated : s)),
        }));
        setDbError(null);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: reportDbError("memperbarui alat sewa", err),
        };
      }
    },
    [
      currentUser?.role,
      ensureSupabaseReady,
      reportDbError,
      state.rentals,
      state.services,
    ]
  );

  const deleteService = useCallback(
    async (serviceId: string): Promise<ActionResult> => {
      if (currentUser?.role !== "admin") {
        return {
          ok: false,
          error: "Hanya Admin yang dapat menghapus alat sewa.",
        };
      }
      const ready = ensureSupabaseReady("menghapus alat sewa");
      if (!ready.ok) return ready;

      const existing = state.services.find((s) => s.id === serviceId);
      if (!existing) {
        return { ok: false, error: "Data alat tidak ditemukan." };
      }

      const activeRentalsForService = state.rentals.filter(
        (r) =>
          r.serviceId === serviceId &&
          (r.status === "active" || r.status === "overdue")
      );

      if (activeRentalsForService.length > 0) {
        return {
          ok: false,
          error: `Alat "${existing.name}" masih sedang disewa (${activeRentalsForService.length} unit). Pastikan semua unit sudah dikembalikan sebelum menghapus.`,
        };
      }

      try {
        const supabase = createClient();
        const { error } = await supabase
          .from("services")
          .delete()
          .eq("id", serviceId);

        if (error) {
          return {
            ok: false,
            error: reportDbError("menghapus alat sewa", error),
          };
        }

        setState((prev) => ({
          ...prev,
          services: prev.services.filter((s) => s.id !== serviceId),
        }));
        setDbError(null);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: reportDbError("menghapus alat sewa", err),
        };
      }
    },
    [
      currentUser?.role,
      ensureSupabaseReady,
      reportDbError,
      state.rentals,
      state.services,
    ]
  );

  // === 4. PENYEWAAN & PENGEMBALIAN ALAT (rentals + services + transactions) ===
  const createBulkRental = useCallback(
    async (
      input: NewBulkRentalInput
    ): Promise<{
      ok: boolean;
      records: RentalRecord[];
      bookingCode?: string;
      error?: string;
    }> => {
      const ready = ensureSupabaseReady("mencatat penyewaan alat");
      if (!ready.ok) return { ok: false, records: [], error: ready.error };

      if (!input.items.length) {
        return {
          ok: false,
          records: [],
          error: "Pilih minimal 1 alat untuk disewa.",
        };
      }

      for (const item of input.items) {
        const svc = state.services.find((s) => s.id === item.serviceId);
        if (!svc || !svc.isActive) {
          return {
            ok: false,
            records: [],
            error: "Alat tidak tersedia atau sedang dinonaktifkan.",
          };
        }
        if (item.quantity <= 0 || item.quantity > svc.availableStock) {
          return {
            ok: false,
            records: [],
            error: `Stok "${svc.name}" tidak mencukupi (tersedia ${svc.availableStock} unit).`,
          };
        }
      }

      const start = new Date();
      const startIso = start.toISOString();
      const bookingCode = `SW-${Date.now().toString(36).slice(-4).toUpperCase()}${Math.floor(10 + Math.random() * 89)}`;
      const officerName = currentUser?.fullName || "Kasir Loket";

      const rentalRowsToInsert: Array<Record<string, unknown>> = [];
      const stockReductionMap: Record<string, number> = {};
      const summaryParts: string[] = [];
      let grandTotalFee = 0;

      for (const item of input.items) {
        const svc = state.services.find((s) => s.id === item.serviceId)!;
        const totalHours = svc.defaultDurationHours * item.durationValue;
        const due = new Date(start.getTime() + totalHours * 60 * 60 * 1000);
        const unitFee = svc.price * item.durationValue;
        const usedSoFar = svc.totalStock - svc.availableStock;

        stockReductionMap[svc.id] =
          (stockReductionMap[svc.id] || 0) + item.quantity;
        grandTotalFee += unitFee * item.quantity;
        summaryParts.push(`${item.quantity}x ${svc.name}`);

        for (let i = 0; i < item.quantity; i++) {
          const unitNo = usedSoFar + i + 1;
          const isSingleTotal =
            input.items.length === 1 && item.quantity === 1;
          rentalRowsToInsert.push({
            rental_code: isSingleTotal
              ? bookingCode
              : `${bookingCode}-${rentalRowsToInsert.length + 1}`,
            service_id: svc.id,
            unit_code: `Unit #${String(unitNo).padStart(2, "0")}`,
            customer_name: input.customerName.trim(),
            customer_phone: input.customerPhone.trim(),
            duration_value: item.durationValue,
            duration_unit: svc.unitLabel.replace(/^per\s+/i, ""),
            start_time: startIso,
            due_time: due.toISOString(),
            rental_fee: unitFee,
            late_fee: 0,
            extra_fee: 0,
            total_paid: unitFee,
            payment_method: input.paymentMethod,
            ktp_photo_url: input.ktpPhotoUrl || null,
            ktp_returned: false,
            status: "active",
            officer_id: dbUserId,
            officer_name: officerName,
            notes: input.notes || null,
          });
        }
      }

      try {
        const supabase = createClient();

        // 1. Insert ke tabel rentals
        const { data: insertedRentals, error: rentalErr } = await supabase
          .from("rentals")
          .insert(rentalRowsToInsert)
          .select("*, services(name, category, late_fee_per_hour)");

        if (rentalErr || !insertedRentals) {
          return {
            ok: false,
            records: [],
            error: reportDbError(
              "menyimpan penyewaan ke tabel rentals",
              rentalErr || new Error("Data sewa tidak dikembalikan Supabase")
            ),
          };
        }

        // 2. Kurangi stok tersedia di tabel services
        for (const [serviceId, qty] of Object.entries(stockReductionMap)) {
          const svc = state.services.find((s) => s.id === serviceId);
          if (!svc) continue;
          const nextStock = Math.max(0, svc.availableStock - qty);
          const { error: stockErr } = await supabase
            .from("services")
            .update({
              available_stock: nextStock,
              updated_at: startIso,
            })
            .eq("id", serviceId);
          if (stockErr) {
            return {
              ok: false,
              records: [],
              error: reportDbError("memperbarui stok alat di Supabase", stockErr),
            };
          }
        }

        // 3. Insert pemasukan sewa ke tabel transactions
        const { data: insertedTrx, error: trxErr } = await supabase
          .from("transactions")
          .insert({
            transaction_code: `TRX-${bookingCode}`,
            type: "income",
            category: "Sewa Alat",
            description: `${bookingCode} · ${summaryParts.join(", ")} (${input.customerName.trim()})`,
            payment_method: input.paymentMethod,
            amount: grandTotalFee,
            reference_type: "rentals",
            reference_id: insertedRentals[0]?.id || null,
            staff_id: dbUserId,
            staff_name: officerName,
            occurred_at: startIso,
          })
          .select("*")
          .single();

        if (trxErr || !insertedTrx) {
          return {
            ok: false,
            records: [],
            error: reportDbError(
              "mencatat pemasukan sewa ke tabel transactions",
              trxErr || new Error("Data kas sewa tidak dikembalikan")
            ),
          };
        }

        const mappedRecords = insertedRentals.map((r) =>
          mapRentalRow(r as Record<string, unknown>, state.services)
        );
        const mappedTrx = mapTransactionRow(
          insertedTrx as Record<string, unknown>
        );

        setState((prev) => ({
          ...prev,
          services: prev.services.map((s) =>
            stockReductionMap[s.id]
              ? {
                  ...s,
                  availableStock: Math.max(
                    0,
                    s.availableStock - stockReductionMap[s.id]
                  ),
                }
              : s
          ),
          rentals: [...mappedRecords, ...prev.rentals],
          transactions: [mappedTrx, ...prev.transactions],
        }));

        setDbError(null);
        return { ok: true, records: mappedRecords, bookingCode };
      } catch (err) {
        return {
          ok: false,
          records: [],
          error: reportDbError("mencatat penyewaan alat", err),
        };
      }
    },
    [
      currentUser?.fullName,
      dbUserId,
      ensureSupabaseReady,
      reportDbError,
      state.services,
    ]
  );

  const createRental = useCallback(
    async (input: NewRentalInput): Promise<RentalRecord | null> => {
      const res = await createBulkRental({
        items: [
          {
            serviceId: input.serviceId,
            quantity: 1,
            durationValue: input.durationValue,
          },
        ],
        customerName: input.customerName,
        customerPhone: input.customerPhone,
        paymentMethod: input.paymentMethod,
        ktpPhotoUrl: input.ktpPhotoUrl,
        notes: input.notes,
      });
      return res.ok ? res.records[0] || null : null;
    },
    [createBulkRental]
  );

  const returnRental = useCallback(
    async (input: ReturnRentalInput): Promise<ActionResult> => {
      const ready = ensureSupabaseReady("memproses pengembalian alat");
      if (!ready.ok) return ready;

      const target = state.rentals.find((r) => r.id === input.rentalId);
      if (!target) {
        return { ok: false, error: "Data penyewaan tidak ditemukan." };
      }

      const totalPenalty = input.lateFee + input.extraFee;
      const nowIso = new Date().toISOString();
      const officerName = currentUser?.fullName || "Kasir Loket";

      try {
        const supabase = createClient();

        // 1. Update status pengembalian di tabel rentals
        const { data: updatedRentalRow, error: updRentalErr } = await supabase
          .from("rentals")
          .update({
            status: "returned",
            returned_at: nowIso,
            late_fee: input.lateFee,
            extra_fee: input.extraFee,
            total_paid: target.rentalFee + totalPenalty,
            condition_on_return: input.condition,
            ktp_returned: input.ktpReturned,
          })
          .eq("id", input.rentalId)
          .select("*, services(name, category, late_fee_per_hour)")
          .single();

        if (updRentalErr || !updatedRentalRow) {
          return {
            ok: false,
            error: reportDbError(
              "memperbarui pengembalian di tabel rentals",
              updRentalErr || new Error("Data tidak dikembalikan Supabase")
            ),
          };
        }

        // 2. Kembalikan stok di tabel services jika alat tidak hilang
        const targetService = state.services.find(
          (s) => s.id === target.serviceId
        );
        if (targetService && input.condition !== "hilang") {
          const nextStock = Math.min(
            targetService.totalStock,
            targetService.availableStock + 1
          );
          const { error: stockErr } = await supabase
            .from("services")
            .update({
              available_stock: nextStock,
              updated_at: nowIso,
            })
            .eq("id", target.serviceId);

          if (stockErr) {
            return {
              ok: false,
              error: reportDbError("mengembalikan stok alat di Supabase", stockErr),
            };
          }
        }

        // 3. Catat denda ke tabel transactions jika ada denda/biaya tambahan
        let insertedFineTrx: CashTransaction | null = null;
        if (totalPenalty > 0) {
          const fineCode = `DND-${target.rentalCode}-${Math.floor(10 + Math.random() * 89)}`;
          const { data: trxRow, error: trxErr } = await supabase
            .from("transactions")
            .insert({
              transaction_code: fineCode,
              type: "income",
              category: "Denda Sewa",
              description: `Denda/Tambahan ${target.serviceName} (${target.customerName})`,
              payment_method: "cash",
              amount: totalPenalty,
              reference_type: "rentals",
              reference_id: target.id,
              staff_id: dbUserId,
              staff_name: officerName,
              occurred_at: nowIso,
            })
            .select("*")
            .single();

          if (trxErr || !trxRow) {
            return {
              ok: false,
              error: reportDbError(
                "mencatat denda sewa ke tabel transactions",
                trxErr || new Error("Data denda tidak dikembalikan")
              ),
            };
          }
          insertedFineTrx = mapTransactionRow(trxRow as Record<string, unknown>);
        }

        const mappedRental = mapRentalRow(
          updatedRentalRow as Record<string, unknown>,
          state.services
        );

        setState((prev) => ({
          ...prev,
          services: prev.services.map((s) =>
            s.id === target.serviceId
              ? {
                  ...s,
                  availableStock: Math.min(
                    s.totalStock,
                    s.availableStock + (input.condition === "hilang" ? 0 : 1)
                  ),
                }
              : s
          ),
          rentals: prev.rentals.map((r) =>
            r.id === input.rentalId ? mappedRental : r
          ),
          transactions: insertedFineTrx
            ? [insertedFineTrx, ...prev.transactions]
            : prev.transactions,
        }));

        setDbError(null);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: reportDbError("memproses pengembalian alat", err),
        };
      }
    },
    [
      currentUser?.fullName,
      dbUserId,
      ensureSupabaseReady,
      reportDbError,
      state.rentals,
      state.services,
    ]
  );

  // === 5. KEUANGAN / PENGELUARAN (tabel transactions) ===
  const addExpense = useCallback(
    async (input: NewExpenseInput): Promise<ActionResult> => {
      if (currentUser?.role !== "admin") {
        return { ok: false, error: "Hanya Admin yang dapat mencatat pengeluaran." };
      }
      const ready = ensureSupabaseReady("mencatat pengeluaran kas");
      if (!ready.ok) return ready;

      const nowIso = new Date().toISOString();
      const trxCode = `OUT-${Date.now().toString(36).slice(-4).toUpperCase()}${Math.floor(10 + Math.random() * 89)}`;
      const staffName = currentUser.fullName || "Admin Wedi Awu";

      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from("transactions")
          .insert({
            transaction_code: trxCode,
            type: "expense",
            category: input.category,
            description: input.description,
            payment_method: input.paymentMethod,
            amount: input.amount,
            receipt_photo_url: input.receiptPhotoUrl || null,
            staff_id: dbUserId,
            staff_name: staffName,
            occurred_at: nowIso,
          })
          .select("*")
          .single();

        if (error || !data) {
          return {
            ok: false,
            error: reportDbError(
              "menyimpan pengeluaran ke tabel transactions",
              error || new Error("Data pengeluaran tidak dikembalikan")
            ),
          };
        }

        const mapped = mapTransactionRow(data as Record<string, unknown>);
        setState((prev) => ({
          ...prev,
          transactions: [mapped, ...prev.transactions],
        }));
        setDbError(null);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: reportDbError("menyimpan pengeluaran kas", err),
        };
      }
    },
    [
      currentUser?.fullName,
      currentUser?.role,
      dbUserId,
      ensureSupabaseReady,
      reportDbError,
    ]
  );

  // === 6. KARYAWAN & BAYARAN HARIAN (employees_payroll + daily_wage_payments + transactions) ===
  const addEmployee = useCallback(
    async (
      emp: Omit<
        EmployeePayroll,
        "id" | "isActive" | "attendanceToday" | "paymentStatus"
      >
    ): Promise<ActionResult> => {
      if (currentUser?.role !== "admin") {
        return { ok: false, error: "Hanya Admin yang dapat menambahkan karyawan." };
      }
      const ready = ensureSupabaseReady("menambahkan data karyawan");
      if (!ready.ok) return ready;

      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from("employees_payroll")
          .insert({
            employee_name: emp.employeeName,
            position: emp.position,
            phone: emp.phone,
            wage_scheme: emp.wageScheme || "custom_daily",
            base_salary: emp.baseSalary,
            daily_rate: emp.dailyRate,
            days_worked: emp.daysWorked,
            attendance_today: "hadir",
            bonus: emp.bonus,
            deduction: emp.deduction,
            period_month: emp.periodMonth,
            payment_status: "unpaid",
            is_active: true,
          })
          .select("*")
          .single();

        if (error || !data) {
          return {
            ok: false,
            error: reportDbError(
              "menyimpan karyawan ke employees_payroll",
              error || new Error("Data karyawan tidak dikembalikan")
            ),
          };
        }

        const mapped = mapEmployeeRow(data as Record<string, unknown>);
        setState((prev) => ({
          ...prev,
          employees: [mapped, ...prev.employees],
        }));
        setDbError(null);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: reportDbError("menyimpan data karyawan", err),
        };
      }
    },
    [currentUser?.role, ensureSupabaseReady, reportDbError]
  );

  const deleteEmployee = useCallback(
    async (employeeId: string): Promise<ActionResult> => {
      if (currentUser?.role !== "admin") {
        return { ok: false, error: "Hanya Admin yang dapat menghapus karyawan." };
      }
      const ready = ensureSupabaseReady("menghapus data karyawan");
      if (!ready.ok) return ready;

      try {
        const supabase = createClient();
        const { error } = await supabase
          .from("employees_payroll")
          .delete()
          .eq("id", employeeId);

        if (error) {
          return {
            ok: false,
            error: reportDbError("menghapus data karyawan", error),
          };
        }

        setState((prev) => ({
          ...prev,
          employees: prev.employees.filter((e) => e.id !== employeeId),
        }));
        setDbError(null);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: reportDbError("menghapus data karyawan", err),
        };
      }
    },
    [currentUser?.role, ensureSupabaseReady, reportDbError]
  );

  const updateAttendance = useCallback(
    async (
      employeeId: string,
      status: AttendanceStatus
    ): Promise<ActionResult> => {
      if (currentUser?.role !== "admin") {
        return { ok: false, error: "Hanya Admin yang dapat mengubah kehadiran." };
      }
      const ready = ensureSupabaseReady("memperbarui kehadiran karyawan");
      if (!ready.ok) return ready;

      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from("employees_payroll")
          .update({
            attendance_today: status,
            updated_at: new Date().toISOString(),
          })
          .eq("id", employeeId)
          .select("*")
          .single();

        if (error || !data) {
          return {
            ok: false,
            error: reportDbError(
              "memperbarui kehadiran karyawan",
              error || new Error("Data tidak dikembalikan")
            ),
          };
        }

        const mapped = mapEmployeeRow(data as Record<string, unknown>);
        setState((prev) => ({
          ...prev,
          employees: prev.employees.map((e) =>
            e.id === employeeId ? mapped : e
          ),
        }));
        setDbError(null);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: reportDbError("memperbarui kehadiran karyawan", err),
        };
      }
    },
    [currentUser?.role, ensureSupabaseReady, reportDbError]
  );

  const updateEmployeePayroll = useCallback(
    async (
      employeeId: string,
      updates: Partial<
        Pick<
          EmployeePayroll,
          "bonus" | "deduction" | "daysWorked" | "paymentStatus"
        >
      >
    ): Promise<ActionResult> => {
      if (currentUser?.role !== "admin") {
        return { ok: false, error: "Hanya Admin yang dapat mengubah penggajian." };
      }
      const ready = ensureSupabaseReady("memperbarui penggajian karyawan");
      if (!ready.ok) return ready;

      const patch: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
      };
      if (updates.bonus !== undefined) patch.bonus = updates.bonus;
      if (updates.deduction !== undefined) patch.deduction = updates.deduction;
      if (updates.daysWorked !== undefined) patch.days_worked = updates.daysWorked;
      if (updates.paymentStatus !== undefined) {
        patch.payment_status = updates.paymentStatus;
        patch.paid_at =
          updates.paymentStatus === "paid" ? new Date().toISOString() : null;
      }

      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from("employees_payroll")
          .update(patch)
          .eq("id", employeeId)
          .select("*")
          .single();

        if (error || !data) {
          return {
            ok: false,
            error: reportDbError(
              "memperbarui penggajian karyawan",
              error || new Error("Data tidak dikembalikan")
            ),
          };
        }

        const mapped = mapEmployeeRow(data as Record<string, unknown>);
        setState((prev) => ({
          ...prev,
          employees: prev.employees.map((e) =>
            e.id === employeeId ? mapped : e
          ),
        }));
        setDbError(null);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: reportDbError("memperbarui penggajian karyawan", err),
        };
      }
    },
    [currentUser?.role, ensureSupabaseReady, reportDbError]
  );

  const saveDailyWagePayment = useCallback(
    async (input: {
      date: string;
      employeeId: string;
      amount: number;
      dailyRevenueSnapshot: number;
      status: "paid" | "unpaid";
      notes?: string;
    }): Promise<ActionResult> => {
      if (currentUser?.role !== "admin") {
        return { ok: false, error: "Hanya Admin yang dapat menetapkan bayaran karyawan." };
      }
      const ready = ensureSupabaseReady("menyimpan bayaran harian karyawan");
      if (!ready.ok) return ready;

      const emp = state.employees.find((e) => e.id === input.employeeId);
      if (!emp) {
        return { ok: false, error: "Data karyawan tidak ditemukan." };
      }

      const safeAmount = Math.max(0, Math.round(input.amount));
      const nowIso = new Date().toISOString();
      const staffName = currentUser.fullName || "Admin Wedi Awu";
      const existing = state.dailyWagePayments.find(
        (p) => p.date === input.date && p.employeeId === input.employeeId
      );

      try {
        const supabase = createClient();
        let removedOldTrxId: string | undefined;
        let newInsertedTrx: CashTransaction | null = null;

        // 1. Jika sebelumnya sudah tercatat di kas, hapus transaksi kas lamanya
        if (existing?.transactionId) {
          const { error: delOldTrxErr } = await supabase
            .from("transactions")
            .delete()
            .eq("id", existing.transactionId);
          if (delOldTrxErr) {
            return {
              ok: false,
              error: reportDbError(
                "menghapus transaksi kas gaji sebelumnya",
                delOldTrxErr
              ),
            };
          }
          removedOldTrxId = existing.transactionId;
        }

        // 2. Jika Lunas & nominal > 0, catat pengeluaran kas Gaji Karyawan di transactions
        if (input.status === "paid" && safeAmount > 0) {
          const trxCode = `GJ-${input.date.replace(/-/g, "").slice(2)}-${Date.now().toString(36).slice(-3).toUpperCase()}${Math.floor(10 + Math.random() * 89)}`;
          const trxDescription = `Bayaran harian ${emp.employeeName} (${input.date})${input.notes?.trim() ? ` · ${input.notes.trim()}` : ""}`;

          const { data: trxRow, error: trxErr } = await supabase
            .from("transactions")
            .insert({
              transaction_code: trxCode,
              type: "expense",
              category: "Gaji Karyawan",
              description: trxDescription,
              payment_method: "cash",
              amount: safeAmount,
              reference_type: "daily_wage_payments",
              staff_id: dbUserId,
              staff_name: staffName,
              occurred_at: nowIso,
            })
            .select("*")
            .single();

          if (trxErr || !trxRow) {
            return {
              ok: false,
              error: reportDbError(
                "mencatat pengeluaran gaji ke tabel transactions",
                trxErr || new Error("Data transaksi gaji tidak dikembalikan")
              ),
            };
          }

          newInsertedTrx = mapTransactionRow(trxRow as Record<string, unknown>);
        }

        // 3. Upsert catatan bayaran ke daily_wage_payments
        const { data: wageRow, error: wageErr } = await supabase
          .from("daily_wage_payments")
          .upsert(
            {
              work_date: input.date,
              employee_id: emp.id,
              employee_name: emp.employeeName,
              position: emp.position,
              daily_revenue_snapshot: input.dailyRevenueSnapshot,
              amount: safeAmount,
              status: input.status,
              notes: input.notes?.trim() || null,
              paid_at: input.status === "paid" ? nowIso : null,
              transaction_id: newInsertedTrx ? newInsertedTrx.id : null,
              updated_at: nowIso,
            },
            { onConflict: "work_date,employee_id" }
          )
          .select("*")
          .single();

        if (wageErr || !wageRow) {
          // Rollback transaksi kas jika upsert gagal
          if (newInsertedTrx) {
            await supabase
              .from("transactions")
              .delete()
              .eq("id", newInsertedTrx.id);
          }
          return {
            ok: false,
            error: reportDbError(
              "menyimpan bayaran ke tabel daily_wage_payments",
              wageErr || new Error("Data bayaran tidak dikembalikan")
            ),
          };
        }

        const mappedWage = mapDailyWageRow(wageRow as Record<string, unknown>);

        setState((prev) => {
          let nextTrx = prev.transactions;
          if (removedOldTrxId) {
            nextTrx = nextTrx.filter((t) => t.id !== removedOldTrxId);
          }
          if (newInsertedTrx) {
            nextTrx = [newInsertedTrx, ...nextTrx];
          }
          const existsInState = prev.dailyWagePayments.some(
            (p) => p.id === mappedWage.id
          );
          const nextWages = existsInState
            ? prev.dailyWagePayments.map((p) =>
                p.id === mappedWage.id ? mappedWage : p
              )
            : [mappedWage, ...prev.dailyWagePayments];

          return {
            ...prev,
            dailyWagePayments: nextWages,
            transactions: nextTrx,
          };
        });

        setDbError(null);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: reportDbError("menyimpan bayaran harian karyawan", err),
        };
      }
    },
    [
      currentUser?.fullName,
      currentUser?.role,
      dbUserId,
      ensureSupabaseReady,
      reportDbError,
      state.dailyWagePayments,
      state.employees,
    ]
  );

  const deleteDailyWagePayment = useCallback(
    async (paymentId: string): Promise<ActionResult> => {
      if (currentUser?.role !== "admin") {
        return { ok: false, error: "Hanya Admin yang dapat menghapus catatan bayaran." };
      }
      const ready = ensureSupabaseReady("menghapus catatan bayaran karyawan");
      if (!ready.ok) return ready;

      const target = state.dailyWagePayments.find((p) => p.id === paymentId);

      try {
        const supabase = createClient();
        const { error: delWageErr } = await supabase
          .from("daily_wage_payments")
          .delete()
          .eq("id", paymentId);

        if (delWageErr) {
          return {
            ok: false,
            error: reportDbError("menghapus catatan bayaran harian", delWageErr),
          };
        }

        if (target?.transactionId) {
          const { error: delTrxErr } = await supabase
            .from("transactions")
            .delete()
            .eq("id", target.transactionId);
          if (delTrxErr) {
            return {
              ok: false,
              error: reportDbError("menghapus transaksi kas gaji terkait", delTrxErr),
            };
          }
        }

        setState((prev) => ({
          ...prev,
          dailyWagePayments: prev.dailyWagePayments.filter(
            (p) => p.id !== paymentId
          ),
          transactions: target?.transactionId
            ? prev.transactions.filter((t) => t.id !== target.transactionId)
            : prev.transactions,
        }));
        setDbError(null);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: reportDbError("menghapus catatan bayaran harian", err),
        };
      }
    },
    [
      currentUser?.role,
      ensureSupabaseReady,
      reportDbError,
      state.dailyWagePayments,
    ]
  );

  // === 7. PEMASUKAN DESA (village_revenues + transactions) ===
  const addVillageDeposit = useCallback(
    async (input: NewDepositInput): Promise<ActionResult> => {
      if (currentUser?.role !== "admin") {
        return { ok: false, error: "Hanya Admin yang dapat mencatat setoran desa." };
      }
      const ready = ensureSupabaseReady("menyimpan setoran desa");
      if (!ready.ok) return ready;

      const todayIso = new Date().toISOString().slice(0, 10);
      const depositDateIso = toIsoDateOnly(input.depositDate);
      const periodStartIso = `${depositDateIso.slice(0, 7)}-01`;
      const villagePct = Math.max(1, state.settings.villageSharePct);
      const managerPct = state.settings.managerSharePct;
      const netRevenue = Math.round((input.amount / villagePct) * 100);
      const managerAmount = Math.max(0, netRevenue - input.amount);
      const staffName = currentUser.fullName || "Admin Wedi Awu";
      const nowIso = new Date().toISOString();

      try {
        const supabase = createClient();
        const { data: depositRow, error: depErr } = await supabase
          .from("village_revenues")
          .insert({
            period_label: input.periodLabel,
            period_start: periodStartIso,
            period_end: todayIso,
            net_revenue: netRevenue,
            manager_share_pct: managerPct,
            village_share_pct: villagePct,
            manager_amount: managerAmount,
            village_amount: input.amount,
            deposit_date: input.status === "paid" ? depositDateIso : null,
            recipient_name: input.recipientName,
            recipient_role: input.recipientRole || "Bendahara Desa",
            receipt_photo_url: input.receiptPhotoUrl || null,
            status: input.status,
            recorded_by: dbUserId,
            notes: input.notes || null,
          })
          .select("*")
          .single();

        if (depErr || !depositRow) {
          return {
            ok: false,
            error: reportDbError(
              "menyimpan setoran ke tabel village_revenues",
              depErr || new Error("Data setoran tidak dikembalikan")
            ),
          };
        }

        let insertedTrx: CashTransaction | null = null;
        if (input.status === "paid") {
          const trxCode = `DSA-${Date.now().toString(36).slice(-4).toUpperCase()}${Math.floor(10 + Math.random() * 89)}`;
          const { data: trxRow, error: trxErr } = await supabase
            .from("transactions")
            .insert({
              transaction_code: trxCode,
              type: "expense",
              category: "Setoran Desa",
              description: `Setoran PADes ${input.periodLabel} ke ${input.recipientName}`,
              payment_method: "transfer",
              amount: input.amount,
              receipt_photo_url: input.receiptPhotoUrl || null,
              reference_type: "village_revenues",
              reference_id: depositRow.id,
              staff_id: dbUserId,
              staff_name: staffName,
              occurred_at: nowIso,
            })
            .select("*")
            .single();

          if (trxErr || !trxRow) {
            return {
              ok: false,
              error: reportDbError(
                "mencatat pengeluaran setoran desa ke tabel transactions",
                trxErr || new Error("Data transaksi setoran tidak dikembalikan")
              ),
            };
          }
          insertedTrx = mapTransactionRow(trxRow as Record<string, unknown>);
        }

        const mappedDeposit = mapVillageDepositRow(
          depositRow as Record<string, unknown>
        );
        setState((prev) => ({
          ...prev,
          villageDeposits: [mappedDeposit, ...prev.villageDeposits],
          transactions: insertedTrx
            ? [insertedTrx, ...prev.transactions]
            : prev.transactions,
        }));
        setDbError(null);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: reportDbError("menyimpan setoran desa", err),
        };
      }
    },
    [
      currentUser?.fullName,
      currentUser?.role,
      dbUserId,
      ensureSupabaseReady,
      reportDbError,
      state.settings.managerSharePct,
      state.settings.villageSharePct,
    ]
  );

  const attachDepositReceipt = useCallback(
    async (depositId: string, photoDataUrl: string): Promise<ActionResult> => {
      if (currentUser?.role !== "admin") {
        return { ok: false, error: "Hanya Admin yang dapat melampirkan bukti setoran." };
      }
      const ready = ensureSupabaseReady("menyimpan bukti kuitansi setoran desa");
      if (!ready.ok) return ready;

      const existing = state.villageDeposits.find((d) => d.id === depositId);
      const todayIso = new Date().toISOString().slice(0, 10);
      const nowIso = new Date().toISOString();

      try {
        const supabase = createClient();
        const { data: updatedRow, error: updErr } = await supabase
          .from("village_revenues")
          .update({
            receipt_photo_url: photoDataUrl,
            status: "paid",
            deposit_date: todayIso,
          })
          .eq("id", depositId)
          .select("*")
          .single();

        if (updErr || !updatedRow) {
          return {
            ok: false,
            error: reportDbError(
              "menyimpan bukti kuitansi setoran desa",
              updErr || new Error("Data setoran tidak dikembalikan")
            ),
          };
        }

        let insertedTrx: CashTransaction | null = null;
        if (existing && existing.status !== "paid") {
          const trxCode = `DSA-${Date.now().toString(36).slice(-4).toUpperCase()}${Math.floor(10 + Math.random() * 89)}`;
          const { data: trxRow, error: trxErr } = await supabase
            .from("transactions")
            .insert({
              transaction_code: trxCode,
              type: "expense",
              category: "Setoran Desa",
              description: `Setoran PADes ${existing.periodLabel} ke ${existing.recipientName}`,
              payment_method: "transfer",
              amount: existing.amount,
              receipt_photo_url: photoDataUrl,
              reference_type: "village_revenues",
              reference_id: depositId,
              staff_id: dbUserId,
              staff_name: currentUser.fullName || "Admin Wedi Awu",
              occurred_at: nowIso,
            })
            .select("*")
            .single();

          if (trxErr) {
            return {
              ok: false,
              error: reportDbError("mencatat transaksi setoran desa", trxErr),
            };
          }
          if (trxRow) {
            insertedTrx = mapTransactionRow(trxRow as Record<string, unknown>);
          }
        }

        const mapped = mapVillageDepositRow(
          updatedRow as Record<string, unknown>
        );
        setState((prev) => ({
          ...prev,
          villageDeposits: prev.villageDeposits.map((d) =>
            d.id === depositId ? mapped : d
          ),
          transactions: insertedTrx
            ? [insertedTrx, ...prev.transactions]
            : prev.transactions,
        }));
        setDbError(null);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: reportDbError("menyimpan bukti kuitansi setoran desa", err),
        };
      }
    },
    [
      currentUser?.fullName,
      currentUser?.role,
      dbUserId,
      ensureSupabaseReady,
      reportDbError,
      state.villageDeposits,
    ]
  );

  // === 8. PENGATURAN SISTEM & AKUN (app_settings + users) ===
  const updateSettings = useCallback(
    async (next: AppSettings): Promise<ActionResult> => {
      if (currentUser?.role !== "admin") {
        return { ok: false, error: "Hanya Admin yang dapat mengubah pengaturan." };
      }
      const ready = ensureSupabaseReady("menyimpan pengaturan ke Supabase");
      if (!ready.ok) return ready;

      try {
        const supabase = createClient();
        const { error } = await supabase.from("app_settings").upsert(
          {
            id: "default",
            config: next,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "id" }
        );

        if (error) {
          return {
            ok: false,
            error: reportDbError("menyimpan pengaturan ke app_settings", error),
          };
        }

        setState((prev) => ({ ...prev, settings: next }));
        setDbError(null);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: reportDbError("menyimpan pengaturan", err),
        };
      }
    },
    [currentUser?.role, ensureSupabaseReady, reportDbError]
  );

  const addUserAccount = useCallback(
    async (user: Omit<AppUser, "id">): Promise<ActionResult> => {
      if (currentUser?.role !== "admin") {
        return { ok: false, error: "Hanya Admin yang dapat menambahkan akun." };
      }
      const ready = ensureSupabaseReady("menambahkan akun pengguna");
      if (!ready.ok) return ready;

      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from("users")
          .insert({
            full_name: user.fullName,
            username: user.username,
            email: user.email,
            role: normalizeRole(user.role),
            shift: user.shift,
            phone: user.phone || null,
            is_active: user.isActive,
          })
          .select("*")
          .single();

        if (error || !data) {
          return {
            ok: false,
            error: reportDbError(
              "menyimpan akun pengguna ke tabel users",
              error || new Error("Data akun tidak dikembalikan")
            ),
          };
        }

        const mapped = mapUserRow(data as Record<string, unknown>);
        setState((prev) => ({
          ...prev,
          users: [...prev.users, mapped],
        }));
        setDbError(null);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: reportDbError("menambahkan akun pengguna", err),
        };
      }
    },
    [currentUser?.role, ensureSupabaseReady, reportDbError]
  );

  const updateUserRole = useCallback(
    async (userId: string, role: UserRole): Promise<ActionResult> => {
      if (currentUser?.role !== "admin") {
        return { ok: false, error: "Hanya Admin yang dapat mengubah role akun." };
      }
      const ready = ensureSupabaseReady("mengubah role pengguna");
      if (!ready.ok) return ready;

      try {
        const supabase = createClient();
        const normalized = normalizeRole(role);
        const { data, error } = await supabase
          .from("users")
          .update({
            role: normalized,
            updated_at: new Date().toISOString(),
          })
          .eq("id", userId)
          .select("*")
          .single();

        if (error || !data) {
          return {
            ok: false,
            error: reportDbError(
              "mengubah role pengguna",
              error || new Error("Data akun tidak dikembalikan")
            ),
          };
        }

        const mapped = mapUserRow(data as Record<string, unknown>);
        setState((prev) => ({
          ...prev,
          users: prev.users.map((u) => (u.id === userId ? mapped : u)),
        }));
        setDbError(null);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: reportDbError("mengubah role pengguna", err),
        };
      }
    },
    [currentUser?.role, ensureSupabaseReady, reportDbError]
  );

  const toggleUserActive = useCallback(
    async (userId: string): Promise<ActionResult> => {
      if (currentUser?.role !== "admin") {
        return { ok: false, error: "Hanya Admin yang dapat mengubah status akun." };
      }
      const ready = ensureSupabaseReady("mengubah status aktif akun");
      if (!ready.ok) return ready;

      const target = state.users.find((u) => u.id === userId);
      if (!target) {
        return { ok: false, error: "Akun pengguna tidak ditemukan." };
      }

      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from("users")
          .update({
            is_active: !target.isActive,
            updated_at: new Date().toISOString(),
          })
          .eq("id", userId)
          .select("*")
          .single();

        if (error || !data) {
          return {
            ok: false,
            error: reportDbError(
              "mengubah status aktif akun",
              error || new Error("Data akun tidak dikembalikan")
            ),
          };
        }

        const mapped = mapUserRow(data as Record<string, unknown>);
        setState((prev) => ({
          ...prev,
          users: prev.users.map((u) => (u.id === userId ? mapped : u)),
        }));
        setDbError(null);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: reportDbError("mengubah status aktif akun", err),
        };
      }
    },
    [currentUser?.role, ensureSupabaseReady, reportDbError, state.users]
  );

  const deleteUserAccount = useCallback(
    async (userId: string): Promise<ActionResult> => {
      if (currentUser?.role !== "admin") {
        return {
          ok: false,
          error: "Hanya Admin yang dapat menghapus akun pekerja.",
        };
      }
      const ready = ensureSupabaseReady("menghapus akun pekerja");
      if (!ready.ok) return ready;

      if (currentUser.id === userId || dbUserId === userId) {
        return {
          ok: false,
          error: "Akun yang sedang Anda gunakan tidak dapat dihapus.",
        };
      }
      const target = state.users.find((u) => u.id === userId);
      if (!target) {
        return { ok: false, error: "Akun pekerja tidak ditemukan." };
      }
      if (target.role === "admin") {
        const remainingAdmins = state.users.filter(
          (u) => u.role === "admin" && u.id !== userId
        );
        if (remainingAdmins.length === 0) {
          return {
            ok: false,
            error: "Minimal harus tersisa 1 akun Admin aktif di sistem.",
          };
        }
      }

      try {
        const supabase = createClient();
        const { error } = await supabase
          .from("users")
          .delete()
          .eq("id", userId);

        if (error) {
          return {
            ok: false,
            error: reportDbError("menghapus akun pekerja", error),
          };
        }

        setState((prev) => ({
          ...prev,
          users: prev.users.filter((u) => u.id !== userId),
        }));
        setDbError(null);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: reportDbError("menghapus akun pekerja", err),
        };
      }
    },
    [
      currentUser?.id,
      currentUser?.role,
      dbUserId,
      ensureSupabaseReady,
      reportDbError,
      state.users,
    ]
  );

  // Rekap 7 hari terakhir 100% real-time dari data visitors_tickets Supabase
  const visitorTrend = useMemo<DailyVisitorPoint[]>(() => {
    const dayNames = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
    const monthShorts = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "Mei",
      "Jun",
      "Jul",
      "Agu",
      "Sep",
      "Okt",
      "Nov",
      "Des",
    ];

    const today = new Date();
    const points: DailyVisitorPoint[] = [];

    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date(today);
      d.setDate(today.getDate() - offset);
      const key = d.toISOString().slice(0, 10);
      const dayTickets = state.tickets.filter(
        (tk) => tk.createdAt.slice(0, 10) === key
      );

      let penumpangMotor = 0;
      let penumpangMobil = 0;
      let motorCount = 0;
      let carCount = 0;
      const originFreq: Record<string, number> = {};

      for (const tk of dayTickets) {
        motorCount += tk.motorCount;
        carCount += tk.carCount;
        penumpangMotor += tk.motorPassengerCount ?? 0;
        penumpangMobil += tk.carPassengerCount ?? 0;
        if (tk.originCity) {
          originFreq[tk.originCity] = (originFreq[tk.originCity] || 0) + 1;
        }
      }

      const topOrigin =
        Object.entries(originFreq).sort((a, b) => b[1] - a[1])[0]?.[0] || "-";

      const dayNum = String(d.getDate()).padStart(2, "0");
      const mon = monthShorts[d.getMonth()];

      points.push({
        dateLabel: `${dayNum} ${mon}`,
        fullDate: `${dayNum} ${mon} ${d.getFullYear()}`,
        dayName: dayNames[d.getDay()],
        penumpangMotor,
        penumpangMobil,
        motorCount,
        carCount,
        total: penumpangMotor + penumpangMobil,
        topOrigin,
        isWeekend: d.getDay() === 0 || d.getDay() === 6,
      });
    }

    return points;
  }, [state.tickets]);

  // Rekap arus kas 6 bulan terakhir 100% real-time dari tabel transactions Supabase
  const monthlyCashflow = useMemo<MonthlyCashPoint[]>(() => {
    const monthShorts = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "Mei",
      "Jun",
      "Jul",
      "Agu",
      "Sep",
      "Okt",
      "Nov",
      "Des",
    ];
    const nowDate = new Date();
    const result: MonthlyCashPoint[] = [];

    for (let offset = 5; offset >= 0; offset--) {
      const d = new Date(nowDate.getFullYear(), nowDate.getMonth() - offset, 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

      let pemasukan = 0;
      let pengeluaran = 0;

      for (const trx of state.transactions) {
        if (trx.occurredAt.slice(0, 7) === ym) {
          if (trx.type === "income") pemasukan += trx.amount;
          else pengeluaran += trx.amount;
        }
      }

      result.push({
        month: monthShorts[d.getMonth()],
        pemasukan,
        pengeluaran,
      });
    }

    return result;
  }, [state.transactions]);

  const value = useMemo<AppContextValue>(
    () => ({
      currentUser,
      authReady,
      supabaseConnected,
      dataLoading,
      dbError,
      clearDbError,
      refreshData,
      loginWithCredentials,
      logout,
      updateOwnPassword,
      tickets: state.tickets,
      facilityUsages,
      services: state.services,
      rentals: state.rentals,
      transactions: state.transactions,
      employees: state.employees,
      dailyWagePayments: state.dailyWagePayments,
      villageDeposits: state.villageDeposits,
      users: state.users,
      settings: state.settings,
      visitorTrend,
      monthlyCashflow,
      createTicketOrder,
      recordFacilityUsage,
      undoLastFacilityUsage,
      createRental,
      createBulkRental,
      returnRental,
      addService,
      updateService,
      deleteService,
      addExpense,
      addEmployee,
      deleteEmployee,
      updateAttendance,
      updateEmployeePayroll,
      saveDailyWagePayment,
      deleteDailyWagePayment,
      addVillageDeposit,
      attachDepositReceipt,
      updateSettings,
      addUserAccount,
      updateUserRole,
      toggleUserActive,
      deleteUserAccount,
    }),
    [
      currentUser,
      authReady,
      supabaseConnected,
      dataLoading,
      dbError,
      clearDbError,
      refreshData,
      loginWithCredentials,
      logout,
      updateOwnPassword,
      state,
      facilityUsages,
      visitorTrend,
      monthlyCashflow,
      createTicketOrder,
      recordFacilityUsage,
      undoLastFacilityUsage,
      createRental,
      createBulkRental,
      returnRental,
      addService,
      updateService,
      deleteService,
      addExpense,
      addEmployee,
      deleteEmployee,
      updateAttendance,
      updateEmployeePayroll,
      saveDailyWagePayment,
      deleteDailyWagePayment,
      addVillageDeposit,
      attachDepositReceipt,
      updateSettings,
      addUserAccount,
      updateUserRole,
      toggleUserActive,
      deleteUserAccount,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useApp harus digunakan di dalam AppProvider");
  }
  return ctx;
}
