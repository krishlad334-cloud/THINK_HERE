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
    bgLight: '#f1f5f9',
    textLight: '#475569',
    borderLight: '#e2e8f0',
    bgDark: 'rgba(255, 255, 255, 0.06)',
    textDark: '#cbd5e1',
    borderDark: 'rgba(255, 255, 255, 0.1)',
    dotColor: '#f59e0b',
  },
  {
    value: 'accepted',
    label: 'Accepted',
    bgLight: '#f1f5f9',
    textLight: '#334155',
    borderLight: '#e2e8f0',
    bgDark: 'rgba(255, 255, 255, 0.06)',
    textDark: '#e2e8f0',
    borderDark: 'rgba(255, 255, 255, 0.1)',
    dotColor: '#06b6d4',
  },
  {
    value: 'in_progress',
    label: 'In Progress',
    bgLight: '#f1f5f9',
    textLight: '#334155',
    borderLight: '#e2e8f0',
    bgDark: 'rgba(255, 255, 255, 0.06)',
    textDark: '#e2e8f0',
    borderDark: 'rgba(255, 255, 255, 0.1)',
    dotColor: '#3b82f6',
  },
  {
    value: 'answered',
    label: 'Answered',
    bgLight: '#f1f5f9',
    textLight: '#334155',
    borderLight: '#e2e8f0',
    bgDark: 'rgba(255, 255, 255, 0.06)',
    textDark: '#e2e8f0',
    borderDark: 'rgba(255, 255, 255, 0.1)',
    dotColor: '#10b981',
  },
  {
    value: 'resolved',
    label: 'Completed',
    bgLight: '#f1f5f9',
    textLight: '#334155',
    borderLight: '#e2e8f0',
    bgDark: 'rgba(255, 255, 255, 0.06)',
    textDark: '#e2e8f0',
    borderDark: 'rgba(255, 255, 255, 0.1)',
    dotColor: '#10b981',
  },
  {
    value: 'ai_fallback',
    label: 'AI Response',
    bgLight: '#f1f5f9',
    textLight: '#475569',
    borderLight: '#e2e8f0',
    bgDark: 'rgba(255, 255, 255, 0.06)',
    textDark: '#cbd5e1',
    borderDark: 'rgba(255, 255, 255, 0.1)',
    dotColor: '#94a3b8',
  },
  {
    value: 'closed',
    label: 'Closed',
    bgLight: '#f1f5f9',
    textLight: '#64748b',
    borderLight: '#e2e8f0',
    bgDark: 'rgba(255, 255, 255, 0.05)',
    textDark: '#94a3b8',
    borderDark: 'rgba(255, 255, 255, 0.08)',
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
