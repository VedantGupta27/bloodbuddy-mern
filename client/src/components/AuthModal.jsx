import React, { useState } from 'react';
import { LocateFixed, LogOut, Shield, Trash2, UserCheck, X } from 'lucide-react';
import { DEMO_ACCOUNTS, useAuth } from '../context/AuthContext';
const BLOOD_GROUPS = ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'];

/**
 * Component: AuthModal
 * Purpose: Shows My Profile (Sign Out / Delete Account) when signed in, or Sign In / Sign Up
 *          with Demo accounts when unauthenticated.
 */
export function AuthModal({ open, onClose }) {
  const { user, login, register, demoSwitchAccount, logout, deleteAccount } = useAuth();
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('Jabalpur');
  const [bloodGroup, setBloodGroup] = useState('O+');
  const [lat, setLat] = useState(23.1687);
  const [lng, setLng] = useState(79.9334);
  const [geoStatus, setGeoStatus] = useState('Using Jabalpur city coordinates (default)');
  const [submitting, setSubmitting] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [error, setError] = useState(null);
  if (!open) return null;
  const handleClose = () => {
    setConfirmingDelete(false);
    setError(null);
    onClose();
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
      if (mode === 'login') {
        await login(email, password);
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
          isAvailable: true,
        });
      }
      handleClose();
    } catch (err) {
      const data = err?.response?.data;
      let msg = data?.error || 'Authentication failed. Please check your inputs.';
      if (data?.code === 'ACCOUNT_LOCKED' && data.lockedUntil) {
        const until = new Date(data.lockedUntil).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        });
        msg = `${msg} You can try again after ${until}.`;
      }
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
      handleClose();
    } catch {
      setError('Failed to switch demo account.');
    } finally {
      setSubmitting(false);
    }
  };
  const handleDeleteAccount = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await deleteAccount();
      handleClose();
    } catch (err) {
      const msg = err?.response?.data?.error || 'Could not delete account.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              {user ? 'My Profile' : 'Blood Buddy Sign In'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {user
                ? 'Manage your signed-in account and session.'
                : 'Your phone number is AES-256 encrypted and never shown publicly.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close modal"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {user ? (
          <div className="mt-5 space-y-5">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-600 font-display text-sm font-bold text-white">
                  {user.bloodGroup}
                </div>
                <div className="min-w-0">
                  <div className="truncate font-display text-base font-bold text-slate-900">
                    {user.name}
                  </div>
                  <div className="truncate text-xs text-slate-500">{user.email}</div>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-200 pt-3 text-xs">
                <div>
                  <span className="block text-[11px] text-slate-500">City</span>
                  <span className="font-semibold text-slate-900">{user.city}</span>
                </div>
                <div>
                  <span className="block text-[11px] text-slate-500">Honor Rank</span>
                  <span className="font-semibold text-slate-900">
                    {user.rank} · {user.honorPoints} pts
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] text-slate-500">Donations</span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {user.donationCount}
                  </span>
                </div>
              </div>
            </div>

            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
              </div>
            )}

            {!confirmingDelete ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    logout();
                    handleClose();
                  }}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-60"
                >
                  <LogOut className="h-4 w-4" />
                  Sign Out
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setConfirmingDelete(true)}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-60"
                >
                  <Trash2 className="h-4 w-4" />
                  Delete Account
                </button>
              </div>
            ) : (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-red-900">
                  <UserCheck className="h-4 w-4 shrink-0 text-red-600" />
                  <span>Permanently delete {user.email}?</span>
                </div>
                <p className="mt-1 text-xs text-red-800">
                  This removes your profile and login access from the database immediately.
                </p>
                <div className="mt-3 flex gap-2.5">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleDeleteAccount()}
                    className="flex-1 rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                  >
                    {submitting ? 'Deleting...' : 'Confirm Delete'}
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setConfirmingDelete(false)}
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <>
            {/* Quick Demo Account Switcher */}
            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="text-xs font-semibold text-slate-800">Demo accounts</div>
              <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleDemoLogin(acc.email)}
                    className="flex flex-col items-start rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-slate-700 transition-colors hover:border-slate-300"
                  >
                    <span className="text-xs font-semibold">{acc.label}</span>
                    <span className="text-[11px] text-slate-500">{acc.role}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Standard Auth Tabs */}
            <div className="mt-5 flex gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`flex-1 rounded-md py-2 text-xs font-semibold transition-colors ${
                  mode === 'login'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                className={`flex-1 rounded-md py-2 text-xs font-semibold transition-colors ${
                  mode === 'register'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sign Up
              </button>
            </div>

            {error && (
              <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
              </div>
            )}

            <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-3">
              {mode === 'register' && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Full Name</label>
                    <input
                      required
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Aarav Sharma"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-red-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Blood Group</label>
                    <select
                      value={bloodGroup}
                      onChange={(e) => setBloodGroup(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-red-600 focus:outline-none"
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
                <label className="block text-xs font-medium text-slate-700">Email Address</label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-red-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">Password</label>
                <input
                  required
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-red-600 focus:outline-none"
                />
              </div>

              {mode === 'register' && (
                <>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Phone</label>
                      <input
                        required
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 98260 00000"
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-red-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">City</label>
                      <input
                        required
                        type="text"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-red-600 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-700">
                        GeoJSON Coordinates [lng, lat]
                      </span>
                      <button
                        type="button"
                        onClick={captureBrowserLocation}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:text-red-700"
                      >
                        <LocateFixed className="h-3.5 w-3.5" />
                        Detect My GPS
                      </button>
                    </div>
                    <div className="mt-1.5 font-mono text-xs text-slate-600 tabular-nums">
                      [{lng}, {lat}] · {geoStatus}
                    </div>
                  </div>
                </>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-60"
              >
                <Shield className="h-4 w-4" />
                {submitting
                  ? 'Authenticating...'
                  : mode === 'login'
                    ? 'Sign In'
                    : 'Create Privacy-First Account'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
