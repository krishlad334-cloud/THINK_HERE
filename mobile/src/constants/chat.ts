import { ThoughtStatus } from '@/types';

export interface ChatStatusConfig {
  value: ThoughtStatus;
  label: string;
  bgLight: string;
  textLight: string;
  borderLight: string;
  bgDark: string;
  textDark: string;
  borderDark: string;
  dotColor: string;
}

export const CHAT_STATUS_OPTIONS: ChatStatusConfig[] = [
  {
    value: 'pending',
    label: 'Pending',
    bgLight: '#fffbeb',
    textLight: '#92400e',
    borderLight: '#fde68a',
    bgDark: 'rgba(245, 158, 11, 0.16)',
    textDark: '#fbbf24',
    borderDark: 'rgba(245, 158, 11, 0.4)',
    dotColor: '#f59e0b',
  },
  {
    value: 'accepted',
    label: 'Accepted',
    bgLight: '#ecfeff',
    textLight: '#155e75',
    borderLight: '#a5f3fc',
    bgDark: 'rgba(8, 145, 178, 0.2)',
    textDark: '#5EEAD4',
    borderDark: 'rgba(94, 234, 212, 0.35)',
    dotColor: '#06b6d4',
  },
  {
    value: 'in_progress',
    label: 'In Progress',
    bgLight: '#eff6ff',
    textLight: '#1e40af',
    borderLight: '#bfdbfe',
    bgDark: 'rgba(59, 130, 246, 0.18)',
    textDark: '#60a5fa',
    borderDark: 'rgba(59, 130, 246, 0.4)',
    dotColor: '#3b82f6',
  },
  {
    value: 'answered',
    label: 'Answered',
    bgLight: '#ecfdf5',
    textLight: '#065f46',
    borderLight: '#a7f3d0',
    bgDark: 'rgba(16, 185, 129, 0.18)',
    textDark: '#34d399',
    borderDark: 'rgba(16, 185, 129, 0.4)',
    dotColor: '#10b981',
  },
  {
    value: 'resolved',
    label: 'Completed',
    bgLight: '#f0f9ff',
    textLight: '#075985',
    borderLight: '#bae6fd',
    bgDark: 'rgba(14, 165, 233, 0.18)',
    textDark: '#38bdf8',
    borderDark: 'rgba(14, 165, 233, 0.4)',
    dotColor: '#0ea5e9',
  },
  {
    value: 'ai_fallback',
    label: 'AI Fallback',
    bgLight: '#f5f3ff',
    textLight: '#5b21b6',
    borderLight: '#ddd6fe',
    bgDark: 'rgba(168, 85, 247, 0.18)',
    textDark: '#c084fc',
    borderDark: 'rgba(168, 85, 247, 0.4)',
    dotColor: '#8b5cf6',
  },
  {
    value: 'closed',
    label: 'Closed',
    bgLight: '#f1f5f9',
    textLight: '#334155',
    borderLight: '#cbd5e1',
    bgDark: 'rgba(148, 163, 184, 0.16)',
    textDark: '#cbd5e1',
    borderDark: 'rgba(148, 163, 184, 0.35)',
    dotColor: '#64748b',
  },
];

export function getChatStatusConfig(status?: string): ChatStatusConfig {
  if (status === 'pending_human') {
    return CHAT_STATUS_OPTIONS[0];
  }
  return (
    CHAT_STATUS_OPTIONS.find((item) => item.value === status) || {
      value: (status as ThoughtStatus) || 'pending',
      label: status || 'Pending',
      bgLight: '#f1f5f9',
      textLight: '#334155',
      borderLight: '#e2e8f0',
      bgDark: 'rgba(148, 163, 184, 0.15)',
      textDark: '#cbd5e1',
      borderDark: 'rgba(148, 163, 184, 0.3)',
      dotColor: '#94a3b8',
    }
  );
}

export const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '🙏', '🔥'] as const;
