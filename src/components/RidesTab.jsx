import React, { useState } from 'react';
import {
  CheckCircle2,
  CircleAlert,
  Copy,
  ListChecks,
  Map as MapIcon,
  Phone,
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

  function copySosDetails() {
    const info = activeRide
      ? `SOS! Main taxi me hoon: ${activeRide.from} -> ${activeRide.to}. Driver: ${activeRide.driverName} (${activeRide.driverPhone}), Car: ${activeRide.car} (${activeRide.plate}), Booking ID: ${activeRide.bookingId}, OTP: ${activeRide.otp}.`
      : 'SOS! Mujhe madad chahiye (CALL TAXI App).';
    navigator.clipboard?.writeText(info).then(() => {
      setCopiedSos(true);
      setTimeout(() => setCopiedSos(false), 2000);
    });
  }

  return (
    <main className="px-4 pt-4">
      <h1 className="font-display font-black text-[28px]">
        {t.myRidesTitle} ({bookings.length})
      </h1>
      <p className="text-[13px] text-[var(--muted)]">
        Aapki sabhi bookings live saved hain — call karo, map par track karo, complete ya cancel karo.
      </p>

      {/* SOS Button */}
      <button
        type="button"
        onClick={() => setSosOpen((prev) => !prev)}
        className="w-full mt-4 bg-[#D92D20] text-white rounded-[20px] p-4 flex items-center gap-3 border-2 border-black shadow-[4px_4px_0_#111]"
      >
        <Siren className="w-9 h-9 shrink-0" />
        <span className="text-left">
          <b className="block font-display text-[20px] leading-none">{t.sosTitle}</b>
          <span className="text-[12px]">Mushkil me ho? Yahan dabao</span>
        </span>
      </button>

      {sosOpen && (
        <div className="mt-3 bg-red-50 text-black border-2 border-red-600 rounded-2xl p-4 text-[14px]">
          <p className="font-black text-red-700 flex items-center gap-2">
            <CircleAlert className="w-5 h-5" /> SOS mode ON hai.
          </p>
          <p className="mt-2 text-[13px]">
            Turant emergency number ya ghar/dost ko call karo aur apni ride details share karo.
          </p>
          {activeRide && (
            <div className="mt-2 bg-white border border-red-300 rounded-xl p-2.5 text-[12px]">
              <b>Active Ride:</b> {activeRide.from} → {activeRide.to} • Driver: {activeRide.driverName} (
              {activeRide.driverPhone}) • Plate: {activeRide.plate} • OTP: {activeRide.otp}
            </div>
          )}
          <div className="flex flex-wrap gap-2 mt-3">
            <a
              href="tel:112"
              className="bg-[#D92D20] text-white px-3 py-2 rounded-xl font-bold text-[12px] flex items-center gap-1"
            >
              <Phone className="w-4 h-4" /> Call 112 (Police/SOS)
            </a>
            {(activeRide?.emergencyContact || emergencyPhone) && (
              <a
                href={`tel:${(activeRide?.emergencyContact || emergencyPhone).replace(/\s+/g, '')}`}
                className="bg-black text-[var(--taxi)] px-3 py-2 rounded-xl font-bold text-[12px] flex items-center gap-1"
              >
                <Phone className="w-4 h-4" /> Call Emergency Contact
              </a>
            )}
            <button
              type="button"
              onClick={copySosDetails}
              className="bg-white border-2 border-black px-3 py-2 rounded-xl font-bold text-[12px] flex items-center gap-1"
            >
              <Copy className="w-4 h-4" /> {copiedSos ? '✓ Copied!' : 'Share Ride Info'}
            </button>
            <button
              type="button"
              onClick={() => setSosOpen(false)}
              className="bg-black text-white px-3 py-2 rounded-xl font-bold text-[12px]"
            >
              SOS Band Karo
            </button>
          </div>
        </div>
      )}

      {/* Bookings List */}
      <div className="space-y-3 mt-4">
        {bookings.length === 0 ? (
          <div className="bg-[var(--card)] border border-[var(--line)] rounded-2xl p-5 text-center">
            <ListChecks className="mx-auto w-8 h-8" />
            <p className="font-bold mt-2">Abhi koi saved ride nahi hai</p>
            <p className="text-[13px] text-[var(--muted)]">
              Search se apni pehli All-India ride book karo.
            </p>
            <button
              type="button"
              onClick={onGoToSearch}
              className="mt-3 bg-black text-[var(--taxi)] px-4 py-2 rounded-xl font-bold"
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
              <article
                key={b.id || b.bookingId}
                className="bg-[var(--card)] border-2 border-black rounded-2xl p-4"
              >
                <img
                  src={getCarImage(b.car)}
                  alt={b.car || 'Gaadi'}
                  className="w-full h-[135px] object-cover rounded-xl mb-3"
                />

                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    {idx === 0 && (
                      <span className="bg-[var(--taxi)] text-black text-[10px] font-black px-2 py-0.5 rounded-full border border-black">
                        LATEST
                      </span>
                    )}
                    <span
                      className={`text-[11px] font-black px-2 py-0.5 rounded-full ${
                        isCompleted
                          ? 'bg-green-100 text-green-800'
                          : isCancelled
                          ? 'bg-red-100 text-red-700'
                          : 'bg-blue-100 text-blue-800'
                      }`}
                    >
                      {b.status.toUpperCase()}
                    </span>
                  </div>
                  <span className="text-[12px] bg-[var(--soft)] text-black px-2 py-1 rounded-full font-bold">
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
                  Booking <b>{b.bookingId}</b> • OTP <b className="tracking-widest">{b.otp}</b> •{' '}
                  {b.paymentMethod}
                </p>

                <p className="text-[14px] mt-1 font-bold">
                  Final Price: {formatINR(b.totalPaid)}
                </p>

                {/* Action Buttons */}
                <div className="grid grid-cols-2 gap-2 mt-3">
                  {b.driverPhone && (
                    <a
                      href={`tel:${b.driverPhone.replace(/\s+/g, '')}`}
                      className="bg-[var(--green)] text-white font-bold px-3 py-2 rounded-xl text-[12px] flex items-center justify-center gap-1"
                    >
                      <Phone className="w-4 h-4" /> Call Driver
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => onTrackBooking(b)}
                    className="bg-black text-white font-bold px-3 py-2 rounded-xl text-[12px] flex items-center justify-center gap-1"
                  >
                    <MapIcon className="w-4 h-4" /> MAP TRACKING
                  </button>
                </div>

                {isConfirmed && (
                  <div className="grid grid-cols-2 gap-2 mt-2">
                    <button
                      type="button"
                      onClick={() => onUpdateBookingStatus(b.id, 'Completed')}
                      className="bg-[var(--taxi)] text-black border-2 border-black font-bold px-3 py-2 rounded-xl text-[12px] flex items-center justify-center gap-1"
                    >
                      <CheckCircle2 className="w-4 h-4" /> Complete Ride
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmCancelId(b.id)}
                      className="border-2 border-red-600 text-red-700 font-bold px-3 py-2 rounded-xl text-[12px] flex items-center justify-center gap-1"
                    >
                      <XCircle className="w-4 h-4" /> Cancel Ride
                    </button>
                  </div>
                )}

                {confirmCancelId === b.id && (
                  <div className="mt-2 bg-red-50 text-black border border-red-300 rounded-xl p-2.5 text-[12px]">
                    <p className="font-bold text-red-700">Pakka ride cancel karni hai?</p>
                    <div className="flex gap-2 mt-2">
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateBookingStatus(b.id, 'Cancelled');
                          setConfirmCancelId(null);
                        }}
                        className="bg-[#D92D20] text-white px-3 py-1.5 rounded-lg font-bold"
                      >
                        Haan, Cancel Karo
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmCancelId(null)}
                        className="bg-black text-white px-3 py-1.5 rounded-lg font-bold"
                      >
                        Nahi
                      </button>
                    </div>
                  </div>
                )}

                {isCompleted && (
                  <div className="mt-3 bg-[var(--soft)] text-black rounded-xl p-2.5 text-[12px]">
                    {b.ratingGiven ? (
                      <p className="font-bold flex items-center gap-1">
                        <Star className="w-4 h-4 fill-yellow-500 text-yellow-600" />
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
                              className="bg-black text-[var(--taxi)] px-2.5 py-1 rounded-lg font-black flex items-center gap-0.5"
                            >
                              {stars} <Star className="w-3 h-3 fill-yellow-400" />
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

      {/* Safety Tips */}
      <div className="mt-5 bg-[var(--card)] border rounded-2xl p-4">
        <h3 className="font-bold flex gap-2 items-center">
          <ShieldCheck className="w-5 h-5" /> Suraksha tips
        </h3>
        <ul className="text-[13px] mt-2 space-y-1 list-disc pl-5">
          <li>Ride shuru karne se pehle driver ke saath OTP match karo.</li>
          <li>Emergency contact ko ride details zaroor share karo.</li>
          <li>Plate number aur driver phone check kar ke baitho.</li>
        </ul>
      </div>
    </main>
  );
}
