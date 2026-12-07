const DEFAULT_PRODUCTION_API_URL = 'https://think-backend-2ren.onrender.com';

export function normalizeApiBaseUrl(rawUrl?: string): string {
  const trimmed = String(rawUrl || '')
    .trim()
    .replace(/^["']|["']$/g, '')
    .replace(/\/+$/, '');
  if (!trimmed) return `${DEFAULT_PRODUCTION_API_URL}/api`;
  return trimmed.endsWith('/api') ? trimmed : `${trimmed}/api`;
}

export const API_BASE_URL = normalizeApiBaseUrl(
  process.env.EXPO_PUBLIC_API_URL || DEFAULT_PRODUCTION_API_URL
);

export const API_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, '');

export const REQUEST_TIMEOUT_MS = 45000;
export const WAKEUP_NOTICE_DELAY_MS = 3500;
export const WAKEUP_RETRY_DELAY_MS = 6500;
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export const SECURE_STORE_KEYS = {
  SESSION: 'overthink_mobile_session_v1',
  TAB_SECRET: 'overthink_mobile_secret_v1',
  DEMO_CONSULTANT: 'overthink_mobile_demo_consultant_v1',
} as const;

export const ASYNC_STORE_KEYS = {
  ONBOARDING_SEEN: 'overthink_onboarding_seen_v1',
  THEME_MODE: 'overthink_workspace_theme_v1',
  CHAT_EXTRAS_PREFIX: 'overthink_chat_extras_v1_',
} as const;

export const THOUGHT_CATEGORIES = [
  'Career & Jobs',
  'Technology & IT',
  'Business & Startups',
  'Product & Innovation',
  'Marketing & Growth',
  'General Consultation',
] as const;

export const TOPIC_SUGGESTIONS = [
  {
    id: 'career',
    label: 'Career & Job Opportunities',
    category: 'Career & Jobs',
    icon: 'Briefcase',
    prompt: 'I am a Python developer looking to get interview calls at top tech companies. How can I stand out?',
  },
  {
    id: 'startup',
    label: 'Startup & Business Idea',
    category: 'Business & Startups',
    icon: 'Lightbulb',
    prompt: 'I have a new B2B SaaS startup idea. How do I validate target customer pain points and build an MVP?',
  },
  {
    id: 'marketing',
    label: 'Product & Marketing Growth',
    category: 'Marketing & Growth',
    icon: 'TrendingUp',
    prompt: 'I built an innovative product. How do I improve organic distribution without massive ad spend?',
  },
  {
    id: 'tech',
    label: 'Technology & Cloud Architecture',
    category: 'Technology & IT',
    icon: 'Cpu',
    prompt: 'How do I architect high-concurrency database queries with sub-50ms response times?',
  },
  {
    id: 'design',
    label: 'UI/UX & Creative Innovation',
    category: 'Product & Innovation',
    icon: 'Palette',
    prompt: 'Review my mobile application user journey to optimize onboarding retention.',
  },
  {
    id: 'personal',
    label: 'Personal Growth & Strategy',
    category: 'General Consultation',
    icon: 'Target',
    prompt: 'How do I manage high-stress executive decision making and prevent burnout?',
  },
] as const;

export const DIAL_CODES = [
  { code: '+91', label: 'IN +91' },
  { code: '+1', label: 'US +1' },
  { code: '+44', label: 'UK +44' },
  { code: '+971', label: 'AE +971' },
  { code: '+65', label: 'SG +65' },
  { code: '+61', label: 'AU +61' },
] as const;
