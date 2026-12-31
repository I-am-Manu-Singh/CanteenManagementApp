-- CareerWill Kota Canteen — Supabase Schema
-- Run this in Supabase SQL Editor: https://supabase.com/dashboard/project/ycqrpkpfwpgshhgssfuc/sql

create table if not exists public.break_records (
  id text primary key,
  date text not null,
  shift text not null,
  break_id text not null,
  break_label text not null,
  floor_id text not null,
  staff_id text not null,
  staff_name text not null,
  opening_stock jsonb not null default '{}'::jsonb,
  transfers_in jsonb not null default '{}'::jsonb,
  transfers_out jsonb not null default '{}'::jsonb,
  closing_stock jsonb not null default '{}'::jsonb,
  wastage jsonb not null default '[]'::jsonb,
  sold_stock jsonb not null default '{}'::jsonb,
  notes_breakdown jsonb not null default '{}'::jsonb,
  coins_rs numeric not null default 0,
  floor_upi_rs numeric not null default 0,
  coupons_redeemed jsonb not null default '{}'::jsonb,
  expected_rs numeric not null default 0,
  cash_total_rs numeric not null default 0,
  coupons_total_rs numeric not null default 0,
  actual_total_rs numeric not null default 0,
  variance_rs numeric not null default 0,
  wastage_value_rs numeric not null default 0,
  status text not null default 'OK',
  opening_locked boolean not null default false,
  submitted_at text,
  manager_note text,
  created_at timestamptz not null default now()
);

create table if not exists public.refill_alerts (
  id text primary key,
  timestamp text not null,
  floor_id text not null,
  staff_id text not null,
  staff_name text not null,
  item_id text not null,
  alert_type text not null default 'low',
  qty integer not null default 0,
  claimed_by_floor text,
  message_hi text not null,
  status text not null default 'open',
  created_at timestamptz not null default now()
);

alter table public.refill_alerts
  add column if not exists alert_type text not null default 'low',
  add column if not exists qty integer not null default 0,
  add column if not exists claimed_by_floor text;

