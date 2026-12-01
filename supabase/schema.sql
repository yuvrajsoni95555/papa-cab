-- CALL TAXI (Papa Cab) — Supabase PostgreSQL + Realtime Schema
-- Run this in your Supabase SQL Editor (https://supabase.com/dashboard)

create extension if not exists pgcrypto;

create table if not exists public.drivers (
  id text primary key,
  name text not null,
  phone text not null,
  car text not null,
  plate text not null,
  city text not null,
  type text not null,
  fare integer not null default 650,
  rating numeric(3,1) not null default 4.8,
  rating_count integer not null default 1,
  verified boolean not null default false,
  all_india boolean not null default true,
  total_seats integer not null default 4,
  seats_left integer not null default 4,
  created_at timestamptz not null default now()
);

create table if not exists public.bookings (
  id text primary key,
  booking_id text not null unique,
  otp text not null,
  driver_id text references public.drivers(id) on delete set null,
  driver_name text not null,
  driver_phone text not null,
  driver_city text not null,
  car text not null,
  plate text not null,
  passenger_name text not null,
  passenger_phone text not null,
  emergency_contact text default '',
  pickup_point text default '',
  from_city text not null,
  to_city text not null,
  distance_km integer,
  travel_date text not null,
  mode text not null default 'shared',
  passengers integer not null default 1,
  total_paid integer not null,
  commission integer not null,
  payment_method text not null default 'UPI / Cash',
  status text not null default 'Confirmed',
  rating_given integer,
  created_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id text primary key default 'default',
  name text not null default 'Vimal Soni',
  mobile text default '9829000001',
  emergency text default '9829000002',
  home_city text default 'Delhi',
  fav_from text default 'Delhi',
  fav_to text default 'Jaipur',
  updated_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  kind text not null default 'info',
  created_at timestamptz not null default now()
);

alter table public.drivers enable row level security;
alter table public.bookings enable row level security;
alter table public.profiles enable row level security;
alter table public.notifications enable row level security;

-- Public guest-mode policies (for no-login instant taxi booking; tighten with Auth for multi-tenant prod)
drop policy if exists "Allow public read/write drivers" on public.drivers;
create policy "Allow public read/write drivers" on public.drivers for all using (true) with check (true);

drop policy if exists "Allow public read/write bookings" on public.bookings;
create policy "Allow public read/write bookings" on public.bookings for all using (true) with check (true);

drop policy if exists "Allow public read/write profiles" on public.profiles;
create policy "Allow public read/write profiles" on public.profiles for all using (true) with check (true);

drop policy if exists "Allow public read/write notifications" on public.notifications;
create policy "Allow public read/write notifications" on public.notifications for all using (true) with check (true);

-- Enable Supabase Realtime replication
alter publication supabase_realtime add table public.drivers;
alter publication supabase_realtime add table public.bookings;
alter publication supabase_realtime add table public.notifications;
