-- ============================================================================
-- WEDI AWU SIM — SKEMA DATABASE POSTGRESQL / SUPABASE (IDEMPOTENT / AMAN DIJALANKAN ULANG)
-- Sistem Informasi Manajemen Pantai Wedi Awu (Kabupaten Malang)
-- 9 Tabel Utama + Enum Role (admin, kasir) + Trigger Auth + Indexes + RLS + Realtime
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
-- 2. TABEL VISITORS_TICKETS (Transaksi Loket Penitipan Motor & Mobil)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.visitors_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  receipt_code TEXT UNIQUE NOT NULL,
  adult_count INTEGER NOT NULL DEFAULT 0 CHECK (adult_count >= 0),
  child_count INTEGER NOT NULL DEFAULT 0 CHECK (child_count >= 0),
  motor_count INTEGER NOT NULL DEFAULT 0 CHECK (motor_count >= 0),
  motor_passenger_count INTEGER NOT NULL DEFAULT 0 CHECK (motor_passenger_count >= 0),
  car_count INTEGER NOT NULL DEFAULT 0 CHECK (car_count >= 0),
  car_passenger_count INTEGER NOT NULL DEFAULT 0 CHECK (car_passenger_count >= 0),
  car_total_price INTEGER NOT NULL DEFAULT 0 CHECK (car_total_price >= 0),
  items_summary TEXT,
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

