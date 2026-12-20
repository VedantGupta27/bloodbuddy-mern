import React, { useState } from 'react';
import { Award, Clock, Download, LocateFixed, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { generateLifesaverCertificatePdf } from '../utils/certificatePdf';
const RANK_STEPS = [
  { name: 'Rookie', min: 0 },
  { name: 'Lifesaver', min: 300 },
  { name: 'Guardian', min: 700 },
  { name: 'Legend', min: 1500 },
];

/**
 * Component: DonorDashboard
 * Purpose: Displays donor medical eligibility countdown, availability toggle,
 *          Hero Honor rank progress bar, earned jsPDF certificates, and SMS alert logs.
 */
export function DonorDashboard({ onOpenAuth, onOpenMatchRoom }) {
  const { user, certificates, activeMatches, updateAvailability } = useAuth();
  const [statusError, setStatusError] = useState(null);
  const [updating, setUpdating] = useState(false);
  if (!user) {
    return (
      <div className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <h2 className="font-display text-lg font-bold text-slate-900">Donor Command Dashboard</h2>
        <p className="mt-1 text-sm text-slate-600">
          Sign in or select a seeded donor via the Demo Switcher to inspect eligibility countdowns,
          rank progress, and Lifesaver PDF certificates.
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="mt-4 rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700"
        >
          Sign In / Demo Switcher
        </button>
      </div>
    );
  }
  const now = Date.now();
  const eligibleTs = new Date(user.nextEligibleDate).getTime();
  const daysRemaining = Math.max(0, Math.ceil((eligibleTs - now) / (24 * 60 * 60 * 1000)));
  const isEligibleNow = daysRemaining === 0;
  const nextRank =
    RANK_STEPS.find((r) => r.min > user.honorPoints) || RANK_STEPS[RANK_STEPS.length - 1];
  const progressPct = Math.min(100, Math.round((user.honorPoints / nextRank.min) * 100) || 100);
  const handleToggleAvailability = async () => {
    setStatusError(null);
    setUpdating(true);
    try {
      await updateAvailability(!user.isAvailable);
    } catch (err) {
      const msg = err?.response?.data?.error || 'Could not update availability.';
      setStatusError(msg);
    } finally {
      setUpdating(false);
    }
  };
  const handleSyncGps = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(async (pos) => {
      await updateAvailability(user.isAvailable, {
        lng: Number(pos.coords.longitude.toFixed(5)),
        lat: Number(pos.coords.latitude.toFixed(5)),
      });
    });
  };
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Donor Dashboard · {user.name}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Masked Handle: {user.maskedName} · Blood Group {user.bloodGroup} · Coordinates{' '}
            <span className="font-mono tabular-nums">
              [{user.location.coordinates[0].toFixed(4)}, {user.location.coordinates[1].toFixed(4)}]
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleSyncGps}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <LocateFixed className="h-3.5 w-3.5 text-red-600" />
            Sync GPS
          </button>
          <button
            type="button"
            disabled={updating}
            onClick={() => void handleToggleAvailability()}
            className={`min-h-[40px] rounded-lg px-4 py-2 text-xs font-semibold text-white transition-colors ${
              user.isAvailable
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : 'bg-slate-700 hover:bg-slate-800'
            }`}
          >
            {user.isAvailable ? 'Available for Alerts' : 'Paused / Unavailable'}
          </button>
        </div>
      </div>

      {statusError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
          {statusError}
        </div>
      )}

      {/* Top 3 Metric Summary Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Medical Eligibility</span>
            <Clock className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {isEligibleNow ? 'Cleared Today' : `${daysRemaining} Days Left`}
          </div>
          <p className="mt-1 text-xs text-slate-600">
            {isEligibleNow
              ? '90-day recovery window satisfied.'
              : user.deferralReason || 'Mandatory medical cooldown active.'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Hero Honor Rank</span>
            <Award className="h-4 w-4 text-red-600" />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-display text-2xl font-bold text-slate-900">{user.rank}</span>
            <span className="font-mono text-sm font-semibold text-red-600 tabular-nums">
              {user.honorPoints} pts
            </span>
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-red-600 transition-all"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500 tabular-nums">
            Next milestone: {nextRank.name} ({nextRank.min} pts)
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Verified Donations</span>
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {user.donationCount}
          </div>
          <p className="mt-1 text-xs text-slate-600">
            {certificates.length} official PDF certificate(s) unlocked
          </p>
        </div>
      </div>

      {/* Active Matches & Earned Certificates */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="font-display text-base font-bold text-slate-900">
            Your Active & Recent Match Rooms
          </h2>
          <div className="mt-4 space-y-3">
            {activeMatches.length === 0 ? (
              <p className="text-xs text-slate-500">
                No active emergency matches yet. Respond to a request on the Live Feed or create a
                new emergency request.
              </p>
            ) : (
              activeMatches.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-slate-900">
                      {m.requiredBloodGroup} · {m.hospitalName}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500">
                      Patient {m.patientName} · Status: {m.status.replace('_', ' ')}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenMatchRoom(m.id)}
                    className="shrink-0 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Open Room
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="font-display text-base font-bold text-slate-900">
            Official Lifesaver Certificates (jsPDF)
          </h2>
          <div className="mt-4 space-y-3">
            {certificates.length === 0 ? (
              <p className="text-xs text-slate-500">
                Complete a Hospital QR Handshake to unlock your first verified Lifesaver PDF
                certificate.
              </p>
            ) : (
              certificates.map((cert) => (
                <div
                  key={cert.certificateId}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-slate-900">
                      {cert.hospitalName}
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                      {cert.certificateId} · {new Date(cert.issuedAt).toLocaleDateString('en-IN')}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => generateLifesaverCertificatePdf(cert)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <Download className="h-3.5 w-3.5" />
                    PDF
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
