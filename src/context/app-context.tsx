"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { toast } from "sonner";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import {
  INITIAL_EMPLOYEES,
  INITIAL_RENTALS,
  INITIAL_SERVICES,
  INITIAL_SETTINGS,
  INITIAL_TICKETS,
  INITIAL_TRANSACTIONS,
  INITIAL_USERS,
  INITIAL_VILLAGE_DEPOSITS,
} from "@/lib/mock-data";
import {
  clearRoleCookie,
  normalizeRole,
  setRoleCookie,
} from "@/lib/rbac";
import { generateReceiptCode, generateUniqueId } from "@/lib/utils";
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
} from "@/types";

const STORAGE_KEY = "wediawu_sim_web_state_prod_v1";
const SESSION_KEY = "wediawu_sim_web_session_v2";

interface PersistedState {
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

interface ActionResult {
  ok: boolean;
  error?: string;
}

interface AppContextValue {
  currentUser: AppUser | null;
  authReady: boolean;
  supabaseConnected: boolean;

  loginWithCredentials: (
    identifier: string,
    password: string
  ) => Promise<{ ok: boolean; user?: AppUser; error?: string }>;
  logout: () => Promise<void>;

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

  createTicketOrder: (input: NewTicketInput) => Promise<{ order: TicketOrder }>;
  recordFacilityUsage: (type: FacilityType) => FacilityUsageRecord;
  undoLastFacilityUsage: (type: FacilityType) => boolean;
  createRental: (input: NewRentalInput) => RentalRecord | null;
  createBulkRental: (
    input: NewBulkRentalInput
  ) => { ok: boolean; records: RentalRecord[]; bookingCode?: string; error?: string };
  returnRental: (input: ReturnRentalInput) => void;

  // CRUD Katalog Alat Sewa (Khusus Admin)
  addService: (input: ServiceFormInput) => Promise<ActionResult>;
  updateService: (
    serviceId: string,
    input: ServiceFormInput
  ) => Promise<ActionResult>;
  deleteService: (serviceId: string) => Promise<ActionResult>;

  addExpense: (input: NewExpenseInput) => void;
  addEmployee: (
    emp: Omit<
      EmployeePayroll,
      "id" | "isActive" | "attendanceToday" | "paymentStatus"
    >
  ) => void;
  deleteEmployee: (employeeId: string) => void;
  updateAttendance: (employeeId: string, status: AttendanceStatus) => void;
  updateEmployeePayroll: (
    employeeId: string,
    updates: Partial<
      Pick<
        EmployeePayroll,
        "bonus" | "deduction" | "daysWorked" | "paymentStatus"
      >
    >
  ) => void;
  saveDailyWagePayment: (input: {
    date: string;
    employeeId: string;
    amount: number;
    dailyRevenueSnapshot: number;
    status: "paid" | "unpaid";
    notes?: string;
  }) => void;
  deleteDailyWagePayment: (paymentId: string) => void;
  addVillageDeposit: (input: NewDepositInput) => void;
  attachDepositReceipt: (depositId: string, photoDataUrl: string) => void;
  updateSettings: (next: AppSettings) => void;
  addUserAccount: (user: Omit<AppUser, "id">) => void;
  updateUserRole: (userId: string, role: UserRole) => void;
  toggleUserActive: (userId: string) => void;
  deleteUserAccount: (userId: string) => ActionResult;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

function getDefaultPersistedState(): PersistedState {
  return {
    tickets: INITIAL_TICKETS,
    facilityUsages: [],
    services: INITIAL_SERVICES,
    rentals: INITIAL_RENTALS,
    transactions: INITIAL_TRANSACTIONS,
    employees: INITIAL_EMPLOYEES,
    dailyWagePayments: [],
    villageDeposits: INITIAL_VILLAGE_DEPOSITS,
    users: INITIAL_USERS,
    settings: INITIAL_SETTINGS,
  };
}

function generateServiceCode(name: string, existingCount: number): string {
  const letters = name
    .replace(/[^a-zA-Z]/g, "")
    .slice(0, 2)
    .toUpperCase()
    .padEnd(2, "A");
  return `${letters}-${String(existingCount + 1).padStart(2, "0")}`;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PersistedState>(getDefaultPersistedState);
  const [hydrated, setHydrated] = useState(false);
  const [currentUser, setCurrentUser] = useState<AppUser | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const supabaseConnected = isSupabaseConfigured();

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

  // Muat data & sesi tersimpan di browser (dengan migrasi role aman ke 2 role: admin / kasir)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedState>;
        setState((prev) => ({
          ...prev,
          ...parsed,
          users: (parsed.users || prev.users).map((u) => ({
            ...u,
            role: normalizeRole(u.role),
          })),
          services: (parsed.services || prev.services).map((s) => ({
            ...s,
            isActive: s.isActive ?? true,
          })),
          settings: {
            ...prev.settings,
            ...(parsed.settings || {}),
            tariffs: {
              ...prev.settings.tariffs,
              ...(parsed.settings?.tariffs || {}),
            },
            qris: {
              ...prev.settings.qris,
              ...(parsed.settings?.qris || {}),
            },
            bankAccounts:
              parsed.settings?.bankAccounts &&
              parsed.settings.bankAccounts.length > 0
                ? parsed.settings.bankAccounts
                : prev.settings.bankAccounts,
          },
        }));
      }
    } catch {
      // Abaikan jika localStorage rusak
    }

