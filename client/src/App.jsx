import React, { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { APIProvider } from '@vis.gl/react-google-maps';
import {
  AlertCircle,
  ArrowUpRight,
  BellRing,
  CheckCircle2,
  Droplets,
  Expand,
  Flag,
  Plus,
  RotateCcw,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import { AdminPanel } from './components/AdminPanel';
import { ArchitectureReportNotes } from './components/ArchitectureReportNotes';
import { AuthModal } from './components/AuthModal';
import { DonorDashboard } from './components/DonorDashboard';
import { EmergencyRequestForm } from './components/EmergencyRequestForm';
import { LeaderboardView } from './components/LeaderboardView';
import { LiveEmergencyMap } from './components/LiveEmergencyMap';
import { LiveMatchRoom } from './components/LiveMatchRoom';
import { LoadingSplash } from './components/LoadingSplash';
import { Navbar } from './components/Navbar';
import { PreLandingGate } from './components/PreLandingGate';
import { VettingBotModal } from './components/VettingBotModal';
import { DEMO_ACCOUNTS, useAuth } from './context/AuthContext';
import { useSocket } from './context/SocketContext';
const FILTER_GROUPS = ['ALL', 'O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'];

/**
 * Component: DemoNotice
 * Purpose: Slim dismissible banner stating this is an academic demo, not a real medical service.
 */
function DemoNotice() {
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem('bb_demo_notice_hidden') === '1';
    } catch {
      return false;
    }
  });
  if (hidden) return null;
  return (
    <div className="border-b border-sky-200 bg-sky-50 px-4 py-2 text-center text-xs text-sky-900">
      <span>
        <strong>Academic demo project.</strong> Not a real medical service: in a real emergency call
        your local emergency number or contact a hospital blood bank. Please use fake phone numbers
        and no real medical data.
      </span>
      <button
        type="button"
        aria-label="Dismiss notice"
        onClick={() => {
          setHidden(true);
          try {
            localStorage.setItem('bb_demo_notice_hidden', '1');
          } catch {
            // ignore storage errors
          }
        }}
        className="ml-3 font-semibold underline"
      >
        Dismiss
      </button>
    </div>
  );
}

/**
 * Component: App
 * Purpose: Root application orchestrating live blood feed, Google Maps APIProvider,
 *          quota defense banner, Socket.io alerts, Vetting Bot modal, Live Match Room,
 *          Donor Dashboard, Leaderboard, and Academic Report Documentation.
 */
