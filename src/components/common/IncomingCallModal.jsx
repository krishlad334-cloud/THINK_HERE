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
      <div className="relative w-full max-w-sm bg-[#0b141a] text-white rounded-[2rem] border border-white/10 shadow-2xl overflow-hidden p-7 text-center">
        <div className="inline-flex items-center gap-1.5 text-xs text-slate-400 mb-6">
          {isVideo ? <Video className="w-3.5 h-3.5 text-emerald-400" /> : <PhoneCall className="w-3.5 h-3.5 text-emerald-400" />}
          <span>{isVideo ? 'OverThink Video Call' : 'OverThink Voice Call'}</span>
        </div>

        <div className="relative mx-auto w-28 h-28 flex items-center justify-center mb-5">
          <UserAvatar
            src={incomingCall.participantAvatar}
            name={incomingCall.participantName}
            role={incomingCall.participantRole}
            size="2xl"
            className="ring-2 ring-white/15 shadow-2xl relative z-10"
          />
        </div>

        <div className="flex items-center justify-center gap-1.5 mb-1">
          <h3 className="text-xl font-bold text-white truncate max-w-[260px]">
            {incomingCall.participantName}
          </h3>
          {isConsultant && <VerifiedBadge size="md" />}
        </div>

        <p className="text-xs text-slate-400 mb-8">End-to-end encrypted</p>

        <div className="flex items-center justify-center gap-12">
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={() => rejectIncomingCall('declined')}
              className="w-16 h-16 rounded-full bg-red-500 hover:bg-red-400 active:scale-95 text-white flex items-center justify-center shadow-lg shadow-red-500/30 transition-all cursor-pointer"
              aria-label="Decline call"
              title="Decline"
            >
              <PhoneOff className="w-6 h-6" />
            </button>
            <span className="text-xs font-medium text-slate-300">Decline</span>
          </div>

          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={acceptIncomingCall}
              className="w-16 h-16 rounded-full bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-white flex items-center justify-center shadow-lg shadow-emerald-500/30 transition-all cursor-pointer"
              aria-label="Accept call"
              title="Accept"
            >
              {isVideo ? <Video className="w-6 h-6" /> : <PhoneCall className="w-6 h-6" />}
            </button>
            <span className="text-xs font-medium text-emerald-300">Accept</span>
          </div>
        </div>
      </div>
    </div>
  );
}
