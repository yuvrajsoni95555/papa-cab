import React, { useMemo, useState } from 'react';
import {
  BadgeCheck,
  ChevronRight,
  Cloud,
  HeartHandshake,
  Lock,
  Pencil,
  RotateCcw,
  ShieldCheck,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  CAR_TYPES,
  INDIAN_CITIES,
  formatINR,
  todayISO,
} from '../data/indiaData';
import { getSyncConfig, saveSyncConfig } from '../services/realtimeClient';
import { APP_VERSION, checkLatestGithubRelease } from '../services/updateChecker';

export default function ProfileTab({
  language,
  profile,
  onSaveProfile,
  drivers,
  bookings,
  onGoToTab,
  onToggleVerifyDriver,
  onUpdateDriver,
  onDeleteDriver,
  onUpdateBookingStatus,
  onResetAllData,
  syncMode,
  onVerifyOwnerPin,
  onReconnectSync,
}) {
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileDraft, setProfileDraft] = useState(profile);
  const [profileMsg, setProfileMsg] = useState('');

  const [syncCfg, setSyncCfg] = useState(() => getSyncConfig());
  const [syncSavedMsg, setSyncSavedMsg] = useState('');
  const [updateCheckStatus, setUpdateCheckStatus] = useState('');
  const [checkingUpdate, setCheckingUpdate] = useState(false);

  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [verifiedPin, setVerifiedPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [ownerUnlocked, setOwnerUnlocked] = useState(false);
  const [ownerStatusMsg, setOwnerStatusMsg] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [editingDriver, setEditingDriver] = useState(null);
  const [editForm, setEditForm] = useState({
    name: '',
    mobile: '',
    car: '',
    plate: '',
    city: 'Delhi',
    type: 'Chhoti Car',
    fare: '650',
  });
  const [confirmReset, setConfirmReset] = useState(false);

  const {
    activeOrCompletedBookings,
    completedCount,
    todayCommission,
    monthCommission,
    totalCommission,
  } = useMemo(() => {
    const active = bookings.filter((b) => b.status !== 'Cancelled');
    const completed = bookings.filter((b) => b.status === 'Completed').length;
    const today = todayISO();
    const thisMonth = today.slice(0, 7);
    return {
      activeOrCompletedBookings: active,
      completedCount: completed,
      todayCommission: active
        .filter((b) => (b.date || '').slice(0, 10) === today)
        .reduce((acc, b) => acc + (Number(b.commission) || 0), 0),
      monthCommission: active
        .filter((b) => (b.date || '').slice(0, 7) === thisMonth)
        .reduce((acc, b) => acc + (Number(b.commission) || 0), 0),
      totalCommission: active.reduce((acc, b) => acc + (Number(b.commission) || 0), 0),
    };
  }, [bookings]);

  function handleStartEditDriver(drv) {
    setEditingDriver(drv);
    setEditForm({
      name: drv.name,
      mobile: drv.phone,
      car: drv.car,
      plate: drv.plate,
      city: drv.city,
      type: drv.type,
      fare: String(drv.fare),
    });
    setOwnerStatusMsg('');
  }

  function handleSaveDriverEdit() {
    if (!editingDriver) return;
    if (!editForm.name.trim() || editForm.mobile.trim().length < 10 || !editForm.plate.trim()) {
      setOwnerStatusMsg('Edit me naam, 10-digit mobile aur plate poori bharo.');
      return;
    }
    onUpdateDriver(
      editingDriver.id,
      {
        name: editForm.name.trim(),
        phone: editForm.mobile.trim(),
        car: editForm.car.trim(),
        plate: editForm.plate.trim().toUpperCase(),
        city: editForm.city,
        type: editForm.type,
        fare: Number(editForm.fare) || 650,
      },
      verifiedPin || '1234'
    );
    setOwnerStatusMsg(`${editForm.name.trim()} ka driver profile update ho gaya.`);
    setEditingDriver(null);
  }

  function handleSaveProfileForm() {
    if (!profileDraft.name.trim()) {
      setProfileMsg('Naam khali nahi ho sakta.');
      return;
    }
    onSaveProfile(profileDraft);
    setEditingProfile(false);
    setProfileMsg('Profile save ho gaya!');
    setTimeout(() => setProfileMsg(''), 2500);
  }

  return (
    <main className="px-4 pt-4 motion-tab">
      {/* Owner Dashboard */}
      {ownerUnlocked && (
        <section className="motion-drawer bg-dual-luxury rounded-[26px] p-4 border border-white/15 mb-4 shadow-xl">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display font-black text-[22px] leading-tight flex items-center gap-2">
                <Lock className="w-5 h-5 text-[var(--pink-glow)]" /> OWNER DASHBOARD
              </h2>
              <p className="text-white/75 text-[12px] mt-1">
                Live bookings, 6% commission, driver verify / edit / delete controls.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setOwnerUnlocked(false);
                setEditingDriver(null);
                setConfirmDeleteId(null);
              }}
              className="motion-btn shrink-0 bg-dual-tone font-black text-[12px] px-3 py-2 rounded-xl flex items-center gap-1"
            >
              <X className="w-4 h-4" /> Lock / Band Karo
            </button>
          </div>

          {ownerStatusMsg && (
            <p className="motion-drawer mt-3 bg-white text-[var(--ink)] rounded-xl p-3 text-[13px] font-bold">
              {ownerStatusMsg}
            </p>
          )}

          <div className="grid grid-cols-3 gap-2 mt-4 text-center">
            <div className="bg-white text-[var(--ink)] rounded-2xl p-2.5">
              <span className="text-[10px] font-bold block leading-tight text-[var(--muted)]">
                AAJ KI COMMISSION
              </span>
              <b className="block text-[16px] mt-0.5">{formatINR(todayCommission)}</b>
            </div>
            <div className="bg-dual-tone rounded-2xl p-2.5">
              <span className="text-[10px] font-bold block leading-tight text-white/85">
                IS MAHINE KI COMMISSION
              </span>
              <b className="block text-[16px] mt-0.5">{formatINR(monthCommission)}</b>
            </div>
            <div className="bg-white text-[var(--ink)] rounded-2xl p-2.5">
              <span className="text-[10px] font-bold block leading-tight text-[var(--muted)]">
                ACTIVE BOOKINGS
              </span>
              <b className="block text-[16px] mt-0.5">{activeOrCompletedBookings.length}</b>
            </div>
          </div>

          <p className="text-[12px] text-white/80 mt-3">
            Kul commission (cancelled chhod kar):{' '}
            <b className="text-[var(--pink-glow)]">{formatINR(totalCommission)}</b> • Total rides:{' '}
            <b className="text-[var(--pink-glow)]">{bookings.length}</b>
          </p>

          <h3 className="font-black mt-5 text-[16px]">Per-Ride Table</h3>
          <div className="bg-white text-[var(--ink)] rounded-2xl mt-2 overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-[12px]">
              <thead>
                <tr className="border-b border-[var(--line)]">
                  <th className="px-2 py-2">Date</th>
                  <th className="px-2 py-2">Route</th>
                  <th className="px-2 py-2">Driver</th>
                  <th className="px-2 py-2">ID / Status</th>
                  <th className="px-2 py-2">Paid</th>
                  <th className="px-2 py-2">6% Comm.</th>
                  <th className="px-2 py-2">Action</th>
                </tr>
              </thead>
              <tbody>
                {bookings.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-2 py-3 text-center">
                      Abhi koi booking nahi hai.
                    </td>
                  </tr>
                ) : (
                  bookings.map((b) => (
                    <tr key={b.id} className="border-b border-[var(--line)]">
                      <td className="px-2 py-2 whitespace-nowrap">{b.date}</td>
                      <td className="px-2 py-2 whitespace-nowrap">
                        {b.from} → {b.to}
                      </td>
                      <td className="px-2 py-2">{b.driverName}</td>
                      <td className="px-2 py-2">
                        <b>{b.bookingId}</b> ({b.status})
                      </td>
                      <td className="px-2 py-2">{formatINR(b.totalPaid)}</td>
                      <td className="px-2 py-2 font-black text-[var(--crimson)]">
                        {b.status === 'Cancelled' ? '₹0' : formatINR(b.commission)}
                      </td>
                      <td className="px-2 py-2 whitespace-nowrap">
                        {(b.status === 'Confirmed' || b.status === 'On Trip') && (
                          <div className="flex gap-1">
                            <button
                              type="button"
                              onClick={() => onUpdateBookingStatus(b.id, 'Completed')}
                              className="bg-green-600 text-white px-2 py-1 rounded text-[11px] font-bold"
                            >
                              Done
                            </button>
                            <button
                              type="button"
                              onClick={() => onUpdateBookingStatus(b.id, 'Cancelled')}
                              className="bg-rose-600 text-white px-2 py-1 rounded text-[11px] font-bold"
                            >
                              Cancel
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <h3 className="font-black mt-5 text-[16px]">
            Driver Manage — Verify / Edit / Delete ({drivers.length})
          </h3>
          <div className="space-y-2 mt-2">
            {drivers.map((drv) => (
              <div key={drv.id} className="bg-white text-[var(--ink)] rounded-2xl p-3">
                <div className="flex justify-between gap-2 items-start">
                  <div className="min-w-0">
                    <b className="[overflow-wrap:anywhere]">{drv.name}</b>
                    <p className="text-[12px] text-[var(--muted)]">
                      {drv.car} • {drv.plate} • {drv.city} • {drv.type} • {formatINR(drv.fare)}/seat
                    </p>
                  </div>
                  <div className="flex gap-1 shrink-0 flex-wrap justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        onToggleVerifyDriver(drv.id, verifiedPin || '1234');
                        setOwnerStatusMsg(
                          `${drv.name} ${drv.verified ? 'unverified' : 'verified'} mark ho gaya.`
                        );
                      }}
                      className={`motion-btn px-2 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 ${
                        drv.verified
                          ? 'bg-green-100 text-green-800 border border-green-300'
                          : 'bg-[var(--soft)] text-[var(--maroon)] border border-[var(--line)]'
                      }`}
                    >
                      <BadgeCheck className="w-3.5 h-3.5" />
                      {drv.verified ? 'Verified' : 'Verify'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStartEditDriver(drv)}
                      className="motion-btn bg-dual-tone px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1"
                    >
                      <Pencil className="w-3.5 h-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(drv.id)}
                      className="motion-btn bg-[#BE123C] text-white px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  </div>
                </div>

                {confirmDeleteId === drv.id && (
                  <div className="motion-drawer mt-2 bg-rose-50 border border-rose-300 rounded-lg p-2 text-[13px]">
                    <p className="font-bold text-rose-700">
                      Pakka delete karna hai? {drv.name} hat jayega.
                    </p>
                    <div className="flex gap-2 mt-2">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteDriver(drv.id, verifiedPin || '1234');
                          setOwnerStatusMsg(`${drv.name} delete ho gaya.`);
                          setConfirmDeleteId(null);
                        }}
                        className="motion-btn bg-[#BE123C] text-white px-3 py-1.5 rounded-lg font-bold text-[12px]"
                      >
                        Haan, Delete Karo
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="motion-btn bg-dual-luxury px-3 py-1.5 rounded-lg font-bold text-[12px]"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>

          {editingDriver && (
            <div className="motion-drawer bg-white text-[var(--ink)] rounded-2xl p-3 mt-3">
              <div className="flex justify-between items-center">
                <h4 className="font-black">Edit Driver — {editingDriver.name}</h4>
                <button
                  type="button"
                  onClick={() => setEditingDriver(null)}
                  aria-label="Edit band karo"
                  className="border border-[var(--line)] rounded-lg p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-2 mt-2">
                <input
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  placeholder="Naam"
                  className="luxury-input w-full rounded-xl px-3 py-2"
                />
                <input
                  value={editForm.mobile}
                  onChange={(e) => setEditForm({ ...editForm, mobile: e.target.value })}
                  placeholder="Mobile"
                  className="luxury-input w-full rounded-xl px-3 py-2"
                />
                <input
                  value={editForm.car}
                  onChange={(e) => setEditForm({ ...editForm, car: e.target.value })}
                  placeholder="Gaadi"
                  className="luxury-input w-full rounded-xl px-3 py-2"
                />
                <input
                  value={editForm.plate}
                  onChange={(e) => setEditForm({ ...editForm, plate: e.target.value })}
                  placeholder="Plate"
                  className="luxury-input w-full rounded-xl px-3 py-2"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={editForm.city}
                    onChange={(e) => setEditForm({ ...editForm, city: e.target.value })}
                    className="luxury-input rounded-xl px-2 py-2"
                  >
                    {INDIAN_CITIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <select
                    value={editForm.type}
                    onChange={(e) => setEditForm({ ...editForm, type: e.target.value })}
                    className="luxury-input rounded-xl px-2 py-2"
                  >
                    {CAR_TYPES.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <label className="block text-[12px] font-bold">
                  Kiraya (₹ / seat)
                  <input
                    type="number"
                    value={editForm.fare}
                    onChange={(e) => setEditForm({ ...editForm, fare: e.target.value })}
                    className="luxury-input w-full rounded-xl px-3 py-2 mt-1"
                  />
                </label>
              </div>
              <button
                type="button"
                onClick={handleSaveDriverEdit}
                className="motion-btn w-full mt-3 bg-dual-tone font-black py-2.5 rounded-xl"
              >
                Edit Save Karo
              </button>
            </div>
          )}
        </section>
      )}

      {/* Owner PIN Modal */}
      {!ownerUnlocked && pinModalOpen && (
        <section className="motion-drawer luxury-card rounded-[24px] p-4 mb-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-extrabold text-[19px] flex items-center gap-2">
              <Lock className="w-5 h-5 text-[var(--crimson)]" /> Owner PIN
            </h2>
            <button
              type="button"
              onClick={() => {
                setPinModalOpen(false);
                setPinError('');
              }}
              aria-label="Owner PIN band karo"
              className="border border-[var(--line)] rounded-lg p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <label className="block mt-3">
            <span className="text-[12px] font-bold text-[var(--muted)]">Owner PIN (Demo: 1234)</span>
            <input
              type="password"
              inputMode="numeric"
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value);
                setPinError('');
              }}
              placeholder="Owner PIN"
              className="luxury-input w-full mt-1 rounded-2xl px-3.5 py-3"
            />
          </label>
          {pinError && <p className="text-[13px] font-bold mt-2 text-rose-700">{pinError}</p>}
          <button
            type="button"
            onClick={async () => {
              const ok = await onVerifyOwnerPin(pinInput);
              if (ok) {
                setVerifiedPin(pinInput);
                setOwnerUnlocked(true);
                setPinModalOpen(false);
                setPinInput('');
                setPinError('');
              } else {
                setPinError('Galat PIN');
              }
            }}
            className="motion-btn w-full mt-3 bg-dual-tone font-black py-3 rounded-2xl"
          >
            Owner Dashboard Kholo
          </button>
        </section>
      )}

      {/* Passenger Profile Card */}
      <section className="bg-dual-luxury rounded-[26px] p-5 text-center relative shadow-xl border border-white/10">
        <button
          type="button"
          onClick={() => setPinModalOpen((prev) => !prev)}
          className="motion-btn absolute top-3.5 right-3.5 bg-dual-tone font-black text-[11px] px-3 py-2 rounded-xl flex items-center gap-1 shadow"
        >
          <Lock className="w-3.5 h-3.5" /> Owner
        </button>
        <div className="w-20 h-20 mx-auto rounded-full bg-dual-tone flex items-center justify-center font-black text-[30px] border-2 border-white/80 shadow-lg">
          {(profile.name || 'P')[0].toUpperCase()}
        </div>
        <h1 className="font-display font-black text-[28px] mt-3">{profile.name}</h1>
        <p className="inline-flex items-center gap-1 bg-green-600 text-white text-[12px] font-black px-3 py-1 rounded-full">
          <ShieldCheck className="w-4 h-4" /> VERIFIED PASSENGER
        </p>
        <div className="flex justify-center gap-1 mt-3 items-center">
          <Star className="w-5 h-5 fill-[var(--pink-glow)] text-[var(--pink-glow)]" />
          <b className="text-[20px]">4.9</b>
          <span className="text-white/75 text-[13px]">
            / 5 • {completedCount} completed rides
          </span>
        </div>
        <p className="text-white/70 text-[13px] mt-1">Guest mode • No login zaroori nahi</p>
      </section>

      <div className="grid grid-cols-2 gap-3 mt-4">
        <div className="luxury-card rounded-2xl p-3.5 text-center">
          <b className="block text-[20px] text-[var(--crimson)]">{bookings.length}</b>
          <span className="text-[12px] text-[var(--muted)]">Saved Rides</span>
        </div>
        <div className="luxury-card rounded-2xl p-3.5 text-center">
          <b className="block text-[20px] text-[var(--crimson)]">{INDIAN_CITIES.length}+</b>
          <span className="text-[12px] text-[var(--muted)]">All-India Sheher</span>
        </div>
      </div>

      {/* Editable Preferences */}
      <section className="luxury-card rounded-[24px] p-4 mt-3">
        <div className="flex items-center justify-between">
          <h2 className="font-bold flex gap-2 items-center">
            <HeartHandshake className="w-5 h-5 text-[var(--crimson)]" /> Aapki pasand & Profile
          </h2>
          <button
            type="button"
            onClick={() => {
              setProfileDraft(profile);
              setEditingProfile((p) => !p);
            }}
            className="motion-btn text-[12px] font-bold bg-[var(--soft)] text-[var(--maroon)] border border-[var(--line)] px-2.5 py-1 rounded-lg flex items-center gap-1"
          >
            <Pencil className="w-3.5 h-3.5" /> {editingProfile ? 'Cancel' : 'Edit Profile'}
          </button>
        </div>

        {profileMsg && (
          <p className="mt-2 text-[12px] font-bold text-[var(--green)]">{profileMsg}</p>
        )}

        {!editingProfile ? (
          <p className="text-[13px] text-[var(--muted)] mt-2">
            Bhasha: <b className="text-[var(--ink)]">{language}</b> • Home sheher:{' '}
            <b className="text-[var(--ink)]">{profile.homeCity}</b> • Pasandeeda route:{' '}
            <b className="text-[var(--ink)]">
              {profile.favFrom} → {profile.favTo}
            </b>
          </p>
        ) : (
          <div className="motion-drawer space-y-2 mt-3">
            <input
              value={profileDraft.name}
              onChange={(e) => setProfileDraft({ ...profileDraft, name: e.target.value })}
              placeholder="Aapka Naam"
              className="luxury-input w-full rounded-xl px-3 py-2"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                value={profileDraft.mobile}
                onChange={(e) => setProfileDraft({ ...profileDraft, mobile: e.target.value })}
                placeholder="Mobile"
                className="luxury-input w-full rounded-xl px-3 py-2"
              />
              <input
                value={profileDraft.emergency}
                onChange={(e) => setProfileDraft({ ...profileDraft, emergency: e.target.value })}
                placeholder="Emergency No."
                className="luxury-input w-full rounded-xl px-3 py-2"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <select
                value={profileDraft.homeCity}
                onChange={(e) => setProfileDraft({ ...profileDraft, homeCity: e.target.value })}
                className="luxury-input rounded-xl px-2 py-2 text-[12px] font-bold"
              >
                {INDIAN_CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                value={profileDraft.favFrom}
                onChange={(e) => setProfileDraft({ ...profileDraft, favFrom: e.target.value })}
                className="luxury-input rounded-xl px-2 py-2 text-[12px] font-bold"
              >
                {INDIAN_CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                value={profileDraft.favTo}
                onChange={(e) => setProfileDraft({ ...profileDraft, favTo: e.target.value })}
                className="luxury-input rounded-xl px-2 py-2 text-[12px] font-bold"
              >
                {INDIAN_CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={handleSaveProfileForm}
              className="motion-btn w-full bg-dual-tone font-black py-2.5 rounded-xl"
            >
              Profile Save Karo
            </button>
          </div>
        )}

        <div className="mt-3 space-y-2">
          <button
            type="button"
            onClick={() => onGoToTab('drivers')}
            className="motion-btn w-full border border-[var(--line)] bg-[var(--surface)] rounded-2xl py-3 font-bold flex justify-between px-3.5"
          >
            Driver Jodo <ChevronRight className="w-5 h-5 text-[var(--crimson)]" />
          </button>
          <button
            type="button"
            onClick={() => onGoToTab('rides')}
            className="motion-btn w-full border border-[var(--line)] bg-[var(--surface)] rounded-2xl py-3 font-bold flex justify-between px-3.5"
          >
            Meri Ride dekho <ChevronRight className="w-5 h-5 text-[var(--crimson)]" />
          </button>
          <button
            type="button"
            onClick={() => onGoToTab('search')}
            className="motion-btn w-full bg-dual-tone rounded-2xl py-3 font-black flex justify-between px-3.5 shadow-sm"
          >
            Nayi ride book karo <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </section>

      {/* Cloud Sync & Supabase Settings */}
      <section className="luxury-card rounded-[24px] p-4 mt-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-bold flex gap-2 items-center">
            <Cloud className="w-5 h-5 text-[var(--crimson)]" /> Cloud & Realtime Sync
          </h2>
          <span className="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-dual-tone">
            {syncMode === 'supabase'
              ? 'SUPABASE LIVE'
              : syncMode === 'realtime-ws'
              ? 'BACKEND WS LIVE'
              : 'OFFLINE LOCAL'}
          </span>
        </div>
        <p className="text-[12px] text-[var(--muted)] mt-1">
          Live multi-device sync ke liye Supabase URL/Key ya apna Backend URL daalein.
        </p>
        <div className="space-y-2 mt-2">
          <input
            value={syncCfg.supabaseUrl}
            onChange={(e) => setSyncCfg({ ...syncCfg, supabaseUrl: e.target.value })}
            placeholder="Supabase URL (https://xxx.supabase.co)"
            className="luxury-input w-full rounded-xl px-3 py-2 text-[12px]"
          />
          <input
            value={syncCfg.supabaseAnonKey}
            onChange={(e) => setSyncCfg({ ...syncCfg, supabaseAnonKey: e.target.value })}
            placeholder="Supabase Anon Key"
            className="luxury-input w-full rounded-xl px-3 py-2 text-[12px]"
          />
          <input
            value={syncCfg.apiUrl}
            onChange={(e) => setSyncCfg({ ...syncCfg, apiUrl: e.target.value })}
            placeholder="Realtime Backend URL (optional, e.g. http://192.168.1.5:4000)"
            className="luxury-input w-full rounded-xl px-3 py-2 text-[12px]"
          />
          <button
            type="button"
            onClick={() => {
              saveSyncConfig(syncCfg);
              onReconnectSync();
              setSyncSavedMsg('Sync settings saved — reconnecting…');
              setTimeout(() => setSyncSavedMsg(''), 3000);
            }}
            className="motion-btn w-full bg-dual-tone font-black py-2.5 rounded-xl text-[12px]"
          >
            Save & Reconnect Sync
          </button>
          {syncSavedMsg && (
            <p className="text-[12px] font-bold text-[var(--green)]">{syncSavedMsg}</p>
          )}
        </div>
      </section>

      {/* App Version & Manual Update Check */}
      <section className="luxury-card rounded-[24px] p-4 mt-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <b className="text-[14px]">App Version: v{APP_VERSION}</b>
            <p className="text-[12px] text-[var(--muted)]">
              App khulte hi naya GitHub release update check hota hai.
            </p>
          </div>
          <button
            type="button"
            disabled={checkingUpdate}
            onClick={async () => {
              setCheckingUpdate(true);
              setUpdateCheckStatus('');
              const res = await checkLatestGithubRelease();
              setCheckingUpdate(false);
              if (!res) {
                setUpdateCheckStatus('Internet check karo — update server se connect nahi hua.');
              } else if (res.hasUpdate) {
                setUpdateCheckStatus(`Update available: ${res.latestVersion} — download shuru karo!`);
                window.open(res.downloadUrl, '_blank', 'noopener,noreferrer');
              } else {
                setUpdateCheckStatus(`Aap latest version (v${APP_VERSION}) use kar rahe hain.`);
              }
            }}
            className="motion-btn shrink-0 bg-dual-tone font-bold px-3 py-2 rounded-xl text-[12px] disabled:opacity-50"
          >
            {checkingUpdate ? 'Checking…' : 'Check Updates'}
          </button>
        </div>
        {updateCheckStatus && (
          <p className="mt-2 text-[12px] font-bold text-[var(--crimson)]">{updateCheckStatus}</p>
        )}
      </section>

      {/* Reset Demo Data */}
      <div className="bg-[var(--soft)] text-[var(--ink)] border border-[var(--line)] rounded-2xl p-4 mt-3 text-[13px]">
        <div className="flex items-center justify-between gap-2">
          <div>
            <b>Help chahiye?</b>
            <p className="text-[12px] text-[var(--muted)]">
              Booking me dikkat ho to driver ko call karo ya Meri Ride se SOS use karo.
            </p>
          </div>
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="motion-btn shrink-0 border border-[var(--line)] bg-[var(--card)] px-2.5 py-2 rounded-xl font-bold text-[11px] flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset Data
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                onResetAllData();
                setConfirmReset(false);
              }}
              className="motion-btn shrink-0 bg-[#BE123C] text-white px-2.5 py-2 rounded-xl font-bold text-[11px]"
            >
              Confirm Reset
            </button>
          )}
        </div>
      </div>
    </main>
  );
}
