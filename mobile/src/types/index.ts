export type UserRole = 'client' | 'consultant' | 'admin';

export type WorkspaceThemeMode = 'light' | 'dark';

export interface UserPreferences {
  inPlatformMasking: boolean;
  timerAlerts: boolean;
  emailNotifications: boolean;
}

export interface ConsultantService {
  id: string;
  title: string;
  price: number;
  duration: string;
}

export interface WorkExperienceItem {
  id: string;
  role: string;
  company: string;
  period: string;
  description: string;
}

export interface EducationItem {
  id: string;
  school: string;
  degree: string;
  year: string;
}

export interface PortfolioItem {
  id: string;
  title: string;
  tag: string;
  description: string;
}

export interface ResumeProfile {
  id: string;
  parserVersion: number;
  fileName: string;
  fileSizeLabel: string;
  analyzedAt: string;
  headline: string;
  rawText: string;
  wordCount: number;
  skills: string[];
  qualifications: string[];
  experienceYears: number;
  hasInternship: boolean;
  seniorityLevel: string;
  interests: string[];
  topIndustries: string[];
  primaryIndustry: string;
  warning?: string;
}

export interface User {
  id: string;
  _id?: string;
  name: string;
  email: string;
  mobile?: string;
  role: UserRole;
  backendRole?: string;
  title: string;
  headline: string;
  bio?: string;
  avatar: string | null;
  profileImage: string | null;
  hourlyRate?: number;
  skills: string[];
  services: ConsultantService[];
  experience: WorkExperienceItem[];
  education: EducationItem[];
  certifications: string[];
  portfolio: PortfolioItem[];
  preferences: UserPreferences;
  savedThoughts: string[];
  savedJobIds: string[];
  mutedThoughtIds: string[];
  resumeProfile: ResumeProfile | null;
  location: string;
  responseTime?: string;
  rating?: number;
  reviewsCount?: number;
  isVerified: boolean;
  assessmentPassed: boolean;
  assessmentScore?: string;
  label: string;
}

export interface AuthSession {
  token: string;
  sid: string;
  tabSecret: string;
  userId?: string | null;
  expiresAt?: string | null;
}

export interface Attachment {
  id: string;
  name: string;
  size: string;
  type: 'image' | 'video' | 'document' | string;
  url: string;
}

export interface ActionStep {
  step: number;
  title: string;
  details: string;
}

export interface SolutionAuthor {
  id?: string | null;
  name: string;
  role: string;
  avatar: string | null;
  badge: string;
}

export interface ReplyOrSolution {
  id: string;
  thoughtId?: string | null;
  responderId?: string | null;
  responderName?: string;
  responderType?: string;
  isAIGenerated: boolean;
  actionChecklist?: (string | ActionStep)[];
  author: SolutionAuthor;
  executiveSummary: string;
  message?: string;
  actionPlan: ActionStep[];
  recommendedTools?: string[];
  nextStepsPrompt?: string;
  createdAt?: string;
}

export type ThoughtStatus =
  | 'pending'
  | 'pending_human'
  | 'accepted'
  | 'in_progress'
  | 'answered'
  | 'resolved'
  | 'ai_fallback'
  | 'closed';

export interface Thought {
  id: string;
  clientKey?: string;
  isOptimistic?: boolean;
  clientId: string | null;
  clientName: string;
  clientEmail?: string | null;
  clientAvatar: string | null;
  consultantId: string | null;
  assignedConsultantId: string | null;
  assignedConsultantName: string | null;
  assignedConsultantAvatar: string | null;
  title: string;
  description: string;
  backendCategory: string;
  category: string;
  urgency: string;
  solverType?: string;
  status: ThoughtStatus;
  tags: string[];
  attachments: Attachment[];
  replies: ReplyOrSolution[];
  solutions: ReplyOrSolution[];
  pendingMessages?: ChatMessage[];
  aiResponse?: string;
  isSaved: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface ReplyPreviewMeta {
  id: string | null;
  senderId: string | null;
  senderName: string;
  text: string;
  hasAttachments: boolean;
}

export interface ForwardedFromMeta {
  id?: string;
  senderName?: string;
}

export interface ChatMessage {
  id: string;
  clientKey?: string;
  conversationId?: string | null;
  thoughtId?: string | null;
  senderId: string | null;
  senderName: string;
  senderAvatar: string | null;
  senderRole: string;
  messageType: 'text' | 'call' | string;
  isProblemPost?: boolean;
  problemTitle?: string;
  problemDescription?: string;
  problemCategory?: string;
  text: string;
  attachments: Attachment[];
  replyTo?: ReplyPreviewMeta | null;
  forwardedFrom?: ForwardedFromMeta | null;
  isStarred?: boolean;
  reactions?: Record<string, string[]> | null;
  createdAt: string;
  isRead: boolean;
  isOptimistic?: boolean;
  isPendingAcceptance?: boolean;
}

export interface Conversation {
  id: string;
  thinkId: string | null;
  clientId: string | null;
  clientName: string;
  clientAvatar: string | null;
  consultantId: string | null;
  consultantName: string;
  consultantAvatar: string | null;
  status: ThoughtStatus;
  messages: ChatMessage[];
  updatedAt?: string;
  createdAt?: string;
}

export interface AppNotification {
  id: string;
  recipientId: string | null;
  thinkId: string | null;
  conversationId: string | null;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface JobListing {
  id: string;
  title: string;
  company: string;
  industry: string;
  location: string;
  type: string;
  salary: string;
  experience: string;
  minYears: number;
  qualifications: string[];
  skills: string[];
  interests: string[];
  description: string;
  postedAgo: string;
  applicantsCount: number;
  matchPercentage: string;
  matchScore?: number;
  matchedSkills?: string[];
  matchReasons?: string[];
  isRecommended?: boolean;
  recommendedConsultant?: string;
  isSaved: boolean;
  isApplied?: boolean;
  appliedAt?: string | null;
  applicationSummary?: JobApplication | null;
}

export interface JobApplication {
  jobId: string;
  jobTitle?: string;
  company?: string;
  fullName: string;
  email: string;
  phone: string;
  city?: string;
  resumeLabel: string;
  yearsExp: number;
  meetsQualification: string;
  matchesWorkMode: string;
  coverNote?: string;
  followCompany?: boolean;
  submittedAt: string;
}

export interface CallRecord {
  id: string;
  _id?: string;
  callId?: string;
  conversationId?: string | null;
  thoughtId?: string | null;
  callerId?: string;
  callerName?: string;
  calleeId?: string;
  calleeName?: string;
  participantId?: string;
  participantName?: string;
  participantAvatar?: string | null;
  participantRole?: string;
  callType: 'audio' | 'video';
  status: string;
  durationSeconds?: number;
  createdAt: string;
}

export interface ActiveCallState {
  callId: string | null;
  conversationId: string | null;
  thoughtId: string | null;
  calleeId?: string | null;
  callType: 'audio' | 'video';
  status: 'calling' | 'ringing' | 'connecting' | 'connected' | 'reconnecting' | 'failed' | 'busy' | 'rejected' | 'missed';
  statusText: string;
  participantId: string | null;
  participantName: string;
  participantAvatar: string | null;
  participantRole: string;
  isCaller: boolean;
  startedAt: number;
  acceptedAt?: number | null;
  connectedAt?: number | null;
  ringTimeoutMs?: number;
}
