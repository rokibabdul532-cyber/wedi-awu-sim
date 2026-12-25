-- ============================================================================
-- WEDI AWU SIM — SKEMA DATABASE POSTGRESQL / SUPABASE
-- Sistem Informasi Manajemen Pantai Wedi Awu (Kabupaten Malang)
-- 7 Tabel Utama + Enum Role (admin, kasir) + Indexes + Row Level Security (RLS)
-- ============================================================================

-- Ekstensi UUID
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Enum Role Pengguna (HANYA 2 ROLE: admin & kasir)
DO $$ BEGIN
  CREATE TYPE user_role AS ENUM (
    'admin',
    'kasir'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- ============================================================================
-- 1. TABEL USERS (Profil Staf Admin & Kasir)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  username TEXT UNIQUE NOT NULL,
  email TEXT UNIQUE NOT NULL,
  role user_role NOT NULL DEFAULT 'kasir',
  shift TEXT DEFAULT 'Shift Pagi',
  phone TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 2. TABEL VISITORS_TICKETS (Transaksi Loket Tiket & Parkir)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.visitors_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  receipt_code TEXT UNIQUE NOT NULL,
  adult_count INTEGER NOT NULL DEFAULT 0 CHECK (adult_count >= 0),
  child_count INTEGER NOT NULL DEFAULT 0 CHECK (child_count >= 0),
  motor_count INTEGER NOT NULL DEFAULT 0 CHECK (motor_count >= 0),
  car_count INTEGER NOT NULL DEFAULT 0 CHECK (car_count >= 0),
  adult_unit_price INTEGER NOT NULL DEFAULT 15000,
  child_unit_price INTEGER NOT NULL DEFAULT 10000,
  motor_unit_price INTEGER NOT NULL DEFAULT 10000,
  car_unit_price INTEGER NOT NULL DEFAULT 0,
  origin_city TEXT,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'qris', 'transfer')),
  bank_name TEXT,
  transfer_proof_url TEXT,
  total_amount INTEGER NOT NULL CHECK (total_amount >= 0),
  cash_received INTEGER DEFAULT 0,
  change_amount INTEGER DEFAULT 0,
  is_weekend BOOLEAN NOT NULL DEFAULT FALSE,
  cashier_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  cashier_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_visitors_tickets_created_at ON public.visitors_tickets(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_visitors_tickets_payment_method ON public.visitors_tickets(payment_method);

-- ============================================================================
-- 3. TABEL SERVICES (Katalog Perlengkapan & Jasa Sewa — Dikelola oleh Admin)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT,
  unit_label TEXT NOT NULL DEFAULT 'per jam',
  default_duration_hours INTEGER NOT NULL DEFAULT 2,
  price INTEGER NOT NULL CHECK (price >= 0),
  late_fee_per_hour INTEGER NOT NULL DEFAULT 25000,
  total_stock INTEGER NOT NULL DEFAULT 1 CHECK (total_stock >= 0),
  available_stock INTEGER NOT NULL DEFAULT 1 CHECK (available_stock >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 4. TABEL RENTALS (Transaksi Penyewaan & Pengembalian Alat)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.rentals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rental_code TEXT UNIQUE NOT NULL,
  service_id UUID NOT NULL REFERENCES public.services(id) ON DELETE RESTRICT,
  unit_code TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  duration_value INTEGER NOT NULL DEFAULT 1 CHECK (duration_value > 0),
  duration_unit TEXT NOT NULL DEFAULT 'sesi',
  start_time TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  due_time TIMESTAMPTZ NOT NULL,
  returned_at TIMESTAMPTZ,
  rental_fee INTEGER NOT NULL DEFAULT 0,
  late_fee INTEGER NOT NULL DEFAULT 0,
  extra_fee INTEGER NOT NULL DEFAULT 0,
  total_paid INTEGER NOT NULL DEFAULT 0,
  payment_method TEXT NOT NULL DEFAULT 'cash' CHECK (payment_method IN ('cash', 'qris', 'transfer')),
  ktp_photo_url TEXT,
  ktp_returned BOOLEAN NOT NULL DEFAULT FALSE,
  condition_on_return TEXT CHECK (condition_on_return IN ('baik', 'rusak_ringan', 'hilang')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'overdue', 'returned')),
  officer_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  officer_name TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rentals_status ON public.rentals(status);
CREATE INDEX IF NOT EXISTS idx_rentals_due_time ON public.rentals(due_time);

-- ============================================================================
-- 5. TABEL TRANSACTIONS (Buku Besar Kas / Keuangan)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_code TEXT UNIQUE NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'qris', 'transfer')),
  amount INTEGER NOT NULL CHECK (amount >= 0),
  receipt_photo_url TEXT,
  reference_type TEXT,
  reference_id UUID,
  staff_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  staff_name TEXT,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_transactions_occurred_at ON public.transactions(occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_type ON public.transactions(type);

-- ============================================================================
-- 6. TABEL EMPLOYEES_PAYROLL (Karyawan, Absensi & Penggajian — Khusus Admin)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.employees_payroll (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  employee_name TEXT NOT NULL,
  position TEXT NOT NULL,
  phone TEXT,
  wage_scheme TEXT NOT NULL CHECK (wage_scheme IN ('daily', 'monthly')),
  base_salary INTEGER NOT NULL DEFAULT 0,
  daily_rate INTEGER NOT NULL DEFAULT 0,
  days_worked INTEGER NOT NULL DEFAULT 0,
  attendance_today TEXT NOT NULL DEFAULT 'hadir' CHECK (attendance_today IN ('hadir', 'izin', 'alpha')),
  bonus INTEGER NOT NULL DEFAULT 0,
  deduction INTEGER NOT NULL DEFAULT 0,
  total_net_pay INTEGER GENERATED ALWAYS AS (
    (CASE WHEN wage_scheme = 'daily' THEN daily_rate * days_worked ELSE base_salary END) + bonus - deduction
  ) STORED,
  period_month TEXT NOT NULL,
  payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('paid', 'unpaid')),
  paid_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 7. TABEL VILLAGE_REVENUES (Bagi Hasil & Setoran Pemasukan Desa — Khusus Admin)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.village_revenues (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  period_label TEXT NOT NULL,
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  net_revenue INTEGER NOT NULL DEFAULT 0,
  manager_share_pct NUMERIC(5,2) NOT NULL DEFAULT 70.00,
  village_share_pct NUMERIC(5,2) NOT NULL DEFAULT 30.00,
  manager_amount INTEGER NOT NULL DEFAULT 0,
  village_amount INTEGER NOT NULL DEFAULT 0,
  deposit_date DATE,
  recipient_name TEXT NOT NULL,
  recipient_role TEXT DEFAULT 'Bendahara Desa',
  receipt_photo_url TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('paid', 'pending')),
  recorded_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- FUNGSI HELPER ROLE UNTUK ROW LEVEL SECURITY (RLS)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.get_current_user_role()
RETURNS user_role
LANGUAGE SQL
STABLE
SECURITY DEFINER
AS $$
  SELECT role FROM public.users WHERE auth_id = auth.uid() LIMIT 1;
$$;

-- ============================================================================
-- AKTIFKAN ROW LEVEL SECURITY (RLS) PADA SELURUH 7 TABEL
-- Aturan:
--   - admin : Akses penuh (SELECT, INSERT, UPDATE, DELETE) ke SEMUA tabel
--   - kasir : Hanya membaca master katalog (services) & mencatat transaksi harian
--             (visitors_tickets, rentals, pemasukan terkait di transactions)
-- ============================================================================
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visitors_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rentals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employees_payroll ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.village_revenues ENABLE ROW LEVEL SECURITY;

-- 1. Kebijakan RLS: USERS
CREATE POLICY "Admin akses penuh pada users"
  ON public.users FOR ALL
  TO authenticated
  USING (public.get_current_user_role() = 'admin')
  WITH CHECK (public.get_current_user_role() = 'admin');

CREATE POLICY "Kasir hanya dapat melihat profil sendiri"
  ON public.users FOR SELECT
  TO authenticated
  USING (auth_id = auth.uid());

-- 2. Kebijakan RLS: VISITORS_TICKETS
CREATE POLICY "Admin akses penuh pada visitors_tickets"
  ON public.visitors_tickets FOR ALL
  TO authenticated
  USING (public.get_current_user_role() = 'admin')
  WITH CHECK (public.get_current_user_role() = 'admin');

CREATE POLICY "Kasir dapat membaca transaksi tiket"
  ON public.visitors_tickets FOR SELECT
  TO authenticated
  USING (public.get_current_user_role() = 'kasir');

CREATE POLICY "Kasir dapat mencatat transaksi tiket baru"
  ON public.visitors_tickets FOR INSERT
  TO authenticated
  WITH CHECK (public.get_current_user_role() = 'kasir');

-- 3. Kebijakan RLS: SERVICES (Katalog Alat Sewa)
CREATE POLICY "Admin akses penuh kelola katalog services"
  ON public.services FOR ALL
  TO authenticated
  USING (public.get_current_user_role() = 'admin')
  WITH CHECK (public.get_current_user_role() = 'admin');

CREATE POLICY "Kasir hanya dapat membaca katalog alat aktif"
  ON public.services FOR SELECT
  TO authenticated
  USING (public.get_current_user_role() = 'kasir' AND is_active = TRUE);

-- 4. Kebijakan RLS: RENTALS (Penyewaan & Pengembalian)
CREATE POLICY "Admin akses penuh pada rentals"
  ON public.rentals FOR ALL
  TO authenticated
  USING (public.get_current_user_role() = 'admin')
  WITH CHECK (public.get_current_user_role() = 'admin');

CREATE POLICY "Kasir dapat melihat daftar penyewaan"
  ON public.rentals FOR SELECT
  TO authenticated
  USING (public.get_current_user_role() = 'kasir');

CREATE POLICY "Kasir dapat mencatat transaksi sewa baru"
  ON public.rentals FOR INSERT
  TO authenticated
  WITH CHECK (public.get_current_user_role() = 'kasir');

CREATE POLICY "Kasir dapat memproses pengembalian alat"
  ON public.rentals FOR UPDATE
  TO authenticated
  USING (public.get_current_user_role() = 'kasir')
  WITH CHECK (public.get_current_user_role() = 'kasir');

-- 5. Kebijakan RLS: TRANSACTIONS (Buku Besar Kas)
CREATE POLICY "Admin akses penuh pada transactions"
  ON public.transactions FOR ALL
  TO authenticated
  USING (public.get_current_user_role() = 'admin')
  WITH CHECK (public.get_current_user_role() = 'admin');

CREATE POLICY "Kasir dapat mencatat pemasukan harian tiket dan sewa"
  ON public.transactions FOR INSERT
  TO authenticated
  WITH CHECK (
    public.get_current_user_role() = 'kasir'
    AND type = 'income'
    AND category IN ('Tiket', 'Parkir', 'Sewa Alat', 'Denda Sewa')
  );

-- 6. Kebijakan RLS: EMPLOYEES_PAYROLL (Khusus Admin)
CREATE POLICY "Hanya admin yang mengakses employees_payroll"
  ON public.employees_payroll FOR ALL
  TO authenticated
  USING (public.get_current_user_role() = 'admin')
  WITH CHECK (public.get_current_user_role() = 'admin');

-- 7. Kebijakan RLS: VILLAGE_REVENUES (Khusus Admin)
CREATE POLICY "Hanya admin yang mengakses village_revenues"
  ON public.village_revenues FOR ALL
  TO authenticated
  USING (public.get_current_user_role() = 'admin')
  WITH CHECK (public.get_current_user_role() = 'admin');

-- ============================================================================
-- DATA AWAL KATALOG PERLENGKAPAN PANTAI WEDI AWU
-- ============================================================================
INSERT INTO public.services (code, name, category, description, unit_label, default_duration_hours, price, late_fee_per_hour, total_stock, available_stock, is_active)
VALUES
  ('SB-04', 'Papan Surfing 7''2" Funboard', 'Selancar', 'Unit funboard stabil + leash & wax.', 'per 2 jam', 2, 150000, 25000, 8, 5, TRUE),
  ('SN-02', 'Alat Snorkeling Lengkap', 'Snorkeling', 'Masker anti-fog, snorkel, fin, dan pelampung keselamatan.', 'per 3 jam', 3, 85000, 15000, 10, 7, TRUE),
  ('GZ-03', 'Gazebo Pantai Pandan', 'Gazebo', 'Kapasitas 6 orang, teduh menghadap langsung ke teluk pantai.', 'per hari', 8, 200000, 30000, 6, 4, TRUE),
  ('TC-01', 'Tenda Camping Dome 4P', 'Camping', 'Kapasitas 4 orang lengkap dengan matras dan lampu tenda.', 'per malam', 12, 120000, 20000, 5, 2, TRUE),
  ('PY-08', 'Payung Pantai & 2 Kursi', 'Gazebo', 'Set payung kanvas besar dan 2 kursi lipat santai tepi pantai.', 'per paket', 6, 65000, 10000, 5, 0, TRUE)
ON CONFLICT (code) DO NOTHING;
