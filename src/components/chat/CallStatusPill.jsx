import React from 'react';
import { PhoneCall, PhoneMissed, Video, VideoOff } from 'lucide-react';
import { timeAgo } from '../../utils/formatters';

/**
 * Renders WhatsApp-style centered call status pills for messages where `messageType === 'call'`.
 */
export default function CallStatusPill({ msg }) {
  const text = msg?.text || 'Call';
  const rawType = msg?.callType || msg?.callMeta?.callType || msg?.meta?.callType || '';
  const rawStatus = msg?.callStatus || msg?.callMeta?.status || msg?.meta?.status || '';

  const isVideo = rawType === 'video' || /video/i.test(text);
  const isMissedOrDeclined =
    ['missed', 'rejected', 'declined', 'busy', 'cancelled', 'failed'].includes(rawStatus) ||
    /missed|declined|rejected|no answer|cancelled|busy|unavailable/i.test(text);

  const Icon = isMissedOrDeclined
    ? isVideo
      ? VideoOff
      : PhoneMissed
    : isVideo
      ? Video
      : PhoneCall;

  return (
    <div className="flex justify-center my-1.5 px-2">
      <div
        className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border shadow-2xs text-xs font-semibold max-w-full ${
          isMissedOrDeclined
            ? 'bg-rose-50/90 border-rose-200/80 text-rose-700'
            : 'bg-white border-slate-200/90 text-slate-700'
        }`}
      >
        <Icon
          className={`w-3.5 h-3.5 flex-shrink-0 ${
            isMissedOrDeclined
              ? 'text-rose-500'
              : isVideo
                ? 'text-[#0891b2]'
                : 'text-emerald-600'
          }`}
        />
        <span className="truncate">{text}</span>
        {msg?.createdAt && (
          <>
            <span className="text-slate-300">•</span>
            <span className="text-[10px] font-medium text-slate-400 flex-shrink-0">
              {timeAgo(msg.createdAt)}
            </span>
          </>
        )}
      </div>
    </div>
  );
}
