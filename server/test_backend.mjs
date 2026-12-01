import assert from 'node:assert/strict';
import WebSocket from 'ws';

const BASE = 'http://127.0.0.1:4000';

// 1. Health check
const health = await fetch(`${BASE}/api/health`).then((r) => r.json());
assert.equal(health.ok, true);
assert.ok(health.drivers >= 20, `Expected >=20 drivers, got ${health.drivers}`);

// 2. Connect WebSocket & wait for initial state:sync
const events = [];
const ws = new WebSocket('ws://127.0.0.1:4000/ws');
await new Promise((resolve, reject) => {
  ws.on('open', resolve);
  ws.on('error', reject);
});
ws.on('message', (buf) => {
  events.push(JSON.parse(buf.toString()));
});

// 3. Automated driver allocation test (Chennai -> Bengaluru, Badi Car)
const alloc = await fetch(`${BASE}/api/bookings/auto-allocate`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({
    fromCity: 'Chennai',
    toCity: 'Bengaluru',
    mode: 'shared',
    passengers: 2,
    preferredCarType: 'Badi Car',
  }),
}).then((r) => r.json());
assert.equal(alloc.driver.city, 'Chennai');
assert.equal(alloc.driver.type, 'Badi Car');

// 4. Create booking with autoAllocate=true & verify WS notification broadcast
const created = await fetch(`${BASE}/api/bookings`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({
    autoAllocate: true,
    preferredCarType: 'Badi Car',
    passengerName: 'Backend QA',
    passengerPhone: '9876543210',
    pickupPoint: 'Central Station',
    from: 'Chennai',
    to: 'Bengaluru',
    passengers: 2,
    totalPaid: 2200,
  }),
}).then((r) => r.json());
assert.equal(created.booking.driverId, alloc.driver.id);
assert.equal(created.booking.otp.length, 4);

await new Promise((r) => setTimeout(r, 250));
assert.ok(
  events.some((e) => e.event === 'notification:push' && e.payload.title.includes(created.booking.bookingId)),
  'Expected WebSocket notification:push for created booking'
);

// 5. Server-side Owner PIN check (wrong PIN rejected, 1234 accepted)
const badPin = await fetch(`${BASE}/api/owner/verify`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ pin: '9999' }),
});
assert.equal(badPin.status, 403);
const goodPin = await fetch(`${BASE}/api/owner/verify`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ pin: '1234' }),
});
assert.equal(goodPin.status, 200);

// 6. Reset cleanly so demo DB starts fresh
const resetRes = await fetch(`${BASE}/api/reset`, { method: 'POST' }).then((r) => r.json());
assert.equal(resetRes.ok, true);
assert.equal(resetRes.state.bookings.length, 0);

ws.close();
console.log('ALL BACKEND + WS + ALLOCATION TESTS PASSED:', {
  allocatedDriver: alloc.driver.name,
  reason: alloc.reason,
  wsEventsReceived: events.length,
});
