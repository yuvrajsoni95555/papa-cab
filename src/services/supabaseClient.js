import { createClient } from '@supabase/supabase-js';
import { SEED_DRIVERS, getSeatsForType } from '../data/indiaData.js';

let cachedKey = '';
let cachedClient = null;

export function getSupabaseConfig() {
  let stored = {};
  try {
    stored = JSON.parse(localStorage.getItem('papacab_sync_config_v1') || '{}');
  } catch {
    stored = {};
  }
  const url = (stored.supabaseUrl || import.meta.env.VITE_SUPABASE_URL || '').trim();
  const anonKey = (stored.supabaseAnonKey || import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
  return { url, anonKey };
}

export function getSupabaseClient() {
  const { url, anonKey } = getSupabaseConfig();
  if (!url || !anonKey) return null;
  const sig = `${url}|${anonKey}`;
  if (sig !== cachedKey || !cachedClient) {
    cachedKey = sig;
    cachedClient = createClient(url, anonKey, {
      realtime: { params: { eventsPerSecond: 5 } },
    });
  }
  return cachedClient;
}

function mapDriverFromRow(r) {
  const totalSeats = Number(r.total_seats) || getSeatsForType(r.type);
  return {
    id: r.id,
    name: r.name,
    phone: r.phone,
    car: r.car,
    plate: r.plate,
    city: r.city,
    type: r.type,
    fare: Number(r.fare) || 650,
    rating: Number(r.rating) || 4.8,
    ratingCount: Number(r.rating_count) || 1,
    verified: Boolean(r.verified),
    allIndia: Boolean(r.all_india),
    totalSeats,
    seatsLeft: Number(r.seats_left ?? totalSeats),
    createdAt: r.created_at,
  };
}

function mapDriverToRow(d) {
  return {
    id: d.id,
    name: d.name,
    phone: d.phone,
    car: d.car,
    plate: d.plate,
    city: d.city,
    type: d.type,
    fare: Math.round(Number(d.fare) || 650),
    rating: Number(d.rating) || 4.8,
    rating_count: Number(d.ratingCount) || 1,
    verified: Boolean(d.verified),
    all_india: Boolean(d.allIndia),
    total_seats: Number(d.totalSeats) || getSeatsForType(d.type),
    seats_left: Number(d.seatsLeft ?? d.totalSeats ?? 4),
  };
}

function mapBookingFromRow(r) {
  return {
    id: r.id,
    bookingId: r.booking_id,
    otp: r.otp,
    driverId: r.driver_id,
    driverName: r.driver_name,
    driverPhone: r.driver_phone,
    driverCity: r.driver_city,
    car: r.car,
    plate: r.plate,
    passengerName: r.passenger_name,
    passengerPhone: r.passenger_phone,
    emergencyContact: r.emergency_contact || '',
    pickupPoint: r.pickup_point || '',
    from: r.from_city,
    to: r.to_city,
    distanceKm: r.distance_km,
    date: r.travel_date,
    mode: r.mode,
    passengers: Number(r.passengers) || 1,
    totalPaid: Number(r.total_paid) || 0,
    commission: Number(r.commission) || 0,
    paymentMethod: r.payment_method || 'UPI / Cash',
    status: r.status || 'Confirmed',
    ratingGiven: r.rating_given,
    createdAt: r.created_at,
  };
}

export async function fetchSupabaseState() {
  const sb = getSupabaseClient();
  if (!sb) return null;

  const [{ data: dRows, error: dErr }, { data: bRows, error: bErr }, { data: pRows }, { data: nRows }] =
    await Promise.all([
      sb.from('drivers').select('*').order('created_at', { ascending: false }),
      sb.from('bookings').select('*').order('created_at', { ascending: false }),
      sb.from('profiles').select('*').eq('id', 'default').maybeSingle(),
      sb.from('notifications').select('*').order('created_at', { ascending: false }).limit(25),
    ]);

  if (dErr) throw dErr;
  if (bErr) throw bErr;

  let drivers = (dRows || []).map(mapDriverFromRow);
  if (drivers.length === 0) {
    const seedRows = SEED_DRIVERS.map(mapDriverToRow);
    const { data: inserted } = await sb.from('drivers').upsert(seedRows).select('*');
    drivers = (inserted || seedRows).map(mapDriverFromRow);
  }

  return {
    drivers,
    bookings: (bRows || []).map(mapBookingFromRow),
    profile: pRows
      ? {
          name: pRows.name,
          mobile: pRows.mobile,
          emergency: pRows.emergency,
          homeCity: pRows.home_city,
          favFrom: pRows.fav_from,
          favTo: pRows.fav_to,
        }
      : null,
    notifications: nRows || [],
  };
}

export async function supabaseCreateDriver(driver) {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { error } = await sb.from('drivers').insert(mapDriverToRow(driver));
  if (error) throw error;
  await sb.from('notifications').insert({
    title: 'Naya Driver Juda',
    body: `${driver.name} (${driver.city}) ab Supabase par live hai.`,
    kind: 'driver',
  });
  return true;
}

export async function supabaseUpdateDriver(id, patch) {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const rowPatch = {};
  if (patch.name !== undefined) rowPatch.name = patch.name;
  if (patch.phone !== undefined) rowPatch.phone = patch.phone;
  if (patch.car !== undefined) rowPatch.car = patch.car;
  if (patch.plate !== undefined) rowPatch.plate = patch.plate;
  if (patch.city !== undefined) rowPatch.city = patch.city;
  if (patch.type !== undefined) rowPatch.type = patch.type;
  if (patch.fare !== undefined) rowPatch.fare = Number(patch.fare);
  if (patch.verified !== undefined) rowPatch.verified = Boolean(patch.verified);
  if (patch.seatsLeft !== undefined) rowPatch.seats_left = Number(patch.seatsLeft);
  if (patch.totalSeats !== undefined) rowPatch.total_seats = Number(patch.totalSeats);
  if (patch.rating !== undefined) rowPatch.rating = Number(patch.rating);
  if (patch.ratingCount !== undefined) rowPatch.rating_count = Number(patch.ratingCount);
  const { error } = await sb.from('drivers').update(rowPatch).eq('id', id);
  if (error) throw error;
  return true;
}

export async function supabaseDeleteDriver(id) {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { error } = await sb.from('drivers').delete().eq('id', id);
  if (error) throw error;
  return true;
}

export async function supabaseCreateBooking(booking, nextSeatsLeft) {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { error } = await sb.from('bookings').insert({
    id: booking.id,
    booking_id: booking.bookingId,
    otp: booking.otp,
    driver_id: booking.driverId,
    driver_name: booking.driverName,
    driver_phone: booking.driverPhone,
    driver_city: booking.driverCity,
    car: booking.car,
    plate: booking.plate,
    passenger_name: booking.passengerName,
    passenger_phone: booking.passengerPhone,
    emergency_contact: booking.emergencyContact,
    pickup_point: booking.pickupPoint || '',
    from_city: booking.from,
    to_city: booking.to,
    distance_km: booking.distanceKm,
    travel_date: booking.date,
    mode: booking.mode,
    passengers: booking.passengers,
    total_paid: booking.totalPaid,
    commission: booking.commission,
    payment_method: booking.paymentMethod,
    status: booking.status,
  });
  if (error) throw error;
  if (booking.driverId && nextSeatsLeft !== undefined) {
    await sb.from('drivers').update({ seats_left: nextSeatsLeft }).eq('id', booking.driverId);
  }
  await sb.from('notifications').insert({
    title: `Booking Pakki • ${booking.bookingId}`,
    body: `${booking.from} → ${booking.to} • Driver ${booking.driverName} • OTP ${booking.otp}`,
    kind: 'booking',
  });
  return true;
}

export async function supabaseUpdateBookingStatus(id, status, driverId, restoredSeatsLeft) {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { error } = await sb.from('bookings').update({ status }).eq('id', id);
  if (error) throw error;
  if (driverId && restoredSeatsLeft !== undefined) {
    await sb.from('drivers').update({ seats_left: restoredSeatsLeft }).eq('id', driverId);
  }
  return true;
}

export async function supabaseRateBooking(bookingId, stars, driverId, nextRating, nextCount) {
  const sb = getSupabaseClient();
  if (!sb) return null;
  await sb.from('bookings').update({ rating_given: stars }).eq('id', bookingId);
  if (driverId) {
    await sb.from('drivers').update({ rating: nextRating, rating_count: nextCount }).eq('id', driverId);
  }
  return true;
}

export async function supabaseSaveProfile(profile) {
  const sb = getSupabaseClient();
  if (!sb) return null;
  await sb.from('profiles').upsert({
    id: 'default',
    name: profile.name,
    mobile: profile.mobile,
    emergency: profile.emergency,
    home_city: profile.homeCity,
    fav_from: profile.favFrom,
    fav_to: profile.favTo,
  });
  return true;
}

export function subscribeSupabaseRealtime(onRefresh) {
  const sb = getSupabaseClient();
  if (!sb) return () => {};
  const channel = sb
    .channel('papa-cab-realtime')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'drivers' }, () => onRefresh())
    .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, () => onRefresh())
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications' }, (payload) =>
      onRefresh(payload.new)
    )
    .subscribe();
  return () => {
    sb.removeChannel(channel);
  };
}
