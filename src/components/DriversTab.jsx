import React, { useState } from 'react';
import {
  BadgeCheck,
  Map as MapIcon,
  MapPin,
  Phone,
  Plus,
  Search,
  Star,
} from 'lucide-react';
import {
  CAR_TYPES,
  INDIAN_CITIES,
  formatINR,
  getCarImage,
} from '../data/indiaData';

export default function DriversTab({
  t,
  drivers,
  cityFilter,
  setCityFilter,
  onBookDriver,
  onViewOnMap,
  driverForm,
  setDriverForm,
  onCreateDriver,
  driverBusy,
  driverMsg,
  savedDriverCard,
}) {
  const [searchQuery, setSearchQuery] = useState('');

  const availableCities = [
    'Sabhi',
    ...Array.from(new Set(drivers.map((d) => d.city))).sort(),
  ];

  const filteredDrivers = drivers.filter((d) => {
    const matchesCity = cityFilter === 'Sabhi' || d.city === cityFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      d.name.toLowerCase().includes(q) ||
      d.city.toLowerCase().includes(q) ||
      d.car.toLowerCase().includes(q) ||
      d.plate.toLowerCase().includes(q);
    return matchesCity && matchesQuery;
  });

  return (
    <main className="px-4 pt-4">
      <h1 className="font-display font-black text-[28px] leading-tight">
        All-India Drivers ({drivers.length})
      </h1>
      <p className="text-[13px] text-[var(--muted)]">
        Poore India ke live drivers — direct call karo, seat share karo ya poori gaadi book karo.
      </p>

      {/* Search Box */}
      <div className="mt-3 relative">
        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
        <input
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Sheher, driver naam, gaadi ya plate search karo..."
          className="w-full border-2 border-black rounded-xl pl-9 pr-3 py-2.5 bg-[var(--card)] text-[13px] font-medium"
        />
      </div>

      {/* Dynamic City Pills */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar mt-3 pb-1">
        {availableCities.map((city) => (
          <button
            key={city}
            type="button"
            onClick={() => setCityFilter(city)}
            className={`shrink-0 px-3 py-2 rounded-full border-2 font-bold text-[12px] ${
              cityFilter === city
                ? 'bg-black text-[var(--taxi)] border-black'
                : 'bg-[var(--card)] border-[var(--line)]'
            }`}
          >
            {city}
          </button>
        ))}
      </div>

      {driverMsg && (
        <p className="mt-3 text-[13px] font-bold bg-[var(--soft)] text-black p-3 rounded-xl border border-black">
          {driverMsg}
        </p>
      )}

      {/* Driver Cards */}
      <div className="space-y-3 mt-3">
        {filteredDrivers.length === 0 ? (
          <p className="bg-[var(--card)] border rounded-2xl p-4 text-[13px] font-bold">
            Is filter me koi driver nahi mila. Filter badlo ya neeche se driver jodo.
          </p>
        ) : (
          filteredDrivers.map((drv) => (
            <article
              key={drv.id}
              className="bg-[var(--card)] border-2 border-black rounded-[20px] p-3"
            >
              <img
                src={getCarImage(drv.car)}
                alt={drv.car}
                className="w-full h-[135px] object-cover rounded-xl mb-3"
              />
              <div className="flex gap-3">
                <div className="w-12 h-12 rounded-full bg-[var(--taxi)] text-black border-2 border-black flex items-center justify-center font-black text-[18px] shrink-0">
                  {drv.name[0]}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <b className="font-display [overflow-wrap:anywhere]">{drv.name}</b>
                    {drv.verified ? (
                      <span className="inline-flex items-center gap-0.5 bg-green-100 text-green-800 text-[10px] font-black px-1.5 py-0.5 rounded-full">
                        <BadgeCheck className="w-3 h-3" /> VERIFIED
                      </span>
                    ) : (
                      <span className="text-[10px] bg-yellow-100 text-black px-1.5 py-0.5 rounded-full font-bold">
                        NAYA DRIVER
                      </span>
                    )}
                  </div>
                  <p className="text-[12px] text-[var(--muted)] [overflow-wrap:anywhere]">
                    {drv.car} • {drv.plate}
                  </p>
                  <p className="text-[12px] font-bold flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" /> {drv.city} • {drv.type} •{' '}
                    {formatINR(drv.fare)} / seat
                  </p>
                </div>
                <span className="flex items-center gap-1 bg-black text-[var(--taxi)] h-fit px-2 py-1 rounded-full text-[12px] font-black">
                  <Star className="w-3.5 h-3.5 fill-yellow-400" />
                  {drv.rating.toFixed(1)}
                </span>
              </div>

              <div className="flex justify-between items-center text-[12px] mt-3 bg-[var(--soft)] text-black rounded-lg px-2.5 py-2">
                <a
                  href={`tel:${drv.phone.replace(/\s+/g, '')}`}
                  className="flex items-center gap-1 font-bold text-[var(--green)] underline"
                >
                  <Phone className="w-4 h-4" /> {drv.phone}
                </a>
                <span>
                  <b>{drv.seatsLeft}</b> / {drv.totalSeats} seats khali
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 mt-3">
                <button
                  type="button"
                  onClick={() => onBookDriver(drv, 'shared')}
                  className="bg-[var(--taxi)] text-black border-2 border-black font-bold py-2.5 rounded-xl text-[12px]"
                >
                  1 Seat Share Karo
                </button>
                <button
                  type="button"
                  onClick={() => onBookDriver(drv, 'private')}
                  className="bg-black text-white font-bold py-2.5 rounded-xl text-[12px]"
                >
                  Poori Gaadi Book Karo
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2 mt-2">
                <a
                  href={`tel:${drv.phone.replace(/\s+/g, '')}`}
                  className="border-2 border-black bg-[var(--green)] text-white rounded-xl py-2 font-bold text-[12px] flex items-center justify-center gap-1"
                >
                  <Phone className="w-4 h-4" /> Call Driver
                </a>
                <button
                  type="button"
                  onClick={() => onViewOnMap(drv)}
                  className="border-2 border-black rounded-xl py-2 font-bold text-[12px] flex items-center justify-center gap-1"
                >
                  <MapIcon className="w-4 h-4" /> VIEW ON MAP
                </button>
              </div>
            </article>
          ))
        )}
      </div>

      {/* Add Driver Form */}
      <section className="mt-6 bg-black text-white rounded-[22px] p-4">
        <h2 className="font-display font-extrabold text-[21px] flex gap-2 items-center">
          <Plus className="w-5 h-5 text-[var(--taxi)]" /> {t.addDriverTitle}
        </h2>
        <p className="text-white/70 text-[13px] mt-1">
          Aap India ke kisi bhi sheher ke driver ho? Apni gaadi jodo aur live map + search me aao.
        </p>

        <img
          src={getCarImage(driverForm.type)}
          alt={driverForm.type}
          className="w-full h-[135px] object-cover rounded-xl mt-4"
        />

        <div className="space-y-3 mt-4">
          <input
            value={driverForm.name}
            onChange={(e) => setDriverForm({ ...driverForm, name: e.target.value })}
            placeholder="Driver ka poora naam *"
            className="w-full rounded-xl px-3 py-3 text-black bg-white"
          />
          <input
            value={driverForm.mobile}
            onChange={(e) => setDriverForm({ ...driverForm, mobile: e.target.value })}
            inputMode="tel"
            placeholder="10-digit Mobile number *"
            className="w-full rounded-xl px-3 py-3 text-black bg-white"
          />
          <input
            value={driverForm.car}
            onChange={(e) => setDriverForm({ ...driverForm, car: e.target.value })}
            placeholder="Gaadi — jaise Swift Dzire, Innova *"
            className="w-full rounded-xl px-3 py-3 text-black bg-white"
          />
          <input
            value={driverForm.plate}
            onChange={(e) => setDriverForm({ ...driverForm, plate: e.target.value })}
            placeholder="Number plate — jaise MH 12 AB 1234 *"
            className="w-full rounded-xl px-3 py-3 text-black bg-white"
          />

          <div className="grid grid-cols-2 gap-2">
            <select
              value={driverForm.city}
              onChange={(e) => setDriverForm({ ...driverForm, city: e.target.value })}
              className="rounded-xl px-3 py-3 text-black bg-white font-bold"
            >
              {INDIAN_CITIES.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>

            <select
              value={driverForm.type}
              onChange={(e) => setDriverForm({ ...driverForm, type: e.target.value })}
              className="rounded-xl px-3 py-3 text-black bg-white font-bold"
            >
              {CAR_TYPES.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <label className="flex items-center gap-2 text-[13px] font-bold">
            <input
              type="checkbox"
              checked={driverForm.allIndia}
              onChange={(e) => setDriverForm({ ...driverForm, allIndia: e.target.checked })}
              className="w-4 h-4 accent-[var(--taxi)]"
            />
            All-India outstation rides ke liye available hoon
          </label>

          <label className="block">
            <span className="text-[12px] font-bold">APNA KIRAYA KHUD FIX KARO (₹ per seat) *</span>
            <input
              type="number"
              min="100"
              value={driverForm.fare}
              onChange={(e) => setDriverForm({ ...driverForm, fare: e.target.value })}
              className="w-full mt-1 rounded-xl px-3 py-3 text-black bg-[var(--taxi)] font-black text-[18px]"
            />
          </label>
        </div>

        <div className="bg-white text-black rounded-xl p-3 mt-3 text-[13px]">
          <p className="font-bold text-center">AAPKA KIRAYA — FINAL PRICE</p>
          <div className="flex justify-between mt-1">
            <span>Passenger ko yahi dikhega</span>
            <b>{formatINR(Number(driverForm.fare) || 0)}</b>
          </div>
        </div>

        <button
          type="button"
          disabled={driverBusy}
          onClick={onCreateDriver}
          className="w-full mt-3 bg-[var(--taxi)] text-black font-black py-3 rounded-xl disabled:opacity-50"
        >
          {driverBusy ? 'Save ho raha hai…' : t.addDriverBtn}
        </button>

        {savedDriverCard && (
          <div className="mt-3 bg-white text-black rounded-xl p-3 text-[13px]">
            <b>✓ {savedDriverCard.name}, aapka profile live ho gaya!</b>
            <p className="mt-1">
              {savedDriverCard.car} • {savedDriverCard.plate} • {savedDriverCard.city} •{' '}
              {formatINR(savedDriverCard.fare)}/seat
            </p>
          </div>
        )}
      </section>
      <div className="h-4" />
    </main>
  );
}