export default function App() {
  const {
    user,
    token,
    loading: authLoading,
    demoSwitchAccount,
    activeMatches,
    refreshProfile,
  } = useAuth();
  const { socket, incomingAlerts, dismissAlert } = useSocket();
  const [splashDone, setSplashDone] = useState(false);
  const [guestMode, setGuestMode] = useState(false);
  const [activeTab, setActiveTab] = useState('feed');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [vettingRequest, setVettingRequest] = useState(null);
  const [selectedMatchId, setSelectedMatchId] = useState(null);
  const [selectedMapRequestId, setSelectedMapRequestId] = useState(null);
  const [requests, setRequests] = useState([]);
  const [bloodFilter, setBloodFilter] = useState('ALL');
  const [loadingFeed, setLoadingFeed] = useState(true);
  const [hospitals, setHospitals] = useState([]);
  const [publicMapsKey, setPublicMapsKey] = useState(
    import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '',
  );
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [demoMode, setDemoMode] = useState(false);
  const isAdmin = Boolean(user?.isAdmin);
  const [escalatingId, setEscalatingId] = useState(null);
  const [confirmCancelId, setConfirmCancelId] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);
  const [actionFeedback, setActionFeedback] = useState(null);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSplashDone(true);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (user) {
      setGuestMode(false);
    }
  }, [user]);
  useEffect(() => {
    const handleQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuota);
  }, []);
  // Admin-only tabs: send everyone else back to the feed (the server also blocks these actions).
  useEffect(() => {
    if (!authLoading && !isAdmin && (activeTab === 'docs' || activeTab === 'admin')) {
      setActiveTab('feed');
    }
  }, [authLoading, isAdmin, activeTab]);
  useEffect(() => {
    axios
      .get('/api/config/public')
      .then((res) => {
        if (res.data.hospitals) setHospitals(res.data.hospitals);
        setDemoMode(res.data.demoMode === true);
        if (!publicMapsKey && res.data.googleMapsApiKey) {
          setPublicMapsKey(res.data.googleMapsApiKey);
        }
      })
      .catch(() => undefined);
  }, [publicMapsKey]);
  const fetchRequests = useCallback(async () => {
    try {
      const res = await axios.get('/api/requests', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const list = res.data.requests || [];
      setRequests(list);
      if (list.length > 0 && !selectedMapRequestId) {
        setSelectedMapRequestId(list[0].id);
      }
    } finally {
      setLoadingFeed(false);
    }
  }, [token, selectedMapRequestId]);
  useEffect(() => {
    void fetchRequests();
  }, [fetchRequests]);
  useEffect(() => {
    if (!socket) return;
    const handleFeedUpdate = (updated) => {
      setRequests((prev) => {
        const exists = prev.some((r) => r.id === updated.id);
        if (exists) {
          return prev.map((r) => (r.id === updated.id ? updated : r));
        }
        return [updated, ...prev];
      });
    };
    const handleMatched = (matched) => {
      handleFeedUpdate(matched);
      setSelectedMatchId(matched.id);
    };
    const handleReset = () => {
      void fetchRequests();
      void refreshProfile();
    };
    const handleCancelled = (cancelled) => {
      handleFeedUpdate(cancelled);
      void refreshProfile();
      setActionFeedback(
        `Emergency request for ${cancelled.hospitalName} was cancelled by the seeker.`,
      );
    };
    // Donor reached the hospital but could not donate: the request reopens for others, and the
    // declined donor must no longer see it in their feed (or be able to respond to it again).
    const handleReopened = ({ request, previousDonorId }) => {
      if (user?.id && previousDonorId === user.id) {
        setRequests((prev) => prev.filter((r) => r.id !== request.id));
        setSelectedMatchId((current) => (current === request.id ? null : current));
        setSelectedMapRequestId((current) => (current === request.id ? null : current));
        void refreshProfile();
      } else {
        handleFeedUpdate(request);
      }
    };
    socket.on('feed_request_updated', handleFeedUpdate);
    socket.on('request_reopened', handleReopened);
    socket.on('request_matched', handleMatched);
    socket.on('request_cancelled', handleCancelled);
    socket.on('feed_reset', handleReset);
    return () => {
      socket.off('feed_request_updated', handleFeedUpdate);
      socket.off('request_reopened', handleReopened);
      socket.off('request_matched', handleMatched);
      socket.off('request_cancelled', handleCancelled);
      socket.off('feed_reset', handleReset);
    };
  }, [socket, fetchRequests, refreshProfile, user?.id]);
  const filteredRequests = useMemo(() => {
    const base =
      bloodFilter === 'ALL'
        ? requests
        : requests.filter(
            (r) =>
              r.requiredBloodGroup === bloodFilter ||
              (r.compatibleGroupsExpanded && r.compatibleGroupsUsed.includes(bloodFilter)),
          );
    return [...base].sort((a, b) => {
      const aCancelled = a.status === 'CANCELLED' ? 1 : 0;
      const bCancelled = b.status === 'CANCELLED' ? 1 : 0;
      if (aCancelled !== bCancelled) return aCancelled - bCancelled;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [requests, bloodFilter]);
  const mapsEnabled = Boolean(publicMapsKey && !mapsQuotaExceeded);
  const handleOpenMatchRoom = (reqId) => {
    setSelectedMatchId(reqId);
    setActiveTab('match');
  };
  const handleEscalateRadius = async (reqId) => {
    if (!token) {
      setAuthModalOpen(true);
      return;
    }
    setEscalatingId(reqId);
    setActionFeedback(null);
    try {
      const res = await axios.post(
        `/api/requests/${reqId}/escalate`,
        {},
        { headers: { Authorization: `Bearer ${token}` } },
      );
      const updated = res.data.request;
      setRequests((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      setSelectedMapRequestId(updated.id);
      setActionFeedback(
        res.data.escalated
          ? `Expanded search radius to ${updated.searchRadiusKm} km (${
              updated.compatibleGroupsExpanded
                ? `Compatible types: ${updated.compatibleGroupsUsed.join(', ')}`
                : 'Exact match'
            }).`
          : 'Request is already at maximum 10 km compatible radius.',
      );
    } finally {
      setEscalatingId(null);
    }
  };
  const handleCancelRequest = async (reqId) => {
    if (!token) {
      setAuthModalOpen(true);
      return;
    }
    setCancellingId(reqId);
    setActionFeedback(null);
    try {
      const res = await axios.post(
        `/api/requests/${reqId}/cancel`,
        {},
        { headers: { Authorization: `Bearer ${token}` } },
      );
      const updated = res.data.request;
      setRequests((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      if (selectedMatchId === updated.id) {
        setSelectedMatchId(null);
      }
      setConfirmCancelId(null);
      await refreshProfile();
      setActionFeedback('Blood request cancelled.');
    } catch (err) {
      const msg = err?.response?.data?.error || 'Could not cancel blood request.';
      setActionFeedback(msg);
    } finally {
      setCancellingId(null);
    }
  };
  const handleResetDemo = async () => {
    if (
      !window.confirm(
        'Reset the demo data? This replaces the demo users and deletes ALL requests, chats and certificates. Real registered accounts are kept.',
      )
    ) {
      return;
    }
    try {
      await axios.post('/api/seed/reset', null, { headers: { Authorization: `Bearer ${token}` } });
      await fetchRequests();
      await refreshProfile();
      setSelectedMatchId(null);
      setActionFeedback('Demo dataset reset to initial Jabalpur emergency scenario.');
    } catch (err) {
      setActionFeedback(err?.response?.data?.error || 'Could not reset the demo data.');
    }
  };
  const handleReport = async (req) => {
    const reason = window.prompt(
      'Why are you reporting this request? (for example: looks fake, wrong hospital)',
    );
    if (reason === null) return;
    try {
      const res = await axios.post(
        `/api/requests/${req.id}/report`,
        { reason },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      setActionFeedback(res.data.message);
    } catch (err) {
      setActionFeedback(err?.response?.data?.error || 'Could not send the report.');
    }
  };
  const mainContent = (
    <div className="min-h-screen bg-slate-50/70 pb-20 text-slate-900 lg:pb-12">
      <DemoNotice />

      {/* Tier 1/2 Google Maps Quota Banner (Demo Key Specialization) */}
      {mapsQuotaExceeded && (
        <div className="sticky top-0 z-50 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-center text-xs text-amber-900 shadow-xs md:text-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-amber-950 underline hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account. Switched automatically to Geospatial Radar
            fallback.
          </span>
        </div>
      )}

      <Navbar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        user={user}
        onOpenAuth={() => setAuthModalOpen(true)}
        hasActiveMatch={Boolean(selectedMatchId || activeMatches.length > 0)}
        isAdmin={isAdmin}
      />

      {/* Workspace Sub-Toolbar: Demo Role Switcher & Incoming Socket Alerts */}
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex flex-wrap items-center gap-1.5">
            {demoMode && (
              <span className="mr-1 text-xs font-semibold text-slate-500">Demo Switcher:</span>
            )}
            {(demoMode ? DEMO_ACCOUNTS : []).map((acc) => {
              const isCurrent = user?.email === acc.email;
              return (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => void demoSwitchAccount(acc.email)}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isCurrent
                      ? 'border-red-600 bg-red-50 text-red-700 font-semibold'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  {acc.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            {isAdmin && (
              <button
                type="button"
                onClick={() => void handleResetDemo()}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3 w-3" />
                Reset Seed Data
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveTab('request')}
              className="inline-flex items-center gap-1 rounded-md bg-red-600 px-3 py-1 text-xs font-semibold text-white hover:bg-red-700 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              New Emergency
            </button>
          </div>
        </div>
      </div>

      {/* Real-Time Incoming Blood Alert Banners */}
      {incomingAlerts.length > 0 && (
        <div className="mx-auto mt-4 max-w-7xl space-y-2 px-4 sm:px-6">
          {incomingAlerts.slice(0, 2).map((alert) => (
            <div
              key={alert.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900"
            >
              <div className="flex items-center gap-2.5">
                <BellRing className="h-4 w-4 shrink-0 text-red-600" />
                <span>
                  <strong className="font-semibold">
                    Urgent {alert.request.requiredBloodGroup} Alert ({alert.distanceKm} km):
                  </strong>{' '}
                  {alert.request.hospitalName} · {alert.alertReason}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setVettingRequest(alert.request);
                    dismissAlert(alert.id);
                  }}
                  className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
                >
                  Respond Now
                </button>
                <button
                  type="button"
                  onClick={() => dismissAlert(alert.id)}
                  aria-label="Dismiss alert"
                  className="rounded-md p-1 text-red-700 hover:bg-red-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {actionFeedback && (
        <div className="mx-auto mt-4 max-w-7xl px-4 sm:px-6">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-700">
            <span>{actionFeedback}</span>
            <button
              type="button"
              onClick={() => setActionFeedback(null)}
              className="text-slate-400 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {activeTab === 'feed' && (
          <div className="space-y-6">
            {/* Hero / Overview Header */}
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl text-balance">
                  Live Emergency Blood Requests
                </h1>
                <p className="mt-1 text-sm text-slate-600">
                  Real-time geospatial matching with automated 2 km to 10 km radius escalation,
                  OCR-verified slips, and zero public phone exposure.
                </p>
              </div>

              {/* Blood Group Filter Controls */}
              <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-white p-1">
                {FILTER_GROUPS.map((bg) => (
                  <button
                    key={bg}
                    type="button"
                    onClick={() => setBloodFilter(bg)}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      bloodFilter === bg
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    {bg === 'ALL' ? 'All Groups' : bg}
                  </button>
                ))}
              </div>
            </div>

            {/* 2-Column Split: Request Feed (Left) + Google Maps Emergency View (Right) */}
            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-6">
                {loadingFeed ? (
                  <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
                    Loading live emergency feed...
                  </div>
                ) : filteredRequests.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
                    <Droplets className="mx-auto h-7 w-7 text-slate-300" />
                    <p className="mt-2 text-sm font-semibold text-slate-800">
                      No requests match blood group {bloodFilter}
                    </p>
                    <button
                      type="button"
                      onClick={() => setBloodFilter('ALL')}
                      className="mt-3 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
                    >
                      Show All Requests
                    </button>
                  </div>
                ) : (
                  filteredRequests.map((req) => {
                    const isSelected = selectedMapRequestId === req.id;
                    const isSeekerOwner = Boolean(user && user.id === req.seekerId);
                    const isParticipant =
                      user && (user.id === req.seekerId || user.id === req.matchedDonorId);
                    const canCancel =
                      isSeekerOwner && (req.status === 'ACTIVE' || req.status === 'DONOR_ACCEPTED');
                    return (
                      <article
                        key={req.id}
                        onClick={() => setSelectedMapRequestId(req.id)}
                        className={`cursor-pointer rounded-2xl border bg-white p-5 transition-colors ${req.status === 'CANCELLED' ? 'opacity-75' : ''} ${
                          isSelected
                            ? 'border-red-500 ring-1 ring-red-500/20'
                            : 'border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        {/* Clean Unboxed Metadata Row (Zero-Pill Discipline) */}
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-bold text-red-700">
                              {req.requiredBloodGroup}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">{req.unitsNeeded} Unit(s)</span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">{req.searchRadiusKm} km Radius</span>
                            {typeof req.distanceKm === 'number' && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums text-slate-700">
                                  {req.distanceKm} km away
                                </span>
                              </>
                            )}
                          </div>

                          {req.isSlipVerified ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Verified Emergency
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 font-medium text-amber-700">
                              <AlertCircle className="h-3.5 w-3.5" />
                              Pending Desk Verification
                            </span>
                          )}
                        </div>

                        <h2 className="mt-2 font-display text-base font-bold text-slate-900">
                          {req.hospitalName}
                        </h2>

                        <p className="mt-1 text-xs text-slate-600">
                          Patient: <strong className="text-slate-800">{req.patientName}</strong> ·
                          Requested by {req.seekerMaskedName} ·{' '}
                          <span className="tabular-nums">
                            {req.notifiedDonors.length} donor(s) notified
                          </span>
                          {req.compatibleGroupsExpanded && (
                            <>
                              {' '}
                              · Compatible groups active:{' '}
                              <span className="font-mono font-semibold text-slate-800">
                                {req.compatibleGroupsUsed.join(', ')}
                              </span>
                            </>
                          )}
                        </p>

                        {req.ocrExtractedText && (
                          <p className="mt-2 line-clamp-2 text-[11px] text-slate-500">
                            OCR Summary: {req.ocrExtractedText}
                          </p>
                        )}

                        <div
                          className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-3.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {req.status === 'ACTIVE' && (
                            <>
                              {!isSeekerOwner && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (!user) {
                                      setAuthModalOpen(true);
                                      return;
                                    }
                                    setVettingRequest(req);
                                  }}
                                  className="min-h-[40px] rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-red-700 whitespace-nowrap shrink-0"
                                >
                                  Respond to Request
                                </button>
                              )}

                              {!isSeekerOwner && user && (
                                <button
                                  type="button"
                                  onClick={() => void handleReport(req)}
                                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-500 hover:bg-slate-50 hover:text-red-700 whitespace-nowrap shrink-0"
                                >
                                  <Flag className="h-3.5 w-3.5" />
                                  Report
                                </button>
                              )}

                              {req.searchRadiusKm < 10 && (
                                <button
                                  type="button"
                                  disabled={escalatingId === req.id}
                                  onClick={() => void handleEscalateRadius(req.id)}
                                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                                >
                                  <Expand className="h-3.5 w-3.5" />
                                  {escalatingId === req.id
                                    ? 'Expanding...'
                                    : req.searchRadiusKm < 5
                                      ? 'Escalate to 5 km'
                                      : 'Escalate 10 km + Compatible'}
                                </button>
                              )}
                            </>
                          )}

                          {(req.status === 'DONOR_ACCEPTED' || req.status === 'COMPLETED') && (
                            <button
                              type="button"
                              onClick={() => handleOpenMatchRoom(req.id)}
                              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
                            >
                              <span>
                                {req.status === 'COMPLETED'
                                  ? 'View Verified Certificate'
                                  : isParticipant
                                    ? 'Open Live Match Room'
                                    : 'View Match Status'}
                              </span>
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            </button>
                          )}

                          {canCancel &&
                            (confirmCancelId !== req.id ? (
                              <button
                                type="button"
                                onClick={() => setConfirmCancelId(req.id)}
                                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 whitespace-nowrap shrink-0"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                Cancel Request
                              </button>
                            ) : (
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={cancellingId === req.id}
                                  onClick={() => void handleCancelRequest(req.id)}
                                  className="min-h-[40px] rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60 whitespace-nowrap shrink-0"
                                >
                                  {cancellingId === req.id ? 'Cancelling...' : 'Confirm Cancel'}
                                </button>
                                <button
                                  type="button"
                                  disabled={cancellingId === req.id}
                                  onClick={() => setConfirmCancelId(null)}
                                  className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                                >
                                  Keep
                                </button>
                              </div>
                            ))}

                          <span className="ml-auto text-xs font-medium text-slate-500">
                            {req.status === 'ACTIVE'
                              ? 'Awaiting Vetted Donor'
                              : req.status === 'DONOR_ACCEPTED'
                                ? `Matched: ${req.matchedDonorMaskedName}`
                                : req.status === 'CANCELLED'
                                  ? 'Cancelled by Seeker'
                                  : 'Completed & QR Verified'}
                          </span>
                        </div>
                      </article>
                    );
                  })
                )}
              </div>

              {/* Right Column: Interactive Google Map + Privacy Guarantee */}
              <div className="space-y-4 lg:sticky lg:top-20 lg:col-span-6">
                <LiveEmergencyMap
                  requests={filteredRequests}
                  selectedRequestId={selectedMapRequestId}
                  onSelectRequest={(r) => setSelectedMapRequestId(r.id)}
                  currentUser={user}
                  mapsEnabled={mapsEnabled}
                />

                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <ShieldCheck className="h-4 w-4 text-emerald-600" />
                    <span>Privacy & Medical Safety Protocol</span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    Phone numbers are encrypted with AES-256 and never exposed in API feeds. Donors
                    must clear the 4-question Vetting Bot before matching, and final verification
                    requires an in-person Hospital QR Check-In before +100 Honor Points and PDF
                    certificates are awarded.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'request' && (
          <EmergencyRequestForm
            hospitals={hospitals}
            mapsEnabled={mapsEnabled}
            onRequireAuth={() => setAuthModalOpen(true)}
            onRequestCreated={(created) => {
              setRequests((prev) => [created, ...prev]);
              setSelectedMapRequestId(created.id);
              setSelectedMatchId(created.id);
              setActiveTab('match');
            }}
          />
        )}

        {activeTab === 'match' && (
          <LiveMatchRoom
            requestId={selectedMatchId || activeMatches[0]?.id || requests[0]?.id || null}
            mapsEnabled={mapsEnabled}
            onBackToFeed={() => setActiveTab('feed')}
          />
        )}

        {activeTab === 'dashboard' && (
          <DonorDashboard
            onOpenAuth={() => setAuthModalOpen(true)}
            onOpenMatchRoom={(id) => handleOpenMatchRoom(id)}
          />
        )}

        {activeTab === 'leaderboard' && <LeaderboardView />}

        {activeTab === 'docs' && isAdmin && <ArchitectureReportNotes />}
        {activeTab === 'admin' && isAdmin && <AdminPanel token={token} />}
      </main>

      <AuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />

      <VettingBotModal
        request={vettingRequest}
        onClose={() => setVettingRequest(null)}
        onCleared={(matchedReq) => {
          setVettingRequest(null);
          setRequests((prev) => prev.map((r) => (r.id === matchedReq.id ? matchedReq : r)));
          setSelectedMatchId(matchedReq.id);
          setActiveTab('match');
        }}
      />
    </div>
  );
  if (!splashDone || authLoading) {
    return <LoadingSplash ready={!authLoading} />;
  }
  if (!user && !guestMode) {
    return (
      <PreLandingGate
        onAuthenticated={(destination, welcomeNote) => {
          setGuestMode(false);
          setActiveTab(destination);
          if (welcomeNote) setActionFeedback(welcomeNote);
        }}
        onGuestExplore={() => {
          setGuestMode(true);
          setActiveTab('feed');
        }}
      />
    );
  }
  if (mapsEnabled) {
    return (
      <APIProvider
        apiKey={publicMapsKey}
        libraries={['places', 'routes', 'marker']}
        language="en"
        region="IN"
      >
        {mainContent}
      </APIProvider>
    );
  }
  return mainContent;
}