-- Tambah kolom baru secara aman jika tabel visitors_tickets sudah dibuat sebelumnya
ALTER TABLE public.visitors_tickets ADD COLUMN IF NOT EXISTS motor_passenger_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.visitors_tickets ADD COLUMN IF NOT EXISTS car_passenger_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.visitors_tickets ADD COLUMN IF NOT EXISTS car_total_price INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.visitors_tickets ADD COLUMN IF NOT EXISTS items_summary TEXT;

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
-- 5. TABEL TRANSACTIONS (Buku Besar Kas / Keuangan + Klik Cepat MCK & Cas HP)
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
-- 6. TABEL EMPLOYEES_PAYROLL (Daftar Karyawan & Absensi — Khusus Admin)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.employees_payroll (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  employee_name TEXT NOT NULL,
  position TEXT NOT NULL,
  phone TEXT,
  wage_scheme TEXT NOT NULL DEFAULT 'custom_daily' CHECK (wage_scheme IN ('daily', 'monthly', 'custom_daily')),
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

-- Perbarui constraint wage_scheme agar mendukung 'custom_daily' pada database yang sudah ada
ALTER TABLE public.employees_payroll DROP CONSTRAINT IF EXISTS employees_payroll_wage_scheme_check;
ALTER TABLE public.employees_payroll
  ADD CONSTRAINT employees_payroll_wage_scheme_check
  CHECK (wage_scheme IN ('daily', 'monthly', 'custom_daily'));
ALTER TABLE public.employees_payroll ALTER COLUMN wage_scheme SET DEFAULT 'custom_daily';

-- ============================================================================
-- 7. TABEL DAILY_WAGE_PAYMENTS (Bayaran Harian Karyawan oleh Admin)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.daily_wage_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  work_date DATE NOT NULL,
  employee_id UUID REFERENCES public.employees_payroll(id) ON DELETE SET NULL,
  employee_name TEXT NOT NULL,
  position TEXT NOT NULL,
  daily_revenue_snapshot INTEGER NOT NULL DEFAULT 0,
  amount INTEGER NOT NULL DEFAULT 0 CHECK (amount >= 0),
  status TEXT NOT NULL DEFAULT 'unpaid' CHECK (status IN ('paid', 'unpaid')),
  notes TEXT,
  paid_at TIMESTAMPTZ,
  transaction_id UUID REFERENCES public.transactions(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (work_date, employee_id)
);

CREATE INDEX IF NOT EXISTS idx_daily_wage_payments_date ON public.daily_wage_payments(work_date DESC);

-- ============================================================================
-- 8. TABEL VILLAGE_REVENUES (Bagi Hasil & Setoran Pemasukan Desa — Khusus Admin)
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
-- 9. TABEL APP_SETTINGS (Tarif, Bagi Hasil, QRIS & Rekening Bank Terpusat)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.app_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  config JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- FUNGSI HELPER ROLE, LOGIN USERNAME & SINKRONISASI AUTH -> PUBLIC.USERS
-- ============================================================================
CREATE OR REPLACE FUNCTION public.get_current_user_role()
RETURNS user_role
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role user_role;
  v_email TEXT;
  v_meta_role TEXT;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NULL;
  END IF;

  -- 1. Cek berdasarkan auth_id
  SELECT role INTO v_role
  FROM public.users
  WHERE auth_id = auth.uid() AND is_active = TRUE
  LIMIT 1;

  IF v_role IS NOT NULL THEN
    RETURN v_role;
  END IF;

  -- 2. Cek berdasarkan email JWT (jika admin membuat profil di public.users lebih dulu)
  v_email := LOWER(COALESCE(auth.jwt() ->> 'email', ''));
  IF v_email <> '' THEN
    SELECT role INTO v_role
    FROM public.users
    WHERE LOWER(email) = v_email AND is_active = TRUE
    LIMIT 1;

    IF v_role IS NOT NULL THEN
      RETURN v_role;
    END IF;
  END IF;

  -- 3. Fallback ke metadata auth user jika belum tersinkron ke public.users
  v_meta_role := LOWER(COALESCE(
    auth.jwt() -> 'app_metadata' ->> 'role',
    auth.jwt() -> 'user_metadata' ->> 'role',
    ''
  ));

  IF v_meta_role IN ('admin', 'super_admin') THEN
    RETURN 'admin'::user_role;
  ELSIF v_meta_role = 'kasir' THEN
    RETURN 'kasir'::user_role;
  END IF;

  RETURN NULL;
END;
$$;

-- Helper lookup email dari username untuk halaman login
CREATE OR REPLACE FUNCTION public.lookup_login_email(p_identifier TEXT)
RETURNS TEXT
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT email
  FROM public.users
  WHERE LOWER(username) = LOWER(TRIM(p_identifier))
    AND is_active = TRUE
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.lookup_login_email(TEXT) TO anon, authenticated;

-- Trigger otomatis menyinkronkan user baru di auth.users ke public.users
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role user_role;
  v_raw_role TEXT;
  v_name TEXT;
  v_username TEXT;
BEGIN
  v_raw_role := LOWER(COALESCE(
    NEW.raw_app_meta_data ->> 'role',
    NEW.raw_user_meta_data ->> 'role',
    'kasir'
  ));
  v_role := CASE
    WHEN v_raw_role IN ('admin', 'super_admin') THEN 'admin'::user_role
    ELSE 'kasir'::user_role
  END;
  v_name := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'full_name'), ''),
    SPLIT_PART(COALESCE(NEW.email, 'staf'), '@', 1)
  );
  v_username := LOWER(REGEXP_REPLACE(
    SPLIT_PART(COALESCE(NEW.email, NEW.id::TEXT), '@', 1),
    '[^a-z0-9._-]',
    '',
    'g'
  ));

  INSERT INTO public.users (auth_id, full_name, username, email, role, is_active)
  VALUES (NEW.id, v_name, v_username, NEW.email, v_role, TRUE)
  ON CONFLICT (email) DO UPDATE
    SET auth_id = EXCLUDED.auth_id,
        updated_at = NOW();

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- ============================================================================
-- AKTIFKAN ROW LEVEL SECURITY (RLS) PADA SELURUH 9 TABEL
-- ============================================================================
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visitors_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rentals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employees_payroll ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_wage_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.village_revenues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

-- 1. Kebijakan RLS: USERS
DROP POLICY IF EXISTS "Admin akses penuh pada users" ON public.users;
CREATE POLICY "Admin akses penuh pada users"
  ON public.users FOR ALL
  TO authenticated
  USING (public.get_current_user_role() = 'admin')
  WITH CHECK (public.get_current_user_role() = 'admin');

DROP POLICY IF EXISTS "Kasir hanya dapat melihat profil sendiri" ON public.users;
CREATE POLICY "Kasir hanya dapat melihat profil sendiri"
  ON public.users FOR SELECT
  TO authenticated
  USING (
    auth_id = auth.uid()
    OR LOWER(email) = LOWER(COALESCE(auth.jwt() ->> 'email', ''))
  );

-- 2. Kebijakan RLS: VISITORS_TICKETS
DROP POLICY IF EXISTS "Admin akses penuh pada visitors_tickets" ON public.visitors_tickets;
CREATE POLICY "Admin akses penuh pada visitors_tickets"
  ON public.visitors_tickets FOR ALL
  TO authenticated
  USING (public.get_current_user_role() = 'admin')
  WITH CHECK (public.get_current_user_role() = 'admin');

