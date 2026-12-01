import React, { useState } from 'react';
import {
  CheckCircle2,
  CircleAlert,
  Copy,
  ListChecks,
  Map as MapIcon,
  Phone,
  Play,
  Share2,
  ShieldCheck,
  Siren,
  Star,
  XCircle,
} from 'lucide-react';
import { formatINR, getCarImage } from '../data/indiaData';

export default function RidesTab({
  t,
  bookings,
  emergencyPhone,
  sosOpen,
  setSosOpen,
  onGoToSearch,
  onTrackBooking,
  onUpdateBookingStatus,
  onRateBooking,
}) {
  const [confirmCancelId, setConfirmCancelId] = useState(null);
  const [copiedSos, setCopiedSos] = useState(false);

  const activeRide =
    bookings.find((b) => b.status === 'Confirmed' || b.status === 'On Trip') || bookings[0] || null;

  function buildShareText(b) {
    return `CALL TAXI Ride: ${b.from} -> ${b.to} | Driver: ${b.driverName} (${b.driverPhone}) | Car: ${b.car} (${b.plate}) | Booking ID: ${b.bookingId} | OTP: ${b.otp}`;
  }

  function copySosDetails() {
    const info = activeRide
      ? `SOS! Main taxi me hoon: ${buildShareText(activeRide)}`
      : 'SOS! Mujhe madad chahiye (CALL TAXI App).';
    navigator.clipboard?.writeText(info).then(() => {
      setCopiedSos(true);
      setTimeout(() => setCopiedSos(false), 2000);
    });
  }

  return (
    <main className="px-4 pt-4 motion-tab">
      <h1 className="font-display font-black text-[28px]">
        {t.myRidesTitle} ({bookings.length})
      </h1>
      <p className="text-[13px] text-[var(--muted)]">
        Aapki sabhi bookings live saved hain — call karo, map par track karo, trip start/complete ya share karo.
      </p>

      {/* SOS Button */}
      <button
        type="button"
        onClick={() => setSosOpen(!sosOpen)}
        className="motion-btn w-full mt-4 bg-gradient-to-r from-[#9F1239] to-[#E11D48] text-white rounded-[22px] p-4 flex items-center gap-3 shadow-lg"
      >
        <Siren className="w-9 h-9 shrink-0" />
        <span className="text-left">
          <b className="block font-display text-[20px] leading-none">{t.sosTitle}</b>
          <span className="text-[12px] text-white/85">Mushkil me ho? Yahan dabao</span>
        </span>
      </button>

      {sosOpen && (
        <div className="motion-drawer mt-3 bg-rose-50 text-rose-950 border border-rose-300 rounded-2xl p-4 text-[14px]">
          <p className="font-black text-rose-700 flex items-center gap-2">
            <CircleAlert className="w-5 h-5" /> SOS mode ON hai.
          </p>
          <p className="mt-2 text-[13px]">
            Turant emergency number ya ghar/dost ko call karo aur apni ride details share karo.
          </p>
          {activeRide && (
            <div className="mt-2 bg-white border border-rose-200 rounded-xl p-2.5 text-[12px]">
              <b>Active Ride:</b> {activeRide.from} → {activeRide.to} • Driver: {activeRide.driverName} (
              {activeRide.driverPhone}) • Plate: {activeRide.plate} • OTP: {activeRide.otp}
            </div>
          )}
          <div className="flex flex-wrap gap-2 mt-3">
            <a
              href="tel:112"
              className="motion-btn bg-[#BE123C] text-white px-3 py-2 rounded-xl font-bold text-[12px] flex items-center gap-1"
            >
              <Phone className="w-4 h-4" /> Call 112 (Police/SOS)
            </a>
            {(activeRide?.emergencyContact || emergencyPhone) && (
              <a
                href={`tel:${(activeRide?.emergencyContact || emergencyPhone).replace(/\s+/g, '')}`}
                className="motion-btn bg-dual-tone px-3 py-2 rounded-xl font-bold text-[12px] flex items-center gap-1"
              >
                <Phone className="w-4 h-4" /> Call Emergency Contact
              </a>
            )}
            <button
              type="button"
              onClick={copySosDetails}
              className="motion-btn bg-white border border-rose-300 px-3 py-2 rounded-xl font-bold text-[12px] flex items-center gap-1"
            >
              <Copy className="w-4 h-4" /> {copiedSos ? '✓ Copied!' : 'Share Ride Info'}
            </button>
            <button
              type="button"
              onClick={() => setSosOpen(false)}
              className="motion-btn bg-dual-luxury px-3 py-2 rounded-xl font-bold text-[12px]"
            >
              SOS Band Karo
            </button>
          </div>
        </div>
      )}

      {/* Bookings List */}
      <div className="space-y-3.5 mt-4">
        {bookings.length === 0 ? (
          <div className="luxury-card rounded-2xl p-6 text-center">
            <ListChecks className="mx-auto w-8 h-8 text-[var(--crimson)]" />
            <p className="font-bold mt-2">Abhi koi saved ride nahi hai</p>
            <p className="text-[13px] text-[var(--muted)]">
              Search se apni pehli All-India ride book karo.
            </p>
            <button
              type="button"
              onClick={onGoToSearch}
              className="motion-btn mt-3 bg-dual-tone px-4 py-2 rounded-xl font-bold"
            >
              Ride book karo
            </button>
          </div>
        ) : (
          bookings.map((b, idx) => {
            const isConfirmed = b.status === 'Confirmed' || b.status === 'On Trip';
            const isCompleted = b.status === 'Completed';
            const isCancelled = b.status === 'Cancelled';
            return (
              <article key={b.id || b.bookingId} className="motion-card luxury-card rounded-[22px] p-4">
                <img
                  src={getCarImage(b.car)}
                  alt={b.car || 'Gaadi'}
                  loading="lazy"
                  className="w-full h-[135px] object-cover rounded-2xl mb-3"
                />

                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    {idx === 0 && (
                      <span className="bg-dual-tone text-[10px] font-black px-2.5 py-0.5 rounded-full">
                        LATEST
                      </span>
                    )}
                    <span
                      className={`text-[11px] font-black px-2.5 py-0.5 rounded-full ${
                        isCompleted
                          ? 'bg-green-100 text-green-800'
                          : isCancelled
                          ? 'bg-rose-100 text-rose-700'
                          : b.status === 'On Trip'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-[var(--soft)] text-[var(--maroon)]'
                      }`}
                    >
                      {b.status.toUpperCase()}
                    </span>
                  </div>
                  <span className="text-[12px] bg-[var(--soft)] text-[var(--maroon)] px-2.5 py-1 rounded-full font-bold">
                    {b.date}
                  </span>
                </div>

                <p className="font-black text-[18px] mt-2">
                  {b.from} → {b.to}
                  {b.distanceKm ? (
                    <span className="text-[12px] font-bold text-[var(--muted)] ml-2">
                      ({b.distanceKm} km)
                    </span>
                  ) : null}
                </p>

                <p className="text-[13px] mt-1">
                  {b.car} ({b.plate}) • <b>{b.driverName}</b> • {b.passengers} seat •{' '}
                  {b.mode === 'shared' ? 'Shared' : 'Poori Gaadi'}
                </p>

                {b.pickupPoint && (
                  <p className="text-[12px] text-[var(--muted)] mt-0.5">
                    Pickup: {b.pickupPoint}
                  </p>
                )}

                <p className="text-[13px] mt-0.5">
                  Booking <b>{b.bookingId}</b> • OTP{' '}
                  <b className="tracking-widest text-[var(--crimson)]">{b.otp}</b> • {b.paymentMethod}
                </p>

                <p className="text-[14px] mt-1 font-bold text-[var(--crimson)]">
                  Final Price: {formatINR(b.totalPaid)}
                </p>

                <div className="grid grid-cols-3 gap-2 mt-3">
                  {b.driverPhone && (
                    <a
                      href={`tel:${b.driverPhone.replace(/\s+/g, '')}`}
                      className="motion-btn bg-[var(--green)] text-white font-bold px-2 py-2 rounded-xl text-[12px] flex items-center justify-center gap-1"
                    >
                      <Phone className="w-3.5 h-3.5" /> Call
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => onTrackBooking(b)}
                    className="motion-btn bg-dual-luxury font-bold px-2 py-2 rounded-xl text-[12px] flex items-center justify-center gap-1"
                  >
                    <MapIcon className="w-3.5 h-3.5 text-[var(--pink-glow)]" /> TRACK
                  </button>
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(buildShareText(b))}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="motion-btn border border-[var(--line)] bg-[var(--surface)] font-bold px-2 py-2 rounded-xl text-[12px] flex items-center justify-center gap-1"
                  >
                    <Share2 className="w-3.5 h-3.5 text-[var(--crimson)]" /> Share
                  </a>
                </div>

                {isConfirmed && (
                  <div className="grid grid-cols-3 gap-2 mt-2">
                    {b.status === 'Confirmed' && (
                      <button
                        type="button"
                        onClick={() => onUpdateBookingStatus(b.id, 'On Trip')}
                        className="motion-btn border border-[var(--line)] bg-[var(--soft)] text-[var(--maroon)] font-bold px-2 py-2 rounded-xl text-[12px] flex items-center justify-center gap-1"
                      >
                        <Play className="w-3.5 h-3.5" /> Start Trip
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onUpdateBookingStatus(b.id, 'Completed')}
                      className={`motion-btn bg-dual-tone font-bold px-2 py-2 rounded-xl text-[12px] flex items-center justify-center gap-1 ${
                        b.status === 'On Trip' ? 'col-span-2' : ''
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Complete Ride
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmCancelId(b.id)}
                      className="motion-btn border border-rose-300 text-rose-700 font-bold px-2 py-2 rounded-xl text-[12px] flex items-center justify-center gap-1"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Cancel Ride
                    </button>
                  </div>
                )}

                {confirmCancelId === b.id && (
                  <div className="motion-drawer mt-2 bg-rose-50 text-rose-950 border border-rose-300 rounded-xl p-2.5 text-[12px]">
                    <p className="font-bold text-rose-700">Pakka ride cancel karni hai?</p>
                    <div className="flex gap-2 mt-2">
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateBookingStatus(b.id, 'Cancelled');
                          setConfirmCancelId(null);
                        }}
                        className="motion-btn bg-[#BE123C] text-white px-3 py-1.5 rounded-lg font-bold"
                      >
                        Haan, Cancel Karo
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmCancelId(null)}
                        className="motion-btn bg-dual-luxury px-3 py-1.5 rounded-lg font-bold"
                      >
                        Nahi
                      </button>
                    </div>
                  </div>
                )}

                {isCompleted && (
                  <div className="mt-3 bg-[var(--soft)] text-[var(--ink)] rounded-xl p-3 text-[12px]">
                    {b.ratingGiven ? (
                      <p className="font-bold flex items-center gap-1">
                        <Star className="w-4 h-4 fill-[var(--darkpink)] text-[var(--darkpink)]" />
                        Aapne {b.ratingGiven}/5 rating di — Shukriya!
                      </p>
                    ) : (
                      <div>
                        <p className="font-bold mb-1">Driver ko rate karo:</p>
                        <div className="flex gap-1.5">
                          {[1, 2, 3, 4, 5].map((stars) => (
                            <button
                              key={stars}
                              type="button"
                              onClick={() => onRateBooking(b.id, stars)}
                              className="motion-btn bg-dual-tone px-2.5 py-1 rounded-lg font-black flex items-center gap-0.5"
                            >
                              {stars} <Star className="w-3 h-3 fill-white" />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>

      <div className="mt-5 luxury-card rounded-2xl p-4">
        <h3 className="font-bold flex gap-2 items-center">
          <ShieldCheck className="w-5 h-5 text-[var(--crimson)]" /> Suraksha tips
        </h3>
        <ul className="text-[13px] mt-2 space-y-1 list-disc pl-5 text-[var(--muted)]">
          <li>Ride shuru karne se pehle driver ke saath OTP match karo.</li>
          <li>Emergency contact ko ride details WhatsApp par share karo.</li>
          <li>Plate number aur driver phone check kar ke baitho.</li>
        </ul>
      </div>
    </main>
  );
}
