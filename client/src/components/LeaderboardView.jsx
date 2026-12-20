import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Award } from 'lucide-react';

/**
 * Component: LeaderboardView
 * Purpose: Displays community blood donor rankings using strict identity masking
 *          (e.g., "Priya P. · Jabalpur") to celebrate participation without leaking PII.
 */
export function LeaderboardView() {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    axios
      .get('/api/leaderboard')
      .then((res) => setEntries(res.data.leaderboard || []))
      .finally(() => setLoading(false));
  }, []);
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Hero Leaderboard</h1>
          <p className="mt-1 text-sm text-slate-600">
            Every Hospital QR Check-in awards +100 Honor Points.
          </p>
        </div>
      </div>

      {/* Rank Tier Reference Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { rank: 'Rookie', range: '0 – 299 pts' },
          { rank: 'Lifesaver', range: '300 – 699 pts' },
          { rank: 'Guardian', range: '700 – 1,499 pts' },
          { rank: 'Legend', range: '1,500+ pts' },
        ].map((tier) => (
          <div key={tier.rank} className="rounded-xl border border-slate-200 bg-white px-4 py-3">
            <div className="text-sm font-bold text-slate-900">{tier.rank}</div>
            <div className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums">{tier.range}</div>
          </div>
        ))}
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Loading community rankings...
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-5 py-3.5">#</th>
                <th className="px-5 py-3.5">Donor</th>
                <th className="px-5 py-3.5">Blood Group</th>
                <th className="px-5 py-3.5">Honor Tier</th>
                <th className="px-5 py-3.5 text-right">Donations</th>
                <th className="px-5 py-3.5 text-right">Honor Points</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {entries.map((entry) => (
                <tr key={entry.id} className="hover:bg-slate-50/60">
                  <td className="px-5 py-3.5 font-mono text-xs font-semibold text-slate-500 tabular-nums">
                    {String(entry.position).padStart(2, '0')}
                  </td>
                  <td className="px-5 py-3.5 font-semibold text-slate-900">{entry.maskedName}</td>
                  <td className="px-5 py-3.5 font-mono text-xs font-bold text-red-700">
                    {entry.bloodGroup}
                  </td>
                  <td className="px-5 py-3.5 text-xs text-slate-700">
                    <span className="inline-flex items-center gap-1">
                      <Award className="h-3.5 w-3.5 text-amber-600" />
                      {entry.rank}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono text-xs text-slate-700 tabular-nums">
                    {entry.donationCount}
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono text-xs font-bold text-slate-900 tabular-nums">
                    {entry.honorPoints}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