DROP POLICY IF EXISTS "Kasir dapat membaca transaksi tiket" ON public.visitors_tickets;
CREATE POLICY "Kasir dapat membaca transaksi tiket"
  ON public.visitors_tickets FOR SELECT
  TO authenticated
  USING (public.get_current_user_role() = 'kasir');

DROP POLICY IF EXISTS "Kasir dapat mencatat transaksi tiket baru" ON public.visitors_tickets;
CREATE POLICY "Kasir dapat mencatat transaksi tiket baru"
  ON public.visitors_tickets FOR INSERT
  TO authenticated
  WITH CHECK (public.get_current_user_role() = 'kasir');

DROP POLICY IF EXISTS "Kasir dapat memperbarui transaksi penitipan" ON public.visitors_tickets;
CREATE POLICY "Kasir dapat memperbarui transaksi penitipan"
  ON public.visitors_tickets FOR UPDATE
  TO authenticated
  USING (public.get_current_user_role() = 'kasir')
  WITH CHECK (public.get_current_user_role() = 'kasir');

-- 3. Kebijakan RLS: SERVICES (Katalog Alat Sewa)
DROP POLICY IF EXISTS "Admin akses penuh kelola katalog services" ON public.services;
CREATE POLICY "Admin akses penuh kelola katalog services"
  ON public.services FOR ALL
  TO authenticated
  USING (public.get_current_user_role() = 'admin')
  WITH CHECK (public.get_current_user_role() = 'admin');

DROP POLICY IF EXISTS "Kasir hanya dapat membaca katalog alat aktif" ON public.services;
CREATE POLICY "Kasir hanya dapat membaca katalog alat aktif"
  ON public.services FOR SELECT
  TO authenticated
  USING (public.get_current_user_role() = 'kasir' AND is_active = TRUE);

DROP POLICY IF EXISTS "Kasir dapat memperbarui stok alat saat sewa atau pengembalian" ON public.services;
CREATE POLICY "Kasir dapat memperbarui stok alat saat sewa atau pengembalian"
  ON public.services FOR UPDATE
  TO authenticated
  USING (public.get_current_user_role() = 'kasir')
  WITH CHECK (public.get_current_user_role() = 'kasir');

-- 4. Kebijakan RLS: RENTALS (Penyewaan & Pengembalian)
DROP POLICY IF EXISTS "Admin akses penuh pada rentals" ON public.rentals;
CREATE POLICY "Admin akses penuh pada rentals"
  ON public.rentals FOR ALL
  TO authenticated
  USING (public.get_current_user_role() = 'admin')
  WITH CHECK (public.get_current_user_role() = 'admin');

DROP POLICY IF EXISTS "Kasir dapat melihat daftar penyewaan" ON public.rentals;
CREATE POLICY "Kasir dapat melihat daftar penyewaan"
  ON public.rentals FOR SELECT
  TO authenticated
  USING (public.get_current_user_role() = 'kasir');

DROP POLICY IF EXISTS "Kasir dapat mencatat transaksi sewa baru" ON public.rentals;
CREATE POLICY "Kasir dapat mencatat transaksi sewa baru"
  ON public.rentals FOR INSERT
  TO authenticated
  WITH CHECK (public.get_current_user_role() = 'kasir');

DROP POLICY IF EXISTS "Kasir dapat memproses pengembalian alat" ON public.rentals;
CREATE POLICY "Kasir dapat memproses pengembalian alat"
  ON public.rentals FOR UPDATE
  TO authenticated
  USING (public.get_current_user_role() = 'kasir')
  WITH CHECK (public.get_current_user_role() = 'kasir');

-- 5. Kebijakan RLS: TRANSACTIONS (Buku Besar Kas)
DROP POLICY IF EXISTS "Admin akses penuh pada transactions" ON public.transactions;
CREATE POLICY "Admin akses penuh pada transactions"
  ON public.transactions FOR ALL
  TO authenticated
  USING (public.get_current_user_role() = 'admin')
  WITH CHECK (public.get_current_user_role() = 'admin');

DROP POLICY IF EXISTS "Kasir dapat melihat pemasukan harian" ON public.transactions;
CREATE POLICY "Kasir dapat melihat pemasukan harian"
  ON public.transactions FOR SELECT
  TO authenticated
  USING (public.get_current_user_role() = 'kasir' AND type = 'income');

