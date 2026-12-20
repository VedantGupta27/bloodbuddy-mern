import React, { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { Flag, ShieldCheck } from 'lucide-react';

/**
 * Component: AdminPanel
 * Purpose: Admin-only screen (the server also enforces this) that lists requests users have
 *          reported as fake, with the reasons, and lets the admin dismiss the reports or cancel
 *          the request. Reporter identities are never shown.
 */
export function AdminPanel({ token }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const headers = { Authorization: `Bearer ${token}` };

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await axios.get('/api/admin/reports', {
        headers: { Authorization: `Bearer ${token}` },
      });
      setItems(res.data.requests);
    } catch (err) {
      setError(err?.response?.data?.error || 'Could not load reported requests.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (id, action) => {
    if (action === 'cancel' && !window.confirm('Cancel this request for the seeker?')) return;
    setBusyId(id);
    try {
      const path = action === 'cancel' ? 'cancel' : 'dismiss-reports';
      await axios.post(`/api/admin/requests/${id}/${path}`, null, { headers });
      await load();
    } catch (err) {
      setError(err?.response?.data?.error || 'Action failed.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-red-700">
          <ShieldCheck className="h-4 w-4" />
          <span>Admin only</span>
        </div>
        <h2 className="font-display text-2xl font-bold text-slate-900">Reported Requests</h2>
        <p className="mt-1 text-sm text-slate-600">
          Requests that signed-in users flagged as suspicious. Reporter identities are hidden.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-slate-500">Loading...</p>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No reported requests. Everything looks fine.
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((req) => (
            <div key={req.id} className="rounded-2xl border border-amber-200 bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs font-semibold text-amber-700">
                    <Flag className="h-3.5 w-3.5" />
                    {req.reports.length} report{req.reports.length === 1 ? '' : 's'} · {req.status}
                  </div>
                  <h3 className="mt-1 font-display text-base font-bold text-slate-900">
                    {req.requiredBloodGroup} · {req.hospitalName}
                  </h3>
                  <p className="text-xs text-slate-600">
                    Patient: {req.patientName} · Requested by {req.seekerMaskedName}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busyId === req.id}
                    onClick={() => void act(req.id, 'dismiss')}
                    className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                  >
                    Dismiss Reports
                  </button>
                  {req.status !== 'CANCELLED' && req.status !== 'COMPLETED' && (
                    <button
                      type="button"
                      disabled={busyId === req.id}
                      onClick={() => void act(req.id, 'cancel')}
                      className="min-h-[40px] rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                    >
                      Cancel Request
                    </button>
                  )}
                </div>
              </div>
              <ul className="mt-3 space-y-1 border-t border-slate-100 pt-3 text-xs text-slate-700">
                {req.reports.map((r, i) => (
                  <li key={i}>
                    “{r.reason}”{' '}
                    <span className="text-slate-400">
                      · {new Date(r.createdAt).toLocaleString()}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
