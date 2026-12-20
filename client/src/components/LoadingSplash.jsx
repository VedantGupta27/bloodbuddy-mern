import React, { useEffect, useState } from 'react';
import { HeartPulse } from 'lucide-react';
const STATUS_MESSAGES = [
  'Initializing geospatial donor matching...',
  'Verifying AES-256 privacy shield...',
  'Connecting real-time emergency socket...',
];

/**
 * Component: LoadingSplash
 * Purpose: Crisp medical loading screen shown on initial app boot with animated
 *          ECG heartbeat line and status progression before entering the landing flow.
 */
export function LoadingSplash({ ready }) {
  const [msgIndex, setMsgIndex] = useState(0);
  const [progress, setProgress] = useState(24);
  useEffect(() => {
    const msgTimer = window.setInterval(() => {
      setMsgIndex((prev) => (prev + 1) % STATUS_MESSAGES.length);
    }, 450);
    const progressTimer = window.setInterval(() => {
      setProgress((prev) => {
        if (ready && prev >= 92) return 100;
        return Math.min(94, prev + 16);
      });
    }, 180);
    return () => {
      window.clearInterval(msgTimer);
      window.clearInterval(progressTimer);
    };
  }, [ready]);
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-white px-6 text-slate-900"
    >
      <div className="flex w-full max-w-sm flex-col items-center text-center">
        {/* Brand Mark */}
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-red-600 text-white shadow-sm shadow-red-600/20">
            <HeartPulse className="h-6 w-6" />
          </div>
          <span className="font-display text-2xl font-extrabold tracking-tight text-slate-900">
            Blood Buddy
          </span>
        </div>

        {/* Animated ECG Heartbeat Waveform */}
        <div className="mt-7 w-56">
          <svg
            viewBox="0 0 240 48"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="h-12 w-full"
            aria-hidden="true"
          >
            <path
              d="M4 26H64L74 14L84 38L96 8L108 42L120 20L130 26H176L184 18L192 32L200 26H236"
              stroke="#FEE2E2"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M4 26H64L74 14L84 38L96 8L108 42L120 20L130 26H176L184 18L192 32L200 26H236"
              stroke="#DC2626"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="animate-ecg-flow"
            />
          </svg>
        </div>

        {/* Slim Progress Track */}
        <div className="mt-4 h-1.5 w-48 overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full bg-red-600 transition-all duration-200 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>

        <p className="mt-3.5 text-xs font-medium text-slate-500">{STATUS_MESSAGES[msgIndex]}</p>
      </div>
    </div>
  );
}
