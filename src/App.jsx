import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import {
  Bell,
  Car,
  Clock3,
  Download,
  Languages,
  ListChecks,
  Map as MapIcon,
  Search,
  UserRound,
  X,
} from 'lucide-react';
import {
  CAR_TYPES,
  INDIAN_CITIES,
  LANGUAGES,
  TRANSLATIONS,
  findNearestCity,
  isValidIndianMobile,
  normalizeIndianPhone,
  todayISO,
} from './data/indiaData';
import * as db from './services/storageDb';
import { checkLatestGithubRelease } from './services/updateChecker';
import {
  bootstrapSync,
  syncCreateBooking,
  syncCreateDriver,
  syncOwnerAction,
  syncRateBooking,
  syncResetAll,
  syncSaveProfile,
  syncTriggerSos,
  syncUpdateBookingStatus,
  syncVerifyOwnerPin,
} from './services/realtimeClient';
import SearchTab from './components/SearchTab';

const MapTab = lazy(() => import('./components/MapTab'));
const DriversTab = lazy(() => import('./components/DriversTab'));
const RidesTab = lazy(() => import('./components/RidesTab'));
const ProfileTab = lazy(() => import('./components/ProfileTab'));

class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 text-center">
          <p className="font-bold text-[15px]">Kuch technical error aa gaya.</p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false })}
            className="mt-3 bg-dual-tone px-4 py-2 rounded-xl font-bold text-[13px]"
          >
            Dobara Load Karo
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const [initialData] = useState(() => db.initDatabase());
  const [language, setLanguage] = useState(() => {
    try {
      return localStorage.getItem('papacab_lang_v1') || 'Hinglish';
    } catch {
      return 'Hinglish';
    }
  });
  const [activeTab, setActiveTab] = useState('search');

  const [syncMode, setSyncMode] = useState('local');
  const [syncEpoch, setSyncEpoch] = useState(0);
  const [drivers, setDrivers] = useState(initialData.drivers);
  const [bookings, setBookings] = useState(initialData.bookings);
  const [profile, setProfile] = useState(initialData.profile);
  const [notifications, setNotifications] = useState([]);
  const [liveToast, setLiveToast] = useState(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [appUpdate, setAppUpdate] = useState(null);

  const [userCoords, setUserCoords] = useState(null);
  const [gpsBusy, setGpsBusy] = useState(false);
  const [gpsNotice, setGpsNotice] = useState('');

  const [fromCity, setFromCity] = useState(initialData.profile.favFrom || 'Delhi');
  const [toCity, setToCity] = useState(initialData.profile.favTo || 'Jaipur');
  const [travelDate, setTravelDate] = useState(todayISO());
  const [passengers, setPassengers] = useState(1);
  const [rideMode, setRideMode] = useState('shared');
  const [carTypeId, setCarTypeId] = useState('chhoti');
  const [carFilter, setCarFilter] = useState('Sabhi');
  const [selectedDriver, setSelectedDriver] = useState(initialData.drivers[0] || null);

  const [passengerForm, setPassengerForm] = useState({
    name: initialData.profile.name || 'Vimal Soni',
    mobile: initialData.profile.mobile || '',
    emergency: initialData.profile.emergency || '',
    pickupPoint: '',
  });
  const [bookingBusy, setBookingBusy] = useState(false);
  const [bookingMsg, setBookingMsg] = useState('');
  const [latestBooking, setLatestBooking] = useState(null);

  const [cityFilter, setCityFilter] = useState('Sabhi');
  const [driverForm, setDriverForm] = useState({
    name: '',
    mobile: '',
    car: '',
    plate: '',
    city: 'Delhi',
    type: 'Chhoti Car',
    fare: '650',
    allIndia: true,
  });
  const [driverBusy, setDriverBusy] = useState(false);
  const [driverMsg, setDriverMsg] = useState('');
  const [savedDriverCard, setSavedDriverCard] = useState(null);

  const [selectedMapIdx, setSelectedMapIdx] = useState(0);
  const [mapStatusMsg, setMapStatusMsg] = useState('');
  const [routeFrom, setRouteFrom] = useState(initialData.profile.favFrom || 'Delhi');
  const [routeTo, setRouteTo] = useState(initialData.profile.favTo || 'Jaipur');
  const [showRoute, setShowRoute] = useState(false);
  const [trackedBookingId, setTrackedBookingId] = useState(null);
  const [trackingProgress, setTrackingProgress] = useState(18);
  const [trackingPaused, setTrackingPaused] = useState(false);
  const [sosOpen, setSosOpen] = useState(false);

  const pendingScrollIdRef = useRef(null);
  const t = TRANSLATIONS[language] || TRANSLATIONS.Hinglish;

  const pushLocalNotification = useCallback((note) => {
    if (!note) return;
    const item = {
      id: note.id || `ntf-${Date.now()}`,
      title: note.title || 'CALL TAXI Update',
      body: note.body || '',
      kind: note.kind || 'info',
      createdAt: note.createdAt || new Date().toISOString(),
    };
    setNotifications((prev) => [item, ...prev.filter((n) => n.id !== item.id)].slice(0, 25));
    setLiveToast(item);
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try {
        new Notification(item.title, { body: item.body });
      } catch {
        // ignore browser notification errors inside WebView
      }
    }
  }, []);

  useEffect(() => {
    if (!liveToast) return;
    const timer = window.setTimeout(() => setLiveToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [liveToast]);

  // Automatic startup version check against GitHub Releases
  useEffect(() => {
    let mounted = true;
    checkLatestGithubRelease().then((res) => {
      if (mounted && res?.hasUpdate) {
        setAppUpdate(res);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const applyServerState = useCallback((nextState) => {
    if (!nextState) return;
    if (Array.isArray(nextState.drivers)) setDrivers(nextState.drivers);
    if (Array.isArray(nextState.bookings)) setBookings(nextState.bookings);
    if (nextState.profile) setProfile((prev) => ({ ...prev, ...nextState.profile }));
    if (Array.isArray(nextState.notifications)) setNotifications(nextState.notifications);
  }, []);

  useEffect(() => {
    let cleanup = () => {};
    let active = true;
    bootstrapSync({
      onState: (s) => {
        if (active) applyServerState(s);
      },
      onNotification: (n) => {
        if (active) pushLocalNotification(n);
      },
      onModeChange: (m) => {
        if (active) setSyncMode(m);
      },
    }).then((unsub) => {
      if (active) cleanup = unsub || (() => {});
      else unsub?.();
    });
    return () => {
      active = false;
      cleanup();
    };
  }, [syncEpoch, applyServerState, pushLocalNotification]);

  useEffect(() => {
    const onStorage = () => {
      if (syncMode === 'local') {
        setDrivers(db.listDrivers());
        setBookings(db.listBookings());
        setProfile(db.getProfile());
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [syncMode]);

  useEffect(() => {
    if (trackingPaused) return;
    const timer = window.setInterval(() => {
      setTrackingProgress((prev) => (prev >= 96 ? 8 : prev + 4));
    }, 1500);
    return () => window.clearInterval(timer);
  }, [trackingPaused]);

  useEffect(() => {
    if (!pendingScrollIdRef.current) return;
    const id = pendingScrollIdRef.current;
    pendingScrollIdRef.current = null;
    const timer = window.setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
    return () => window.clearTimeout(timer);
  }, [activeTab]);

  useEffect(() => {
    if (!selectedDriver && drivers.length > 0) {
      setSelectedDriver(drivers[0]);
      return;
    }
    if (selectedDriver) {
      const fresh = drivers.find((d) => d.id === selectedDriver.id);
      if (fresh && fresh !== selectedDriver) setSelectedDriver(fresh);
      else if (!fresh) setSelectedDriver(drivers[0] || null);
    }
  }, [drivers, selectedDriver]);

  const activeTrackingBooking =
    bookings.find((b) => b.id === trackedBookingId) ||
    bookings.find((b) => b.status === 'Confirmed' || b.status === 'On Trip') ||
    null;

  function handleDetectGps() {
    if (!navigator.geolocation) {
      setGpsNotice('GPS is device par supported nahi hai.');
      return;
    }
    setGpsBusy(true);
    setGpsNotice('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        setUserCoords({ lat: latitude, lng: longitude });
        const nearest = findNearestCity(latitude, longitude);
        setFromCity(nearest.city);
        setRouteFrom(nearest.city);
        setGpsNotice(`GPS detected: ${nearest.city} (~${nearest.distanceKm} km from hub)`);
        setGpsBusy(false);
      },
      () => {
        setGpsNotice('GPS permission deny hui — city dropdown se chunno.');
        setGpsBusy(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }

  function handleSelectCarType(nextCarId, syncDriver) {
    setCarTypeId(nextCarId);
    if (!syncDriver) return;
    const carObj = CAR_TYPES.find((c) => c.id === nextCarId);
    if (!carObj) return;
    const match =
      drivers.find((d) => d.type === carObj.name && (d.city === fromCity || d.city === toCity)) ||
      drivers.find((d) => d.type === carObj.name);
    if (match) setSelectedDriver(match);
  }

  function handleViewOnMap(driver) {
    const idx = drivers.findIndex((d) => d.id === driver.id);
    if (idx >= 0) {
      setSelectedMapIdx(idx);
      setMapStatusMsg(`${driver.name} • ${driver.car} (${driver.city}) — map par pin ${idx + 1} highlight hai.`);
    }
    setActiveTab('map');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleTrackBooking(booking) {
    setTrackedBookingId(booking.id);
    setRouteFrom(booking.from);
    setRouteTo(booking.to);
    setShowRoute(true);
    setTrackingPaused(false);
    const idx = drivers.findIndex((d) => d.id === booking.driverId);
    if (idx >= 0) setSelectedMapIdx(idx);
    setMapStatusMsg(
      `Live tracking: ${booking.driverName} (${booking.from} → ${booking.to}) • OTP ${booking.otp}`
    );
    setActiveTab('map');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleCreateBooking({ driver, passengers: seatCount, totalPaid, distanceKm, paymentMethod }) {
    if (!passengerForm.name.trim() || !isValidIndianMobile(passengerForm.mobile)) {
      setBookingMsg('Naam aur sahi 10-digit Indian mobile number (6-9 se shuru) likho.');
      return;
    }
    if (!travelDate || travelDate < todayISO()) {
      setBookingMsg('Sahi aaj ya aane wali travel date chunno.');
      return;
    }
    if (!driver) {
      setBookingMsg('Pehle ek driver chunno.');
      return;
    }
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }
    setBookingBusy(true);
    setBookingMsg('');
    try {
      const res = await syncCreateBooking(syncMode, {
        driver,
        passengerName: passengerForm.name,
        passengerPhone: normalizeIndianPhone(passengerForm.mobile),
        emergencyContact: passengerForm.emergency,
        pickupPoint: passengerForm.pickupPoint,
        from: fromCity,
        to: toCity,
        date: travelDate,
        mode: rideMode,
        passengers: seatCount,
        totalPaid,
        distanceKm,
        paymentMethod,
      });
      if (res.state) applyServerState(res.state);
      if (res.booking) {
        setLatestBooking(res.booking);
        setTrackedBookingId(res.booking.id);
        setBookingMsg(`Booking ${res.booking.bookingId} save ho gayi! OTP: ${res.booking.otp}`);
        if (syncMode === 'local') {
          pushLocalNotification({
            title: `Booking Pakki • ${res.booking.bookingId}`,
            body: `${res.booking.from} → ${res.booking.to} • OTP ${res.booking.otp}`,
            kind: 'booking',
          });
        }
      }
    } catch (err) {
      setBookingMsg(err instanceof Error ? err.message : 'Booking me error aaya.');
    } finally {
      setBookingBusy(false);
    }
  }

  async function handleCreateDriver() {
    if (
      !driverForm.name.trim() ||
      !isValidIndianMobile(driverForm.mobile) ||
      !driverForm.car.trim() ||
      !driverForm.plate.trim()
    ) {
      setDriverMsg('Driver form me naam, sahi 10-digit mobile, gaadi aur number plate poori bharo.');
      return;
    }
    setDriverBusy(true);
    setDriverMsg('');
    try {
      const res = await syncCreateDriver(syncMode, {
        ...driverForm,
        mobile: normalizeIndianPhone(driverForm.mobile),
      });
      if (res.state) applyServerState(res.state);
      if (res.driver) {
        setSavedDriverCard(res.driver);
        setDriverMsg(`${res.driver.name} (${res.driver.city}) live ho gaya — Search aur Map me dikhega!`);
      }
      setDriverForm({
        name: '',
        mobile: '',
        car: '',
        plate: '',
        city: driverForm.city,
        type: 'Chhoti Car',
        fare: '650',
        allIndia: true,
      });
    } catch (err) {
      setDriverMsg(err instanceof Error ? err.message : 'Driver save nahi hua.');
    } finally {
      setDriverBusy(false);
    }
  }

  function handleBookFromDrivers(driver, mode) {
    setSelectedDriver(driver);
    setRideMode(mode);
    const carObj = CAR_TYPES.find((c) => c.name === driver.type);
    if (carObj) setCarTypeId(carObj.id);
    if (driver.city && driver.city !== fromCity && driver.city !== toCity) {
      setFromCity(driver.city);
    }
    pendingScrollIdRef.current = 'booking-form';
    setActiveTab('search');
  }

  async function handleUpdateBookingStatus(bookingId, status) {
    const target = bookings.find((b) => b.id === bookingId || b.bookingId === bookingId);
    if (!target) return;
    const res = await syncUpdateBookingStatus(syncMode, target, status, drivers);
    if (res.state) applyServerState(res.state);
  }

  async function handleRateBooking(bookingId, stars) {
    const target = bookings.find((b) => b.id === bookingId || b.bookingId === bookingId);
    if (!target) return;
    const res = await syncRateBooking(syncMode, target, stars, drivers);
    if (res.state) applyServerState(res.state);
  }

  async function handleOwnerAction(action, opts) {
    const res = await syncOwnerAction(syncMode, action, opts);
    if (res.state) applyServerState(res.state);
  }

  async function handleSaveProfile(next) {
    const res = await syncSaveProfile(syncMode, next);
    const saved = res.profile || next;
    setProfile(saved);
    setPassengerForm((prev) => ({
      ...prev,
      name: saved.name,
      mobile: saved.mobile,
      emergency: saved.emergency,
    }));
  }

  async function handleToggleSos(nextOpen) {
    setSosOpen(nextOpen);
    if (nextOpen) {
      const active = activeTrackingBooking || bookings[0];
      await syncTriggerSos(syncMode, {
        bookingId: active?.bookingId,
        passengerName: profile.name,
        from: active?.from || fromCity,
        to: active?.to || toCity,
      });
      if (syncMode === 'local') {
        pushLocalNotification({
          title: '🚨 SOS ALERT',
          body: 'Emergency mode chalu ho gaya hai.',
          kind: 'sos',
        });
      }
    }
  }

  async function handleResetAll() {
    const res = await syncResetAll(syncMode);
    if (res.state) applyServerState(res.state);
    setLatestBooking(null);
    setTrackedBookingId(null);
    setBookingMsg('');
    setDriverMsg('');
  }

  const syncBadgeLabel =
    syncMode === 'supabase' ? 'SUPA LIVE' : syncMode === 'realtime-ws' ? 'LIVE SYNC' : 'LOCAL';

  return (
    <div className="min-h-screen bg-[#190019]">
      <div className="mx-auto max-w-[520px] min-h-[100dvh] bg-[var(--surface)] text-[var(--ink)] relative overflow-x-clip pb-28 shadow-2xl">
        {/* Dual-Tone Maroon Red + Dark Pink Luxury Header */}
        <header className="sticky top-0 z-30 motion-gradient-flow text-white shadow-lg">
          <div className="px-4 pt-3.5 pb-3 flex items-start justify-between gap-2">
            <div>
              <div className="font-display font-black text-[28px] leading-[0.9] tracking-tight flex items-center gap-2.5">
                <img
                  src="/logo.png"
                  alt="Call Taxi Logo"
                  className="w-10 h-10 rounded-xl object-cover shadow-md border border-white/25"
                />
                CALL TAXI
              </div>
              <p className="text-[12px] font-semibold mt-1 text-white/90">{t.sub}</p>
              <p className="text-[11px] font-medium mt-1 flex items-center gap-1.5 text-white/85">
                <span className="bg-black/35 backdrop-blur-sm text-white px-2.5 py-0.5 rounded-full text-[10px] font-black border border-white/20">
                  {syncBadgeLabel}
                </span>
                All-India • Real-time
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setNotifOpen((p) => !p)}
                aria-label="Notifications"
                className="motion-btn relative bg-black/35 backdrop-blur-sm text-white rounded-xl p-2.5 border border-white/15"
              >
                <Bell className="w-4 h-4 text-[var(--pink-glow)]" />
                {notifications.length > 0 && (
                  <span className="absolute -top-1 -right-1 bg-[#E11D48] text-white text-[9px] font-black w-4 h-4 rounded-full flex items-center justify-center shadow">
                    {Math.min(9, notifications.length)}
                  </span>
                )}
              </button>
              <label className="bg-black/35 backdrop-blur-sm text-white rounded-xl px-2 py-1.5 border border-white/15">
                <span className="flex items-center gap-1 text-[10px] font-bold text-white/80">
                  <Languages className="w-3.5 h-3.5" /> BHASHA
                </span>
                <select
                  value={language}
                  onChange={(e) => {
                    const val = e.target.value;
                    setLanguage(val);
                    try {
                      localStorage.setItem('papacab_lang_v1', val);
                    } catch {
                      // ignore storage quota errors
                    }
                  }}
                  className="bg-transparent text-white text-[12px] font-bold w-[92px] mt-0.5 [&>option]:text-black"
                >
                  {LANGUAGES.map((lang) => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>
          <div className="bg-black/35 backdrop-blur-sm text-white/95 text-center text-[10.5px] font-bold py-1.5 tracking-wider px-2 border-t border-white/10">
            ALL INDIA • {INDIAN_CITIES.length}+ SHEHER • SHARED + PRIVATE • FINAL PRICE
          </div>
        </header>

        {/* In-App Automatic Update Banner */}
        {appUpdate?.hasUpdate && (
          <div className="motion-drawer mx-4 mt-3 bg-dual-tone rounded-2xl p-3.5 shadow-xl border border-white/20">
            <div className="flex items-start justify-between gap-2">
              <div className="text-[12px]">
                <b className="block text-[14px]">
                  Naya Update Available ({appUpdate.latestVersion})
                </b>
                <p className="text-white/90 mt-0.5 line-clamp-2">{appUpdate.notes}</p>
              </div>
              <button
                type="button"
                onClick={() => setAppUpdate(null)}
                aria-label="Update banner band karo"
                className="text-white/80 p-0.5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex gap-2 mt-2.5">
              <a
                href={appUpdate.downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="motion-btn flex-1 bg-white text-[#190019] font-black py-2 px-3 rounded-xl text-[12px] flex items-center justify-center gap-1.5 shadow"
              >
                <Download className="w-4 h-4" /> Update Now (Download APK)
              </a>
              <button
                type="button"
                onClick={() => setAppUpdate(null)}
                className="motion-btn bg-black/30 text-white font-bold py-2 px-3 rounded-xl text-[12px]"
              >
                Baad Me
              </button>
            </div>
          </div>
        )}

        {/* Live Push Toast */}
        {liveToast && (
          <div className="motion-drawer mx-4 mt-3 bg-dual-luxury rounded-2xl p-3 flex items-start justify-between gap-2 shadow-xl border border-white/15">
            <div className="text-[12px]">
              <b className="text-[var(--pink-glow)] block">{liveToast.title}</b>
              <span>{liveToast.body}</span>
            </div>
            <button
              type="button"
              onClick={() => setLiveToast(null)}
              aria-label="Close alert"
              className="text-white/70 p-0.5"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Notification Drawer */}
        {notifOpen && (
          <section className="motion-drawer mx-4 mt-3 luxury-card rounded-2xl p-3.5 shadow-xl">
            <div className="flex items-center justify-between">
              <b className="text-[14px] flex items-center gap-1.5">
                <Bell className="w-4 h-4 text-[var(--crimson)]" /> Live Notifications ({notifications.length})
              </b>
              <button
                type="button"
                onClick={() => setNotifOpen(false)}
                className="border border-[var(--line)] rounded-lg p-1"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            {notifications.length === 0 ? (
              <p className="text-[12px] text-[var(--muted)] mt-2">Abhi koi naya alert nahi hai.</p>
            ) : (
              <div className="space-y-2 mt-2 max-h-52 overflow-y-auto">
                {notifications.map((n) => (
                  <div key={n.id} className="bg-[var(--soft)] text-[var(--ink)] rounded-xl p-2.5 text-[12px]">
                    <b className="block text-[var(--maroon)]">{n.title}</b>
                    <span>{n.body}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Tabs wrapped in ErrorBoundary + Suspense */}
        <AppErrorBoundary>
          <Suspense
            fallback={
              <div className="p-6 text-center text-[13px] font-bold text-[var(--muted)]">
                Loading…
              </div>
            }
          >
            {activeTab === 'search' && (
              <SearchTab
                t={t}
                fromCity={fromCity}
                setFromCity={setFromCity}
                toCity={toCity}
                setToCity={setToCity}
                travelDate={travelDate}
                setTravelDate={setTravelDate}
                passengers={passengers}
                setPassengers={setPassengers}
                rideMode={rideMode}
                setRideMode={setRideMode}
                carTypeId={carTypeId}
                onSelectCarType={handleSelectCarType}
                carFilter={carFilter}
                setCarFilter={setCarFilter}
                drivers={drivers}
                selectedDriver={selectedDriver}
                onSelectDriver={setSelectedDriver}
                onSwapCities={() => {
                  setFromCity(toCity);
                  setToCity(fromCity);
                }}
                onViewOnMap={handleViewOnMap}
                passengerForm={passengerForm}
                setPassengerForm={setPassengerForm}
                onCreateBooking={handleCreateBooking}
                bookingBusy={bookingBusy}
                bookingMsg={bookingMsg}
                latestBooking={latestBooking}
                onGoToTab={(tab) => {
                  setActiveTab(tab);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onTrackBooking={handleTrackBooking}
                onDetectGps={handleDetectGps}
                gpsBusy={gpsBusy}
                gpsNotice={gpsNotice}
              />
            )}

            {activeTab === 'map' && (
              <MapTab
                t={t}
                drivers={drivers}
                selectedMapIdx={selectedMapIdx}
                setSelectedMapIdx={setSelectedMapIdx}
                mapStatusMsg={mapStatusMsg}
                setMapStatusMsg={setMapStatusMsg}
                routeFrom={routeFrom}
                setRouteFrom={setRouteFrom}
                routeTo={routeTo}
                setRouteTo={setRouteTo}
                showRoute={showRoute}
                setShowRoute={setShowRoute}
                activeTrackingBooking={activeTrackingBooking}
                trackingProgress={trackingProgress}
                trackingPaused={trackingPaused}
                setTrackingPaused={setTrackingPaused}
                onResetTracking={() => setTrackingProgress(8)}
                onCompleteTrackedRide={(id) => {
                  handleUpdateBookingStatus(id, 'Completed');
                  setMapStatusMsg('Ride Complete mark ho gayi! Seats wapas khali ho gayi.');
                }}
                onSwapMapRoute={() => {
                  setRouteFrom(routeTo);
                  setRouteTo(routeFrom);
                  setShowRoute(false);
                }}
                onBookRouteInSearch={(f, to) => {
                  setFromCity(f);
                  setToCity(to);
                  pendingScrollIdRef.current = 'search-results';
                  setActiveTab('search');
                }}
                onBookDriverFromMap={(drv) => handleBookFromDrivers(drv, 'shared')}
                sosOpen={sosOpen}
                setSosOpen={handleToggleSos}
                onGoToRides={() => {
                  setActiveTab('rides');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                userCoords={userCoords}
                onDetectGps={handleDetectGps}
                gpsBusy={gpsBusy}
              />
            )}

            {activeTab === 'drivers' && (
              <DriversTab
                t={t}
                drivers={drivers}
                cityFilter={cityFilter}
                setCityFilter={setCityFilter}
                onBookDriver={handleBookFromDrivers}
                onViewOnMap={handleViewOnMap}
                driverForm={driverForm}
                setDriverForm={setDriverForm}
                onCreateDriver={handleCreateDriver}
                driverBusy={driverBusy}
                driverMsg={driverMsg}
                savedDriverCard={savedDriverCard}
              />
            )}

            {activeTab === 'rides' && (
              <RidesTab
                t={t}
                bookings={bookings}
                emergencyPhone={profile.emergency}
                sosOpen={sosOpen}
                setSosOpen={handleToggleSos}
                onGoToSearch={() => {
                  setActiveTab('search');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onTrackBooking={handleTrackBooking}
                onUpdateBookingStatus={handleUpdateBookingStatus}
                onRateBooking={handleRateBooking}
              />
            )}

            {activeTab === 'profile' && (
              <ProfileTab
                language={language}
                profile={profile}
                onSaveProfile={handleSaveProfile}
                drivers={drivers}
                bookings={bookings}
                onGoToTab={(tab) => {
                  setActiveTab(tab);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onToggleVerifyDriver={(id, pin) =>
                  handleOwnerAction('verify', {
                    id,
                    pin,
                    driver: drivers.find((d) => d.id === id),
                  })
                }
                onUpdateDriver={(id, patch, pin) => handleOwnerAction('update', { id, patch, pin })}
                onDeleteDriver={(id, pin) => handleOwnerAction('delete', { id, pin })}
                onUpdateBookingStatus={handleUpdateBookingStatus}
                onResetAllData={handleResetAll}
                syncMode={syncMode}
                onVerifyOwnerPin={(pin) => syncVerifyOwnerPin(syncMode, pin)}
                onReconnectSync={() => setSyncEpoch((e) => e + 1)}
              />
            )}
          </Suspense>
        </AppErrorBoundary>

        {/* Bottom Luxury Navigation */}
        <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[520px] bg-[#190019]/95 backdrop-blur-md text-[#FBE4D8] border-t border-[#522B5B]/60 z-40 shadow-[0_-10px_30px_rgba(25,0,25,0.45)]">
          <div className="grid grid-cols-5">
            {[
              { id: 'search', label: t.search, icon: Search },
              { id: 'map', label: 'MAP', icon: MapIcon },
              { id: 'drivers', label: t.drivers, icon: Car },
              { id: 'rides', label: t.rides, icon: ListChecks },
              { id: 'profile', label: t.profile, icon: UserRound },
            ].map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className={`motion-btn py-2.5 flex flex-col items-center gap-0.5 text-[10px] font-bold ${
                    isActive ? 'text-[var(--pink-glow)]' : 'text-white/65'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span>{item.label}</span>
                  {isActive && <span className="w-6 h-1 bg-dual-tone rounded-full" />}
                </button>
              );
            })}
          </div>
          <div className="bg-dual-tone text-center text-[10px] font-bold py-1 flex items-center justify-center gap-1">
            <Clock3 className="w-3 h-3" /> CALL TAXI • EK CALL PE TAXI • POORE INDIA ME
          </div>
        </nav>
      </div>
    </div>
  );
}
