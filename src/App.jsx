import React, { useEffect, useRef, useState } from 'react';
import {
  Car,
  Clock3,
  Languages,
  ListChecks,
  Map as MapIcon,
  Search,
  UserRound,
} from 'lucide-react';
import {
  CAR_TYPES,
  INDIAN_CITIES,
  LANGUAGES,
  TRANSLATIONS,
  isValidIndianMobile,
  normalizeIndianPhone,
  todayISO,
} from './data/indiaData';
import * as db from './services/storageDb';
import SearchTab from './components/SearchTab';
import MapTab from './components/MapTab';
import DriversTab from './components/DriversTab';
import RidesTab from './components/RidesTab';
import ProfileTab from './components/ProfileTab';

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

  const [drivers, setDrivers] = useState(initialData.drivers);
  const [bookings, setBookings] = useState(initialData.bookings);
  const [profile, setProfile] = useState(initialData.profile);

  // Search state (Pan-India)
  const [fromCity, setFromCity] = useState(initialData.profile.favFrom || 'Delhi');
  const [toCity, setToCity] = useState(initialData.profile.favTo || 'Jaipur');
  const [travelDate, setTravelDate] = useState(todayISO());
  const [passengers, setPassengers] = useState(1);
  const [rideMode, setRideMode] = useState('shared');
  const [carTypeId, setCarTypeId] = useState('chhoti');
  const [carFilter, setCarFilter] = useState('Sabhi');
  const [selectedDriver, setSelectedDriver] = useState(initialData.drivers[0] || null);

  // Booking form state
  const [passengerForm, setPassengerForm] = useState({
    name: initialData.profile.name || 'Vimal Soni',
    mobile: initialData.profile.mobile || '',
    emergency: initialData.profile.emergency || '',
    pickupPoint: '',
  });
  const [bookingBusy, setBookingBusy] = useState(false);
  const [bookingMsg, setBookingMsg] = useState('');
  const [latestBooking, setLatestBooking] = useState(null);

  // Drivers tab form state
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

  // Map & Live Tracking state
  const [selectedMapIdx, setSelectedMapIdx] = useState(0);
  const [mapStatusMsg, setMapStatusMsg] = useState('');
  const [routeFrom, setRouteFrom] = useState(initialData.profile.favFrom || 'Delhi');
  const [routeTo, setRouteTo] = useState(initialData.profile.favTo || 'Jaipur');
  const [showRoute, setShowRoute] = useState(false);
  const [trackedBookingId, setTrackedBookingId] = useState(null);
  const [trackingProgress, setTrackingProgress] = useState(18);
  const [trackingPaused, setTrackingPaused] = useState(false);
  const [sosOpen, setSosOpen] = useState(false);

  // Pending post-tab-switch scroll target
  const pendingScrollIdRef = useRef(null);

  const t = TRANSLATIONS[language] || TRANSLATIONS.Hinglish;

  // Sync across tabs if opened in multiple windows
  useEffect(() => {
    const onStorage = () => {
      setDrivers(db.listDrivers());
      setBookings(db.listBookings());
      setProfile(db.getProfile());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Live tracking animation when Map tab is open & not paused
  useEffect(() => {
    if (trackingPaused) return;
    const timer = window.setInterval(() => {
      setTrackingProgress((prev) => (prev >= 96 ? 8 : prev + 4));
    }, 1500);
    return () => window.clearInterval(timer);
  }, [trackingPaused]);

  // Execute deferred scroll after tab mounts
  useEffect(() => {
    if (!pendingScrollIdRef.current) return;
    const id = pendingScrollIdRef.current;
    pendingScrollIdRef.current = null;
    const timer = window.setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
    return () => window.clearTimeout(timer);
  }, [activeTab]);

  // Keep selectedDriver fresh when drivers update
  useEffect(() => {
    if (!selectedDriver && drivers.length > 0) {
      setSelectedDriver(drivers[0]);
      return;
    }
    if (selectedDriver) {
      const fresh = drivers.find((d) => d.id === selectedDriver.id);
      if (fresh && fresh !== selectedDriver) {
        setSelectedDriver(fresh);
      } else if (!fresh) {
        setSelectedDriver(drivers[0] || null);
      }
    }
  }, [drivers, selectedDriver]);

  const activeTrackingBooking =
    bookings.find((b) => b.id === trackedBookingId) ||
    bookings.find((b) => b.status === 'Confirmed' || b.status === 'On Trip') ||
    null;

  function handleSelectCarType(nextCarId, syncDriver) {
    setCarTypeId(nextCarId);
    if (!syncDriver) return;
    const carObj = CAR_TYPES.find((c) => c.id === nextCarId);
    if (!carObj) return;
    const match =
      drivers.find((d) => d.type === carObj.name && (d.city === fromCity || d.city === toCity)) ||
      drivers.find((d) => d.type === carObj.name);
    if (match) {
      setSelectedDriver(match);
    }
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

  function handleCreateBooking({ driver, passengers: seatCount, totalPaid, distanceKm, paymentMethod }) {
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
    setBookingBusy(true);
    setBookingMsg('');
    try {
      const res = db.createBooking({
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
      setDrivers(res.drivers);
      setBookings(res.bookings);
      setLatestBooking(res.booking);
      setTrackedBookingId(res.booking.id);
      setBookingMsg(`Booking ${res.booking.bookingId} save ho gayi! OTP: ${res.booking.otp}`);
    } catch (err) {
      setBookingMsg(err instanceof Error ? err.message : 'Booking me error aaya.');
    } finally {
      setBookingBusy(false);
    }
  }

  function handleCreateDriver() {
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
    const res = db.createDriver({
      ...driverForm,
      mobile: normalizeIndianPhone(driverForm.mobile),
    });
    setDrivers(res.drivers);
    setSavedDriverCard(res.driver);
    setDriverMsg(`${res.driver.name} (${res.driver.city}) live ho gaya — Search aur Map me dikhega!`);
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
    setDriverBusy(false);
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

  function handleUpdateBookingStatus(bookingId, status) {
    const res = db.updateBookingStatus(bookingId, status);
    setDrivers(res.drivers);
    setBookings(res.bookings);
  }

  function handleRateBooking(bookingId, stars) {
    const res = db.rateBookingDriver(bookingId, stars);
    setDrivers(res.drivers);
    setBookings(res.bookings);
  }

  function handleSaveProfile(next) {
    const saved = db.saveProfile(next);
    setProfile(saved);
    setPassengerForm({
      name: saved.name,
      mobile: saved.mobile,
      emergency: saved.emergency,
    });
  }

  function handleResetAll() {
    const res = db.resetAllData();
    setDrivers(res.drivers);
    setBookings(res.bookings);
    setProfile(res.profile);
    setLatestBooking(null);
    setTrackedBookingId(null);
    setSelectedDriver(res.drivers[0] || null);
    setBookingMsg('');
    setDriverMsg('');
  }

  return (
    <div className="min-h-screen bg-[#0f0e08]">
      <div className="mx-auto max-w-[520px] min-h-[100dvh] bg-[var(--surface)] text-[var(--ink)] relative overflow-x-clip pb-24 shadow-2xl">
        {/* Sticky Header */}
        <header className="sticky top-0 z-30 bg-[var(--taxi)] text-black border-b-4 border-black">
          <div className="px-4 pt-3 pb-3 flex items-start justify-between gap-3">
            <div>
              <div className="font-display font-black text-[30px] leading-[0.9] tracking-tight flex items-center gap-2">
                <Car className="w-8 h-8" strokeWidth={2.6} /> CALL TAXI
              </div>
              <p className="text-[12px] font-bold mt-1">{t.sub}</p>
              <p className="text-[11px] font-medium mt-1 flex items-center gap-1">
                <span className="bg-black text-[var(--taxi)] px-1.5 py-0.5 rounded-full text-[10px]">
                  LIVE APP
                </span>{' '}
                All-India • Seedha booking
              </p>
            </div>
            <label className="shrink-0 bg-black text-white rounded-xl px-2 py-2">
              <span className="flex items-center gap-1 text-[10px] font-bold">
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
                className="bg-black text-white text-[13px] font-bold w-[104px] mt-0.5"
              >
                {LANGUAGES.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="bg-black text-[var(--taxi)] text-center text-[11px] font-bold py-1.5 tracking-wide px-2">
            ALL INDIA • {INDIAN_CITIES.length}+ SHEHER • SHARED + PRIVATE • FINAL PRICE
          </div>
        </header>

        {/* Tabs */}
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
            setSosOpen={setSosOpen}
            onGoToRides={() => {
              setActiveTab('rides');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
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
            setSosOpen={setSosOpen}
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
            onToggleVerifyDriver={(id) => setDrivers(db.toggleVerifyDriver(id))}
            onUpdateDriver={(id, patch) => setDrivers(db.updateDriver(id, patch))}
            onDeleteDriver={(id) => setDrivers(db.deleteDriver(id))}
            onUpdateBookingStatus={handleUpdateBookingStatus}
            onResetAllData={handleResetAll}
          />
        )}

        {/* Bottom Navigation */}
        <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[520px] bg-black text-white border-t-4 border-[var(--taxi)] z-40">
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
                  className={`py-2.5 flex flex-col items-center gap-0.5 text-[10px] font-bold ${
                    isActive ? 'text-[var(--taxi)]' : 'text-white/70'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span>{item.label}</span>
                  {isActive && <span className="w-6 h-1 bg-[var(--taxi)] rounded-full" />}
                </button>
              );
            })}
          </div>
          <div className="bg-[var(--taxi)] text-black text-center text-[10px] font-bold py-1 flex items-center justify-center gap-1">
            <Clock3 className="w-3 h-3" /> CALL TAXI • EK CALL PE TAXI • POORE INDIA ME
          </div>
        </nav>
      </div>
    </div>
  );
}
