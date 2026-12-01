import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { WebSocketServer } from 'ws';
import {
  SEED_DRIVERS,
  estimateRoute,
  getSeatsForType,
  todayISO,
} from '../src/data/indiaData.js';
import { allocateBestDriver } from './allocation.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, 'db.json');
const PORT = Number(process.env.PORT || 4000);
const OWNER_PIN = process.env.OWNER_PIN || '1234';

const DEFAULT_PROFILE = {
  name: 'Vimal Soni',
  mobile: '9829000001',
  emergency: '9829000002',
  homeCity: 'Delhi',
  favFrom: 'Delhi',
  favTo: 'Jaipur',
};

function normalizeDriver(raw) {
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
    plate: String(raw.plate || '').trim().toUpperCase(),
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

function defaultState() {
  return {
    drivers: SEED_DRIVERS.map(normalizeDriver),
    bookings: [],
    profile: { ...DEFAULT_PROFILE },
    notifications: [],
  };
}

function loadDb() {
  try {
    if (!fs.existsSync(DB_PATH)) {
      const init = defaultState();
      fs.writeFileSync(DB_PATH, JSON.stringify(init, null, 2));
      return init;
    }
    const parsed = JSON.parse(fs.readFileSync(DB_PATH, 'utf-8'));
    return {
      drivers: Array.isArray(parsed.drivers)
        ? parsed.drivers.map(normalizeDriver)
        : SEED_DRIVERS.map(normalizeDriver),
      bookings: Array.isArray(parsed.bookings) ? parsed.bookings : [],
      profile: { ...DEFAULT_PROFILE, ...(parsed.profile || {}) },
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
    };
  } catch {
    const init = defaultState();
    fs.writeFileSync(DB_PATH, JSON.stringify(init, null, 2));
    return init;
  }
}

let state = loadDb();
let persistTimer = null;

function persistDbImmediate() {
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2));
  fs.renameSync(tmpPath, DB_PATH);
}

function persistDb() {
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    persistTimer = null;
    fs.promises
      .writeFile(`${DB_PATH}.tmp`, JSON.stringify(state, null, 2))
      .then(() => fs.promises.rename(`${DB_PATH}.tmp`, DB_PATH))
      .catch(() => {});
  }, 40);
}

