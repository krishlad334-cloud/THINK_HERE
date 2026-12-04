import React from 'react';
import { Check, CheckCheck, Clock } from 'lucide-react';

/**
 * Renders message delivery/seen status ticks:
 * - Queued before consultant acceptance: amber clock
 * - Sending (optimistic): single light-slate tick
 * - Sent / unseen: double slate tick (stays neutral)
 * - Seen by recipient: double blue tick
 */
export default function MessageReadTick({
  isPendingAcceptance = false,
  isOptimistic = false,
  isRead = false,
  sizeClass = 'w-3.5 h-3.5',
  className = '',
}) {
  if (isPendingAcceptance) {
    return (
      <span
        className={`inline-flex items-center flex-shrink-0 ${className}`}
        title="Queued until consultant accepts"
        aria-label="Queued until consultant accepts"
      >
        <Clock className={`${sizeClass} text-amber-500`} />
      </span>
    );
  }

  if (isOptimistic) {
    return (
      <span
        className={`inline-flex items-center flex-shrink-0 ${className}`}
        title="Sending..."
        aria-label="Sending"
      >
        <Check className={`${sizeClass} text-slate-300`} />
      </span>
    );
  }

  const label = isRead ? 'Seen' : 'Sent';

  return (
    <span
      className={`inline-flex items-center flex-shrink-0 ${className}`}
      title={label}
      aria-label={label}
    >
      <CheckCheck
        strokeWidth={isRead ? 2.4 : 2}
        className={`${sizeClass} transition-colors duration-200 ${
          isRead ? 'text-blue-600' : 'text-slate-400'
        }`}
      />
    </span>
  );
}
