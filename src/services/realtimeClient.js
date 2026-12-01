import * as localDb from './storageDb.js';

const SYNC_KEY = 'papacab_sync_config_v1';

let supabaseModPromise = null;
function loadSupabaseMod() {
  if (!supabaseModPromise) {
    supabaseModPromise = import('./supabaseClient.js');
  }
  return supabaseModPromise;
}

export function getSyncConfig() {
  try {
    const saved = JSON.parse(localStorage.getItem(SYNC_KEY) || '{}');
    return {
      apiUrl: (saved.apiUrl ?? import.meta.env.VITE_API_URL ?? '').trim(),
      supabaseUrl: (saved.supabaseUrl ?? import.meta.env.VITE_SUPABASE_URL ?? '').trim(),
      supabaseAnonKey: (saved.supabaseAnonKey ?? import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim(),
    };
  } catch {
    return { apiUrl: '', supabaseUrl: '', supabaseAnonKey: '' };
  }
}

export function saveSyncConfig(next) {
  const merged = { ...getSyncConfig(), ...next };
  localStorage.setItem(SYNC_KEY, JSON.stringify(merged));
  return merged;
}

function getApiBase() {
  const { apiUrl } = getSyncConfig();
  if (apiUrl) return apiUrl.replace(/\/$/, '');
  if (typeof window !== 'undefined' && window.location.protocol.startsWith('http')) {
    return '';
  }
  return 'http://127.0.0.1:4000';
}

function getWsUrl() {
  const { apiUrl } = getSyncConfig();
  if (apiUrl) {
    return apiUrl.replace(/^http/, 'ws').replace(/\/$/, '') + '/ws';
  }
  if (typeof window !== 'undefined' && window.location.protocol.startsWith('http')) {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}/ws`;
  }
  return 'ws://127.0.0.1:4000/ws';
}

async function apiFetch(path, options = {}) {
  const base = getApiBase();
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(`${base}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        'content-type': 'application/json',
        ...(options.headers || {}),
      },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Server error (${res.status})`);
    }
    return data;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function bootstrapSync({ onState, onNotification, onModeChange }) {
  // 1. Lazy-load Supabase only if configured
  const cfg = getSyncConfig();
  if (cfg.supabaseUrl && cfg.supabaseAnonKey) {
    try {
      const sbMod = await loadSupabaseMod();
      if (sbMod.getSupabaseClient()) {
        const sbState = await sbMod.fetchSupabaseState();
        if (sbState) {
          onModeChange('supabase');
          onState(sbState);
          return sbMod.subscribeSupabaseRealtime(async (newNote) => {
            try {
              const refreshed = await sbMod.fetchSupabaseState();
              if (refreshed) onState(refreshed);
              if (newNote) onNotification(newNote);
            } catch {
              // ignore transient refresh failure
            }
          });
        }
      }
    } catch {
      // fall through to Node WS backend
    }
  }

  // 2. Connect to Node + WebSocket Realtime Backend with exponential backoff reconnect
  try {
    const state = await apiFetch('/api/state');
    onModeChange('realtime-ws');
    onState(state);

    let ws = null;
    let closed = false;
    let retryTimer = null;
    let retryDelay = 2000;

    const connectWs = () => {
      if (closed) return;
      try {
        ws = new WebSocket(getWsUrl());
        ws.onopen = () => {
          retryDelay = 2000;
          onModeChange('realtime-ws');
        };
        ws.onmessage = (evt) => {
          try {
            const msg = JSON.parse(evt.data);
            if (msg.event === 'state:sync' && msg.payload) {
              onState(msg.payload);
            } else if ((msg.event === 'notification:push' || msg.event === 'sos:alert') && msg.payload) {
              onNotification(msg.payload);
            }
          } catch {
            // ignore malformed ws frame
          }
        };
        ws.onclose = () => {
          if (closed) return;
          onModeChange('local');
          retryTimer = window.setTimeout(() => {
            retryDelay = Math.min(15000, retryDelay * 2);
            connectWs();
          }, retryDelay);
        };
      } catch {
        // WS optional
      }
    };

    connectWs();

    return () => {
      closed = true;
      if (retryTimer) window.clearTimeout(retryTimer);
      try {
        ws?.close();
      } catch {
        // ignore
      }
    };
  } catch {
    onModeChange('local');
    return () => {};
  }
}

export async function syncCreateDriver(mode, driverForm) {
  if (mode === 'supabase') {
    const sbMod = await loadSupabaseMod();
    const res = localDb.createDriver(driverForm);
    await sbMod.supabaseCreateDriver(res.driver);
    const sbState = await sbMod.fetchSupabaseState();
    return { driver: res.driver, state: sbState };
  }
  if (mode === 'realtime-ws') {
    return await apiFetch('/api/drivers', {
      method: 'POST',
      body: JSON.stringify(driverForm),
    });
  }
  const res = localDb.createDriver(driverForm);
  return { driver: res.driver, state: { drivers: res.drivers } };
}

export async function syncCreateBooking(mode, payload) {
  if (mode === 'supabase') {
    const sbMod = await loadSupabaseMod();
    const res = localDb.createBooking(payload);
    const nextSeats = res.drivers.find((d) => d.id === payload.driver.id)?.seatsLeft;
    await sbMod.supabaseCreateBooking(res.booking, nextSeats);
    const sbState = await sbMod.fetchSupabaseState();
    return { booking: res.booking, state: sbState };
  }
  if (mode === 'realtime-ws') {
    return await apiFetch('/api/bookings', {
      method: 'POST',
      body: JSON.stringify({
        ...payload,
        driverId: payload.driver?.id,
      }),
    });
  }
  const res = localDb.createBooking(payload);
  return { booking: res.booking, state: { drivers: res.drivers, bookings: res.bookings } };
}

export async function syncUpdateBookingStatus(mode, booking, status, drivers) {
  if (mode === 'supabase') {
    const sbMod = await loadSupabaseMod();
    const wasActive = booking.status === 'Confirmed' || booking.status === 'On Trip';
    const willRelease = status === 'Completed' || status === 'Cancelled';
    let nextSeats;
    if (wasActive && willRelease && booking.driverId) {
      const drv = drivers.find((d) => d.id === booking.driverId);
      if (drv) nextSeats = Math.min(drv.totalSeats, drv.seatsLeft + (Number(booking.passengers) || 1));
    }
    await sbMod.supabaseUpdateBookingStatus(booking.id, status, booking.driverId, nextSeats);
    const sbState = await sbMod.fetchSupabaseState();
    return { state: sbState };
  }
  if (mode === 'realtime-ws') {
    return await apiFetch(`/api/bookings/${encodeURIComponent(booking.id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  }
  const res = localDb.updateBookingStatus(booking.id, status);
  return { state: { drivers: res.drivers, bookings: res.bookings } };
}

export async function syncRateBooking(mode, booking, stars, drivers) {
  if (mode === 'supabase') {
    const sbMod = await loadSupabaseMod();
    const drv = drivers.find((d) => d.id === booking.driverId);
    let nextRating = drv?.rating || 4.8;
    let nextCount = drv?.ratingCount || 1;
    if (drv && !booking.ratingGiven) {
      nextCount = (drv.ratingCount || 1) + 1;
      nextRating = Math.round(((drv.rating * (drv.ratingCount || 1) + stars) / nextCount) * 10) / 10;
    }
    await sbMod.supabaseRateBooking(booking.id, stars, booking.driverId, nextRating, nextCount);
    const sbState = await sbMod.fetchSupabaseState();
    return { state: sbState };
  }
  if (mode === 'realtime-ws') {
    return await apiFetch(`/api/bookings/${encodeURIComponent(booking.id)}/rate`, {
      method: 'POST',
      body: JSON.stringify({ stars }),
    });
  }
  const res = localDb.rateBookingDriver(booking.id, stars);
  return { state: { drivers: res.drivers, bookings: res.bookings } };
}

export async function syncOwnerAction(mode, action, { id, patch, pin, driver }) {
  if (mode === 'supabase') {
    const sbMod = await loadSupabaseMod();
    if (action === 'verify') await sbMod.supabaseUpdateDriver(id, { verified: !driver.verified });
    else if (action === 'update') await sbMod.supabaseUpdateDriver(id, patch);
    else if (action === 'delete') await sbMod.supabaseDeleteDriver(id);
    const sbState = await sbMod.fetchSupabaseState();
    return { state: sbState };
  }
  if (mode === 'realtime-ws') {
    const headers = { 'x-owner-pin': pin || '1234' };
    if (action === 'verify') {
      return await apiFetch(`/api/drivers/${encodeURIComponent(id)}/verify`, {
        method: 'POST',
        headers,
      });
    }
    if (action === 'update') {
      return await apiFetch(`/api/drivers/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify(patch),
      });
    }
    if (action === 'delete') {
      return await apiFetch(`/api/drivers/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers,
      });
    }
  }
  if (action === 'verify') return { state: { drivers: localDb.toggleVerifyDriver(id) } };
  if (action === 'update') return { state: { drivers: localDb.updateDriver(id, patch) } };
  if (action === 'delete') return { state: { drivers: localDb.deleteDriver(id) } };
  return { state: {} };
}

export async function syncSaveProfile(mode, profile) {
  localDb.saveProfile(profile);
  if (mode === 'supabase') {
    const sbMod = await loadSupabaseMod();
    await sbMod.supabaseSaveProfile(profile);
    return { profile };
  }
  if (mode === 'realtime-ws') {
    return await apiFetch('/api/profile', {
      method: 'PUT',
      body: JSON.stringify(profile),
    });
  }
  return { profile };
}

export async function syncTriggerSos(mode, payload) {
  if (mode === 'realtime-ws') {
    try {
      return await apiFetch('/api/sos', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    } catch {
      return null;
    }
  }
  return null;
}

export async function syncVerifyOwnerPin(mode, pin) {
  if (mode === 'realtime-ws') {
    const res = await apiFetch('/api/owner/verify', {
      method: 'POST',
      body: JSON.stringify({ pin }),
    });
    return Boolean(res.ok);
  }
  return pin === '1234';
}

export async function syncResetAll(mode) {
  const res = localDb.resetAllData();
  if (mode === 'realtime-ws') {
    return await apiFetch('/api/reset', { method: 'POST' });
  }
  return { state: res };
}
