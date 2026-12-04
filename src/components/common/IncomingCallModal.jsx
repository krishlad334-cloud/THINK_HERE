import React from 'react';
import { PhoneCall, PhoneOff, Video } from 'lucide-react';
import { useCallAndSocket } from '../../context/useCallAndSocket';
import UserAvatar from './UserAvatar';
import VerifiedBadge from './VerifiedBadge';

export default function IncomingCallModal() {
  const { incomingCall, acceptIncomingCall, rejectIncomingCall } = useCallAndSocket();

  if (!incomingCall) return null;

  const isVideo = incomingCall.callType === 'video';
  const isConsultant = incomingCall.participantRole === 'consultant';

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/75 backdrop-blur-md p-4 animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-label={`Incoming ${isVideo ? 'video' : 'audio'} call from ${incomingCall.participantName}`}
    >
      <div className="relative w-full max-w-sm bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 text-white rounded-3xl border border-slate-700/80 shadow-2xl overflow-hidden p-6 sm:p-7 text-center">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-800/90 border border-slate-700 text-[11px] font-semibold text-cyan-300 mb-6">
          {isVideo ? <Video className="w-3.5 h-3.5" /> : <PhoneCall className="w-3.5 h-3.5" />}
          <span>{isVideo ? 'Incoming Video Call' : 'Incoming Audio Call'}</span>
        </div>

        <div className="relative mx-auto w-28 h-28 flex items-center justify-center mb-5">
          <span className="absolute inset-0 rounded-full bg-emerald-500/20 animate-ping" />
          <span className="absolute -inset-2 rounded-full border border-emerald-400/30 animate-pulse" />
          <UserAvatar
            src={incomingCall.participantAvatar}
            name={incomingCall.participantName}
            role={incomingCall.participantRole}
            size="2xl"
            className="ring-4 ring-emerald-500/40 shadow-2xl relative z-10"
          />
        </div>

        <div className="flex items-center justify-center gap-1.5 mb-1">
          <h3 className="text-xl font-bold text-white truncate max-w-[260px]">
            {incomingCall.participantName}
          </h3>
          {isConsultant && <VerifiedBadge size="md" />}
        </div>

        <p className="text-xs text-slate-400 mb-8">
          {isConsultant ? 'Verified OverThink Consultant' : 'OverThink Client'} • Encrypted WebRTC
        </p>

        <div className="flex items-center justify-center gap-10">
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={() => rejectIncomingCall('declined')}
              className="w-16 h-16 rounded-full bg-rose-600 hover:bg-rose-500 active:scale-95 text-white flex items-center justify-center shadow-lg shadow-rose-600/35 transition-all cursor-pointer"
              aria-label="Decline call"
              title="Decline"
            >
              <PhoneOff className="w-7 h-7" />
            </button>
            <span className="text-xs font-semibold text-slate-300">Decline</span>
          </div>

          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={acceptIncomingCall}
              className="w-16 h-16 rounded-full bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-white flex items-center justify-center shadow-lg shadow-emerald-500/35 transition-all cursor-pointer animate-bounce"
              aria-label="Accept call"
              title="Accept"
            >
              {isVideo ? <Video className="w-7 h-7" /> : <PhoneCall className="w-7 h-7" />}
            </button>
            <span className="text-xs font-semibold text-emerald-300">Accept</span>
          </div>
        </div>
      </div>
    </div>
  );
}
