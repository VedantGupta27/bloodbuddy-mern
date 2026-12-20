import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { AlertTriangle, CheckCircle2, ShieldAlert, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { canDonateTo, getCompatibleDonorGroups } from '../utils/bloodCompatibility';

/**
 * Component: VettingBotModal
 * Purpose: Enforces the 4-question medical health checklist before revealing
 *          a match or joining the Live Match Room. Blocks unsafe donors and updates
 *          database deferral dates automatically.
 */
export function VettingBotModal({ request, onClose, onCleared }) {
  const { token, user, refreshProfile } = useAuth();
  const [answers, setAnswers] = useState({
    consumedAlcohol24h: false,
    hasFeverOrInfection: false,
    recentAntibioticsOrTattoo: false,
    atLeast90DaysSinceLastDonation: true,
  });
  const [submitting, setSubmitting] = useState(false);
  const [blockTitle, setBlockTitle] = useState('Donor Opt-In Blocked (Medical Deferral Active)');
  const [deferralMessage, setDeferralMessage] = useState(null);
  const [nextEligibleDate, setNextEligibleDate] = useState(null);
  useEffect(() => {
    setDeferralMessage(null);
    setNextEligibleDate(null);
  }, [request?.id]);
  if (!request) return null;
  const compatibleDonorGroups = getCompatibleDonorGroups(request.requiredBloodGroup);
  const isBloodIncompatible = Boolean(
    user && !canDonateTo(user.bloodGroup, request.requiredBloodGroup),
  );
  const activeBlockMessage =
    deferralMessage ||
    (isBloodIncompatible && user
      ? `Blood group ${user.bloodGroup} cannot donate to ${request.requiredBloodGroup}. Compatible donor blood groups for ${request.requiredBloodGroup}: ${compatibleDonorGroups.join(', ')}.`
      : null);
  const activeBlockTitle = isBloodIncompatible ? 'Incompatible Blood Group' : blockTitle;
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!token) return;
    setSubmitting(true);
    setDeferralMessage(null);
    try {
      const res = await axios.post(`/api/requests/${request.id}/respond`, answers, {
        headers: { Authorization: `Bearer ${token}` },
      });
      await refreshProfile();
      onCleared(res.data.request);
    } catch (err) {
      const data = err?.response?.data;
      setBlockTitle(
        data?.deferral ? 'Donor Opt-In Blocked (Medical Deferral Active)' : 'Unable to Match Donor',
      );
      setDeferralMessage(data?.error || 'You did not pass the medical safety screening.');
      setNextEligibleDate(data?.deferral?.nextEligibleDate || null);
      await refreshProfile();
    } finally {
      setSubmitting(false);
    }
  };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">Medical Vetting</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {request.requiredBloodGroup} at {request.hospitalName} · Compatible donors:{' '}
              {compatibleDonorGroups.join(', ')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {activeBlockMessage ? (
          <div className="mt-5 space-y-4">
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
              <div className="flex items-center gap-2 font-semibold text-red-700">
                <ShieldAlert className="h-5 w-5 shrink-0" />
                <span>{activeBlockTitle}</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-red-800">{activeBlockMessage}</p>
              {nextEligibleDate && (
                <p className="mt-2 font-mono text-xs font-semibold text-red-900 tabular-nums">
                  Next Eligible Date:{' '}
                  {new Date(nextEligibleDate).toLocaleDateString('en-IN', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Return to Feed
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-3.5">
            <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900">
              <div className="flex items-center gap-1.5 font-semibold">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
                <span>Hospital Staff Remains Final Medical Gatekeeper</span>
              </div>
              <p className="mt-1 text-amber-800">
                Answer truthfully. Failing any check protects the patient and updates your account
                deferral safely.
              </p>
            </div>

            {[
              {
                key: 'consumedAlcohol24h',
                question: '1. Have you consumed alcohol in the last 24 hours?',
                safeAnswer: false,
              },
              {
                key: 'hasFeverOrInfection',
                question: '2. Do you currently have a fever, cold, or infection?',
                safeAnswer: false,
              },
              {
                key: 'recentAntibioticsOrTattoo',
                question: '3. Have you taken antibiotics or had a tattoo/piercing recently?',
                safeAnswer: false,
              },
              {
                key: 'atLeast90DaysSinceLastDonation',
                question: '4. Has it been at least 90 days since your last blood donation?',
                safeAnswer: true,
              },
            ].map((item) => {
              const val = answers[item.key];
              return (
                <div
                  key={item.key}
                  className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5"
                >
                  <p className="text-xs font-semibold text-slate-800">{item.question}</p>
                  <div className="mt-2.5 flex gap-2">
                    <button
                      type="button"
                      onClick={() => setAnswers((prev) => ({ ...prev, [item.key]: true }))}
                      className={`min-h-[38px] flex-1 rounded-lg border text-xs font-semibold transition-colors ${
                        val === true
                          ? item.safeAnswer === true
                            ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                            : 'border-red-600 bg-red-50 text-red-800'
                          : 'border-slate-200 bg-white text-slate-600'
                      }`}
                    >
                      Yes
                    </button>
                    <button
                      type="button"
                      onClick={() => setAnswers((prev) => ({ ...prev, [item.key]: false }))}
                      className={`min-h-[38px] flex-1 rounded-lg border text-xs font-semibold transition-colors ${
                        val === false
                          ? item.safeAnswer === false
                            ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                            : 'border-red-600 bg-red-50 text-red-800'
                          : 'border-slate-200 bg-white text-slate-600'
                      }`}
                    >
                      No
                    </button>
                  </div>
                </div>
              );
            })}

            <button
              type="submit"
              disabled={submitting}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60"
            >
              <CheckCircle2 className="h-4 w-4" />
              {submitting
                ? 'Verifying Medical Screening...'
                : 'Submit Screening & Opt-In Privately'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