    try {
      const savedSession = localStorage.getItem(SESSION_KEY);
      if (savedSession) {
        const parsedUser = JSON.parse(savedSession) as AppUser;
        const normalizedUser: AppUser = {
          ...parsedUser,
          role: normalizeRole(parsedUser.role),
        };
        setCurrentUser(normalizedUser);
        setRoleCookie(normalizedUser.role);
      }
    } catch {
      // Abaikan
    }

    setHydrated(true);

    if (supabaseConnected) {
      const supabase = createClient();
      supabase.auth
        .getUser()
        .then(({ data }) => {
          if (data.user) {
            const resolvedRole = normalizeRole(
              data.user.user_metadata?.role as string | undefined
            );
            const supaUser: AppUser = {
              id: data.user.id,
              fullName:
                (data.user.user_metadata?.full_name as string) ||
                data.user.email?.split("@")[0] ||
                "Staf Wedi Awu",
              username: data.user.email?.split("@")[0] || "staf",
              email: data.user.email || "",
              role: resolvedRole,
              shift: "Terhubung Supabase",
              isActive: true,
            };
            setCurrentUser(supaUser);
            setRoleCookie(resolvedRole);
          }
        })
        .finally(() => setAuthReady(true));
    } else {
      setAuthReady(true);
    }
  }, [supabaseConnected]);

  // Sinkronisasi lintas tab & proteksi akun yang dinonaktifkan/dihapus saat lebih dari 1 akun login
  useEffect(() => {
    const handleStorageChange = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY && event.newValue) {
        try {
          const parsed = JSON.parse(event.newValue) as Partial<PersistedState>;
          setState((prev) => ({
            ...prev,
            ...parsed,
            users: (parsed.users || prev.users).map((u) => ({
              ...u,
              role: normalizeRole(u.role),
            })),
            services: (parsed.services || prev.services).map((s) => ({
              ...s,
              isActive: s.isActive ?? true,
            })),
          }));

          if (currentUser && parsed.users) {
            const freshMe = parsed.users.find((u) => u.id === currentUser.id);
            if (!freshMe || !freshMe.isActive) {
              setCurrentUser(null);
              clearRoleCookie();
              localStorage.removeItem(SESSION_KEY);
              toast.error(
                "Akun Anda telah dinonaktifkan atau dihapus oleh Admin."
              );
            } else if (freshMe.role !== currentUser.role) {
              const updatedRole = normalizeRole(freshMe.role);
              const nextMe = { ...currentUser, role: updatedRole };
              setCurrentUser(nextMe);
              setRoleCookie(updatedRole);
              localStorage.setItem(SESSION_KEY, JSON.stringify(nextMe));
            }
          }
        } catch {
          // Abaikan payload tidak valid
        }
      }

      if (event.key === SESSION_KEY) {
        if (!event.newValue) {
          setCurrentUser(null);
          clearRoleCookie();
        } else {
          try {
            const parsedUser = JSON.parse(event.newValue) as AppUser;
            const normalized: AppUser = {
              ...parsedUser,
              role: normalizeRole(parsedUser.role),
            };
            setCurrentUser(normalized);
            setRoleCookie(normalized.role);
          } catch {
            // Abaikan
          }
        }
      }
    };

    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, [currentUser]);

  // Sinkronisasi Realtime lintas perangkat saat Supabase terhubung (multi-akun login bersamaan)
  useEffect(() => {
    if (!supabaseConnected) return;
    const supabase = createClient();
    let active = true;

    async function pullSharedData() {
      try {
        const [svcRes, trxRes] = await Promise.all([
          supabase
            .from("services")
            .select("*")
            .order("created_at", { ascending: false }),
          supabase
            .from("transactions")
            .select("*")
            .order("occurred_at", { ascending: false })
            .limit(150),
        ]);

        if (!active) return;

        setState((prev) => {
          const nextServices: RentalService[] =
            svcRes.data && svcRes.data.length > 0
              ? svcRes.data.map((row) => ({
                  id: String(row.id),
                  code: String(row.code),
                  name: String(row.name),
                  category: (row.category || "Lainnya") as ServiceCategory,
                  description: String(row.description || ""),
                  unitLabel: String(row.unit_label || "per jam"),
                  defaultDurationHours: Number(row.default_duration_hours || 2),
                  price: Number(row.price || 0),
                  lateFeePerHour: Number(row.late_fee_per_hour || 0),
                  totalStock: Number(row.total_stock || 0),
                  availableStock: Number(row.available_stock || 0),
                  isActive: Boolean(row.is_active ?? true),
                }))
              : prev.services;

          const nextTransactions: CashTransaction[] =
            trxRes.data && trxRes.data.length > 0
              ? trxRes.data.map((row) => ({
                  id: String(row.id),
                  transactionCode: String(row.transaction_code),
                  type: row.type === "expense" ? "expense" : "income",
                  category: (row.category ||
                    "Penitipan") as CashTransaction["category"],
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
                }))
              : prev.transactions;

          return {
            ...prev,
            services: nextServices,
            transactions: nextTransactions,
          };
        });
      } catch {
        // Fallback aman ke state lokal jika tabel belum dibuat
      }
    }

    void pullSharedData();

    const channel = supabase
      .channel("wediawu-multiuser-sync")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "services" },
        () => void pullSharedData()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "transactions" },
        () => void pullSharedData()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "rentals" },
        () => void pullSharedData()
      )
      .subscribe();

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [supabaseConnected]);

  // Simpan perubahan data ke browser
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Abaikan bila kapasitas penuh
    }
  }, [state, hydrated]);

  const loginWithCredentials = useCallback(
    async (
      identifier: string,
      password: string
    ): Promise<{ ok: boolean; user?: AppUser; error?: string }> => {
      const trimmed = identifier.trim().toLowerCase();
      if (!trimmed || !password.trim()) {
        return {
          ok: false,
          error: "Mohon isi Username/Email dan Kata Sandi terlebih dahulu.",
        };
      }

      if (supabaseConnected && trimmed.includes("@")) {
        const supabase = createClient();
        const { data, error } = await supabase.auth.signInWithPassword({
          email: trimmed,
          password,
        });

        if (!error && data.user) {
          const resolvedRole = normalizeRole(
            data.user.user_metadata?.role as string | undefined
          );
          const user: AppUser = {
            id: data.user.id,
            fullName:
              (data.user.user_metadata?.full_name as string) ||
              data.user.email?.split("@")[0] ||
              "Staf Wedi Awu",
            username: data.user.email?.split("@")[0] || "staf",
            email: data.user.email || trimmed,
            role: resolvedRole,
            shift: "Terhubung Supabase",
            isActive: true,
          };
          setCurrentUser(user);
          setRoleCookie(resolvedRole);
          localStorage.setItem(SESSION_KEY, JSON.stringify(user));
          return { ok: true, user };
        }
        return {
          ok: false,
          error:
            error?.message ||
            "Email atau kata sandi tidak cocok dengan akun Supabase.",
        };
      }

      const matched = state.users.find(
        (u) =>
          (u.email.toLowerCase() === trimmed ||
            u.username.toLowerCase() === trimmed) &&
          u.isActive
      );

      if (matched && password.length >= 4) {
        const normalized: AppUser = {
          ...matched,
          role: normalizeRole(matched.role),
        };
        setCurrentUser(normalized);
        setRoleCookie(normalized.role);
        localStorage.setItem(SESSION_KEY, JSON.stringify(normalized));
        return { ok: true, user: normalized };
      }

      return {
        ok: false,
        error:
          "Username/Email atau kata sandi tidak cocok. Hubungi Admin Pengelola jika mengalami kendala akses.",
      };
    },
    [state.users, supabaseConnected]
  );

  const logout = useCallback(async () => {
    if (supabaseConnected) {
      try {
        const supabase = createClient();
        await supabase.auth.signOut();
      } catch {
        // Abaikan
      }
    }
    setCurrentUser(null);
    clearRoleCookie();
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {
      // Abaikan
    }
  }, [supabaseConnected]);

  const createTicketOrder = useCallback(
    async (input: NewTicketInput): Promise<{ order: TicketOrder }> => {
      const receiptCode = generateReceiptCode("WA");
      const nowIso = new Date().toISOString();
      const cashierName = currentUser?.fullName || "Sari Wulandari";
      const t = state.settings.tariffs;

      const order: TicketOrder = {
        id: input.editingOrderId || generateUniqueId("tkt"),
        receiptCode,
        adultCount: input.adultCount,
        childCount: input.childCount,
        motorCount: input.motorCount,
        motorPassengerCount: input.motorPassengerCount,
        carCount: input.carCount,
        carPassengerCount: input.carPassengerCount,
        carTotalPrice: input.carTotalPrice,
        originCity: input.originCity,
        paymentMethod: input.paymentMethod,
        bankName: input.bankName,
        transferProofUrl: input.transferProofUrl,
        totalAmount: input.totalAmount,
        cashReceived: input.cashReceived,
        changeAmount: input.changeAmount,
        itemsSummary: input.itemsSummary,
        cashierName,
        isWeekend: input.isWeekend,
        createdAt: nowIso,
      };

      const resolvedCarUnitPrice =
        input.carCount > 0 && input.carTotalPrice !== undefined
          ? Math.round(input.carTotalPrice / input.carCount)
          : input.isWeekend
            ? t.carWeekend
            : t.carWeekday;

      if (supabaseConnected) {
        try {
          const supabase = createClient();
          await supabase.from("visitors_tickets").insert({
            receipt_code: receiptCode,
            adult_count: input.adultCount,
            child_count: input.childCount,
            motor_count: input.motorCount,
            car_count: input.carCount,
            adult_unit_price: input.isWeekend ? t.adultWeekend : t.adultWeekday,
            child_unit_price: input.isWeekend ? t.childWeekend : t.childWeekday,
            motor_unit_price: input.isWeekend ? t.motorWeekend : t.motorWeekday,
            car_unit_price: resolvedCarUnitPrice,
            origin_city: input.originCity || null,
            payment_method: input.paymentMethod,
            bank_name: input.bankName || null,
            total_amount: input.totalAmount,
            cash_received: input.cashReceived,
            change_amount: input.changeAmount,
            is_weekend: input.isWeekend,
            cashier_name: cashierName,
          });
        } catch {
          // Fallback ke penyimpanan lokal browser
        }
      }

      const newTrx: CashTransaction = {
        id: generateUniqueId("trx"),
        transactionCode: `TRX-${receiptCode.replace("#", "")}`,
        type: "income",
        category: "Penitipan",
        description: `${receiptCode} · ${input.itemsSummary}${input.originCity ? ` (${input.originCity})` : ""}`,
        paymentMethod: input.paymentMethod,
        amount: input.totalAmount,
        staffName: cashierName,
        occurredAt: nowIso,
      };

      setState((prev) => {
        const filteredTickets = input.editingOrderId
          ? prev.tickets.filter((tk) => tk.id !== input.editingOrderId)
          : prev.tickets;
        return {
          ...prev,
          tickets: [order, ...filteredTickets],
          transactions: [newTrx, ...prev.transactions],
        };
      });

      return { order };
    },
    [currentUser?.fullName, state.settings.tariffs, supabaseConnected]
  );

  // === FASILITAS MCK (KLIK CEPAT +1 TANPA CETAK STRUK) ===
  const recordFacilityUsage = useCallback(
    (type: FacilityType): FacilityUsageRecord => {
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
      const trxId = generateUniqueId("trx-fas");
      const trxCode = `FAS-${picked.code}-${Date.now().toString(36).slice(-3).toUpperCase()}${Math.floor(10 + Math.random() * 90)}`;

      const usage: FacilityUsageRecord = {
        id: generateUniqueId("fas"),
        transactionId: trxId,
        type,
        label: picked.label,
        unitPrice: picked.price,
        staffName,
        createdAt: nowIso,
      };

      const newTrx: CashTransaction = {
        id: trxId,
        transactionCode: trxCode,
        type: "income",
        category: picked.category,
        description: `1x ${picked.label} (Klik Cepat)`,
        paymentMethod: "cash",
        amount: picked.price,
        staffName,
        occurredAt: nowIso,
      };

      if (supabaseConnected) {
        const supabase = createClient();
        void supabase.from("transactions").insert({
          transaction_code: trxCode,
          type: "income",
          category: picked.category,
          description: newTrx.description,
          payment_method: "cash",
          amount: picked.price,
          staff_name: staffName,
          occurred_at: nowIso,
        });
      }

      setState((prev) => ({
        ...prev,
        facilityUsages: [usage, ...(prev.facilityUsages || [])],
        transactions: [newTrx, ...prev.transactions],
      }));

      return usage;
    },
    [currentUser?.fullName, state.settings.tariffs, supabaseConnected]
  );

  const undoLastFacilityUsage = useCallback(
    (type: FacilityType): boolean => {
      const todayKey = new Date().toISOString().slice(0, 10);
      const target = (state.facilityUsages || []).find(
        (u) => u.type === type && u.createdAt.slice(0, 10) === todayKey
      );
      if (!target) return false;

      setState((prev) => ({
        ...prev,
        facilityUsages: (prev.facilityUsages || []).filter(
          (u) => u.id !== target.id
        ),
        transactions: prev.transactions.filter(
          (trx) => trx.id !== target.transactionId
        ),
      }));

      return true;
    },
    [state.facilityUsages]
  );

  // === CRUD KATALOG ALAT SEWA (KHUSUS ADMIN) ===
  const addService = useCallback(
    async (input: ServiceFormInput): Promise<ActionResult> => {
      if (currentUser?.role !== "admin") {
        return {
          ok: false,
          error: "Hanya Admin yang dapat menambahkan katalog alat sewa.",
        };
      }

      const code = generateServiceCode(input.name, state.services.length);
      const newService: RentalService = {
        id: `srv-${Date.now()}`,
        code,
        name: input.name.trim(),
        category: input.category,
        description:
          input.description.trim() ||
          `${input.unitLabel} · Durasi standar ${input.defaultDurationHours} jam`,
        unitLabel: input.unitLabel.trim(),
        defaultDurationHours: Math.max(1, input.defaultDurationHours),
        price: Math.max(0, input.price),
        lateFeePerHour: Math.max(0, input.lateFeePerHour),
        totalStock: Math.max(1, input.totalStock),
        availableStock: Math.max(1, input.totalStock),
        isActive: input.isActive,
      };

      if (supabaseConnected) {
        try {
          const supabase = createClient();
          await supabase.from("services").insert({
            code: newService.code,
            name: newService.name,
            category: newService.category,
            description: newService.description,
            unit_label: newService.unitLabel,
            default_duration_hours: newService.defaultDurationHours,
            price: newService.price,
            late_fee_per_hour: newService.lateFeePerHour,
            total_stock: newService.totalStock,
            available_stock: newService.availableStock,
            is_active: newService.isActive,
          });
        } catch {
          // Fallback lokal
        }
      }

      setState((prev) => ({
        ...prev,
        services: [newService, ...prev.services],
      }));

      return { ok: true };
    },
    [currentUser?.role, state.services.length, supabaseConnected]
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

      const updated: RentalService = {
        ...existing,
        name: input.name.trim(),
        category: input.category,
        description: input.description.trim() || existing.description,
        unitLabel: input.unitLabel.trim(),
        defaultDurationHours: Math.max(1, input.defaultDurationHours),
        price: Math.max(0, input.price),
        lateFeePerHour: Math.max(0, input.lateFeePerHour),
        totalStock: input.totalStock,
        availableStock: nextAvailableStock,
        isActive: input.isActive,
      };

      if (supabaseConnected) {
        try {
          const supabase = createClient();
          await supabase
            .from("services")
            .update({
              name: updated.name,
              category: updated.category,
              description: updated.description,
              unit_label: updated.unitLabel,
              default_duration_hours: updated.defaultDurationHours,
              price: updated.price,
              late_fee_per_hour: updated.lateFeePerHour,
              total_stock: updated.totalStock,
              available_stock: updated.availableStock,
              is_active: updated.isActive,
              updated_at: new Date().toISOString(),
            })
            .eq("code", existing.code);
        } catch {
          // Fallback lokal
        }
      }

      setState((prev) => ({
        ...prev,
        services: prev.services.map((s) => (s.id === serviceId ? updated : s)),
      }));

      return { ok: true };
    },
    [currentUser?.role, state.rentals, state.services, supabaseConnected]
  );

  const deleteService = useCallback(
    async (serviceId: string): Promise<ActionResult> => {
      if (currentUser?.role !== "admin") {
        return {
          ok: false,
          error: "Hanya Admin yang dapat menghapus alat sewa.",
        };
      }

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

      if (supabaseConnected) {
        try {
          const supabase = createClient();
          await supabase.from("services").delete().eq("code", existing.code);
        } catch {
          // Fallback lokal
        }
      }

      setState((prev) => ({
        ...prev,
        services: prev.services.filter((s) => s.id !== serviceId),
      }));

      return { ok: true };
    },
    [currentUser?.role, state.rentals, state.services, supabaseConnected]
  );

  const createBulkRental = useCallback(
    (
      input: NewBulkRentalInput
    ): {
      ok: boolean;
      records: RentalRecord[];
      bookingCode?: string;
      error?: string;
    } => {
      if (!input.items.length) {
        return {
          ok: false,
          records: [],
          error: "Pilih minimal 1 alat untuk disewa.",
        };
      }

      // Validasi ketersediaan stok seluruh item terlebih dahulu
      for (const item of input.items) {
        const svc = state.services.find((s) => s.id === item.serviceId);
        if (!svc || !svc.isActive) {
          return {
            ok: false,
            records: [],
            error: `Alat tidak tersedia atau sedang dinonaktifkan.`,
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
      const bookingCode = `SW-${Date.now().toString(36).slice(-3).toUpperCase()}${Math.floor(10 + Math.random() * 90)}`;
      const officerName = currentUser?.fullName || "Kasir Loket";

      const createdRecords: RentalRecord[] = [];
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
          createdRecords.push({
            id: `rnt-${Date.now()}-${svc.id}-${i}`,
            rentalCode:
              input.items.length === 1 && item.quantity === 1
                ? bookingCode
                : `${bookingCode}-${createdRecords.length + 1}`,
            serviceId: svc.id,
            serviceName: svc.name,
            serviceCategory: svc.category,
            unitCode: `Unit #${String(unitNo).padStart(2, "0")}`,
            customerName: input.customerName.trim(),
            customerPhone: input.customerPhone.trim(),
            durationValue: item.durationValue,
            durationUnit: svc.unitLabel.replace(/^per\s+/i, ""),
            startTime: start.toISOString(),
            dueTime: due.toISOString(),
            rentalFee: unitFee,
            lateFeePerHour: svc.lateFeePerHour,
            lateFee: 0,
            extraFee: 0,
            totalPaid: unitFee,
            paymentMethod: input.paymentMethod,
            ktpPhotoUrl: input.ktpPhotoUrl,
            ktpReturned: false,
            status: "active",
            officerName,
            notes: input.notes,
          });
        }
      }

      const trx: CashTransaction = {
        id: generateUniqueId("trx-rnt"),
        transactionCode: `TRX-${bookingCode}`,
        type: "income",
        category: "Sewa Alat",
        description: `${bookingCode} · ${summaryParts.join(", ")} (${input.customerName.trim()})`,
        paymentMethod: input.paymentMethod,
        amount: grandTotalFee,
        staffName: officerName,
        occurredAt: start.toISOString(),
      };

      if (supabaseConnected) {
        const supabase = createClient();
        void supabase.from("transactions").insert({
          transaction_code: trx.transactionCode,
          type: "income",
          category: "Sewa Alat",
          description: trx.description,
          payment_method: trx.paymentMethod,
          amount: trx.amount,
          staff_name: trx.staffName,
          occurred_at: trx.occurredAt,
        });
      }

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
        rentals: [...createdRecords, ...prev.rentals],
        transactions: [trx, ...prev.transactions],
      }));

      return { ok: true, records: createdRecords, bookingCode };
    },
    [currentUser?.fullName, state.services, supabaseConnected]
  );

  const createRental = useCallback(
    (input: NewRentalInput): RentalRecord | null => {
      const res = createBulkRental({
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
    (input: ReturnRentalInput) => {
      const target = state.rentals.find((r) => r.id === input.rentalId);
      if (!target) return;

      const totalPenalty = input.lateFee + input.extraFee;
      const nowIso = new Date().toISOString();
      const officerName = currentUser?.fullName || "Sari Wulandari";

      setState((prev) => {
        const nextTransactions =
          totalPenalty > 0
            ? [
                {
                  id: `trx-fine-${Date.now()}`,
                  transactionCode: `DND-${target.rentalCode}`,
                  type: "income" as const,
                  category: "Denda Sewa" as const,
                  description: `Denda/Tambahan ${target.serviceName} (${target.customerName})`,
                  paymentMethod: "cash" as const,
                  amount: totalPenalty,
                  staffName: officerName,
                  occurredAt: nowIso,
                },
                ...prev.transactions,
              ]
            : prev.transactions;

        return {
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
            r.id === input.rentalId
              ? {
                  ...r,
                  status: "returned",
                  returnedAt: nowIso,
                  lateFee: input.lateFee,
                  extraFee: input.extraFee,
                  totalPaid: r.rentalFee + totalPenalty,
                  conditionOnReturn: input.condition,
                  ktpReturned: input.ktpReturned,
                }
              : r
          ),
          transactions: nextTransactions,
        };
      });
    },
    [currentUser?.fullName, state.rentals]
  );

  const addExpense = useCallback(
    (input: NewExpenseInput) => {
      if (currentUser?.role !== "admin") return;
      const trx: CashTransaction = {
        id: `trx-exp-${Date.now()}`,
        transactionCode: `OUT-${Math.floor(1000 + Math.random() * 9000)}`,
        type: "expense",
        category: input.category,
        description: input.description,
        paymentMethod: input.paymentMethod,
        amount: input.amount,
        receiptPhotoUrl: input.receiptPhotoUrl,
        staffName: currentUser?.fullName || "Admin Wedi Awu",
        occurredAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        transactions: [trx, ...prev.transactions],
      }));
    },
    [currentUser?.fullName, currentUser?.role]
  );

  const addEmployee = useCallback(
    (
      emp: Omit<
        EmployeePayroll,
        "id" | "isActive" | "attendanceToday" | "paymentStatus"
      >
    ) => {
      if (currentUser?.role !== "admin") return;
      const next: EmployeePayroll = {
        ...emp,
        id: `emp-${Date.now()}`,
        attendanceToday: "hadir",
        paymentStatus: "unpaid",
        isActive: true,
      };
      setState((prev) => ({
        ...prev,
        employees: [next, ...prev.employees],
      }));
    },
    [currentUser?.role]
  );

  const deleteEmployee = useCallback(
    (employeeId: string) => {
      if (currentUser?.role !== "admin") return;
      setState((prev) => ({
        ...prev,
        employees: prev.employees.filter((e) => e.id !== employeeId),
      }));
    },
    [currentUser?.role]
  );

  const updateAttendance = useCallback(
    (employeeId: string, status: AttendanceStatus) => {
      if (currentUser?.role !== "admin") return;
      setState((prev) => ({
        ...prev,
        employees: prev.employees.map((e) =>
          e.id === employeeId ? { ...e, attendanceToday: status } : e
        ),
      }));
    },
    [currentUser?.role]
  );

  const updateEmployeePayroll = useCallback(
    (
      employeeId: string,
      updates: Partial<
        Pick<
          EmployeePayroll,
          "bonus" | "deduction" | "daysWorked" | "paymentStatus"
        >
      >
    ) => {
      if (currentUser?.role !== "admin") return;
      setState((prev) => ({
        ...prev,
        employees: prev.employees.map((e) =>
          e.id === employeeId
            ? {
                ...e,
                ...updates,
                paidAt:
                  updates.paymentStatus === "paid"
                    ? new Date().toISOString().slice(0, 10)
                    : e.paidAt,
              }
            : e
        ),
      }));
    },
    [currentUser?.role]
  );

  const saveDailyWagePayment = useCallback(
    (input: {
      date: string;
      employeeId: string;
      amount: number;
      dailyRevenueSnapshot: number;
      status: "paid" | "unpaid";
      notes?: string;
    }) => {
      if (currentUser?.role !== "admin") return;
      const emp = state.employees.find((e) => e.id === input.employeeId);
      if (!emp) return;

      const safeAmount = Math.max(0, Math.round(input.amount));
      const nowIso = new Date().toISOString();
      const staffName = currentUser?.fullName || "Admin Wedi Awu";
      const willRecordCashExpense = input.status === "paid" && safeAmount > 0;
      const trxId = willRecordCashExpense
        ? generateUniqueId("trx-gaji")
        : undefined;
      const trxCode = willRecordCashExpense
        ? `GJ-${input.date.replace(/-/g, "").slice(2)}-${Math.floor(100 + Math.random() * 900)}`
        : "";
      const trxDescription = `Bayaran harian ${emp.employeeName} (${input.date})${input.notes?.trim() ? ` · ${input.notes.trim()}` : ""}`;

      if (willRecordCashExpense && supabaseConnected) {
        const supabase = createClient();
        void supabase.from("transactions").insert({
          transaction_code: trxCode,
          type: "expense",
          category: "Gaji Karyawan",
          description: trxDescription,
          payment_method: "cash",
          amount: safeAmount,
          staff_name: staffName,
          occurred_at: nowIso,
        });
      }

      setState((prev) => {
        const existingList = prev.dailyWagePayments || [];
        const existing = existingList.find(
          (p) => p.date === input.date && p.employeeId === input.employeeId
        );

        let nextTransactions = prev.transactions;
        let nextTrxId = existing?.transactionId;

        // Jika sebelumnya sudah masuk kas, hapus dulu agar nominal terbaru akurat atau saat dibatalkan
        if (existing?.transactionId) {
          nextTransactions = nextTransactions.filter(
            (t) => t.id !== existing.transactionId
          );
          nextTrxId = undefined;
        }

        if (willRecordCashExpense && trxId) {
          const newTrx: CashTransaction = {
            id: trxId,
            transactionCode: trxCode,
            type: "expense",
            category: "Gaji Karyawan",
            description: trxDescription,
            paymentMethod: "cash",
            amount: safeAmount,
            staffName,
            occurredAt: nowIso,
          };
          nextTransactions = [newTrx, ...nextTransactions];
          nextTrxId = trxId;
        }

        const record: DailyWagePayment = {
          id: existing?.id || generateUniqueId("wage"),
          date: input.date,
          employeeId: emp.id,
          employeeName: emp.employeeName,
          position: emp.position,
          dailyRevenueSnapshot: input.dailyRevenueSnapshot,
          amount: safeAmount,
          status: input.status,
          notes: input.notes?.trim() || undefined,
          paidAt: input.status === "paid" ? nowIso : undefined,
          transactionId: nextTrxId,
        };

        const nextWages = existing
          ? existingList.map((p) => (p.id === existing.id ? record : p))
          : [record, ...existingList];

        return {
          ...prev,
          dailyWagePayments: nextWages,
          transactions: nextTransactions,
        };
      });
    },
    [currentUser?.fullName, currentUser?.role, state.employees, supabaseConnected]
  );

  const deleteDailyWagePayment = useCallback(
    (paymentId: string) => {
      if (currentUser?.role !== "admin") return;
      setState((prev) => {
        const list = prev.dailyWagePayments || [];
        const target = list.find((p) => p.id === paymentId);
        return {
          ...prev,
          dailyWagePayments: list.filter((p) => p.id !== paymentId),
          transactions: target?.transactionId
            ? prev.transactions.filter((t) => t.id !== target.transactionId)
            : prev.transactions,
        };
      });
    },
    [currentUser?.role]
  );

  const addVillageDeposit = useCallback(
    (input: NewDepositInput) => {
      if (currentUser?.role !== "admin") return;
      const deposit: VillageDeposit = {
        id: `dep-${Date.now()}`,
        periodLabel: input.periodLabel,
        depositDate: input.depositDate,
        netRevenue: Math.round(
          (input.amount / Math.max(1, state.settings.villageSharePct)) * 100
        ),
        villageSharePct: state.settings.villageSharePct,
        amount: input.amount,
        recipientName: input.recipientName,
        recipientRole: input.recipientRole,
        receiptPhotoUrl: input.receiptPhotoUrl,
        status: input.status,
        notes: input.notes,
      };

      const nextTrx: CashTransaction | null =
        input.status === "paid"
          ? {
              id: `trx-desa-${Date.now()}`,
              transactionCode: `DSA-${Math.floor(1000 + Math.random() * 9000)}`,
              type: "expense",
              category: "Setoran Desa",
              description: `Setoran PADes ${input.periodLabel} ke ${input.recipientName}`,
              paymentMethod: "transfer",
              amount: input.amount,
              receiptPhotoUrl: input.receiptPhotoUrl,
              staffName: currentUser?.fullName || "Admin Wedi Awu",
              occurredAt: new Date().toISOString(),
            }
          : null;

      setState((prev) => ({
        ...prev,
        villageDeposits: [deposit, ...prev.villageDeposits],
        transactions: nextTrx
          ? [nextTrx, ...prev.transactions]
          : prev.transactions,
      }));
    },
    [currentUser?.fullName, currentUser?.role, state.settings.villageSharePct]
  );

  const attachDepositReceipt = useCallback(
    (depositId: string, photoDataUrl: string) => {
      if (currentUser?.role !== "admin") return;
      setState((prev) => ({
        ...prev,
        villageDeposits: prev.villageDeposits.map((d) =>
          d.id === depositId
            ? {
                ...d,
                receiptPhotoUrl: photoDataUrl,
                status: "paid",
                depositDate: new Date().toLocaleDateString("id-ID", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                }),
              }
            : d
        ),
      }));
    },
    [currentUser?.role]
  );

  const updateSettings = useCallback(
    (next: AppSettings) => {
      if (currentUser?.role !== "admin") return;
      setState((prev) => ({ ...prev, settings: next }));
    },
    [currentUser?.role]
  );

  const addUserAccount = useCallback(
    (user: Omit<AppUser, "id">) => {
      if (currentUser?.role !== "admin") return;
      setState((prev) => ({
        ...prev,
        users: [
          ...prev.users,
          {
            ...user,
            role: normalizeRole(user.role),
            id: `usr-${Date.now()}`,
            lastPasswordUpdate: "Baru dibuat",
          },
        ],
      }));
    },
    [currentUser?.role]
  );

  const updateUserRole = useCallback(
    (userId: string, role: UserRole) => {
      if (currentUser?.role !== "admin") return;
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === userId ? { ...u, role: normalizeRole(role) } : u
        ),
      }));
    },
    [currentUser?.role]
  );

  const toggleUserActive = useCallback(
    (userId: string) => {
      if (currentUser?.role !== "admin") return;
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === userId ? { ...u, isActive: !u.isActive } : u
        ),
      }));
    },
    [currentUser?.role]
  );

  const deleteUserAccount = useCallback(
    (userId: string): ActionResult => {
      if (currentUser?.role !== "admin") {
        return {
          ok: false,
          error: "Hanya Admin yang dapat menghapus akun pekerja.",
        };
      }
      if (currentUser.id === userId) {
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

      if (supabaseConnected) {
        const supabase = createClient();
        void supabase.from("users").delete().eq("email", target.email);
      }

      setState((prev) => ({
        ...prev,
        users: prev.users.filter((u) => u.id !== userId),
      }));
      return { ok: true };
    },
    [currentUser?.id, currentUser?.role, state.users, supabaseConnected]
  );

  // Rekap 7 hari terakhir 100% real-time dari data penitipan motor & mobil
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

  // Rekap arus kas 6 bulan terakhir 100% real-time dari data transaksi kas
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
      loginWithCredentials,
      logout,
      tickets: state.tickets,
      facilityUsages: state.facilityUsages || [],
      services: state.services,
      rentals: state.rentals,
      transactions: state.transactions,
      employees: state.employees,
      dailyWagePayments: state.dailyWagePayments || [],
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
      loginWithCredentials,
      logout,
      state,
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
