import type {
  AppSettings,
  AppUser,
  CashTransaction,
  EmployeePayroll,
  RentalRecord,
  RentalService,
  TicketOrder,
  VillageDeposit,
} from "@/types";

export const INITIAL_SETTINGS: AppSettings = {
  tariffs: {
    adultWeekday: 15000,
    adultWeekend: 15000,
    childWeekday: 10000,
    childWeekend: 10000,
    motorWeekday: 10000,
    motorWeekend: 10000,
    carWeekday: 30000,
    carWeekend: 30000,
    toiletSmallPrice: 2000,
    toiletLargePrice: 3000,
    showerPrice: 5000,
    phoneChargePrice: 5000,
  },
  managerSharePct: 70,
  villageSharePct: 30,
  qris: {
    merchantName: "Pantai Wedi Awu — Pokdarwis Malang",
    nmid: "ID1026048912345",
    provider: "Bank Jatim · QRIS Statis",
    activeAllCounters: true,
    customQrImageUrl: "",
  },
  bankAccounts: [
    {
      id: "bri",
      shortName: "BRI",
      bankName: "Bank BRI",
      bankCode: "002",
      accountNumber: "0051-0100-4829-534",
      accountHolder: "Pokdarwis Pantai Wedi Awu",
      enabled: true,
    },
    {
      id: "bca",
      shortName: "BCA",
      bankName: "Bank BCA",
      bankCode: "014",
      accountNumber: "0113-8842-1091",
      accountHolder: "Pokdarwis Pantai Wedi Awu",
      enabled: true,
    },
    {
      id: "mandiri",
      shortName: "Mandiri",
      bankName: "Bank Mandiri",
      bankCode: "008",
      accountNumber: "1440-0219-8834-1",
      accountHolder: "Pokdarwis Pantai Wedi Awu",
      enabled: true,
    },
    {
      id: "jatim",
      shortName: "B. Jatim",
      bankName: "Bank Jatim",
      bankCode: "114",
      accountNumber: "0042-7719-0023",
      accountHolder: "BUMDes Tirtoyudo Wedi Awu",
      enabled: true,
    },
  ],
};

// Akun akses awal siap pakai (Admin & Kasir)
export const INITIAL_USERS: AppUser[] = [
  {
    id: "usr-1",
    fullName: "Admin Pantai Wedi Awu",
    username: "admin.wediawu",
    email: "admin@wediawu.id",
    role: "admin",
    shift: "Pengelola Wisata",
    isActive: true,
    lastPasswordUpdate: "Akun awal",
  },
  {
    id: "usr-2",
    fullName: "Kasir Loket Wedi Awu",
    username: "kasir_sari",
    email: "loket.pagi@wediawu.id",
    role: "kasir",
    shift: "Loket Penitipan & Sewa",
    isActive: true,
    lastPasswordUpdate: "Akun awal",
  },
];

// Seluruh data operasional dikosongkan agar siap digunakan secara langsung (produksi)
export const INITIAL_SERVICES: RentalService[] = [];
export const INITIAL_RENTALS: RentalRecord[] = [];
export const INITIAL_TICKETS: TicketOrder[] = [];
export const INITIAL_TRANSACTIONS: CashTransaction[] = [];
export const INITIAL_EMPLOYEES: EmployeePayroll[] = [];
export const INITIAL_VILLAGE_DEPOSITS: VillageDeposit[] = [];
