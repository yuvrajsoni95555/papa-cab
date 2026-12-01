import { SEED_DRIVERS, getSeatsForType, todayISO } from '../data/indiaData.js';

const KEYS = {
  drivers: 'papacab_drivers_v1',
  bookings: 'papacab_bookings_v1',
  profile: 'papacab_profile_v1',
};

const DEFAULT_PROFILE = {
  name: 'Vimal Soni',
  mobile: '9829000001',
  emergency: '9829000002',
  homeCity: 'Delhi',
  favFrom: 'Delhi',
  favTo: 'Jaipur',
};

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

export function normalizeDriver(raw) {
  const totalSeats = Number(raw.totalSeats) || getSeatsForType(raw.type);
  const seatsLeft =
    raw.seatsLeft !== undefined
      ? Math.max(0, Math.min(totalSeats, Number(raw.seatsLeft)))
      : totalSeats;
  return {
    id: raw.id || `drv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: raw.name || 'Driver',
    phone: String(raw.phone || raw.mobile || '').trim(),
    car: raw.car || raw.type || 'Swift Dzire',
    plate: String(raw.plate || '').trim(),
    city: raw.city || 'Delhi',
    type: raw.type || 'Chhoti Car',
    fare: Number(raw.fare) || 650,
    rating: Number(raw.rating) || 4.8,
    ratingCount: Number(raw.ratingCount) || 1,
    verified: Boolean(raw.verified),
    allIndia: raw.allIndia !== undefined ? Boolean(raw.allIndia) : true,
    totalSeats,
    seatsLeft,
    createdAt: raw.createdAt || new Date().toISOString(),
  };
}

export function initDatabase() {
  let drivers = readJson(KEYS.drivers, null);
  if (!Array.isArray(drivers) || drivers.length === 0) {
    drivers = SEED_DRIVERS.map((d) => normalizeDriver(d));
    writeJson(KEYS.drivers, drivers);
  } else {
    drivers = drivers.map(normalizeDriver);
  }

  let bookings = readJson(KEYS.bookings, null);
  if (!Array.isArray(bookings)) {
    bookings = [];
    writeJson(KEYS.bookings, bookings);
  }

  let profile = readJson(KEYS.profile, null);
  if (!profile || typeof profile !== 'object') {
    profile = { ...DEFAULT_PROFILE };
    writeJson(KEYS.profile, profile);
  }

  return { drivers, bookings, profile };
}

export function listDrivers() {
  return readJson(KEYS.drivers, []).map(normalizeDriver);
}

export function listBookings() {
  return readJson(KEYS.bookings, []);
}

export function getProfile() {
  return { ...DEFAULT_PROFILE, ...readJson(KEYS.profile, {}) };
}

export function saveProfile(nextProfile) {
  const merged = { ...getProfile(), ...nextProfile };
  writeJson(KEYS.profile, merged);
  return merged;
}

export function createDriver(input) {
  const drivers = listDrivers();
  const totalSeats = getSeatsForType(input.type);
  const driver = normalizeDriver({
    id: `drv-${Date.now()}`,
    name: input.name.trim(),
    phone: input.mobile.trim(),
    car: input.car.trim(),
    plate: input.plate.trim().toUpperCase(),
    city: input.city,
    type: input.type,
    fare: Math.max(100, Number(input.fare) || 650),
    rating: 4.8,
    ratingCount: 1,
    verified: false,
    allIndia: input.allIndia !== undefined ? input.allIndia : true,
    totalSeats,
    seatsLeft: totalSeats,
    createdAt: new Date().toISOString(),
  });
  const updated = [driver, ...drivers];
  writeJson(KEYS.drivers, updated);
  return { driver, drivers: updated };
}

export function updateDriver(id, patch) {
  const drivers = listDrivers();
  const updated = drivers.map((d) => {
    if (d.id !== id) return d;
    const nextType = patch.type ?? d.type;
    const nextTotal = getSeatsForType(nextType);
    const nextLeft =
      patch.seatsLeft !== undefined
        ? Math.max(0, Math.min(nextTotal, Number(patch.seatsLeft)))
        : Math.min(d.seatsLeft, nextTotal);
    return normalizeDriver({
      ...d,
      ...patch,
      type: nextType,
      totalSeats: nextTotal,
      seatsLeft: nextLeft,
    });
  });
  writeJson(KEYS.drivers, updated);
  return updated;
}

export function deleteDriver(id) {
  const updated = listDrivers().filter((d) => d.id !== id);
  writeJson(KEYS.drivers, updated);
  return updated;
}

export function toggleVerifyDriver(id) {
  const drivers = listDrivers();
  const updated = drivers.map((d) => (d.id === id ? { ...d, verified: !d.verified } : d));
  writeJson(KEYS.drivers, updated);
  return updated;
}

export function generateOtp() {
  return String(Math.floor(1000 + Math.random() * 9000));
}

export function createBooking({
  driver,
  passengerName,
  passengerPhone,
  emergencyContact,
  pickupPoint,
  from,
  to,
  date,
  mode,
  passengers,
  totalPaid,
  distanceKm,
  paymentMethod,
}) {
  const drivers = listDrivers();
  const targetDriver = drivers.find((d) => d.id === driver.id);
  const seatsNeeded = mode === 'private' ? targetDriver?.totalSeats || driver.totalSeats : passengers;

  if (targetDriver && targetDriver.seatsLeft < seatsNeeded && mode === 'shared') {
    throw new Error(`Sirf ${targetDriver.seatsLeft} seat khali hai is gaadi me.`);
  }
  if (targetDriver && mode === 'private' && targetDriver.seatsLeft < targetDriver.totalSeats) {
    throw new Error('Poori gaadi tabhi book hogi jab saari seats khali hon.');
  }

  const booking = {
    id: `bk-${Date.now()}`,
    bookingId: `CT${Date.now().toString().slice(-7)}`,
    otp: generateOtp(),
    driverId: driver.id,
    driverName: driver.name,
    driverPhone: driver.phone,
    driverCity: driver.city,
    car: driver.car,
    plate: driver.plate,
    passengerName: passengerName.trim(),
    passengerPhone: passengerPhone.trim(),
    emergencyContact: emergencyContact.trim(),
    pickupPoint: String(pickupPoint || '').trim(),
    from,
    to,
    distanceKm: distanceKm ?? null,
    date: date || todayISO(),
    mode,
    passengers: seatsNeeded,
    totalPaid: Math.round(totalPaid),
    commission: Math.round(totalPaid * 0.06),
    paymentMethod: paymentMethod || 'Cash / UPI',
    status: 'Confirmed',
    ratingGiven: null,
    createdAt: new Date().toISOString(),
  };

  const nextDrivers = drivers.map((d) =>
    d.id === driver.id
      ? { ...d, seatsLeft: Math.max(0, d.seatsLeft - seatsNeeded) }
      : d
  );
  const bookings = [booking, ...listBookings()];
  writeJson(KEYS.drivers, nextDrivers);
  writeJson(KEYS.bookings, bookings);

  return { booking, drivers: nextDrivers, bookings };
}

export function updateBookingStatus(bookingId, nextStatus) {
  const bookings = listBookings();
  const target = bookings.find((b) => b.id === bookingId || b.bookingId === bookingId);
  if (!target) return { drivers: listDrivers(), bookings };

  const wasActive = target.status === 'Confirmed' || target.status === 'On Trip';
  const willRelease = nextStatus === 'Completed' || nextStatus === 'Cancelled';

  let nextDrivers = listDrivers();
  if (wasActive && willRelease && target.driverId) {
    nextDrivers = nextDrivers.map((d) =>
      d.id === target.driverId
        ? { ...d, seatsLeft: Math.min(d.totalSeats, d.seatsLeft + (Number(target.passengers) || 1)) }
        : d
    );
    writeJson(KEYS.drivers, nextDrivers);
  }

  const nextBookings = bookings.map((b) =>
    b.id === target.id ? { ...b, status: nextStatus } : b
  );
  writeJson(KEYS.bookings, nextBookings);

  return { drivers: nextDrivers, bookings: nextBookings };
}

export function rateBookingDriver(bookingId, stars) {
  const bookings = listBookings();
  const target = bookings.find((b) => b.id === bookingId || b.bookingId === bookingId);
  if (!target || target.ratingGiven) {
    return { drivers: listDrivers(), bookings };
  }

  const nextBookings = bookings.map((b) =>
    b.id === target.id ? { ...b, ratingGiven: stars } : b
  );
  writeJson(KEYS.bookings, nextBookings);

  const nextDrivers = listDrivers().map((d) => {
    if (d.id !== target.driverId) return d;
    const count = (d.ratingCount || 1) + 1;
    const avg = ((d.rating * (d.ratingCount || 1)) + stars) / count;
    return { ...d, rating: Math.round(avg * 10) / 10, ratingCount: count };
  });
  writeJson(KEYS.drivers, nextDrivers);

  return { drivers: nextDrivers, bookings: nextBookings };
}

export function resetAllData() {
  const drivers = SEED_DRIVERS.map((d) => normalizeDriver(d));
  const bookings = [];
  const profile = { ...DEFAULT_PROFILE };
  writeJson(KEYS.drivers, drivers);
  writeJson(KEYS.bookings, bookings);
  writeJson(KEYS.profile, profile);
  return { drivers, bookings, profile };
}
