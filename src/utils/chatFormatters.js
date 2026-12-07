/** Format a message date separator pill (Today, Yesterday, or readable date). */
export function getMessageDateLabel(timestamp) {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '';

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfMsgDay = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const dayDiff = Math.round((startOfToday - startOfMsgDay) / 86400000);

  if (dayDiff === 0) return 'Today';
  if (dayDiff === 1) return 'Yesterday';

  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
  }).format(date);
}

/** Return YYYY-MM-DD key for grouping messages by calendar day. */
export function getMessageDayKey(timestamp) {
  if (!timestamp) return 'unknown';
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return 'unknown';
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

/** Determine whether a bubble should hide repeated avatar/sender header in a consecutive burst. */
export function isMessageGroupedWithPrev(prevMsg, currMsg) {
  if (!prevMsg || !currMsg) return false;
  if (prevMsg.messageType === 'call' || currMsg.messageType === 'call') return false;
  if (prevMsg.isProblemPost || currMsg.isProblemPost) return false;
  if (!prevMsg.senderId || !currMsg.senderId) return false;
  if (String(prevMsg.senderId) !== String(currMsg.senderId)) return false;
  if (getMessageDayKey(prevMsg.createdAt) !== getMessageDayKey(currMsg.createdAt)) return false;
  const prevTs = new Date(prevMsg.createdAt || 0).getTime();
  const currTs = new Date(currMsg.createdAt || 0).getTime();
  if (!prevTs || !currTs) return false;
  return Math.abs(currTs - prevTs) <= 5 * 60 * 1000;
}
