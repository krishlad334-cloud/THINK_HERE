import React from 'react';
import { ArrowLeft, Lock, LogIn, ShieldAlert } from 'lucide-react';
import Logo from '../common/Logo';
import { maskSecret } from '../../utils/sessionSecurity';

const REASON_TITLES = {
  MISSING_TAB_SECRET: 'Copied Link Blocked in This Tab or Browser',
  TAB_MISMATCH: 'Link Locked to Another Browser Tab',
  DUPLICATE_TAB_BLOCKED: 'Duplicate Tab Blocked',
  COPIED_LINK_BLOCKED: 'Copied Link Validation Failed',
  LOCAL_TAB_MISMATCH: 'Workspace Link Not Valid Here',
  SESSION_ID_MISMATCH: 'Session Mismatch Detected',
  SESSION_ENDED_ON_LEAVE: 'Session Ended — Re-Login Required',
  SESSION_REVOKED: 'Session Closed or Logged Out',
  SESSION_EXPIRED: 'Session Expired',
  SESSION_NOT_FOUND: 'Invalid or Expired Workspace Link',
  PROTECTED_URL_REQUIRES_SESSION: 'Authentication Required',
};

export default function LinkValidationBlocked({
  blockedInfo,
  onGoToLogin,
  onGoToHome,
}) {
  const code = blockedInfo?.code || 'COPIED_LINK_BLOCKED';
  const title = REASON_TITLES[code] || 'Access Blocked — Invalid Session Link';
  const message =
    blockedInfo?.message ||
    'This OverThink link cannot be opened or executed by pasting into another tab or browser. Please sign in directly from this browser.';
  const maskedSid = blockedInfo?.sid ? maskSecret(blockedInfo.sid) : null;

  return (
    <div className="app-min-h-dvh w-full bg-[#0A0816] text-[#F5F3FF] flex flex-col justify-between p-4 sm:p-8 font-sans antialiased">
      <header className="w-full max-w-3xl mx-auto flex items-center justify-between">
        <button
          type="button"
          onClick={onGoToHome}
          className="cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5EEAD4] rounded-xl"
          aria-label="OverThink Home"
        >
          <Logo size="sm" showTagline={false} dark={true} />
        </button>

        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/15 border border-rose-400/35 text-rose-200 text-[11px] font-bold tracking-wide">
          <Lock className="w-3 h-3" />
          <span>TAB-LOCKED SECURITY</span>
        </span>
      </header>

      <main className="w-full max-w-xl mx-auto my-auto py-8">
        <div className="rounded-3xl border border-[#4C4585]/60 bg-[#15122B]/90 backdrop-blur-xl p-6 sm:p-8 shadow-[0_24px_70px_rgba(0,0,0,0.55)] space-y-6">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-400/35 text-rose-300 flex items-center justify-center flex-shrink-0">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <span className="text-[11px] font-bold uppercase tracking-wider text-rose-300 block">
                Session Validation Failed
              </span>
              <h1 className="text-xl sm:text-2xl font-black text-[#F5F3FF] mt-1 tracking-tight">
                {title}
              </h1>
            </div>
          </div>

          <p className="text-sm text-[#C7C3E0] leading-relaxed">
            {message}
          </p>

          <div className="rounded-2xl border border-[#4C4585]/50 bg-[#0A0816]/80 p-4 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[#A9A4C8] font-medium">Validation Status</span>
              <span className="font-mono font-bold text-rose-300">BLOCKED ({code})</span>
            </div>
            {maskedSid && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-[#A9A4C8] font-medium">Link Session ID</span>
                <span className="font-mono text-[#5EEAD4]">{maskedSid}</span>
              </div>
            )}
            <div className="flex items-center justify-between gap-3">
              <span className="text-[#A9A4C8] font-medium">Checked At</span>
              <span className="font-mono text-[#C7C3E0]">
                {blockedInfo?.timestamp
                  ? new Date(blockedInfo.timestamp).toLocaleTimeString()
                  : 'Just now'}
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onGoToLogin}
              className="flex-1 py-3 px-5 rounded-xl bg-gradient-to-r from-[#A855F7] to-[#5EEAD4] text-[#0A0816] text-sm font-bold shadow-[0_0_24px_rgba(168,85,247,0.3)] hover:opacity-95 transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign In on This Browser</span>
            </button>

            <button
              type="button"
              onClick={onGoToHome}
              className="py-3 px-5 rounded-xl border border-[#4C4585]/70 bg-[#0A0816]/60 hover:bg-[#1E1A3B] text-[#F5F3FF] text-sm font-semibold transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 text-[#5EEAD4]" />
              <span>Go to Home</span>
            </button>
          </div>
        </div>
      </main>

      <footer className="w-full max-w-3xl mx-auto text-center text-[11px] text-[#A9A4C8]/80">
        OverThink Single-Tab Protection • Copied workspace URLs cannot execute across tabs or browsers
      </footer>
    </div>
  );
}
