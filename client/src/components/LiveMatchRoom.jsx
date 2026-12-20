import React, { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import QRCode from 'qrcode';
import { Html5Qrcode } from 'html5-qrcode';
import {
  Award,
  Camera,
  CheckCircle2,
  Clock,
  Download,
  Lock,
  Navigation,
  QrCode,
  Send,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { generateLifesaverCertificatePdf } from '../utils/certificatePdf';
import { RouteTrackerMap } from './RouteTrackerMap';
const STAGES = [
  {
    id: 'BROADCASTED',
    label: 'Request Broadcasted',
    detail: 'Nearby eligible donors alerted',
  },
  {
    id: 'VETTING_CLEARED',
    label: 'Donor Cleared Vetting',
    detail: '4-point medical safety passed',
  },
  {
    id: 'EN_ROUTE',
    label: 'Donor En Route',
    detail: 'Live GPS route active to hospital',
  },
  {
    id: 'ARRIVED',
    label: 'Donor Checked In',
    detail: 'Hospital QR scanned on arrival',
  },
  {
    id: 'QR_VERIFIED',
    label: 'Donation Confirmed',
    detail: 'Seeker confirmed the donation & Honor unlocked',
  },
];

/**
 * Component: LiveMatchRoom
 * Purpose: Real-time Socket.io tracking room combining Swiggy/Zomato-style stages,
 *          Google Maps live routing, masked EphemeralChat (24h TTL), Seeker QR display,
 *          Donor camera/manual QR verification, and jsPDF certificate generation.
 */
export function LiveMatchRoom({ requestId, mapsEnabled, onBackToFeed }) {
  const { token, user, refreshProfile } = useAuth();
  const { socket } = useSocket();
  const [request, setRequest] = useState(null);
  const [messages, setMessages] = useState([]);
  const [chatExpiresAt, setChatExpiresAt] = useState(null);
  const [certificate, setCertificate] = useState(null);
  const [loading, setLoading] = useState(true);
  const [chatInput, setChatInput] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState(null);
  const [outcomeBusy, setOutcomeBusy] = useState(false);
  const [outcomeError, setOutcomeError] = useState(null);
  const [confirmUnable, setConfirmUnable] = useState(false);
  const [unableReason, setUnableReason] = useState('');
  const [reopenNotice, setReopenNotice] = useState(null);
  const [manualQrInput, setManualQrInput] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [verifyError, setVerifyError] = useState(null);
  const [verifying, setVerifying] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState(null);
  const scannerRef = useRef(null);
  const chatEndRef = useRef(null);
  useEffect(() => {
    if (!requestId) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    axios
      .get(`/api/requests/${requestId}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })
      .then((res) => {
        if (!active) return;
        setRequest(res.data.request);
        if (res.data.chat) {
          setMessages(res.data.chat.messages || []);
          setChatExpiresAt(res.data.chat.expiresAt || null);
        }
        if (res.data.certificate) {
          setCertificate(res.data.certificate);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [requestId, token]);
  useEffect(() => {
    if (!socket || !requestId) return;
    socket.emit('join_request_room', { requestId, userId: user?.id });
    const handleStateSync = (updated) => {
      if (updated.id !== requestId) return;
      setRequest((prev) => ({
        ...updated,
        // Preserve seeker's QR token if already authorized locally
        verificationQrToken: updated.verificationQrToken ?? prev?.verificationQrToken ?? null,
      }));
    };
    const handleLocationSync = (payload) => {
      if (payload.requestId !== requestId) return;
      setRequest((prev) =>
        prev
          ? {
              ...prev,
              matchedDonorLocation: payload.matchedDonorLocation,
              trackingStage: payload.trackingStage,
            }
          : prev,
      );
    };
    const handleChatHistory = (chat) => {
      if (chat.requestId !== requestId) return;
      setMessages(chat.messages || []);
      setChatExpiresAt(chat.expiresAt || null);
    };
    const handleChatMsg = (msg) => {
      setMessages((prev) => {
        if (prev.some((m) => m.id === msg.id)) return prev;
        return [...prev, msg];
      });
    };
    const handleCompleted = (payload) => {
      if (payload.request.id !== requestId) return;
      setRequest(payload.request);
      setCertificate(payload.certificate);
      setChatExpiresAt(payload.chatExpiresAt);
      void refreshProfile();
    };
    // The donor reached the hospital but could not donate: request is open again, chat is wiped.
    const handleReopened = (payload) => {
      if (payload.request.id !== requestId) return;
      setRequest(payload.request);
      setMessages([]);
      setChatExpiresAt(null);
      setReopenNotice({
        reason: payload.reason,
        wasYou: payload.previousDonorId === user?.id,
      });
    };
    socket.on('request_state_sync', handleStateSync);
    socket.on('request_reopened', handleReopened);
    socket.on('donor_location_synced', handleLocationSync);
    socket.on('chat_history_sync', handleChatHistory);
    socket.on('chat_message_received', handleChatMsg);
    socket.on('donation_completed', handleCompleted);
    return () => {
      socket.off('request_state_sync', handleStateSync);
      socket.off('request_reopened', handleReopened);
      socket.off('donor_location_synced', handleLocationSync);
      socket.off('chat_history_sync', handleChatHistory);
      socket.off('chat_message_received', handleChatMsg);
      socket.off('donation_completed', handleCompleted);
    };
  }, [socket, requestId, user?.id, refreshProfile]);
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);
  useEffect(() => {
    if (!request?.verificationQrToken) {
      setQrDataUrl(null);
      return;
    }
    QRCode.toDataURL(request.verificationQrToken, {
      width: 220,
      margin: 2,
      color: { dark: '#0F172A', light: '#FFFFFF' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(null));
  }, [request?.verificationQrToken]);
  useEffect(() => {
    return () => {
      if (scannerRef.current) {
        scannerRef.current.stop().catch(() => undefined);
      }
    };
  }, []);
  if (!requestId) {
    return (
      <div className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <h2 className="font-display text-lg font-bold text-slate-900">
          No Active Match Room Selected
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Select an emergency request from the Live Feed or opt in as a donor to open real-time
          tracking and masked chat.
        </p>
        <button
          type="button"
          onClick={onBackToFeed}
          className="mt-4 rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700"
        >
          Browse Live Feed
        </button>
      </div>
    );
  }
  if (loading || !request) {
    return (
      <div className="mx-auto max-w-5xl rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        Loading Live Match Room...
      </div>
    );
  }
  const isSeeker = user?.id === request.seekerId;
  const isMatchedDonor = user?.id === request.matchedDonorId;
  const isParticipant = isSeeker || isMatchedDonor;
  const canCancel =
    isSeeker && (request.status === 'ACTIVE' || request.status === 'DONOR_ACCEPTED');
  const isCancelled = request.status === 'CANCELLED';
  const currentStageIndex = STAGES.findIndex((s) => s.id === request.trackingStage);
  const handleCancelRequest = async () => {
    if (!token) return;
    setCancelError(null);
    setCancelling(true);
    try {
      const res = await axios.post(
        `/api/requests/${request.id}/cancel`,
        {},
        { headers: { Authorization: `Bearer ${token}` } },
      );
      setRequest(res.data.request);
      setConfirmCancel(false);
      await refreshProfile();
    } catch (err) {
      const msg = err?.response?.data?.error || 'Could not cancel blood request.';
      setCancelError(msg);
    } finally {
      setCancelling(false);
    }
  };
  const sendChatMessage = (e) => {
    e.preventDefault();
    if (!socket || !user || !chatInput.trim() || !isParticipant || isCancelled) return;
    socket.emit('chat_message', {
      requestId: request.id,
      senderId: user.id,
      text: chatInput.trim(),
      clientMsgId: `cmsg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    });
    setChatInput('');
  };
  const handleMarkEnRoute = async () => {
    if (!token || !user) return;
    let nextLng = user.location.coordinates[0];
    let nextLat = user.location.coordinates[1];
    // If matched donor location already exists, nudge 35% closer toward hospital for live route progress
    const currentDonor = request.matchedDonorLocation?.coordinates || [nextLng, nextLat];
    const hosp = request.hospitalLocation.coordinates;
    nextLng = currentDonor[0] + (hosp[0] - currentDonor[0]) * 0.35;
    nextLat = currentDonor[1] + (hosp[1] - currentDonor[1]) * 0.35;
    await axios.post(
      `/api/requests/${request.id}/en-route`,
      { lng: nextLng, lat: nextLat },
      { headers: { Authorization: `Bearer ${token}` } },
    );
    socket?.emit('donor_location_update', {
      requestId: request.id,
      userId: user.id,
      lng: nextLng,
      lat: nextLat,
    });
  };
  const submitQrVerification = async (qrTokenValue) => {
    if (!token || !qrTokenValue.trim()) return;
    setVerifyError(null);
    setVerifying(true);
    try {
      const res = await axios.post(
        `/api/requests/${request.id}/verify-qr`,
        { qrToken: qrTokenValue.trim() },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      setRequest(res.data.request);
      if (res.data.certificate) setCertificate(res.data.certificate);
      setScannerOpen(false);
      await scannerRef.current?.stop().catch(() => undefined);
      await refreshProfile();
    } catch (err) {
      const msg = err?.response?.data?.error || 'QR verification failed.';
      setVerifyError(msg);
    } finally {
      setVerifying(false);
    }
  };
  const submitOutcome = async (outcome) => {
    if (!token) return;
    setOutcomeError(null);
    setOutcomeBusy(true);
    try {
      const res = await axios.post(
        `/api/requests/${request.id}/confirm-outcome`,
        { outcome, reason: unableReason.trim() },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      setRequest(res.data.request);
      if (outcome === 'DONATED') {
        if (res.data.certificate) setCertificate(res.data.certificate);
      } else {
        setMessages([]);
        setChatExpiresAt(null);
        setConfirmUnable(false);
        setUnableReason('');
        setReopenNotice({ reason: unableReason.trim() || 'No reason given', wasYou: false });
      }
      await refreshProfile();
    } catch (err) {
      setOutcomeError(err?.response?.data?.error || 'Could not save the donation outcome.');
    } finally {
      setOutcomeBusy(false);
    }
  };

  const startCameraScanner = async () => {
    setVerifyError(null);
    setScannerOpen(true);
    setTimeout(async () => {
      try {
        const html5Qr = new Html5Qrcode('bb-qr-reader');
        scannerRef.current = html5Qr;
        await html5Qr.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 220, height: 220 } },
          (decodedText) => {
            void submitQrVerification(decodedText);
          },
          () => undefined,
        );
      } catch {
        setVerifyError(
          'Camera permission unavailable on this device. Use the manual token field below.',
        );
      }
    }, 100);
  };
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Header Summary */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="font-semibold text-red-700">
              {request.requiredBloodGroup} · {request.unitsNeeded} Unit(s)
            </span>
            <span aria-hidden="true">·</span>
            <span>{request.hospitalName}</span>
            <span aria-hidden="true">·</span>
            <span>Status: {request.status.replace('_', ' ')}</span>
          </div>
          <h1 className="mt-1 font-display text-xl font-bold text-slate-900">
            Live Match Room — Patient {request.patientName}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canCancel &&
            (!confirmCancel ? (
              <button
                type="button"
                onClick={() => setConfirmCancel(true)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
              >
                <XCircle className="h-3.5 w-3.5" />
                Cancel Request
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={cancelling}
                  onClick={() => void handleCancelRequest()}
                  className="min-h-[40px] rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                >
                  {cancelling ? 'Cancelling...' : 'Confirm Cancel'}
                </button>
                <button
                  type="button"
                  disabled={cancelling}
                  onClick={() => setConfirmCancel(false)}
                  className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Keep
                </button>
              </div>
            ))}
          <button
            type="button"
            onClick={onBackToFeed}
            className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Back to Live Feed
          </button>
        </div>
      </div>

      {cancelError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {cancelError}
        </div>
      )}

      {reopenNotice && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-amber-900">
          <div className="text-sm">
            <p className="font-semibold">
              {reopenNotice.wasYou
                ? 'The seeker recorded that you were unable to donate.'
                : 'The donor could not donate, so this request is open again.'}
            </p>
            <p className="mt-1 text-xs">
              Reason: {reopenNotice.reason}.{' '}
              {reopenNotice.wasYou
                ? 'No points, certificate or cooldown were applied, and you stay available for other requests.'
                : 'Nearby donors are being alerted again and this chat was cleared.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onBackToFeed}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            Return to Live Feed
          </button>
        </div>
      )}

      {isCancelled && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-300 bg-slate-100 p-5 text-slate-800">
          <div className="flex items-center gap-2.5 text-sm font-semibold">
            <XCircle className="h-5 w-5 shrink-0 text-slate-600" />
            <span>This blood request has been cancelled by the seeker.</span>
          </div>
          <button
            type="button"
            onClick={onBackToFeed}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            Return to Live Feed
          </button>
        </div>
      )}

      {/* Swiggy/Zomato-Style 4-Stage Live Tracker */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-5">
          {STAGES.map((stage, idx) => {
            const done = idx <= currentStageIndex;
            const current = idx === currentStageIndex;
            return (
              <div
                key={stage.id}
                className={`rounded-xl border p-3.5 transition-colors ${
                  done
                    ? 'border-emerald-600/30 bg-emerald-50/60'
                    : 'border-slate-200 bg-slate-50/50'
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-semibold text-slate-500 tabular-nums">
                    0{idx + 1}
                  </span>
                  {done ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <Clock className="h-4 w-4 text-slate-400" />
                  )}
                </div>
                <div className="mt-2 text-sm font-semibold text-slate-900">{stage.label}</div>
                <div className="mt-0.5 text-xs text-slate-600">
                  {current ? `${stage.detail} (Active)` : stage.detail}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Main Split: Map + QR Handshake (Left) and Ephemeral Masked Chat (Right) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <RouteTrackerMap
            hospitalName={request.hospitalName}
            hospitalLocation={request.hospitalLocation}
            donorLocation={request.matchedDonorLocation}
            donorMaskedName={request.matchedDonorMaskedName}
            mapsEnabled={mapsEnabled}
          />

          {/* Completion Banner + PDF Certificate */}
          {request.status === 'COMPLETED' && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-sm font-bold text-emerald-900">
                    <Award className="h-5 w-5 text-emerald-700" />
                    <span>Donation Confirmed & Hero Honor Awarded (+100 pts)</span>
                  </div>
                  <p className="mt-1 text-xs text-emerald-800">
                    Donor cooldown locked for 90 days. Ephemeral chat scheduled for 24-hour
                    auto-deletion.
                  </p>
                </div>
                {certificate && (
                  <button
                    type="button"
                    onClick={() => generateLifesaverCertificatePdf(certificate)}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800"
                  >
                    <Download className="h-4 w-4" />
                    Download Official Lifesaver Certificate
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Seeker: record the outcome once the donor has checked in */}
          {isSeeker &&
            request.status === 'DONOR_ACCEPTED' &&
            request.trackingStage === 'ARRIVED' && (
              <div className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5">
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900">
                    Confirm the Donation Result
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {request.matchedDonorMaskedName} has checked in at {request.hospitalName}. After
                    the hospital&apos;s screening, tell us what happened. The donor only receives
                    Honor Points, the certificate and the 90-day cooldown if the donation really
                    took place.
                  </p>
                </div>
                {outcomeError && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {outcomeError}
                  </div>
                )}
                {!confirmUnable ? (
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      disabled={outcomeBusy}
                      onClick={() => void submitOutcome('DONATED')}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      {outcomeBusy ? 'Saving...' : 'Donation Completed'}
                    </button>
                    <button
                      type="button"
                      disabled={outcomeBusy}
                      onClick={() => setConfirmUnable(true)}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-red-200 bg-white px-4 py-2.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
                    >
                      <XCircle className="h-4 w-4" />
                      Donor Unable to Donate
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3 rounded-xl border border-red-200 bg-white p-4">
                    <label
                      className="block text-xs font-semibold text-slate-700"
                      htmlFor="unable-reason"
                    >
                      What happened? (optional)
                    </label>
                    <input
                      id="unable-reason"
                      type="text"
                      maxLength={200}
                      value={unableReason}
                      onChange={(e) => setUnableReason(e.target.value)}
                      placeholder="e.g. Low hemoglobin, feeling unwell, hospital declined"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-red-600 focus:outline-none"
                    />
                    <p className="text-xs text-slate-500">
                      The request will reopen and other donors will be alerted. This donor gets no
                      points, certificate or cooldown.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={outcomeBusy}
                        onClick={() => void submitOutcome('UNABLE')}
                        className="min-h-[40px] rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                      >
                        {outcomeBusy ? 'Saving...' : 'Confirm & Reopen Request'}
                      </button>
                      <button
                        type="button"
                        disabled={outcomeBusy}
                        onClick={() => setConfirmUnable(false)}
                        className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Back
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

          {/* Seeker Hospital QR Display */}
          {isSeeker &&
            request.status === 'DONOR_ACCEPTED' &&
            request.trackingStage !== 'ARRIVED' && (
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex flex-col items-center gap-5 sm:flex-row">
                  <div className="shrink-0 rounded-xl border border-slate-200 bg-white p-3">
                    {qrDataUrl ? (
                      <img
                        src={qrDataUrl}
                        alt="Hospital verification QR code"
                        className="h-40 w-40"
                      />
                    ) : (
                      <div className="flex h-40 w-40 items-center justify-center text-xs text-slate-400">
                        Generating QR...
                      </div>
                    )}
                  </div>
                  <div className="space-y-2">
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700">
                      <QrCode className="h-4 w-4" />
                      <span>Show at Hospital Blood Bank Desk</span>
                    </div>
                    <h3 className="font-display text-base font-bold text-slate-900">
                      Donor Check-In QR Handshake
                    </h3>
                    <p className="text-xs leading-relaxed text-slate-600">
                      Have the matched donor ({request.matchedDonorMaskedName}) scan this QR code
                      when they physically arrive at {request.hospitalName}.
                    </p>
                    {request.verificationQrToken && (
                      <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs font-semibold text-slate-800 tabular-nums">
                        Manual Token: {request.verificationQrToken}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

          {/* Donor: checked in, waiting for the seeker to record the result */}
          {isMatchedDonor &&
            request.status === 'DONOR_ACCEPTED' &&
            request.trackingStage === 'ARRIVED' && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
                <div className="flex items-center gap-2 text-sm font-bold text-emerald-900">
                  <CheckCircle2 className="h-5 w-5 text-emerald-700" />
                  <span>You are checked in at {request.hospitalName}</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-emerald-800">
                  Complete the hospital&apos;s screening and donation. The seeker will confirm the
                  result here. Honor Points and your certificate are awarded after the donation is
                  confirmed.
                </p>
              </div>
            )}

          {/* Donor Arrival & QR Verification Controls */}
          {isMatchedDonor &&
            request.status === 'DONOR_ACCEPTED' &&
            request.trackingStage !== 'ARRIVED' && (
              <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-base font-bold text-slate-900">
                      Donor Arrival & Hospital QR Check-In
                    </h3>
                    <p className="text-xs text-slate-600">
                      Broadcast live route progress and scan the family&apos;s QR code at the
                      hospital desk.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleMarkEnRoute()}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                  >
                    <Navigation className="h-3.5 w-3.5 text-emerald-700" />
                    {request.trackingStage === 'EN_ROUTE' ? 'Update Route Step' : 'Start En Route'}
                  </button>
                </div>

                {verifyError && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {verifyError}
                  </div>
                )}

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => void startCameraScanner()}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-red-700"
                  >
                    <Camera className="h-4 w-4" />
                    Arrived at Hospital — Scan QR
                  </button>
                </div>

                {scannerOpen && (
                  <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-950 p-3">
                    <div id="bb-qr-reader" className="mx-auto max-w-xs" />
                    <button
                      type="button"
                      onClick={() => {
                        setScannerOpen(false);
                        void scannerRef.current?.stop().catch(() => undefined);
                      }}
                      className="mt-2 w-full rounded-lg bg-slate-800 py-2 text-xs font-semibold text-white"
                    >
                      Close Camera Scanner
                    </button>
                  </div>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void submitQrVerification(manualQrInput);
                  }}
                  className="flex flex-col gap-2 border-t border-slate-100 pt-3 sm:flex-row"
                >
                  <input
                    type="text"
                    value={manualQrInput}
                    onChange={(e) => setManualQrInput(e.target.value)}
                    placeholder="Token from Seeker"
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-red-600 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={verifying || !manualQrInput.trim()}
                    className="min-h-[40px] rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {verifying ? 'Verifying...' : 'Verify Token'}
                  </button>
                </form>
              </div>
            )}
        </div>

        {/* Ephemeral Privacy-Masked Chat */}
        <div className="flex h-[520px] flex-col rounded-2xl border border-slate-200 bg-white lg:col-span-5">
          <div className="border-b border-slate-200 px-5 py-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-slate-900">
                {isSeeker
                  ? 'Chat with Donor'
                  : isMatchedDonor
                    ? 'Chat with Seeker'
                    : 'Donor & Seeker Chat'}
              </h3>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                <Lock className="h-3 w-3" />
                Phones Hidden
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              {chatExpiresAt
                ? `Auto-deletes at ${new Date(chatExpiresAt).toLocaleString()} (24h TTL)`
                : 'Auto-deletes 24 hours after hospital verification'}
            </p>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            {!isParticipant ? (
              <div className="flex h-full flex-col items-center justify-center text-center text-xs text-slate-500">
                <ShieldCheck className="mb-2 h-6 w-6 text-slate-400" />
                <p>
                  Private room restricted to the Seeker and Matched Donor. Sign in as a participant
                  via the Demo Switcher to chat.
                </p>
              </div>
            ) : messages.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                No messages yet. Coordinate ward or blood bank desk arrival below.
              </div>
            ) : (
              messages.map((msg) => {
                const isMine = msg.senderId === user?.id;
                const isSystem = msg.senderRole === 'SYSTEM';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      isSystem ? 'items-center' : isMine ? 'items-end' : 'items-start'
                    }`}
                  >
                    {!isSystem && (
                      <span className="mb-1 text-[11px] text-slate-500">
                        {msg.senderAlias} ·{' '}
                        {new Date(msg.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    )}
                    <div
                      className={`max-w-[85%] rounded-xl px-3.5 py-2 text-xs leading-relaxed ${
                        isSystem
                          ? 'border border-slate-200 bg-slate-50 text-center text-slate-600'
                          : isMine
                            ? 'bg-slate-900 text-white'
                            : 'border border-slate-200 bg-slate-50 text-slate-800'
                      }`}
                    >
                      {msg.text}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={chatEndRef} />
          </div>

          <form onSubmit={sendChatMessage} className="flex gap-2 border-t border-slate-200 p-3">
            <input
              type="text"
              disabled={!isParticipant || isCancelled}
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder={
                isCancelled
                  ? 'Chat closed — request cancelled'
                  : isParticipant
                    ? 'Message hospital desk details...'
                    : 'Sign in as Seeker or Matched Donor to chat'
              }
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-red-600 focus:outline-none disabled:bg-slate-50"
            />
            <button
              type="submit"
              disabled={!isParticipant || isCancelled || !chatInput.trim()}
              aria-label="Send message"
              className="flex min-h-[40px] min-w-[44px] items-center justify-center rounded-lg bg-red-600 px-3 text-white hover:bg-red-700 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