DROP POLICY IF EXISTS "Kasir dapat mencatat pemasukan harian tiket dan sewa" ON public.transactions;
CREATE POLICY "Kasir dapat mencatat pemasukan harian tiket dan sewa"
  ON public.transactions FOR INSERT
  TO authenticated
  WITH CHECK (
    public.get_current_user_role() = 'kasir'
    AND type = 'income'
    AND category IN ('Penitipan', 'Fasilitas MCK', 'Cas HP', 'Sewa Alat', 'Denda Sewa')
  );

DROP POLICY IF EXISTS "Kasir dapat memperbarui transaksi penitipan terakhir" ON public.transactions;
CREATE POLICY "Kasir dapat memperbarui transaksi penitipan terakhir"
  ON public.transactions FOR UPDATE
  TO authenticated
  USING (
    public.get_current_user_role() = 'kasir'
    AND type = 'income'
    AND reference_type = 'visitors_tickets'
  )
  WITH CHECK (
    public.get_current_user_role() = 'kasir'
    AND type = 'income'
    AND reference_type = 'visitors_tickets'
  );

DROP POLICY IF EXISTS "Kasir dapat membatalkan klik cepat MCK atau Cas HP" ON public.transactions;
CREATE POLICY "Kasir dapat membatalkan klik cepat MCK atau Cas HP"
  ON public.transactions FOR DELETE
  TO authenticated
  USING (
    public.get_current_user_role() = 'kasir'
    AND reference_type LIKE 'facility_%'
  );

-- 6. Kebijakan RLS: EMPLOYEES_PAYROLL (Khusus Admin)
DROP POLICY IF EXISTS "Hanya admin yang mengakses employees_payroll" ON public.employees_payroll;
CREATE POLICY "Hanya admin yang mengakses employees_payroll"
  ON public.employees_payroll FOR ALL
  TO authenticated
  USING (public.get_current_user_role() = 'admin')
  WITH CHECK (public.get_current_user_role() = 'admin');

-- 7. Kebijakan RLS: DAILY_WAGE_PAYMENTS (Khusus Admin)
DROP POLICY IF EXISTS "Hanya admin yang mengakses daily_wage_payments" ON public.daily_wage_payments;
CREATE POLICY "Hanya admin yang mengakses daily_wage_payments"
  ON public.daily_wage_payments FOR ALL
  TO authenticated
  USING (public.get_current_user_role() = 'admin')
  WITH CHECK (public.get_current_user_role() = 'admin');

-- 8. Kebijakan RLS: VILLAGE_REVENUES (Khusus Admin)
DROP POLICY IF EXISTS "Hanya admin yang mengakses village_revenues" ON public.village_revenues;
CREATE POLICY "Hanya admin yang mengakses village_revenues"
  ON public.village_revenues FOR ALL
  TO authenticated
  USING (public.get_current_user_role() = 'admin')
  WITH CHECK (public.get_current_user_role() = 'admin');

-- 9. Kebijakan RLS: APP_SETTINGS (Admin penuh, Kasir hanya baca tarif & QRIS)
DROP POLICY IF EXISTS "Admin akses penuh pada app_settings" ON public.app_settings;
CREATE POLICY "Admin akses penuh pada app_settings"
  ON public.app_settings FOR ALL
  TO authenticated
  USING (public.get_current_user_role() = 'admin')
  WITH CHECK (public.get_current_user_role() = 'admin');

DROP POLICY IF EXISTS "Kasir dapat membaca pengaturan tarif dan pembayaran" ON public.app_settings;
CREATE POLICY "Kasir dapat membaca pengaturan tarif dan pembayaran"
  ON public.app_settings FOR SELECT
  TO authenticated
  USING (public.get_current_user_role() = 'kasir');

-- ============================================================================
-- AKTIFKAN REALTIME PUBLICATION UNTUK SINKRONISASI LINTAS PERANGKAT
-- ============================================================================
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'visitors_tickets',
    'services',
    'rentals',
    'transactions',
    'employees_payroll',
    'daily_wage_payments',
    'village_revenues',
    'users',
    'app_settings'
  ] LOOP
    BEGIN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t);
    EXCEPTION
      WHEN duplicate_object THEN NULL;
      WHEN undefined_object THEN NULL;
    END;
  END LOOP;
END $$;
