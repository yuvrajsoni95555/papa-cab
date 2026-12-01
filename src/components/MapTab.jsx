import React, { Suspense, lazy, useEffect, useRef } from 'react';
import {
  ArrowRightLeft,
  LocateFixed,
  Map as MapIcon,
  Pause,
  Phone,
  Play,
  RotateCcw,
  Route,
} from 'lucide-react';
import {
  CITY_COORDS,
  INDIAN_CITIES,
  estimateRoute,
  formatINR,
  getCarImage,
} from '../data/indiaData';

const LiveIndiaMap = lazy(() => import('./LiveIndiaMap'));

export default function MapTab({
  t,
  drivers,
  selectedMapIdx,
  setSelectedMapIdx,
  mapStatusMsg,
  setMapStatusMsg,
  routeFrom,
  setRouteFrom,
  routeTo,
  setRouteTo,
  showRoute,
  setShowRoute,
  activeTrackingBooking,
  trackingProgress,
  trackingPaused,
  setTrackingPaused,
  onResetTracking,
  onCompleteTrackedRide,
  onSwapMapRoute,
  onBookRouteInSearch,
  onBookDriverFromMap,
  sosOpen,
  setSosOpen,
  onGoToRides,
  userCoords,
  onDetectGps,
  gpsBusy,
}) {
  const rowRefs = useRef([]);

  useEffect(() => {
    if (selectedMapIdx === null || selectedMapIdx === undefined) return;
    const timer = window.setTimeout(() => {
      rowRefs.current[selectedMapIdx]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 200);
    return () => window.clearTimeout(timer);
  }, [selectedMapIdx]);

  const routeInfo = estimateRoute(routeFrom, routeTo);
  const trackedDriver =
    (activeTrackingBooking &&
      drivers.find((d) => d.id === activeTrackingBooking.driverId)) ||
    (selectedMapIdx !== null ? drivers[selectedMapIdx] : null) ||
    drivers[0] ||
    null;

  const trackedRouteFrom = activeTrackingBooking?.from || routeFrom;
  const trackedRouteTo = activeTrackingBooking?.to || routeTo;
  const trackedDist = estimateRoute(trackedRouteFrom, trackedRouteTo).distanceKm || 12;
  const remainingKm = Math.max(0, trackedDist * (1 - trackingProgress / 100));
  const remainingMins = Math.max(1, Math.round((remainingKm / 55) * 60));

  function googleDirectionsUrl(drv) {
    const coord = CITY_COORDS[drv.city];
    if (!coord) return 'https://www.google.com/maps';
    return `https://www.google.com/maps/dir/?api=1&destination=${coord.lat},${coord.lng}`;
  }

  return (
    <main className="px-4 pt-4 motion-tab">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="bg-dual-tone rounded-2xl p-2.5 shadow-sm">
            <MapIcon className="w-6 h-6" />
          </span>
          <div>
            <h1 className="font-display font-black text-[25px] leading-none">{t.liveMapTitle}</h1>
            <p className="text-[13px] text-[var(--muted)] mt-0.5">
              {drivers.length} All-India drivers live map par — pin dabao ya route dekho.
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={gpsBusy}
          onClick={onDetectGps}
          className="motion-btn shrink-0 bg-dual-tone font-bold text-[12px] px-3 py-2 rounded-xl flex items-center gap-1 shadow-sm"
        >
          <LocateFixed className="w-4 h-4" /> {gpsBusy ? '...' : 'My GPS'}
        </button>
      </div>

      {/* All-India Route Explorer */}
      <section className="luxury-card rounded-[24px] p-4 mt-4">
        <h2 className="font-display font-extrabold text-[18px]">Route Map par Dekho (All India)</h2>
        <div className="grid grid-cols-[1fr_auto_1fr] gap-2 items-end mt-3">
          <label className="block min-w-0">
            <span className="text-[11px] font-bold text-[var(--muted)]">FROM</span>
            <select
              value={routeFrom}
              onChange={(e) => {
                setRouteFrom(e.target.value);
                setShowRoute(false);
              }}
              className="luxury-input w-full mt-1 rounded-xl px-2.5 py-3 font-bold text-[13px]"
            >
              {INDIAN_CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={onSwapMapRoute}
            aria-label="From aur To badlo"
            className="motion-btn rounded-xl p-3 bg-dual-tone shadow-sm"
          >
            <ArrowRightLeft className="w-4 h-4" />
          </button>

          <label className="block min-w-0">
            <span className="text-[11px] font-bold text-[var(--muted)]">TO</span>
            <select
              value={routeTo}
              onChange={(e) => {
                setRouteTo(e.target.value);
                setShowRoute(false);
              }}
              className="luxury-input w-full mt-1 rounded-xl px-2.5 py-3 font-bold text-[13px]"
            >
              {INDIAN_CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2 mt-3">
          <button
            type="button"
            onClick={() => {
              setShowRoute(true);
              setMapStatusMsg(
                `${routeFrom} → ${routeTo} route map par draw ho gaya (${routeInfo.distanceKm || 0} km).`
              );
            }}
            className="motion-btn bg-dual-luxury font-bold py-3 rounded-xl flex items-center justify-center gap-1.5 text-[13px]"
          >
            <Route className="w-4 h-4 text-[var(--pink-glow)]" /> {t.showRouteBtn}
          </button>
          <button
            type="button"
            onClick={() => onBookRouteInSearch(routeFrom, routeTo)}
            className="motion-btn bg-dual-tone font-bold py-3 rounded-xl text-[13px] shadow-sm"
          >
            Is Route Pe Book Karo →
          </button>
        </div>

        {showRoute && (
          <div className="motion-drawer mt-3 bg-[var(--soft)] text-[var(--ink)] border border-[var(--line)] rounded-2xl p-3">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-[var(--maroon)] shrink-0" />
              <span className="flex-1 h-[3px] bg-[var(--line)] rounded-full relative">
                <span
                  className="absolute left-0 top-[-1px] h-[5px] bg-dual-tone rounded-full transition-all duration-500"
                  style={{ width: `${trackingProgress}%` }}
                />
              </span>
              <span className="w-3 h-3 rounded-full bg-[var(--darkpink)] shrink-0" />
            </div>
            <div className="flex justify-between mt-1 font-bold text-[13px]">
              <span>{routeFrom}</span>
              <span>{routeTo}</span>
            </div>
            {routeInfo.distanceKm > 0 ? (
              <p className="mt-2 text-[14px]">
                <b>Distance: ~{routeInfo.distanceKm} KM</b> • Lagbhag {routeInfo.durationText}
              </p>
            ) : (
              <p className="mt-2 text-[13px] font-bold">
                Local city ride selected ({routeFrom}).
              </p>
            )}
          </div>
        )}

        {mapStatusMsg && (
          <p className="motion-drawer mt-3 text-[13px] font-bold bg-[var(--soft)] text-[var(--maroon)] p-2.5 rounded-xl border border-[var(--line)]">
            {mapStatusMsg}
          </p>
        )}
      </section>

      {/* Live MapLibre Map */}
      <section className="mt-4">
        <Suspense
          fallback={
            <div className="h-[420px] w-full rounded-[22px] border border-[var(--line)] bg-[var(--soft)] flex items-center justify-center font-bold text-[14px]">
              All-India Map load ho raha hai…
            </div>
          }
        >
          <LiveIndiaMap
            drivers={drivers}
            selectedDriverIndex={selectedMapIdx}
            onSelectDriverIndex={(idx) => {
              setSelectedMapIdx(idx);
              const drv = drivers[idx];
              if (drv) {
                setMapStatusMsg(`${drv.name} (${drv.city} • ${drv.car}) — pin ${idx + 1} chuna gaya.`);
              }
            }}
            routeFrom={activeTrackingBooking ? trackedRouteFrom : routeFrom}
            routeTo={activeTrackingBooking ? trackedRouteTo : routeTo}
            showRoute={showRoute || Boolean(activeTrackingBooking)}
            trackingProgress={trackingProgress}
            trackingActive={Boolean(activeTrackingBooking) || showRoute}
            userCoords={userCoords}
          />
        </Suspense>

        {/* Driver List Synced with Pins */}
        <div className="mt-3 space-y-2.5">
          {drivers.map((drv, idx) => {
            const isSelected = selectedMapIdx === idx;
            return (
              <div
                key={drv.id}
                ref={(el) => {
                  rowRefs.current[idx] = el;
                }}
                onClick={() => {
                  setSelectedMapIdx(idx);
                  setMapStatusMsg(`${drv.name} (${drv.city}) — pin ${idx + 1} chuna gaya.`);
                }}
                className={`motion-card map-row luxury-card rounded-2xl p-3 cursor-pointer ${
                  isSelected ? 'map-selected' : ''
                }`}
              >
                <div className="flex gap-3 items-center">
                  <span className="w-9 h-9 shrink-0 rounded-full bg-dual-tone flex items-center justify-center font-black shadow-sm">
                    {idx + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <b className="block text-[14px] [overflow-wrap:anywhere]">
                      {drv.city} — {drv.name}, {drv.car}
                    </b>
                    <p className="text-[12px] text-[var(--muted)]">
                      {drv.plate} • {formatINR(drv.fare)}/seat • {drv.seatsLeft} seats khali
                    </p>
                  </div>
                  <div className="flex flex-col gap-1 shrink-0">
                    <a
                      href={googleDirectionsUrl(drv)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="motion-btn bg-dual-tone font-bold text-[11px] px-2.5 py-1.5 rounded-xl text-center"
                    >
                      Directions
                    </a>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onBookDriverFromMap(drv);
                      }}
                      className="motion-btn bg-dual-luxury font-bold text-[11px] px-2.5 py-1.5 rounded-xl"
                    >
                      Book
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Live Tracking Card */}
      <section className="mt-4 bg-dual-luxury rounded-[24px] p-4 shadow-lg border border-white/10">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-extrabold text-[19px] flex gap-2 items-center">
            <LocateFixed className="w-5 h-5 text-[var(--pink-glow)]" /> Live Tracking
          </h2>
          <span className="flex items-center gap-1 bg-green-600 text-white text-[11px] font-black px-2.5 py-1 rounded-full">
            <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
            {trackingPaused ? 'PAUSED' : 'LIVE'}
          </span>
        </div>

        {trackedDriver && (
          <>
            <img
              src={getCarImage(trackedDriver.car)}
              alt={trackedDriver.car}
              loading="lazy"
              className="w-full h-[135px] object-cover rounded-2xl mt-3"
            />
            <div className="flex gap-3 mt-3">
              <div className="w-12 h-12 rounded-full bg-dual-tone flex items-center justify-center font-black text-[18px] shrink-0">
                {trackedDriver.name[0]}
              </div>
              <div className="min-w-0 flex-1">
                <b className="block [overflow-wrap:anywhere]">Driver {trackedDriver.name}</b>
                <p className="text-[13px] text-white/75">
                  {trackedDriver.car} • {trackedDriver.plate} • {trackedDriver.city}
                </p>
                <p className="text-[12px] text-[var(--pink-glow)] font-bold">
                  Route: {trackedRouteFrom} → {trackedRouteTo}
                  {activeTrackingBooking ? ` • OTP: ${activeTrackingBooking.otp}` : ''}
                </p>
                <p className="text-[13px] mt-0.5">
                  <b className="text-[var(--pink-glow)]">{remainingKm.toFixed(1)} km bacha hai</b> • ~
                  {remainingMins} min
                </p>
              </div>
            </div>
          </>
        )}

        <div className="mt-4">
          <div className="flex justify-between text-[11px] font-bold text-white/70">
            <span>{trackedRouteFrom.toUpperCase()}</span>
            <span>{trackedRouteTo.toUpperCase()}</span>
          </div>
          <div className="relative h-3 bg-white/15 rounded-full mt-1">
            <div
              className="absolute inset-y-0 left-0 bg-dual-tone rounded-full transition-all duration-500"
              style={{ width: `${trackingProgress}%` }}
            />
            <span
              className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-dual-tone border-2 border-white shadow transition-all duration-500"
              style={{ left: `${trackingProgress}%` }}
              aria-label="Driver live location"
            />
          </div>
          <div className="flex justify-between text-[12px] mt-2">
            <span>{trackingProgress}% rasta poora</span>
            <span>
              Bacha: {remainingKm.toFixed(1)} km • ~{remainingMins} min
            </span>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 mt-3">
          <button
            type="button"
            onClick={() => setTrackingPaused((p) => !p)}
            className="motion-btn bg-white/15 text-white font-bold py-2 rounded-xl text-[12px] flex items-center justify-center gap-1"
          >
            {trackingPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            {trackingPaused ? 'Resume' : 'Pause'}
          </button>
          <button
            type="button"
            onClick={onResetTracking}
            className="motion-btn bg-white/15 text-white font-bold py-2 rounded-xl text-[12px] flex items-center justify-center gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
          {trackedDriver && (
            <a
              href={`tel:${trackedDriver.phone.replace(/\s+/g, '')}`}
              className="motion-btn bg-[var(--green)] text-white font-bold py-2 rounded-xl text-[12px] flex items-center justify-center gap-1"
            >
              <Phone className="w-3.5 h-3.5" /> Call
            </a>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 mt-2">
          <button
            type="button"
            onClick={() => {
              if (activeTrackingBooking) {
                onGoToRides();
              } else if (trackedDriver) {
                onBookDriverFromMap(trackedDriver);
              }
            }}
            className="motion-btn bg-dual-tone font-bold py-2.5 rounded-xl text-[13px]"
          >
            {activeTrackingBooking ? 'Meri Ride Dekho' : 'Is Driver ko Book Karo'}
          </button>
          {activeTrackingBooking && activeTrackingBooking.status === 'Confirmed' ? (
            <button
              type="button"
              onClick={() => onCompleteTrackedRide(activeTrackingBooking.id)}
              className="motion-btn bg-green-600 text-white font-bold py-2.5 rounded-xl text-[13px]"
            >
              Ride Complete Karo
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setSosOpen((prev) => !prev)}
              className="motion-btn bg-[#BE123C] text-white font-bold py-2.5 rounded-xl text-[13px]"
            >
              SOS
            </button>
          )}
        </div>

        {sosOpen && (
          <div className="motion-drawer mt-3 bg-rose-50 text-rose-950 rounded-xl p-3 text-[13px] font-bold">
            <p>
              SOS ON hai!{' '}
              {activeTrackingBooking
                ? `Booking ${activeTrackingBooking.bookingId} • OTP ${activeTrackingBooking.otp}`
                : ''}
            </p>
            <div className="flex gap-2 mt-2">
              <a
                href="tel:112"
                className="motion-btn bg-[#BE123C] text-white px-3 py-1.5 rounded-lg text-[12px]"
              >
                Call 112 (Emergency)
              </a>
              <button
                type="button"
                onClick={() => setSosOpen(false)}
                className="motion-btn bg-dual-luxury px-3 py-1.5 rounded-lg text-[12px]"
              >
                Band Karo
              </button>
            </div>
          </div>
        )}
      </section>
      <div className="h-3" />
    </main>
  );
}
