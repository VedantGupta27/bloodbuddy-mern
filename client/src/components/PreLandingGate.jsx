import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  HeartPulse,
  LocateFixed,
  Lock,
  Search,
  Shield,
  ShieldCheck,
} from 'lucide-react';
import { DEMO_ACCOUNTS, useAuth } from '../context/AuthContext';
const ROTATING_PHRASES = ['Counts.', 'Saves Lives.', 'Matters.'];
const BLOOD_GROUPS = ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'];

/**
 * Component: PreLandingGate
 * Purpose: Implements the video-matched pre-landing hero ("Every Second Counts / Saves Lives / Matters")
 *          and the dedicated full-page Sign In / Sign Up (Geo-Registration) experience before
 *          entering the main Blood Buddy emergency matching workspace.
 */
export function PreLandingGate({ initialStep = 'hero', onAuthenticated, onGuestExplore }) {
  const { login, register, demoSwitchAccount } = useAuth();
  const [step, setStep] = useState(initialStep);
  const [phraseIndex, setPhraseIndex] = useState(0);
  // Auth page state
  const [authMode, setAuthMode] = useState('login');
  const [intent, setIntent] = useState('feed');
  // Form fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('Jabalpur');
  const [bloodGroup, setBloodGroup] = useState('O+');
  const [isAvailableDonor, setIsAvailableDonor] = useState(true);
  const [lat, setLat] = useState(23.1687);
  const [lng, setLng] = useState(79.9334);
  const [geoStatus, setGeoStatus] = useState('Jabalpur default coordinates');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  useEffect(() => {
    const timer = window.setInterval(() => {
      setPhraseIndex((prev) => (prev + 1) % ROTATING_PHRASES.length);
    }, 2200);
    return () => window.clearInterval(timer);
  }, []);
  const openAuthFlow = (mode, nextIntent, donorDefault = true) => {
    setAuthMode(mode);
    setIntent(nextIntent);
    setIsAvailableDonor(donorDefault);
    setError(null);
    setStep('auth');
  };
  const captureBrowserLocation = () => {
    if (!navigator.geolocation) {
      setGeoStatus('Browser geolocation unavailable; using default coordinates.');
      return;
    }
    setGeoStatus('Requesting GPS permission...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(Number(pos.coords.latitude.toFixed(5)));
        setLng(Number(pos.coords.longitude.toFixed(5)));
        setGeoStatus('Live GPS coordinates captured.');
      },
      () => {
        setGeoStatus('Location permission declined; keeping Jabalpur coordinates.');
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (authMode === 'login') {
        await login(email, password);
        onAuthenticated(intent, 'Signed in to Blood Buddy.');
      } else {
        await register({
          name,
          email,
          password,
          phone,
          city,
          bloodGroup,
          lng,
          lat,
          isAvailable: isAvailableDonor,
        });
        onAuthenticated(
          intent,
          isAvailableDonor
            ? `Donor profile (${bloodGroup}) registered and active for nearby alerts.`
            : 'Account created. You can now broadcast an emergency blood request.',
        );
      }
    } catch (err) {
      const msg =
        err?.response?.data?.error ||
        'Authentication failed. Please check your details and try again.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };
  const handleDemoLogin = async (demoEmail) => {
    setError(null);
    setSubmitting(true);
    try {
      await demoSwitchAccount(demoEmail);
      onAuthenticated(intent, 'Signed in with demo profile.');
    } catch {
      setError('Failed to sign in with demo account.');
    } finally {
      setSubmitting(false);
    }
  };
  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col">
      {/* Top Bar matching the video header */}
      <header className="sticky top-0 z-20 border-b border-slate-100 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={() => setStep('hero')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 text-left focus-visible:outline-2 focus-visible:outline-red-600"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-600 text-white shadow-xs">
              <HeartPulse className="h-4 w-4" />
            </span>
            <span className="font-display text-lg font-extrabold tracking-tight text-slate-900">
              Blood Buddy
            </span>
          </button>

          {step === 'hero' ? (
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => openAuthFlow('login', 'feed', true)}
                className="min-h-[40px] rounded-lg px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap shrink-0"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => openAuthFlow('register', 'feed', true)}
                className="min-h-[40px] rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-red-700 whitespace-nowrap shrink-0"
              >
                Join Now
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setStep('hero')}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Home
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Step 1: Video-Matched Hero View */}
      {step === 'hero' && (
        <main className="flex flex-1 flex-col items-center justify-center px-4 py-12 text-center sm:px-6">
          <div className="mx-auto flex max-w-3xl flex-col items-center">
            {/* Eyebrow Kicker */}
            <div className="rounded-md border border-red-100 bg-red-50/80 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-red-600">
              Privacy-First P2P Matching
            </div>

            {/* Crimson Heartbeat / ECG Pulse Line */}
            <div className="mt-4 w-32" aria-hidden="true">
              <svg
                viewBox="0 0 140 32"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="h-8 w-full"
              >
                <path
                  d="M2 18H46L52 10L58 24L65 5L72 28L79 14L85 18H138"
                  stroke="#FECACA"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M2 18H46L52 10L58 24L65 5L72 28L79 14L85 18H138"
                  stroke="#DC2626"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="animate-ecg-flow"
                />
              </svg>
            </div>

            {/* Rotating Hero Display Headline */}
            <h1 className="mt-3 font-display text-4xl font-extrabold tracking-tight text-slate-900 sm:text-6xl text-balance">
              <span>Every Second </span>
              <span className="inline-flex min-w-[7.5ch] justify-start text-red-600">
                <AnimatePresence mode="wait">
                  <motion.span
                    key={ROTATING_PHRASES[phraseIndex]}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.28, ease: 'easeOut' }}
                    className="inline-block"
                  >
                    {ROTATING_PHRASES[phraseIndex]}
                  </motion.span>
                </AnimatePresence>
              </span>
            </h1>

            {/* Subheadline matching the video */}
            <p className="mt-5 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">
              Find verified blood donors within a{' '}
              <strong className="font-semibold text-slate-900">5–10KM</strong> radius using
              geospatial proximity matching, automated health vetting, and zero public contact
              exposure.
            </p>

            {/* Primary Dual CTAs matching the video */}
            <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
              <button
                type="button"
                onClick={() => openAuthFlow('login', 'request', false)}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-red-600 px-6 py-3 text-sm font-semibold text-white shadow-sm shadow-red-600/20 transition-colors hover:bg-red-700 whitespace-nowrap shrink-0"
              >
                <Search className="h-4 w-4" />
                Find Blood Now
              </button>

              <button
                type="button"
                onClick={() => openAuthFlow('register', 'feed', true)}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-800 transition-colors hover:border-slate-400 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <ShieldCheck className="h-4 w-4 text-slate-700" />
                Register as Donor
              </button>
            </div>

            <button
              type="button"
              onClick={onGuestExplore}
              className="mt-6 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-slate-900"
            >
              <span>Preview Live Emergency Feed</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </main>
      )}

      {/* Step 2: Dedicated Sign In / Sign Up Page before entering Main App */}
      {step === 'auth' && (
        <main className="flex-1 bg-slate-50/70 px-4 py-8 sm:px-6 sm:py-12">
          <div className="mx-auto grid max-w-5xl grid-cols-1 items-start gap-8 lg:grid-cols-12">
            {/* Left Info & Quick Demo Access Panel */}
            <div className="space-y-6 lg:col-span-5">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-red-600">
                  {authMode === 'register'
                    ? 'Geo-Location Donor & Seeker Onboarding'
                    : 'Verified Emergency Access'}
                </div>
                <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl text-balance">
                  {authMode === 'register'
                    ? 'Join the Blood Buddy network'
                    : 'Sign in to Blood Buddy'}
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {intent === 'request'
                    ? 'Sign in or create an account to upload a hospital requisition slip and notify vetted donors within 2–10 km.'
                    : 'Register your blood group and location so nearby hospital emergencies can reach you while keeping your phone number private.'}
                </p>
              </div>

              <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex items-start gap-3">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <div>
                    <div className="text-xs font-semibold text-slate-900">
                      AES-256 Phone Privacy
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Contact numbers are encrypted at rest and never exposed in live feeds or
                      public API responses.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <div>
                    <div className="text-xs font-semibold text-slate-900">
                      4-Step Vetting & Hospital QR Verification
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Donors clear medical eligibility checks before matching and earn +100 Honor
                      Points upon hospital QR scan.
                    </p>
                  </div>
                </div>
              </div>

              {/* 1-Click Demo Switcher for Fast Walkthroughs */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="text-xs font-bold text-slate-900">Demo accounts</div>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Test seeker requests or donor matching in one click without typing.
                </p>
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1">
                  {DEMO_ACCOUNTS.map((acc) => (
                    <button
                      key={acc.email}
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleDemoLogin(acc.email)}
                      className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-left transition-colors hover:border-red-300 hover:bg-red-50/50 disabled:opacity-60"
                    >
                      <div>
                        <div className="text-xs font-semibold text-slate-900">{acc.label}</div>
                        <div className="text-[11px] text-slate-500">{acc.role}</div>
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Card: Sign In / Geo-Register Form */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 lg:col-span-7">
              <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    setError(null);
                  }}
                  className={`flex-1 rounded-lg py-2.5 text-xs font-semibold transition-colors ${
                    authMode === 'login'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('register');
                    setError(null);
                  }}
                  className={`flex-1 rounded-lg py-2.5 text-xs font-semibold transition-colors ${
                    authMode === 'register'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Create Account (Sign Up)
                </button>
              </div>

              {error && (
                <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                  {error}
                </div>
              )}

              <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
                {authMode === 'register' && (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        Full Name
                      </label>
                      <input
                        required
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Aarav Sharma"
                        className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-red-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        Blood Group
                      </label>
                      <select
                        value={bloodGroup}
                        onChange={(e) => setBloodGroup(e.target.value)}
                        className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-red-600 focus:outline-none"
                      >
                        {BLOOD_GROUPS.map((bg) => (
                          <option key={bg} value={bg}>
                            {bg}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Email Address
                  </label>
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-red-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">Password</label>
                  <input
                    required
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-red-600 focus:outline-none"
                  />
                </div>

                {authMode === 'register' && (
                  <>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">Phone</label>
                        <input
                          required
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+91 98260 00000"
                          className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-red-600 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">City</label>
                        <input
                          required
                          type="text"
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-red-600 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-700">
                          GeoJSON Location [lng, lat]
                        </span>
                        <button
                          type="button"
                          onClick={captureBrowserLocation}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-600 hover:text-red-700"
                        >
                          <LocateFixed className="h-3.5 w-3.5" />
                          Detect My GPS
                        </button>
                      </div>
                      <div className="mt-1.5 font-mono text-xs text-slate-600 tabular-nums">
                        [{lng}, {lat}] · {geoStatus}
                      </div>
                    </div>

                    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5 hover:border-slate-300">
                      <input
                        type="checkbox"
                        checked={isAvailableDonor}
                        onChange={(e) => setIsAvailableDonor(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-red-600 focus:ring-red-600"
                      />
                      <div>
                        <span className="block text-xs font-semibold text-slate-900">
                          Register as an Available Voluntary Donor
                        </span>
                        <span className="block text-[11px] text-slate-500">
                          Opt in to receive real-time proximity alerts within 2–10 km when your
                          blood type is urgently needed.
                        </span>
                      </div>
                    </label>
                  </>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-60"
                >
                  <Shield className="h-4 w-4" />
                  {submitting
                    ? 'Authenticating...'
                    : authMode === 'login'
                      ? 'Sign In & Continue'
                      : 'Create Account & Continue'}
                </button>
              </form>

              <div className="mt-5 border-t border-slate-100 pt-4 text-center">
                <button
                  type="button"
                  onClick={onGuestExplore}
                  className="text-xs font-medium text-slate-500 hover:text-slate-900"
                >
                  Continue to Live Emergency Feed without signing in
                </button>
              </div>
            </div>
          </div>
        </main>
      )}
    </div>
  );
}