function pushNotification(title, body, kind = 'info') {
  const note = {
    id: `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title,
    body,
    kind,
    createdAt: new Date().toISOString(),
  };
  state.notifications = [note, ...state.notifications].slice(0, 30);
  return note;
}

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

function broadcast(event, payload) {
  const msg = JSON.stringify({ event, payload, timestamp: new Date().toISOString() });
  for (const client of wss.clients) {
    if (client.readyState === 1) {
      client.send(msg);
    }
  }
}

function syncAll(notification = null) {
  persistDb();
  broadcast('state:sync', state);
  if (notification) {
    broadcast('notification:push', notification);
  }
}

wss.on('connection', (ws) => {
  ws.send(JSON.stringify({ event: 'state:sync', payload: state }));
});

function requireOwner(req, res, next) {
  const pin = req.headers['x-owner-pin'] || req.body?.pin;
  if (String(pin || '') !== OWNER_PIN) {
    return res.status(403).json({ error: 'Galat Owner PIN' });
  }
  next();
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'papa-cab-realtime-backend',
    drivers: state.drivers.length,
    bookings: state.bookings.length,
    wsClients: wss.clients.size,
  });
});

app.get('/api/state', (_req, res) => {
  res.json(state);
});

app.post('/api/owner/verify', (req, res) => {
  const ok = String(req.body?.pin || '') === OWNER_PIN;
  if (!ok) return res.status(403).json({ ok: false, error: 'Galat PIN' });
  res.json({ ok: true });
});

app.post('/api/drivers', (req, res) => {
  const { name, mobile, phone, car, plate, city, type, fare, allIndia } = req.body || {};
  const finalPhone = String(phone || mobile || '').trim();
  if (!name?.trim() || finalPhone.length < 10 || !car?.trim() || !plate?.trim()) {
    return res.status(400).json({ error: 'Naam, 10-digit mobile, gaadi aur plate zaroori hai.' });
  }
  const totalSeats = getSeatsForType(type);
  const driver = normalizeDriver({
    id: `drv-${Date.now()}`,
    name: name.trim(),
    phone: finalPhone,
    car: car.trim(),
    plate: plate.trim().toUpperCase(),
    city: city || 'Delhi',
    type: type || 'Chhoti Car',
    fare: Math.max(100, Number(fare) || 650),
    verified: false,
    allIndia: allIndia !== undefined ? Boolean(allIndia) : true,
    totalSeats,
    seatsLeft: totalSeats,
  });
  state.drivers = [driver, ...state.drivers];
  const note = pushNotification(
    'Naya Driver Juda',
    `${driver.name} (${driver.city} • ${driver.car}) ab live hai.`,
    'driver'
  );
  syncAll(note);
  res.status(201).json({ driver, state });
});

app.patch('/api/drivers/:id', requireOwner, (req, res) => {
  const { id } = req.params;
  const idx = state.drivers.findIndex((d) => d.id === id);
  if (idx === -1) return res.status(404).json({ error: 'Driver nahi mila' });
  const existing = state.drivers[idx];
  const nextType = req.body.type ?? existing.type;
  const nextTotal = getSeatsForType(nextType);
  const updated = normalizeDriver({
    ...existing,
    ...req.body,
    type: nextType,
    totalSeats: nextTotal,
    seatsLeft: Math.min(existing.seatsLeft, nextTotal),
  });
  state.drivers[idx] = updated;
  const note = pushNotification('Driver Updated', `${updated.name} profile update hua.`, 'driver');
  syncAll(note);
  res.json({ driver: updated, state });
});

app.post('/api/drivers/:id/verify', requireOwner, (req, res) => {
  const { id } = req.params;
  const drv = state.drivers.find((d) => d.id === id);
  if (!drv) return res.status(404).json({ error: 'Driver nahi mila' });
  drv.verified = !drv.verified;
  const note = pushNotification(
    drv.verified ? 'Driver Verified' : 'Driver Unverified',
    `${drv.name} (${drv.city}) status updated.`,
    'driver'
  );
  syncAll(note);
  res.json({ driver: drv, state });
});

app.delete('/api/drivers/:id', requireOwner, (req, res) => {
  const { id } = req.params;
  const target = state.drivers.find((d) => d.id === id);
  if (!target) return res.status(404).json({ error: 'Driver nahi mila' });
  state.drivers = state.drivers.filter((d) => d.id !== id);
  const note = pushNotification('Driver Removed', `${target.name} list se hataya gaya.`, 'warning');
  syncAll(note);
  res.json({ ok: true, state });
});

app.post('/api/bookings/auto-allocate', (req, res) => {
  const { fromCity, toCity, mode, passengers, preferredCarType } = req.body || {};
  const match = allocateBestDriver({
    drivers: state.drivers,
    fromCity,
    toCity,
    mode,
    passengers,
    preferredCarType,
  });
  if (!match) {
    return res.status(404).json({ error: 'Is requirement ke liye koi seat khali nahi hai.' });
  }
  res.json(match);
});

app.post('/api/bookings', (req, res) => {
  const {
    driverId,
    autoAllocate,
    preferredCarType,
    passengerName,
    passengerPhone,
    emergencyContact,
    pickupPoint,
    from,
    to,
    date,
    mode = 'shared',
    passengers = 1,
    totalPaid,
    paymentMethod = 'UPI / Cash',
  } = req.body || {};

  if (!passengerName?.trim() || String(passengerPhone || '').trim().length < 10) {
    return res.status(400).json({ error: 'Naam aur sahi 10-digit mobile number likho.' });
  }

  let driver = state.drivers.find((d) => d.id === driverId);
  let allocationReason = null;

  if (!driver && autoAllocate) {
    const match = allocateBestDriver({
      drivers: state.drivers,
      fromCity: from,
      toCity: to,
      mode,
      passengers,
      preferredCarType,
    });
    if (match) {
      driver = match.driver;
      allocationReason = match.reason;
    }
  }

  if (!driver) {
    return res.status(404).json({ error: 'Koi eligible driver nahi mila.' });
  }

  const seatsNeeded = mode === 'private' ? driver.totalSeats : Math.max(1, Number(passengers) || 1);
  if (mode === 'shared' && driver.seatsLeft < seatsNeeded) {
    return res.status(409).json({ error: `Sirf ${driver.seatsLeft} seat khali hai.` });
  }
  if (mode === 'private' && driver.seatsLeft < driver.totalSeats) {
    return res.status(409).json({ error: 'Poori gaadi tabhi book hogi jab saari seats khali hon.' });
  }

  const routeInfo = estimateRoute(from, to);
  const otp = String(Math.floor(1000 + Math.random() * 9000));
  const finalAmount = Math.round(Number(totalPaid) || driver.fare * seatsNeeded);

  const booking = {
    id: `bk-${Date.now()}`,
    bookingId: `CT${Date.now().toString().slice(-7)}`,
    otp,
    driverId: driver.id,
    driverName: driver.name,
    driverPhone: driver.phone,
    driverCity: driver.city,
    car: driver.car,
    plate: driver.plate,
    passengerName: passengerName.trim(),
    passengerPhone: String(passengerPhone).trim(),
    emergencyContact: String(emergencyContact || '').trim(),
    pickupPoint: String(pickupPoint || '').trim(),
    from,
    to,
    distanceKm: routeInfo.distanceKm,
    date: date || todayISO(),
    mode,
    passengers: seatsNeeded,
    totalPaid: finalAmount,
    commission: Math.round(finalAmount * 0.06),
    paymentMethod,
    allocationReason,
    status: 'Confirmed',
    ratingGiven: null,
    createdAt: new Date().toISOString(),
  };

  driver.seatsLeft = Math.max(0, driver.seatsLeft - seatsNeeded);
  state.bookings = [booking, ...state.bookings];

  const note = pushNotification(
    `Booking Pakki • ${booking.bookingId}`,
    `${booking.from} → ${booking.to} • Driver ${booking.driverName} • OTP ${booking.otp}`,
    'booking'
  );
  syncAll(note);
  res.status(201).json({ booking, state });
});

const ALLOWED_BOOKING_STATUSES = new Set(['Confirmed', 'On Trip', 'Completed', 'Cancelled']);

app.patch('/api/bookings/:id/status', (req, res) => {
  const { id } = req.params;
  const { status } = req.body || {};
  if (!ALLOWED_BOOKING_STATUSES.has(status)) {
    return res.status(400).json({ error: 'Invalid booking status' });
  }
  const booking = state.bookings.find((b) => b.id === id || b.bookingId === id);
  if (!booking) return res.status(404).json({ error: 'Booking nahi mili' });

  const wasActive = booking.status === 'Confirmed' || booking.status === 'On Trip';
  const willRelease = status === 'Completed' || status === 'Cancelled';
  if (wasActive && willRelease && booking.driverId) {
    const drv = state.drivers.find((d) => d.id === booking.driverId);
    if (drv) {
      drv.seatsLeft = Math.min(drv.totalSeats, drv.seatsLeft + (Number(booking.passengers) || 1));
    }
  }
  booking.status = status;
  const note = pushNotification(
    `Ride ${status}`,
    `${booking.bookingId} (${booking.from} → ${booking.to}) ab ${status} hai.`,
    status === 'Cancelled' ? 'warning' : 'success'
  );
  syncAll(note);
  res.json({ booking, state });
});

app.post('/api/bookings/:id/rate', (req, res) => {
  const { id } = req.params;
  const stars = Math.max(1, Math.min(5, Number(req.body?.stars) || 5));
  const booking = state.bookings.find((b) => b.id === id || b.bookingId === id);
  if (!booking) return res.status(404).json({ error: 'Booking nahi mili' });
  if (!booking.ratingGiven) {
    booking.ratingGiven = stars;
    const drv = state.drivers.find((d) => d.id === booking.driverId);
    if (drv) {
      const count = (drv.ratingCount || 1) + 1;
      drv.rating = Math.round(((drv.rating * (drv.ratingCount || 1) + stars) / count) * 10) / 10;
      drv.ratingCount = count;
    }
  }
  const note = pushNotification('Driver Rated', `${booking.driverName} ko ${stars}★ rating mili.`, 'info');
  syncAll(note);
  res.json({ booking, state });
});

app.put('/api/profile', (req, res) => {
  state.profile = { ...state.profile, ...(req.body || {}) };
  syncAll();
  res.json({ profile: state.profile, state });
});

app.post('/api/sos', (req, res) => {
  const { bookingId, passengerName, from, to } = req.body || {};
  const note = pushNotification(
    '🚨 SOS ALERT',
    `${passengerName || 'Passenger'} ne SOS trigger kiya${bookingId ? ` (${bookingId}: ${from} → ${to})` : ''}!`,
    'sos'
  );
  syncAll(note);
  broadcast('sos:alert', note);
  res.json({ ok: true, note });
});

app.post('/api/reset', (_req, res) => {
  state = defaultState();
  persistDbImmediate();
  broadcast('state:sync', state);
  res.json({ ok: true, state });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`CALL TAXI Realtime Backend listening on http://127.0.0.1:${PORT} (WS: /ws)`);
});
