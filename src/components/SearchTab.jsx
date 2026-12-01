import React, { useState } from 'react';
import {
  CalendarDays,
  Car,
  CheckCircle2,
  ChevronRight,
  Copy,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Navigation,
  Phone,
  Search,
  Sparkles,
  Star,
  Users,
  ArrowRightLeft,
} from 'lucide-react';
import {
  CAR_TYPES,
  INDIAN_CITIES,
  POPULAR_ROUTES,
  addDaysISO,
  allocateBestDriverClient,
  computeTripSeatFare,
  estimateRoute,
  formatINR,
  getCarImage,
  todayISO,
} from '../data/indiaData';

export default function SearchTab({
  t,
  fromCity,
  setFromCity,
  toCity,
  setToCity,
  travelDate,
  setTravelDate,
  passengers,
  setPassengers,
  rideMode,
  setRideMode,
  carTypeId,
  onSelectCarType,
  carFilter,
  setCarFilter,
  drivers,
  selectedDriver,
  onSelectDriver,
  onSwapCities,
  onViewOnMap,
  passengerForm,
  setPassengerForm,
  onCreateBooking,
  bookingBusy,
  bookingMsg,
  latestBooking,
  onGoToTab,
  onTrackBooking,
  onDetectGps,
  gpsBusy,
  gpsNotice,
}) {
  const [showAllIndia, setShowAllIndia] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('UPI / Cash');
  const [copiedTicket, setCopiedTicket] = useState(false);
  const [autoAllocReason, setAutoAllocReason] = useState('');

  const routeInfo = estimateRoute(fromCity, toCity);
  const selectedCarType = CAR_TYPES.find((c) => c.id === carTypeId) || CAR_TYPES[0];

  const routeMatches = drivers.filter((d) => {
    const cityMatch =
      showAllIndia ||
      d.city === fromCity ||
      d.city === toCity ||
      d.allIndia;
    const exactCityMatch = d.city === fromCity || d.city === toCity;
    const typeMatch = carFilter === 'Sabhi' || d.type === carFilter;
    return (showAllIndia ? cityMatch : exactCityMatch) && typeMatch;
  });

  // Fallback: if no driver is stationed in the exact from/to city, show All-India drivers automatically
  const showingAllFallback = !showAllIndia && routeMatches.length === 0;
  const displayedDrivers = showingAllFallback
    ? drivers.filter((d) => carFilter === 'Sabhi' || d.type === carFilter)
    : routeMatches;

  const activeDriver = selectedDriver || displayedDrivers[0] || null;
  const activeSeats = activeDriver ? activeDriver.totalSeats : selectedCarType.seats;
  const baseSeatFare = activeDriver ? activeDriver.fare : selectedCarType.price;
  const perSeatFare = computeTripSeatFare(baseSeatFare, routeInfo.distanceKm);
  const effectivePassengers =
    rideMode === 'shared'
      ? Math.min(passengers, activeDriver ? Math.max(1, activeDriver.seatsLeft) : activeSeats)
      : activeSeats;
  const totalPayable =
    rideMode === 'shared' ? perSeatFare * effectivePassengers : perSeatFare * activeSeats;

  function scrollToElement(id) {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function handleSelectDriverForBooking(driver) {
    setAutoAllocReason('');
    onSelectDriver(driver);
    const matchingCar = CAR_TYPES.find((c) => c.name === driver.type);
    if (matchingCar) onSelectCarType(matchingCar.id, false);
    if (rideMode === 'shared' && passengers > driver.seatsLeft && driver.seatsLeft > 0) {
      setPassengers(driver.seatsLeft);
    }
    scrollToElement('booking-form');
  }

  function handleAutoAllocate() {
    const match = allocateBestDriverClient({
      drivers,
      fromCity,
      toCity,
      mode: rideMode,
      passengers,
      preferredCarType: carFilter,
    });
    if (!match) {
      setAutoAllocReason('Is seat count ke liye koi eligible driver khali nahi hai.');
      return;
    }
    onSelectDriver(match.driver);
    const matchingCar = CAR_TYPES.find((c) => c.name === match.driver.type);
    if (matchingCar) onSelectCarType(matchingCar.id, false);
    setAutoAllocReason(`Auto-Allocated: ${match.driver.name} (${match.reason})`);
    scrollToElement('booking-form');
  }

  function handleCopyTicket(booking) {
    const text = `CALL TAXI Booking\nID: ${booking.bookingId}\nOTP: ${booking.otp}\nRoute: ${booking.from} -> ${booking.to}\nDriver: ${booking.driverName} (${booking.driverPhone})\nCar: ${booking.car} (${booking.plate})\nTotal: ${formatINR(booking.totalPaid)}`;
    navigator.clipboard?.writeText(text).then(() => {
      setCopiedTicket(true);
      setTimeout(() => setCopiedTicket(false), 2000);
    });
  }

  return (
    <main className="px-4 pt-4">
      {/* Hero Banner */}
      <section className="bg-black text-white rounded-[26px] overflow-hidden border-2 border-black">
        <div className="p-5">
          <span className="inline-flex bg-[var(--taxi)] text-black text-[11px] font-black px-2.5 py-1 rounded-full">
            ALL INDIA • {INDIAN_CITIES.length}+ CITIES LIVE
          </span>
          <h1 className="font-display font-black text-[32px] leading-[1.05] mt-3 [overflow-wrap:anywhere]">
            {t.hero}
          </h1>
          <p className="text-white/80 text-[14px] mt-2">
            Kashmir se Kanyakumari, Gujarat se Assam — shared seat ya poori gaadi, seedha call aur instant booking.
          </p>
          <div className="grid grid-cols-3 gap-2 mt-4 text-center">
            <div className="bg-white/10 rounded-xl py-2">
              <b className="block text-[17px]">{INDIAN_CITIES.length}+</b>
              <span className="text-[11px]">Sheher</span>
            </div>
            <div className="bg-white/10 rounded-xl py-2">
              <b className="block text-[17px]">{drivers.length}</b>
              <span className="text-[11px]">Live Drivers</span>
            </div>
            <div className="bg-white/10 rounded-xl py-2">
              <b className="block text-[17px]">₹600+</b>
              <span className="text-[11px]">Se shuru</span>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setFromCity('Delhi');
            setToCity('Jaipur');
            scrollToElement('search-results');
          }}
          className="w-full bg-[var(--taxi)] text-black px-5 py-3 flex justify-between items-center text-left hover:brightness-95 transition"
        >
          <span className="font-bold text-[13px]">
            Popular All-India: {fromCity} → {toCity}
            {routeInfo.distanceKm ? ` (${routeInfo.distanceKm} km)` : ''}
          </span>
          <b>₹600–800</b>
        </button>
      </section>

      {/* Search Card */}
      <section className="bg-[var(--card)] border-2 border-black rounded-[22px] p-4 mt-4 shadow-[4px_4px_0_#111]">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-extrabold text-[19px]">{t.whereToGo}</h2>
          <span className="text-[11px] bg-[var(--soft)] text-black px-2 py-1 rounded-full font-bold">
            ALL INDIA
          </span>
        </div>

        <div className="mt-3 space-y-2">
          <label className="block">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-bold flex gap-1 items-center">
                <MapPin className="w-4 h-4" /> {t.fromLabel}
              </span>
              <button
                type="button"
                disabled={gpsBusy}
                onClick={onDetectGps}
                className="text-[11px] font-black bg-[var(--soft)] text-black border border-black px-2 py-0.5 rounded-full flex items-center gap-1"
              >
                <LocateFixed className="w-3 h-3" /> {gpsBusy ? 'GPS...' : 'Use GPS'}
              </button>
            </div>
            <select
              value={fromCity}
              onChange={(e) => setFromCity(e.target.value)}
              className="w-full mt-1 border-2 border-black rounded-xl px-3 py-3 bg-[var(--surface)] font-bold"
            >
              {INDIAN_CITIES.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
            {gpsNotice && (
              <p className="text-[11px] font-bold text-[var(--green)] mt-1">{gpsNotice}</p>
            )}
          </label>

          <button
            type="button"
            onClick={onSwapCities}
            className="w-full border-2 border-dashed border-black rounded-xl py-1.5 text-[12px] font-bold flex items-center justify-center gap-2 hover:bg-[var(--soft)] transition"
          >
            <ArrowRightLeft className="w-4 h-4" /> {t.swapBtn} <ArrowRightLeft className="w-4 h-4" />
          </button>

          <label className="block">
            <span className="text-[12px] font-bold flex gap-1 items-center">
              <Navigation className="w-4 h-4" /> {t.toLabel}
            </span>
            <select
              value={toCity}
              onChange={(e) => setToCity(e.target.value)}
              className="w-full mt-1 border-2 border-black rounded-xl px-3 py-3 bg-[var(--surface)] font-bold"
            >
              {INDIAN_CITIES.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
          </label>

          {routeInfo.distanceKm > 0 && (
            <div className="bg-[var(--soft)] text-black rounded-xl px-3 py-2 text-[12px] font-bold flex justify-between">
              <span>
                Route: {fromCity} → {toCity}
              </span>
              <span>
                ~{routeInfo.distanceKm} km • {routeInfo.durationText}
              </span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="text-[12px] font-bold flex gap-1 items-center">
                <CalendarDays className="w-4 h-4" /> DATE
              </span>
              <input
                type="date"
                min={todayISO()}
                value={travelDate}
                onChange={(e) => setTravelDate(e.target.value)}
                className="w-full mt-1 border-2 border-black rounded-xl px-3 py-3 bg-[var(--surface)] font-bold"
              />
              <div className="flex gap-1 mt-1">
                {[
                  { label: 'Aaj', val: addDaysISO(0) },
                  { label: 'Kal', val: addDaysISO(1) },
                  { label: 'Parso', val: addDaysISO(2) },
                ].map((d) => (
                  <button
                    key={d.label}
                    type="button"
                    onClick={() => setTravelDate(d.val)}
                    className={`flex-1 text-[11px] font-bold py-1 rounded-lg border border-black ${
                      travelDate === d.val
                        ? 'bg-black text-[var(--taxi)]'
                        : 'bg-[var(--surface)]'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </label>

            <label className="block">
              <span className="text-[12px] font-bold flex gap-1 items-center">
                <Users className="w-4 h-4" /> PASSENGERS
              </span>
              <select
                value={passengers}
                onChange={(e) => setPassengers(Number(e.target.value))}
                className="w-full mt-1 border-2 border-black rounded-xl px-3 py-3 bg-[var(--surface)] font-bold"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 17].map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? 'Seat' : 'Seats'}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block">
            <span className="text-[12px] font-bold flex gap-1 items-center">
              <Car className="w-4 h-4" /> GAADI KA TYPE (FILTER)
            </span>
            <select
              value={carFilter}
              onChange={(e) => setCarFilter(e.target.value)}
              className="w-full mt-1 border-2 border-black rounded-xl px-3 py-3 bg-[var(--surface)] font-bold"
            >
              <option value="Sabhi">Sabhi</option>
              {CAR_TYPES.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Ride Mode Toggle */}
        <div className="grid grid-cols-2 gap-2 mt-4 p-1.5 bg-[var(--soft)] rounded-2xl">
          <button
            type="button"
            onClick={() => setRideMode('shared')}
            className={`rounded-xl py-3 text-left px-3 transition ${
              rideMode === 'shared' ? 'bg-black text-white shadow' : 'text-black'
            }`}
          >
            <b className="block text-[14px]">{t.sharedTitle}</b>
            <span className="text-[11px] opacity-80">{t.sharedSub}</span>
          </button>
          <button
            type="button"
            onClick={() => setRideMode('private')}
            className={`rounded-xl py-3 text-left px-3 transition ${
              rideMode === 'private' ? 'bg-black text-white shadow' : 'text-black'
            }`}
          >
            <b className="block text-[14px]">{t.privateTitle}</b>
            <span className="text-[11px] opacity-80">{t.privateSub}</span>
          </button>
        </div>

        {/* Summary & Search CTA */}
        <div className="bg-black text-white rounded-xl p-3 mt-3 flex justify-between items-center gap-2">
          <div className="min-w-0">
            <p className="text-[11px] opacity-75 truncate">
              {fromCity} → {toCity} •{' '}
              {rideMode === 'shared' ? `${effectivePassengers} Seat Shared` : 'Poori Gaadi'} •{' '}
              {activeDriver?.name || selectedCarType.name}
            </p>
            <p className="font-display font-black text-[22px]">
              {formatINR(totalPayable)}{' '}
              <span className="text-[12px] font-medium opacity-70">total</span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => scrollToElement('search-results')}
            className="shrink-0 bg-[var(--taxi)] text-black font-black px-4 py-2.5 rounded-xl text-[13px] flex items-center gap-1.5"
          >
            <Search className="w-4 h-4" /> {t.search}
          </button>
        </div>
      </section>

      {/* Search Results */}
      <section id="search-results" className="mt-6">
        <div className="flex items-end justify-between gap-2">
          <div>
            <h2 className="font-display font-extrabold text-[21px]">
              Search Results — Drivers ({displayedDrivers.length})
            </h2>
            <p className="text-[13px] text-[var(--muted)]">
              {showingAllFallback
                ? `${fromCity}–${toCity} ke paas All-India dispatch drivers`
                : showAllIndia
                ? 'Poore India ke sabhi active drivers'
                : `${fromCity} ya ${toCity} ke drivers`}
              {carFilter !== 'Sabhi' ? ` • ${carFilter}` : ''}.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onGoToTab('map')}
            className="shrink-0 bg-black text-[var(--taxi)] font-bold text-[12px] px-3 py-2 rounded-xl flex items-center gap-1"
          >
            <MapIcon className="w-4 h-4" /> MAP
          </button>
        </div>

        <div className="flex flex-wrap gap-2 mt-2">
          <button
            type="button"
            onClick={handleAutoAllocate}
            className="px-3 py-1.5 rounded-full text-[12px] font-black border-2 border-black bg-[var(--taxi)] text-black flex items-center gap-1"
          >
            <Sparkles className="w-3.5 h-3.5" /> Auto-Assign Best Driver
          </button>
          <button
            type="button"
            onClick={() => setShowAllIndia((prev) => !prev)}
            className={`px-3 py-1.5 rounded-full text-[12px] font-bold border-2 border-black transition ${
              showAllIndia ? 'bg-black text-[var(--taxi)]' : 'bg-[var(--card)]'
            }`}
          >
            {showAllIndia ? '✓ All India Drivers ON' : 'Poore India ke Drivers Dikhao'}
          </button>
          {carFilter !== 'Sabhi' && (
            <button
              type="button"
              onClick={() => setCarFilter('Sabhi')}
              className="px-3 py-1.5 rounded-full text-[12px] font-bold border border-black bg-[var(--soft)] text-black"
            >
              Filter Clear ({carFilter}) ×
            </button>
          )}
        </div>
        {autoAllocReason && (
          <p className="mt-2 text-[12px] font-bold bg-[var(--soft)] text-black border border-black rounded-xl px-3 py-2">
            {autoAllocReason}
          </p>
        )}

        {displayedDrivers.length === 0 ? (
          <p className="mt-3 bg-[var(--card)] border rounded-2xl p-4 text-[13px] font-bold">
            Is filter ke liye koi driver nahi mila. Filter badlo ya Drivers tab se naya driver jodo.
          </p>
        ) : (
          <div className="space-y-3 mt-3">
            {displayedDrivers.map((drv) => {
              const isSelected = activeDriver?.id === drv.id;
              return (
                <article
                  key={drv.id}
                  className={`bg-[var(--card)] border-2 rounded-[20px] p-3 transition ${
                    isSelected ? 'border-black shadow-[4px_4px_0_#111]' : 'border-black/70'
                  }`}
                >
                  <img
                    src={getCarImage(drv.car)}
                    alt={drv.car}
                    className="w-full h-[135px] object-cover rounded-xl mb-3"
                  />
                  <div className="flex gap-3">
                    <div className="w-11 h-11 rounded-full bg-[var(--taxi)] border-2 border-black flex items-center justify-center font-black text-black shrink-0">
                      {drv.name[0]}
                    </div>
                    <div className="flex-1 min-w-0">
                      <b className="font-display [overflow-wrap:anywhere]">{drv.name}</b>
                      <p className="text-[12px] text-[var(--muted)] [overflow-wrap:anywhere]">
                        {drv.car} • {drv.plate}
                      </p>
                      <p className="text-[12px] font-bold">
                        {drv.city} • {drv.type} • {formatINR(drv.fare)} / seat
                      </p>
                    </div>
                    <span className="flex items-center gap-1 bg-black text-[var(--taxi)] h-fit px-2 py-1 rounded-full text-[12px] font-black">
                      <Star className="w-3.5 h-3.5 fill-yellow-400" />
                      {drv.rating.toFixed(1)}
                    </span>
                  </div>

                  <div className="text-[12px] mt-2 bg-[var(--soft)] text-black rounded-lg px-2.5 py-2 flex items-center justify-between gap-2">
                    <span>
                      <b>{drv.seatsLeft}</b> / {drv.totalSeats} seats khali • {drv.phone}
                    </span>
                    {drv.allIndia && (
                      <span className="bg-black text-[var(--taxi)] text-[10px] font-black px-2 py-0.5 rounded-full">
                        ALL INDIA
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2 mt-2">
                    <button
                      type="button"
                      onClick={() => handleSelectDriverForBooking(drv)}
                      className="col-span-2 bg-[var(--taxi)] text-black border-2 border-black font-bold py-2.5 rounded-xl text-[12px]"
                    >
                      {t.bookDriverBtn}
                    </button>
                    <a
                      href={`tel:${drv.phone.replace(/\s+/g, '')}`}
                      className="bg-[var(--green)] text-white font-bold py-2.5 rounded-xl text-[12px] flex items-center justify-center gap-1"
                    >
                      <Phone className="w-3.5 h-3.5" /> {t.callBtn}
                    </a>
                  </div>
                  <button
                    type="button"
                    onClick={() => onViewOnMap(drv)}
                    className="w-full mt-2 bg-black text-white font-bold py-2 rounded-xl text-[12px] flex items-center justify-center gap-1"
                  >
                    <MapIcon className="w-4 h-4" /> {t.mapBtn}
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Car Type Selector */}
      <section className="mt-6">
        <h2 className="font-display font-extrabold text-[21px]">Gaadi Chunno</h2>
        <p className="text-[13px] text-[var(--muted)]">
          Gaadi select karte hi matching drivers aur kiraya update ho jayega.
        </p>
        <div className="grid grid-cols-2 gap-3 mt-3">
          {CAR_TYPES.map((c) => {
            const active = carTypeId === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => onSelectCarType(c.id, true)}
                className={`text-left rounded-[20px] border-2 p-3 transition ${
                  active
                    ? 'border-black bg-[var(--taxi)] text-black shadow-[4px_4px_0_#111]'
                    : 'border-[var(--line)] bg-[var(--card)]'
                }`}
              >
                <img
                  src={c.image}
                  alt={c.alt}
                  className="w-full h-[135px] object-cover rounded-xl mb-2"
                />
                <b className="font-display block mt-1">{c.name}</b>
                <p className="text-[12px] leading-tight mt-1 [overflow-wrap:anywhere]">{c.desc}</p>
                <div className="flex justify-between items-end mt-3">
                  <span className="font-black text-[19px]">{formatINR(c.price)}</span>
                  <span className="text-[11px] font-bold bg-white/85 text-black px-2 py-1 rounded-full">
                    {c.seats} Seat
                  </span>
                </div>
                <span className="text-[11px] font-bold mt-2 inline-block">
                  {active ? '✓ CHUNI GAYI' : 'CHUNNO →'}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Popular All-India Routes */}
      <section className="mt-6">
        <h2 className="font-display font-extrabold text-[21px]">Popular All-India Routes</h2>
        <div className="space-y-2 mt-3">
          {POPULAR_ROUTES.map((r) => {
            const info = estimateRoute(r.from, r.to);
            return (
              <button
                key={`${r.from}-${r.to}`}
                type="button"
                onClick={() => {
                  setFromCity(r.from);
                  setToCity(r.to);
                  scrollToElement('search-results');
                }}
                className="w-full bg-[var(--card)] border border-[var(--line)] rounded-2xl p-3 flex items-center justify-between text-left hover:border-black transition"
              >
                <span>
                  <b>
                    {r.from} → {r.to}
                  </b>
                  <span className="block text-[12px] text-[var(--muted)]">
                    {r.region} India • {info.distanceKm} KM • {info.durationText}
                  </span>
                </span>
                <span className="flex items-center gap-1 font-bold text-[13px]">
                  Chunno <ChevronRight className="w-4 h-4" />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Final Price Box */}
      <section className="mt-6 bg-[var(--taxi)] text-black border-2 border-black rounded-[22px] p-4">
        <h2 className="font-display font-black text-[19px]">Final Price — Bas Ek Kiraya</h2>
        <p className="text-[13px] mt-1 font-medium">
          Driver ne jo kiraya rakha, wahi passenger ko dikhega aur wahi pay hoga. Koi chhupa charge nahi.
        </p>
        <p className="text-[12px] mt-2 font-bold">
          Choice: {activeDriver?.name || selectedCarType.name} •{' '}
          {rideMode === 'shared' ? `${effectivePassengers} seat shared` : `Poori gaadi (${activeSeats} seat)`} •{' '}
          {fromCity} → {toCity} • Final: {formatINR(totalPayable)}
        </p>
      </section>

      {/* Booking Form */}
      <section id="booking-form" className="mt-6 bg-[var(--card)] border-2 border-black rounded-[22px] p-4">
        <h2 className="font-display font-extrabold text-[21px]">{t.bookingFormTitle}</h2>
        {activeDriver && (
          <>
            <img
              src={getCarImage(activeDriver.car)}
              alt={activeDriver.car}
              className="w-full h-[135px] object-cover rounded-xl mt-3"
            />
            <p className="text-[13px] text-[var(--muted)] mt-2">
              Driver:{' '}
              <b className="text-[var(--ink)]">
                {activeDriver.name} • {activeDriver.car} • {activeDriver.plate} ({activeDriver.city})
              </b>
            </p>
            <div className="flex gap-2 mt-2 flex-wrap">
              <button
                type="button"
                onClick={() => onViewOnMap(activeDriver)}
                className="bg-black text-white font-bold px-3 py-2 rounded-xl text-[12px] flex items-center gap-1"
              >
                <MapIcon className="w-4 h-4" /> Is Driver ko MAP par dekho
              </button>
              <a
                href={`tel:${activeDriver.phone.replace(/\s+/g, '')}`}
                className="bg-[var(--green)] text-white font-bold px-3 py-2 rounded-xl text-[12px] flex items-center gap-1"
              >
                <Phone className="w-4 h-4" /> Call {activeDriver.phone}
              </a>
            </div>
          </>
        )}

        <div className="space-y-3 mt-3">
          <label className="block">
            <span className="text-[12px] font-bold">POORA NAAM *</span>
            <input
              value={passengerForm.name}
              onChange={(e) => setPassengerForm({ ...passengerForm, name: e.target.value })}
              placeholder="Jaise: Vimal Soni"
              className="w-full mt-1 border-2 border-black rounded-xl px-3 py-3 bg-[var(--surface)]"
            />
          </label>

          <label className="block">
            <span className="text-[12px] font-bold">MOBILE NUMBER *</span>
            <input
              value={passengerForm.mobile}
              onChange={(e) => setPassengerForm({ ...passengerForm, mobile: e.target.value })}
              inputMode="tel"
              placeholder="10-digit mobile"
              className="w-full mt-1 border-2 border-black rounded-xl px-3 py-3 bg-[var(--surface)]"
            />
          </label>

          <label className="block">
            <span className="text-[12px] font-bold">EMERGENCY CONTACT</span>
            <input
              value={passengerForm.emergency}
              onChange={(e) => setPassengerForm({ ...passengerForm, emergency: e.target.value })}
              inputMode="tel"
              placeholder="Ghar / dost ka number"
              className="w-full mt-1 border-2 border-black rounded-xl px-3 py-3 bg-[var(--surface)]"
            />
          </label>

          <label className="block">
            <span className="text-[12px] font-bold">PICKUP LANDMARK / ADDRESS</span>
            <input
              value={passengerForm.pickupPoint || ''}
              onChange={(e) => setPassengerForm({ ...passengerForm, pickupPoint: e.target.value })}
              placeholder="Jaise: Railway Station Gate 2 / Airport"
              className="w-full mt-1 border-2 border-black rounded-xl px-3 py-3 bg-[var(--surface)]"
            />
          </label>

          <label className="block">
            <span className="text-[12px] font-bold">PAYMENT MODE</span>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="w-full mt-1 border-2 border-black rounded-xl px-3 py-3 bg-[var(--surface)] font-bold"
            >
              <option value="UPI / Cash">UPI / Cash (Driver ko ride par)</option>
              <option value="UPI Instant">UPI Instant</option>
              <option value="Cash">Cash on Pickup</option>
              <option value="Card">Debit / Credit Card</option>
            </select>
          </label>
        </div>

        <div className="bg-[var(--soft)] text-black rounded-xl p-3 mt-3 text-[13px]">
          <div className="flex justify-between font-black text-[15px]">
            <span>Final Price — Aap pay karenge</span>
            <span>{formatINR(totalPayable)}</span>
          </div>
          <p className="text-[12px] mt-1">
            {fromCity} → {toCity} • {effectivePassengers} seat ({rideMode}) • {paymentMethod}
          </p>
        </div>

        {bookingMsg && (
          <p className="text-[13px] font-bold mt-3 bg-[var(--soft)] text-black p-2.5 rounded-lg border border-black">
            {bookingMsg}
          </p>
        )}

        <button
          type="button"
          disabled={bookingBusy}
          onClick={() =>
            onCreateBooking({
              driver: activeDriver,
              passengers: effectivePassengers,
              totalPaid: totalPayable,
              distanceKm: routeInfo.distanceKm,
              paymentMethod,
            })
          }
          className="w-full mt-3 bg-black text-[var(--taxi)] font-black py-3.5 rounded-xl disabled:opacity-50"
        >
          {bookingBusy ? 'Database me save ho raha hai…' : `PAY ${formatINR(totalPayable)} • ${t.book}`}
        </button>

        {latestBooking && (
          <div className="mt-4 border-2 border-dashed border-black rounded-2xl p-4 bg-[var(--soft)] text-black">
            <img
              src={getCarImage(latestBooking.car)}
              alt={latestBooking.car}
              className="w-full h-[135px] object-cover rounded-xl mb-3"
            />
            <div className="flex gap-2 items-center text-[var(--green)] font-black">
              <CheckCircle2 className="w-5 h-5" /> Booking Pakki Ho Gayi!
            </div>
            <p className="mt-2 text-[14px]">
              Booking ID: <b className="text-[18px]">{latestBooking.bookingId}</b>
            </p>
            <p className="text-[14px]">
              OTP: <b className="text-[20px] tracking-[0.2em]">{latestBooking.otp}</b>{' '}
              <span className="text-[12px]">(Driver ko ride pe dikhana)</span>
            </p>
            <p className="text-[13px] mt-1">
              Total (Final Price): <b>{formatINR(latestBooking.totalPaid)}</b> • {latestBooking.paymentMethod}
            </p>
            <p className="text-[12px] mt-1">
              Driver: <b>{latestBooking.driverName}</b> ({latestBooking.driverPhone}) • Status:{' '}
              <b>{latestBooking.status}</b>
            </p>
            <div className="grid grid-cols-2 gap-2 mt-3">
              <button
                type="button"
                onClick={() => onGoToTab('rides')}
                className="bg-[var(--taxi)] border-2 border-black font-bold px-3 py-2 rounded-xl text-[13px]"
              >
                Meri Ride me dekho →
              </button>
              <button
                type="button"
                onClick={() => onTrackBooking(latestBooking)}
                className="bg-black text-white font-bold px-3 py-2 rounded-xl text-[13px] flex items-center justify-center gap-1"
              >
                <MapIcon className="w-4 h-4" /> MAP TRACKING
              </button>
            </div>
            <button
              type="button"
              onClick={() => handleCopyTicket(latestBooking)}
              className="w-full mt-2 bg-white border-2 border-black font-bold px-3 py-2 rounded-xl text-[12px] flex items-center justify-center gap-1"
            >
              <Copy className="w-3.5 h-3.5" />{' '}
              {copiedTicket ? '✓ Ticket Copy Ho Gaya!' : 'Booking Ticket Copy Karo'}
            </button>
          </div>
        )}
      </section>

      <p className="text-center text-[12px] text-[var(--muted)] py-4">
        Cash / UPI • Driver se seedha sampark • Ride se pehle OTP zaroor check karo
      </p>
    </main>
  );
}