create table if not exists public.break_targets (
  id text primary key,
  floor_id text not null,
  break_id text not null,
  target_stock jsonb not null default '{}'::jsonb,
  carry_forward_stock jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.central_inventory (
  item_id text primary key,
  qty_in_stock integer not null default 0,
  min_threshold integer not null default 20,
  updated_at timestamptz not null default now()
);

create table if not exists public.supply_deliveries (
  id text primary key,
  date text not null,
  batch text not null,
  vendor_name text not null,
  vendor_phone text,
  item_id text not null,
  qty integer not null,
  unit_cost_rs numeric not null,
  transport_cost_rs numeric not null default 0,
  payment_status text not null default 'paid',
  due_days integer not null default 0,
  bill_photo_uri text,
  notes text,
  break_id text,
  delivery_time text,
  created_at timestamptz not null default now()
);

alter table public.supply_deliveries
  add column if not exists vendor_phone text,
  add column if not exists payment_status text not null default 'paid',
  add column if not exists due_days integer not null default 0,
  add column if not exists break_id text,
  add column if not exists delivery_time text;

create table if not exists public.student_prebookings (
  id text primary key,
  date text not null,
  student_name text not null,
  student_phone text not null,
  batch text not null,
  floor_id text not null,
  break_id text not null,
  item_id text not null,
  item_name text not null,
  qty integer not null,
  amount_rs numeric not null default 0,
  paid boolean not null default false,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

create table if not exists public.stock_transfers (
  id text primary key,
  timestamp text not null,
  date text not null,
  break_id text not null,
  from_floor text not null,
  to_floor text not null,
  item_id text not null,
  qty integer not null,
  runner_name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.coupon_batches (
  id text primary key,
  date text not null,
  bundle_name text not null,
  coupon_type text not null default 'samosa_yellow_12',
  serial_start integer,
  serial_end integer,
  student_name text,
  student_phone text,
  valid_from text,
  valid_to text,
  building_id text,
  cash_received_rs numeric not null,
  face_value_issued_rs numeric not null,
  coupon_count integer not null,
  cycle_label text not null,
  stage text not null default 'sold', -- printed | stamped | sold | destroyed
  created_at timestamptz not null default now()
);

alter table public.coupon_batches
  add column if not exists student_name text,
  add column if not exists student_phone text,
  add column if not exists valid_from text,
  add column if not exists valid_to text,
  add column if not exists building_id text;

create table if not exists public.menu_items (
  id text primary key,
  name_hi text not null,
  name_en text not null,
  price numeric not null,
  cost_price numeric not null,
  emoji text not null,
  category text not null,
  pre_pack_recommended boolean not null default false,
  is_active boolean not null default true
);

create table if not exists public.daily_checklists (
  date text primary key,
  coupons_destroyed boolean not null default false,
  cash_boxes_emptied boolean not null default false,
  upi_sub_ids_verified boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.staff_members (
  id text primary key,
  name_hi text not null,
  name_en text not null,
  avatar_emoji text not null default '👤',
  default_floor text not null,
  pin text not null,
  role text not null default 'staff',
  monthly_salary_rs numeric not null default 11000,
  created_at timestamptz not null default now()
);

create table if not exists public.break_slots (
  id text primary key,
  shift text not null,
  break_number integer not null,
  label_hi text not null,
  label_en text not null,
  start_time text not null,
  end_time text not null,
  start_minutes integer not null,
  end_minutes integer not null,
  active_floors jsonb not null default '[]'::jsonb,
  stagger_note_hi text,
  stagger_note_en text
);

create table if not exists public.floors (
  id text primary key,
  name_hi text not null,
  name_en text not null,
  short_label text not null,
  color text not null,
  merchant_sub_id text not null,
  rooms_morning text,
  rooms_evening text,
  recommended_staff_morning integer not null default 1,
  recommended_staff_evening integer not null default 1
);

create table if not exists public.redeemed_coupon_logs (
  serial integer primary key,
  coupon_type text not null,
  floor_id text not null,
  staff_name text not null,
  redeemed_at text not null,
  date text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.app_settings (
  id text primary key default 'default',
  theme_mode text not null default 'dark',
  active_coupon_cycle text not null default 'DEC 1-15',
  coupon_cycle_start text,
  coupon_cycle_end text,
  updated_at timestamptz not null default now()
);

alter table public.app_settings
  add column if not exists coupon_cycle_start text,
  add column if not exists coupon_cycle_end text;

create table if not exists public.student_dues (
  id text primary key,
  student_name text not null,
  mobile text not null,
  batch text not null,
  floor_id text not null,
  date text not null,
  amount_rs numeric not null,
  status text not null default 'pending',
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.buildings (
  id text primary key,
  name text not null,
  code text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.stock_handover_verifications (
  id text primary key,
  timestamp text not null,
  date text not null,
  break_id text not null,
  floor_id text not null,
  item_id text not null,
  qty_sent integer not null,
  manager_verified boolean not null default true,
  employee_verified boolean not null default false,
  employee_name text,
  created_at timestamptz not null default now()
);

create table if not exists public.upi_transactions (
  id text primary key,
  date text not null,
  time text not null,
  amount_rs numeric not null,
  provider text not null default 'upi',
  merchant_sub_id text not null,
  floor_id text not null,
  break_id text not null,
  utr text,
  created_at timestamptz not null default now()
);

create table if not exists public.coupon_definitions (
  id text primary key,
  name_hi text not null,
  name_en text not null,
  value_rs numeric not null,
  color_hex text not null default '#eab308',
  bg_hex text not null default 'rgba(234, 179, 8, 0.16)',
  cycle_label text not null default 'All Cycles'
);

-- Enable Row Level Security with open policies for Canteen App devices
alter table public.break_records enable row level security;
alter table public.refill_alerts enable row level security;
alter table public.supply_deliveries enable row level security;
alter table public.stock_transfers enable row level security;
alter table public.coupon_batches enable row level security;
alter table public.menu_items enable row level security;
alter table public.daily_checklists enable row level security;
alter table public.staff_members enable row level security;
alter table public.break_slots enable row level security;
alter table public.floors enable row level security;
alter table public.redeemed_coupon_logs enable row level security;
alter table public.app_settings enable row level security;
alter table public.student_dues enable row level security;
alter table public.buildings enable row level security;
alter table public.stock_handover_verifications enable row level security;
alter table public.upi_transactions enable row level security;
alter table public.coupon_definitions enable row level security;
alter table public.break_targets enable row level security;
alter table public.central_inventory enable row level security;
alter table public.student_prebookings enable row level security;

drop policy if exists "Allow all on break_records" on public.break_records;
create policy "Allow all on break_records" on public.break_records for all using (true) with check (true);
drop policy if exists "Allow all on refill_alerts" on public.refill_alerts;
create policy "Allow all on refill_alerts" on public.refill_alerts for all using (true) with check (true);
drop policy if exists "Allow all on supply_deliveries" on public.supply_deliveries;
create policy "Allow all on supply_deliveries" on public.supply_deliveries for all using (true) with check (true);
drop policy if exists "Allow all on stock_transfers" on public.stock_transfers;
create policy "Allow all on stock_transfers" on public.stock_transfers for all using (true) with check (true);
drop policy if exists "Allow all on coupon_batches" on public.coupon_batches;
create policy "Allow all on coupon_batches" on public.coupon_batches for all using (true) with check (true);
drop policy if exists "Allow all on menu_items" on public.menu_items;
create policy "Allow all on menu_items" on public.menu_items for all using (true) with check (true);
drop policy if exists "Allow all on daily_checklists" on public.daily_checklists;
create policy "Allow all on daily_checklists" on public.daily_checklists for all using (true) with check (true);
drop policy if exists "Allow all on staff_members" on public.staff_members;
create policy "Allow all on staff_members" on public.staff_members for all using (true) with check (true);
drop policy if exists "Allow all on break_slots" on public.break_slots;
create policy "Allow all on break_slots" on public.break_slots for all using (true) with check (true);
drop policy if exists "Allow all on floors" on public.floors;
create policy "Allow all on floors" on public.floors for all using (true) with check (true);
drop policy if exists "Allow all on redeemed_coupon_logs" on public.redeemed_coupon_logs;
create policy "Allow all on redeemed_coupon_logs" on public.redeemed_coupon_logs for all using (true) with check (true);
drop policy if exists "Allow all on app_settings" on public.app_settings;
create policy "Allow all on app_settings" on public.app_settings for all using (true) with check (true);
drop policy if exists "Allow all on student_dues" on public.student_dues;
create policy "Allow all on student_dues" on public.student_dues for all using (true) with check (true);
drop policy if exists "Allow all on buildings" on public.buildings;
create policy "Allow all on buildings" on public.buildings for all using (true) with check (true);
drop policy if exists "Allow all on stock_handover_verifications" on public.stock_handover_verifications;
create policy "Allow all on stock_handover_verifications" on public.stock_handover_verifications for all using (true) with check (true);
drop policy if exists "Allow all on upi_transactions" on public.upi_transactions;
create policy "Allow all on upi_transactions" on public.upi_transactions for all using (true) with check (true);
drop policy if exists "Allow all on coupon_definitions" on public.coupon_definitions;
create policy "Allow all on coupon_definitions" on public.coupon_definitions for all using (true) with check (true);
drop policy if exists "Allow all on break_targets" on public.break_targets;
create policy "Allow all on break_targets" on public.break_targets for all using (true) with check (true);
drop policy if exists "Allow all on central_inventory" on public.central_inventory;
create policy "Allow all on central_inventory" on public.central_inventory for all using (true) with check (true);
drop policy if exists "Allow all on student_prebookings" on public.student_prebookings;
create policy "Allow all on student_prebookings" on public.student_prebookings for all using (true) with check (true);

