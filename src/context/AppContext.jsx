import React, { useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef } from 'react';
import { AppContext } from './useApp';
import { useToastState } from './useToastState';
import {
  collectPendingMessageBatches,
  createLocalMessage,
  createOptimisticThought,
  enrichThoughtsFromConversations,
  hasThoughtConversationDiff,
  mergeWorkspaceConversations,
  mergeWorkspaceThoughts,
  reconcileLocallyReadMessages,
  reconcileOptimisticMessage,
  reconcileOptimisticThought,
  resolveAllowedTab,
  syncJobsCatalog,
} from './workspaceHelpers';
import { getAuthToken } from '../utils/apiClient';
import {
  clearTabSession,
  debugSessionLog,
  evaluateBootSession,
  getTabSessionId,
} from '../utils/sessionSecurity';
import {
  checkApiHealth,
  getConsultants as apiGetConsultants,
  getMyThoughts as apiGetMyThoughts,
  getAllThoughts as apiGetAllThoughts,
  getThoughtById as apiGetThoughtById,
  saveThink as apiSaveThink,
  updateThink as apiUpdateThink,
  acceptThink as apiAcceptThink,
  createReply as apiCreateReply,
  getRepliesForThought as apiGetRepliesForThought,
  getConversations as apiGetConversations,
  sendMessage as apiSendMessage,
  deleteMessage as apiDeleteMessage,
  markMessagesAsRead as apiMarkMessagesRead,
  getNotifications as apiGetNotifications,
  markNotificationRead as apiMarkNotifRead,
  markAllNotificationsRead as apiMarkAllNotifsRead,
  subscribeNewsletter as apiSubscribeNewsletter,
  toggleSavedThoughtOnServer as apiToggleSaveThought,
  getJobsState as apiGetJobsState,
  toggleSavedJobOnServer as apiToggleSaveJob,
  applyJobOnServer as apiApplyJob,
} from '../utils/thinkStorage';
import {
  getCurrentUser as authGetCurrentUser,
  updateCurrentUserProfile as authUpdateProfile,
  registerUser as authRegisterUser,
  loginUser as authLoginUser,
  loginDemoConsultantAccount as authLoginDemoConsultant,
  resetUserPassword as authResetPassword,
  logoutUser as authLogoutUser,
  redirectByRole,
} from '../utils/thinkAuth';
import {
  normalizeConversation,
  normalizeMessage,
  normalizeNotification,
  normalizeThought,
} from '../utils/normalizers';
import { INITIAL_JOBS } from '../data/mockSeedData';
import { analyzeThought, generateAISolution } from '../utils/aiEngine';
import { inspectMessageForPrivacy } from '../utils/contactPrivacy';

const REFRESH_VISIBLE_TABS = new Set([
  'browse_thoughts',
  'my_thoughts',
  'my_consultations',
  'messages',
  'chat',
  'find_consultants',
  'saved_solutions',
]);

export function AppProvider({ children }) {
  const [activeUser, setActiveUserState] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [sessionSid, setSessionSid] = useState(() => getTabSessionId() || null);
  const [linkBlockedInfo, setLinkBlockedInfo] = useState(null);

  const [thinks, setThinksState] = useState([]);
  const [conversations, setConversationsState] = useState([]);
  const [notifications, setNotificationsState] = useState([]);
  const [consultants, setConsultants] = useState([]);

  const { toast, showToast, closeToast } = useToastState();
  const [activeCall, setActiveCallSnapshot] = useState(null);
  const [isSocketConnected, setIsSocketConnected] = useState(false);
  const callControllerRef = useRef({
    startCall: null,
    endCall: null,
    cleanupOnLogout: null,
  });

  const role = activeUser?.role || 'client';
  const [activeTab, setActiveTab] = useState('chat');
  const [activeChatThoughtId, setActiveChatThoughtId] = useState(null);
  const [selectedThoughtId, setSelectedThoughtId] = useState(null);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [isNewThoughtModalOpen, setIsNewThoughtModalOpen] = useState(false);
  const [privacyAlert, setPrivacyAlert] = useState(null);
  const [preferredConsultant, setPreferredConsultant] = useState(null);
  const [pendingLandingThought, setPendingLandingThoughtState] = useState(() => {
    try {
      return typeof sessionStorage !== 'undefined'
        ? sessionStorage.getItem('overthink_landing_draft') || ''
        : '';
    } catch {
      return '';
    }
  });
  const [workspaceTheme, setWorkspaceTheme] = useState(() => {
    try {
      return typeof localStorage !== 'undefined'
        ? localStorage.getItem('overthink_workspace_theme') || 'light'
        : 'light';
    } catch {
      return 'light';
    }
  });

  const setPendingLandingThought = useCallback((val) => {
    const next = typeof val === 'string' ? val : '';
    setPendingLandingThoughtState(next);
    try {
      if (typeof sessionStorage !== 'undefined') {
        if (next) sessionStorage.setItem('overthink_landing_draft', next);
        else sessionStorage.removeItem('overthink_landing_draft');
      }
    } catch {
      // Ignore storage restrictions
    }
  }, []);

  const toggleWorkspaceTheme = useCallback(() => {
    setWorkspaceTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem('overthink_workspace_theme', next);
        }
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const [savedJobIds, setSavedJobIds] = useState([]);
  const [appliedJobsById, setAppliedJobsById] = useState({});
  const [jobApplicantCounts, setJobApplicantCounts] = useState({});

  const activeUserRef = useRef(activeUser);
  const conversationsRef = useRef(conversations);
  const thinksRef = useRef(thinks);
  const consultantsRef = useRef(consultants);
  const sessionRef = useRef(0);
  const flushedPendingIdsRef = useRef(new Set());
  const markingReadConvIdsRef = useRef(new Set());
  const locallyReadMsgIdsRef = useRef(new Map());
  const convRefreshInFlightRef = useRef(false);

  useLayoutEffect(() => {
    activeUserRef.current = activeUser;
    conversationsRef.current = conversations;
    thinksRef.current = thinks;
    consultantsRef.current = consultants;
  }, [activeUser, conversations, thinks, consultants]);

  const getNormalizeOpts = useCallback(
    (user = activeUserRef.current, consList = consultantsRef.current) => {
      const consultantsById = new Map();
      (consList || []).forEach((c) => {
        if (c?.id) consultantsById.set(c.id, c);
      });
      return {
        savedIdsSet: new Set(user?.savedThoughts || []),
        consultantsById,
      };
    },
    []
  );

  const loadConsultants = useCallback(async () => {
    try {
      const list = await apiGetConsultants();
      setConsultants(list);
      return list;
    } catch (err) {
      console.warn('[AppContext] Failed to load consultants:', err.message);
      return consultantsRef.current;
    }
  }, []);

  const flushPendingMessages = useCallback(async (pendingToFlush, session) => {
    for (const batch of pendingToFlush) {
      for (const pendingMsg of batch.messages) {
        if (session !== sessionRef.current) return;
        try {
          const { message: savedMsg } = await apiSendMessage(
            batch.convId,
            pendingMsg.text,
            pendingMsg.attachments || [],
            {
              replyTo: pendingMsg.replyTo || null,
              forwardedFrom: pendingMsg.forwardedFrom || null,
            }
          );
          if (savedMsg) {
            const enrichedSaved = {
              ...savedMsg,
              replyTo: savedMsg.replyTo || pendingMsg.replyTo || null,
              forwardedFrom: savedMsg.forwardedFrom || pendingMsg.forwardedFrom || null,
            };
            setConversationsState((prev) =>
              reconcileOptimisticMessage(prev, batch.convId, pendingMsg.id, enrichedSaved)
            );
          }
        } catch (err) {
          console.warn('[AppContext] Failed to flush queued message:', err.message);
        }
      }
    }
  }, []);

  const applyFetchedConversations = useCallback(
    (fetchedConvs, fetchStartedAt, session, { syncThoughtsFromConvs = false } = {}) => {
      const userId = activeUserRef.current?.id;
      const reconciledConvs = reconcileLocallyReadMessages(
        fetchedConvs,
        locallyReadMsgIdsRef.current,
        fetchStartedAt,
        userId
      );

      const { pendingToFlush, flushedThoughtIds } = collectPendingMessageBatches(
        thinksRef.current,
        reconciledConvs,
        flushedPendingIdsRef.current
      );

      setConversationsState((prev) =>
        mergeWorkspaceConversations(prev, reconciledConvs, pendingToFlush)
      );

      if (
        syncThoughtsFromConvs &&
        (flushedThoughtIds.size > 0 ||
          hasThoughtConversationDiff(thinksRef.current, reconciledConvs))
      ) {
        setThinksState((prev) => {
          const enriched = enrichThoughtsFromConversations(prev, reconciledConvs);
          return flushedThoughtIds.size > 0
            ? mergeWorkspaceThoughts(prev, enriched, flushedThoughtIds)
            : enriched;
        });
      }

      if (pendingToFlush.length > 0) {
        flushPendingMessages(pendingToFlush, session);
      }

      return { reconciledConvs, flushedThoughtIds };
    },
    [flushPendingMessages]
  );

  const refreshConversations = useCallback(
    async (userObj = activeUserRef.current) => {
      if (!userObj || !getAuthToken() || convRefreshInFlightRef.current) return;
      const session = sessionRef.current;
      const fetchStartedAt = Date.now();
      convRefreshInFlightRef.current = true;

      try {
        const fetchedConvs = await apiGetConversations();
        if (session !== sessionRef.current) return;
        applyFetchedConversations(fetchedConvs, fetchStartedAt, session, {
          syncThoughtsFromConvs: true,
        });
      } catch (err) {
        console.warn('[AppContext] Silent conversation sync failed:', err.message);
      } finally {
        convRefreshInFlightRef.current = false;
      }
    },
    [applyFetchedConversations]
  );

  const loadWorkspaceData = useCallback(
    async (userObj = activeUserRef.current, { silent = false } = {}) => {
      if (!userObj || !getAuthToken()) return;
      const session = sessionRef.current;

      try {
        const isQueueViewer = userObj.role === 'consultant' || userObj.role === 'admin';
        const consList = await loadConsultants();
        if (session !== sessionRef.current) return;
        const normOpts = getNormalizeOpts(userObj, consList);
        const fetchStartedAt = Date.now();

        const [thoughtsRes, convsRes, notifsRes, jobsRes] = await Promise.allSettled([
          isQueueViewer
            ? apiGetAllThoughts({ limit: 100 }, normOpts)
            : apiGetMyThoughts({ limit: 100 }, normOpts),
          apiGetConversations(),
          apiGetNotifications(),
          apiGetJobsState(),
        ]);
        if (session !== sessionRef.current) return;

        let activeConvs = conversationsRef.current;
        let flushedThoughtIds = new Set();

        if (convsRes.status === 'fulfilled') {
          const applied = applyFetchedConversations(
            convsRes.value,
            fetchStartedAt,
            session
          );
          activeConvs = applied.reconciledConvs;
          flushedThoughtIds = applied.flushedThoughtIds;
        }

        if (thoughtsRes.status === 'fulfilled') {
          const enriched = enrichThoughtsFromConversations(
            thoughtsRes.value.thoughts || [],
            activeConvs
          );
          setThinksState((prev) =>
            mergeWorkspaceThoughts(prev, enriched, flushedThoughtIds)
          );
        }

        if (notifsRes.status === 'fulfilled') {
          setNotificationsState(notifsRes.value);
        }

        if (jobsRes.status === 'fulfilled' && jobsRes.value) {
          setSavedJobIds(jobsRes.value.savedJobIds || []);
          setJobApplicantCounts(jobsRes.value.applicantCounts || {});
          const appMap = {};
          (jobsRes.value.applications || []).forEach((app) => {
            if (app?.jobId) appMap[app.jobId] = app;
          });
          setAppliedJobsById(appMap);
        }
      } catch (err) {
        if (!silent && session === sessionRef.current) {
          showToast('Sync Warning', err.message || 'Could not load latest workspace data.', 'error');
        }
      }
    },
    [applyFetchedConversations, getNormalizeOpts, loadConsultants, showToast]
  );

  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      checkApiHealth().catch(() => {});
      loadConsultants();

      try {
        const bootResult = await evaluateBootSession();
        if (cancelled) return;

        if (bootResult.status === 'blocked') {
          setActiveUserState(null);
          setIsAuthenticated(false);
          setSessionSid(null);
          setLinkBlockedInfo({
            code: bootResult.code,
            message: bootResult.message,
            sid: bootResult.sid || null,
            timestamp: new Date().toISOString(),
          });
          return;
        }

        if (bootResult.status === 'logged_out' || bootResult.status !== 'active') {
          setActiveUserState(null);
          setIsAuthenticated(false);
          setSessionSid(null);
          setLinkBlockedInfo(null);
          if (bootResult.status === 'logged_out' && bootResult.notice) {
            showToast('Session Ended', bootResult.notice, 'warning');
          }
          return;
        }

        const { user, authError } = await authGetCurrentUser();
        if (cancelled) return;

        if (user) {
          const allowedTab = resolveAllowedTab(user.role, bootResult.tab);
          setSessionSid(bootResult.sid || getTabSessionId() || null);
          setLinkBlockedInfo(null);
          setActiveUserState(user);
          setSavedJobIds(user.savedJobIds || []);
          setIsAuthenticated(true);
          setActiveTab(allowedTab);
          await loadWorkspaceData(user);
        } else {
          clearTabSession({ rotateSecret: true });
          setActiveUserState(null);
          setIsAuthenticated(false);
          setSessionSid(null);
          setLinkBlockedInfo({
            code: authError?.code || 'SESSION_EXPIRED',
            message:
              authError?.message ||
              'Your session is no longer active or was invalidated. Please sign in again.',
            sid: bootResult.sid || null,
            timestamp: new Date().toISOString(),
          });
        }
      } catch (err) {
        console.warn('[AppContext] Session restore failed:', err.message);
        if (!cancelled) {
          showToast('Connection Problem', 'Could not restore your session. Please refresh.', 'error');
        }
      } finally {
        if (!cancelled) setIsAuthLoading(false);
      }
    }

    bootstrap();

    return () => {
      cancelled = true;
    };
  }, [loadConsultants, loadWorkspaceData, showToast]);

  const logoutUser = useCallback(
    (reason = 'manual_logout', options = {}) => {
      sessionRef.current += 1;
      flushedPendingIdsRef.current.clear();
      markingReadConvIdsRef.current.clear();
      locallyReadMsgIdsRef.current.clear();
      convRefreshInFlightRef.current = false;
      callControllerRef.current.cleanupOnLogout?.(reason);
      thinksRef.current = [];
      conversationsRef.current = [];
      authLogoutUser(reason, options);
      setIsAuthenticated(false);
      setIsSocketConnected(false);
      setActiveCallSnapshot(null);
      setSessionSid(null);
      setActiveUserState(null);
      setThinksState([]);
      setConversationsState([]);
      setNotificationsState([]);
      setSavedJobIds([]);
      setAppliedJobsById({});
      setJobApplicantCounts({});
      setActiveChatThoughtId(null);
      setActiveConversationId(null);
      setSelectedThoughtId(null);
      setIsNewThoughtModalOpen(false);
      setPrivacyAlert(null);
      setActiveTab('chat');
      closeToast();
    },
    [closeToast]
  );

  const clearLinkBlockedInfo = useCallback(() => setLinkBlockedInfo(null), []);

  useEffect(() => {
    const handleUnauthorized = (event) => {
      const code = event?.detail?.code || 'SESSION_EXPIRED';
      const msg = event?.detail?.message || 'Please sign in again to continue.';
      debugSessionLog('UNAUTHORIZED_EVENT_LOGOUT', { code }, 'warn');
      logoutUser('unauthorized_401', { useKeepalive: true });
      if (['TAB_MISMATCH', 'MISSING_TAB_SECRET', 'SESSION_ID_MISMATCH'].includes(code)) {
        setLinkBlockedInfo({
          code,
          message: msg,
          sid: null,
          timestamp: new Date().toISOString(),
        });
      } else if (typeof window !== 'undefined') {
        window.history.replaceState({ view: 'auth', authMode: 'login' }, '', '/login');
      }
      showToast('Session Expired', msg, 'warning');
    };
    window.addEventListener('overthink_unauthorized', handleUnauthorized);
    return () => window.removeEventListener('overthink_unauthorized', handleUnauthorized);
  }, [logoutUser, showToast]);

  useEffect(() => {
    if (!isAuthenticated || !activeUser?.id) return undefined;

    const refreshIfVisible = () => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      loadWorkspaceData(activeUserRef.current, { silent: true });
    };

    const intervalId = setInterval(refreshIfVisible, 15000);
    window.addEventListener('focus', refreshIfVisible);
    document.addEventListener('visibilitychange', refreshIfVisible);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', refreshIfVisible);
      document.removeEventListener('visibilitychange', refreshIfVisible);
    };
  }, [isAuthenticated, activeUser?.id, loadWorkspaceData]);

  useEffect(() => {
    if (!isAuthenticated || !activeUser?.id || isSocketConnected) return undefined;
    if (activeTab !== 'messages' && activeTab !== 'chat') return undefined;

    const syncActiveChat = () => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      refreshConversations(activeUserRef.current);
    };

    const intervalId = setInterval(syncActiveChat, 3000);
    return () => clearInterval(intervalId);
  }, [isAuthenticated, activeUser?.id, activeTab, isSocketConnected, refreshConversations]);

  useEffect(() => {
    if (!isAuthenticated || !activeUser?.id || !REFRESH_VISIBLE_TABS.has(activeTab)) {
      return undefined;
    }
    const timer = setTimeout(() => {
      loadWorkspaceData(activeUserRef.current, { silent: true });
    }, 0);
    return () => clearTimeout(timer);
  }, [activeTab, isAuthenticated, activeUser?.id, loadWorkspaceData]);

  const applyAuthenticatedSession = useCallback(
    async (user, toastTitle, toastMessage, sid = null) => {
      const resolvedSid = sid || getTabSessionId() || null;
      setSessionSid(resolvedSid);
      setLinkBlockedInfo(null);
      setActiveUserState(user);
      setSavedJobIds(user?.savedJobIds || []);
      setIsAuthenticated(true);
      setActiveTab(redirectByRole(user?.role));
      await loadWorkspaceData(user);
      if (toastTitle) {
        showToast(toastTitle, toastMessage, 'success');
      }
    },
    [loadWorkspaceData, showToast]
  );

  const loginUser = useCallback(
    async (identifier, password, options = {}) => {
      try {
        const res = await authLoginUser(identifier, password, options);
        if (res.success && res.user) {
          await applyAuthenticatedSession(
            res.user,
            'Welcome Back',
            `Signed in successfully as ${res.user.name}.`,
            res.session?.sid
          );
        }
        return res;
      } catch (err) {
        const message = err.message || 'Could not sign in.';
        return { success: false, error: message, message };
      }
    },
    [applyAuthenticatedSession]
  );

  const register = useCallback(
    async (userData) => {
      try {
        const res = await authRegisterUser(userData);
        if (res.success && res.user) {
          await applyAuthenticatedSession(
            res.user,
            'Account Created!',
            `Welcome to OverThink, ${res.user.name}!`,
            res.session?.sid
          );
        }
        return res;
      } catch (err) {
        const message = err.message || 'Could not create account.';
        return { success: false, error: message, message };
      }
    },
    [applyAuthenticatedSession]
  );

  const resetPassword = useCallback((payload) => authResetPassword(payload), []);

  const loginDemoConsultant = useCallback(async () => {
    try {
      const res = await authLoginDemoConsultant();
      if (res.success && res.user) {
        await applyAuthenticatedSession(
          res.user,
          'Demo Consultant Ready',
          'Signed in directly to Consultant Workspace (exam skipped for demo).',
          res.session?.sid
        );
      }
      return res;
    } catch (err) {
      const message = err.message || 'Could not sign in as Demo Consultant.';
      return { success: false, error: message, message };
    }
  }, [applyAuthenticatedSession]);

  const fetchThoughtDetails = useCallback(
    async (thoughtId) => {
      if (!thoughtId || String(thoughtId).startsWith('temp_')) return null;
      try {
        const normOpts = getNormalizeOpts();
        const [thoughtRes, repliesRes] = await Promise.allSettled([
          apiGetThoughtById(thoughtId, normOpts),
          apiGetRepliesForThought(thoughtId),
        ]);

        if (thoughtRes.status !== 'fulfilled' || !thoughtRes.value) {
          return null;
        }

        const fetchedThought = thoughtRes.value;
        const replies =
          repliesRes.status === 'fulfilled' && repliesRes.value?.length > 0
            ? repliesRes.value
            : fetchedThought.replies || [];

        const mergedThought = normalizeThought({ ...fetchedThought, replies }, normOpts);

        setThinksState((prev) => {
          const exists = prev.some((t) => t.id === mergedThought.id);
          if (!exists) return [mergedThought, ...prev];
          return prev.map((t) =>
            t.id === mergedThought.id ? { ...t, ...mergedThought } : t
          );
        });

        return mergedThought;
      } catch (err) {
        console.warn('[AppContext] fetchThoughtDetails failed:', err.message);
        return null;
      }
    },
    [getNormalizeOpts]
  );

  const submitThink = useCallback(
    async ({
      title,
      description = '',
      category = null,
      attachments = [],
      urgency = 'Standard',
      solverType = 'human',
    }) => {
      if (!title || !title.trim()) {
        showToast('Validation Error', 'Please enter a title for your OverThink.', 'error');
        return null;
      }

      const user = activeUserRef.current;
      const trimmedTitle = title.trim();
      const trimmedDescription = (description || title).trim();
      const aiAnalysis = analyzeThought(trimmedTitle, trimmedDescription, attachments);
      const assignedCategory = category || aiAnalysis.category || 'General Consultation';
      const tags = aiAnalysis.tags || [assignedCategory];
      const tempId = `temp_think_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

      const optimisticThink = createOptimisticThought({
        tempId,
        user,
        title: trimmedTitle,
        description: trimmedDescription,
        category: assignedCategory,
        urgency,
        solverType,
        tags,
        attachments,
      });

      thinksRef.current = [optimisticThink, ...(thinksRef.current || [])];
      setThinksState((prev) => [optimisticThink, ...prev]);
      setActiveChatThoughtId(tempId);

      try {
        const normOpts = getNormalizeOpts();
        const newThink = await apiSaveThink(
          {
            name: user?.name,
            email: user?.email,
            title: trimmedTitle,
            description: trimmedDescription,
            category: assignedCategory,
            urgency,
            solverType,
            tags,
            attachments,
          },
          normOpts
        );

        const normalizedWithUser = {
          ...newThink,
          clientKey: tempId,
          clientId: newThink.clientId || user?.id,
          clientName: newThink.clientName || user?.name,
          clientAvatar: newThink.clientAvatar || user?.profileImage || user?.avatar,
        };

        thinksRef.current = reconcileOptimisticThought(thinksRef.current, tempId, normalizedWithUser);
        setThinksState((prev) => reconcileOptimisticThought(prev, tempId, normalizedWithUser));
        setActiveChatThoughtId((prev) => (prev === tempId ? normalizedWithUser.id : prev));
        setSelectedThoughtId((prev) => (prev === tempId ? normalizedWithUser.id : prev));

        showToast(
          'OverThink Submitted!',
          `"${normalizedWithUser.title.slice(0, 40)}..." is now live for consultants to review.`,
          'success'
        );

        return normalizedWithUser;
      } catch (err) {
        thinksRef.current = (thinksRef.current || []).filter((t) => t.id !== tempId);
        setThinksState((prev) => prev.filter((t) => t.id !== tempId));
        setActiveChatThoughtId((prev) => (prev === tempId ? null : prev));
        setSelectedThoughtId((prev) => (prev === tempId ? null : prev));
        showToast('Submission Failed', err.message || 'Could not submit OverThink.', 'error');
        return null;
      }
    },
    [getNormalizeOpts, showToast]
  );

  const acceptThink = useCallback(
    async (thinkId) => {
      try {
        const user = activeUserRef.current;
        const normOpts = getNormalizeOpts();
        const { think, conversation, alreadyAccepted } = await apiAcceptThink(thinkId, normOpts);

        if (think) {
          const enrichedThink = {
            ...think,
            assignedConsultantId: think.assignedConsultantId || user?.id,
            consultantId: think.consultantId || user?.id,
            assignedConsultantName:
              think.assignedConsultantName || conversation?.consultantName || user?.name,
            assignedConsultantAvatar:
              think.assignedConsultantAvatar ||
              conversation?.consultantAvatar ||
              user?.avatar ||
              user?.profileImage,
          };

          setThinksState((prev) => {
            const exists = prev.some((t) => t.id === enrichedThink.id);
            if (!exists) return [enrichedThink, ...prev];
            return prev.map((t) =>
              t.id === enrichedThink.id ? { ...t, ...enrichedThink } : t
            );
          });
        }

        if (conversation) {
          setConversationsState((prev) => {
            const exists = prev.some((c) => c.id === conversation.id);
            if (!exists) return [conversation, ...prev];
            return prev.map((c) => (c.id === conversation.id ? conversation : c));
          });
          setActiveConversationId(conversation.id);
          setSelectedThoughtId(think?.id || thinkId);
          setActiveChatThoughtId(think?.id || thinkId);
          setActiveTab('messages');
        }

        showToast(
          alreadyAccepted ? 'Already Accepted' : 'OverThink Accepted!',
          alreadyAccepted
            ? 'You have already accepted this OverThink. Opening conversation...'
            : `Assigned to ${user?.name || 'Consultant'}. Shared conversation created.`,
          alreadyAccepted ? 'info' : 'success'
        );

        loadWorkspaceData(user, { silent: true });
        return { think, conversation };
      } catch (err) {
        showToast('Acceptance Failed', err.message || 'Could not accept OverThink.', 'error');
        return null;
      }
    },
    [getNormalizeOpts, loadWorkspaceData, showToast]
  );

  const updateThinkStatus = useCallback(
    async (thinkId, newStatus, extra = {}) => {
      try {
        const normOpts = getNormalizeOpts();
        const updated = await apiUpdateThink(thinkId, { status: newStatus, ...extra }, normOpts);

        setThinksState((prev) =>
          prev.map((t) => {
            if (t.id !== thinkId) return t;
            return {
              ...t,
              ...updated,
              assignedConsultantName: updated.assignedConsultantName || t.assignedConsultantName,
              assignedConsultantAvatar: updated.assignedConsultantAvatar || t.assignedConsultantAvatar,
              replies: updated.replies?.length ? updated.replies : t.replies,
              solutions: updated.solutions?.length ? updated.solutions : t.solutions,
            };
          })
        );

        setConversationsState((prev) =>
          prev.map((c) => (c.thinkId === thinkId ? { ...c, status: newStatus } : c))
        );

        const formattedStatus = String(newStatus).replace('_', ' ').toUpperCase();
        showToast('Status Updated', `OverThink status changed to ${formattedStatus}`, 'success');
        return updated;
      } catch (err) {
        showToast('Status Update Failed', err.message || 'Could not update status.', 'error');
        return null;
      }
    },
    [getNormalizeOpts, showToast]
  );

  const submitReply = useCallback(
    async (thoughtId, { message, responderType = 'consultant', actionChecklist = [] }) => {
      try {
        const { reply, thought, emailNotification } = await apiCreateReply({
          thoughtId,
          message,
          responderType,
          actionChecklist,
        });

        setThinksState((prev) =>
          prev.map((t) => {
            if (t.id !== thoughtId) return t;
            const nextReplies = [...(t.replies || []), reply].filter(Boolean);
            return normalizeThought(
              {
                ...t,
                ...(thought || {}),
                replies: nextReplies,
                assignedConsultantName: thought?.assignedConsultantName || t.assignedConsultantName,
                assignedConsultantAvatar:
                  thought?.assignedConsultantAvatar || t.assignedConsultantAvatar,
              },
              getNormalizeOpts()
            );
          })
        );

        setConversationsState((prev) =>
          prev.map((c) => (c.thinkId === thoughtId ? { ...c, status: 'answered' } : c))
        );

        const emailHint = emailNotification?.sent ? ' Client notified via email.' : '';
        showToast(
          'Solution Reply Delivered!',
          `Your reply has been published and marked as Answered.${emailHint}`,
          'success'
        );

        loadWorkspaceData(activeUserRef.current, { silent: true });
        return { reply, thought, emailNotification };
      } catch (err) {
        showToast('Reply Failed', err.message || 'Could not submit reply.', 'error');
        return null;
      }
    },
    [getNormalizeOpts, loadWorkspaceData, showToast]
  );

  const triggerAIFallback = useCallback(
    async (thoughtId) => {
      const target = (thinksRef.current || []).find((t) => t.id === thoughtId);
      if (!target) return null;

      const aiSol = generateAISolution(target);
      const aiSummary = aiSol.executiveSummary || 'Automated diagnostic analysis complete.';
      const aiPlan = (aiSol.actionPlan || []).map((step) =>
        typeof step === 'string'
          ? step
          : `${step.title}${step.details ? `: ${step.details}` : ''}`
      );

      const updated = await updateThinkStatus(thoughtId, 'ai_fallback', {
        aiResponse: aiSummary,
        aiDiagnosticPlan: aiPlan,
      });

      if (updated) {
        showToast(
          'AI Triage Triggered',
          `Generated automated diagnostic response for #${thoughtId}`,
          'info'
        );
      }
      return updated;
    },
    [showToast, updateThinkStatus]
  );

  const sendChatMessage = useCallback(
    async (targetId, text, attachments = [], options = {}) => {
      const rawText = (text || '').trim();
      if (!rawText && (!attachments || attachments.length === 0)) return null;

      const replyTo = options?.replyTo || null;
      const forwardedFrom = options?.forwardedFrom || null;

      let finalText = rawText;
      if (rawText) {
        const privacy = inspectMessageForPrivacy(rawText);
        if (privacy.isViolation) {
          finalText = privacy.cleanText;
          setPrivacyAlert({
            message: privacy.warningMessage,
            violations: privacy.violations,
          });
        }
      }

      const user = activeUserRef.current;
      const textToSend =
        finalText ||
        (attachments?.length > 0
          ? `Shared attachment: ${attachments.map((a) => a.name).join(', ')}`
          : '');

      const conv = (conversationsRef.current || []).find(
        (c) => c.id === targetId || c.thinkId === targetId
      );

      if (!conv) {
        const pendingThink = (thinksRef.current || []).find((t) => t.id === targetId);
        if (!pendingThink) {
          showToast(
            'Awaiting Consultant Acceptance',
            'Direct 1-on-1 chat opens automatically as soon as a consultant accepts your OverThink.',
            'info'
          );
          return null;
        }

        const pendingId = `temp_pending_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const pendingMsg = createLocalMessage({
          id: pendingId,
          user,
          text: textToSend,
          attachments,
          thoughtId: pendingThink.id,
          isPendingAcceptance: true,
          replyTo,
          forwardedFrom,
        });

        const appendPending = (list) =>
          (list || []).map((t) =>
            t.id === pendingThink.id
              ? { ...t, pendingMessages: [...(t.pendingMessages || []), pendingMsg] }
              : t
          );

        thinksRef.current = appendPending(thinksRef.current);
        setThinksState(appendPending);
        return pendingMsg;
      }

      const tempId = `temp_msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const optimisticMsg = createLocalMessage({
        id: tempId,
        user,
        text: textToSend,
        attachments,
        conversationId: conv.id,
        isOptimistic: true,
        replyTo,
        forwardedFrom,
      });

      const appendOptimistic = (list) =>
        (list || []).map((c) =>
          c.id === conv.id
            ? {
                ...c,
                messages: [...(c.messages || []), optimisticMsg],
                updatedAt: optimisticMsg.createdAt,
              }
            : c
        );

      conversationsRef.current = appendOptimistic(conversationsRef.current);
      setConversationsState(appendOptimistic);

      try {
        const { message, conversation } = await apiSendMessage(
          conv.id,
          textToSend,
          attachments,
          { replyTo, forwardedFrom }
        );

        const enrichedMessage = message
          ? {
              ...message,
              replyTo: message.replyTo || replyTo || null,
              forwardedFrom: message.forwardedFrom || forwardedFrom || null,
            }
          : null;

        conversationsRef.current = reconcileOptimisticMessage(
          conversationsRef.current,
          conv.id,
          tempId,
          enrichedMessage,
          conversation
        );
        setConversationsState((prev) =>
          reconcileOptimisticMessage(prev, conv.id, tempId, enrichedMessage, conversation)
        );

        return enrichedMessage || optimisticMsg;
      } catch (err) {
        const removeOptimistic = (list) =>
          (list || []).map((c) =>
            c.id === conv.id
              ? { ...c, messages: (c.messages || []).filter((m) => m.id !== tempId) }
              : c
          );
        conversationsRef.current = removeOptimistic(conversationsRef.current);
        setConversationsState(removeOptimistic);
        showToast('Message Failed', err.message || 'Could not send message.', 'error');
        return null;
      }
    },
    [showToast]
  );

  const sendMessage = useCallback(
    (targetId, text, attachments = [], options = {}) =>
      sendChatMessage(targetId, text, attachments, options),
    [sendChatMessage]
  );

  const deleteMessage = useCallback(
    async (messageId, optionalConvId = null) => {
      const hasPending = (thinksRef.current || []).some((t) =>
        (t.pendingMessages || []).some((m) => m.id === messageId)
      );
      if (hasPending) {
        const removePending = (list) =>
          (list || []).map((t) =>
            (t.pendingMessages || []).some((m) => m.id === messageId)
              ? { ...t, pendingMessages: t.pendingMessages.filter((m) => m.id !== messageId) }
              : t
          );
        thinksRef.current = removePending(thinksRef.current);
        setThinksState(removePending);
        showToast('Message Deleted', 'Message removed.', 'info');
        return;
      }

      const targetConv = optionalConvId
        ? (conversationsRef.current || []).find((c) => c.id === optionalConvId)
        : (conversationsRef.current || []).find((c) =>
            (c.messages || []).some((m) => m.id === messageId)
          );

      if (!targetConv) return;

      if (String(messageId).startsWith('temp_')) {
        setConversationsState((prev) =>
          prev.map((c) =>
            c.id === targetConv.id
              ? { ...c, messages: (c.messages || []).filter((m) => m.id !== messageId) }
              : c
          )
        );
        return;
      }

      try {
        await apiDeleteMessage(targetConv.id, messageId);
        setConversationsState((prev) =>
          prev.map((c) =>
            c.id === targetConv.id
              ? { ...c, messages: (c.messages || []).filter((m) => m.id !== messageId) }
              : c
          )
        );
        showToast('Message Deleted', 'Message removed from consultation.', 'info');
      } catch (err) {
        showToast('Delete Failed', err.message || 'Could not delete message.', 'error');
      }
    },
    [showToast]
  );

  const clearChat = useCallback(
    async (targetId) => {
      const user = activeUserRef.current;
      const conv = (conversationsRef.current || []).find(
        (c) => c.id === targetId || c.thinkId === targetId
      );
      if (!conv) {
        const pendingThink = (thinksRef.current || []).find((t) => t.id === targetId);
        if (pendingThink?.pendingMessages?.length) {
          const clearPending = (list) =>
            (list || []).map((t) => (t.id === targetId ? { ...t, pendingMessages: [] } : t));
          thinksRef.current = clearPending(thinksRef.current);
          setThinksState(clearPending);
          showToast('Chat Cleared', 'Your queued messages were cleared.', 'info');
        }
        return;
      }

      const deletable = (conv.messages || []).filter(
        (m) =>
          !m.isProblemPost &&
          !String(m.id).startsWith('temp_') &&
          (m.senderId === user?.id || user?.role === 'admin')
      );

      if (deletable.length === 0) {
        showToast(
          'Nothing to Clear',
          'Only your own chat messages can be removed from a consultation.',
          'info'
        );
        return;
      }

      const results = await Promise.allSettled(
        deletable.map((m) => apiDeleteMessage(conv.id, m.id))
      );
      const deletedSet = new Set(
        deletable.filter((_, i) => results[i].status === 'fulfilled').map((m) => m.id)
      );
      setConversationsState((prev) =>
        prev.map((c) =>
          c.id === conv.id
            ? { ...c, messages: (c.messages || []).filter((m) => !deletedSet.has(m.id)) }
            : c
        )
      );

      showToast(
        deletedSet.size === deletable.length ? 'Chat Cleared' : 'Clear Incomplete',
        deletedSet.size === deletable.length
          ? 'Your messages were cleared from the consultation.'
          : 'Some messages could not be deleted.',
        deletedSet.size === deletable.length ? 'info' : 'error'
      );
    },
    [showToast]
  );

  const activeUserId = activeUser?.id;

  const markConversationRead = useCallback(
    async (conversationId) => {
      if (!conversationId || !activeUserId) return;
      if (markingReadConvIdsRef.current.has(conversationId)) return;

      const conv = (conversationsRef.current || []).find((c) => c.id === conversationId);
      if (!conv) return;

      const unreadIncomingIds = new Set(
        (conv.messages || [])
          .filter(
            (m) =>
              m.id &&
              !String(m.id).startsWith('temp_') &&
              m.senderId &&
              String(m.senderId) !== String(activeUserId) &&
              !m.isRead
          )
          .map((m) => m.id)
      );
      if (unreadIncomingIds.size === 0) return;

      markingReadConvIdsRef.current.add(conversationId);
      try {
        await apiMarkMessagesRead(conversationId);
        const markedAt = Date.now();
        unreadIncomingIds.forEach((id) => locallyReadMsgIdsRef.current.set(id, markedAt));
        setConversationsState((prev) =>
          prev.map((c) =>
            c.id === conversationId
              ? {
                  ...c,
                  messages: (c.messages || []).map((m) =>
                    unreadIncomingIds.has(m.id) ? { ...m, isRead: true } : m
                  ),
                }
              : c
          )
        );
      } catch (err) {
        console.warn('[AppContext] markConversationRead failed:', err.message);
      } finally {
        markingReadConvIdsRef.current.delete(conversationId);
      }
    },
    [activeUserId]
  );

  const markNotificationRead = useCallback(async (notifId) => {
    if (!notifId) return;
    setNotificationsState((prev) =>
      prev.map((n) => (n.id === notifId ? { ...n, isRead: true } : n))
    );
    try {
      await apiMarkNotifRead(notifId);
    } catch (err) {
      console.warn('[AppContext] markNotificationRead failed:', err.message);
    }
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    setNotificationsState((prev) => prev.map((n) => ({ ...n, isRead: true })));
    try {
      await apiMarkAllNotifsRead();
    } catch (err) {
      console.warn('[AppContext] markAllNotificationsRead failed:', err.message);
    }
  }, []);

  const updateUserProfile = useCallback(
    async (_userId, updates) => {
      try {
        const updatedUser = await authUpdateProfile(updates);
        setActiveUserState(updatedUser);
        setConsultants((prev) =>
          prev.map((c) => (c.id === updatedUser.id ? { ...c, ...updatedUser } : c))
        );
        if (updatedUser.role === 'consultant') {
          loadConsultants();
        }
        if (
          updates.name !== undefined ||
          updates.avatar !== undefined ||
          updates.profileImage !== undefined
        ) {
          loadWorkspaceData(updatedUser, { silent: true });
        }
        showToast('Profile Saved', 'Profile details have been permanently saved.', 'success');
        return updatedUser;
      } catch (err) {
        showToast('Update Failed', err.message || 'Could not update profile.', 'error');
        return null;
      }
    },
    [loadConsultants, loadWorkspaceData, showToast]
  );

  const updateConsultantProfile = useCallback(
    (updates) => updateUserProfile(activeUserRef.current?.id, updates),
    [updateUserProfile]
  );

  const toggleSaveThought = useCallback(
    async (thoughtId) => {
      if (!thoughtId || String(thoughtId).startsWith('temp_')) return;
      try {
        const { isSaved, savedThoughts } = await apiToggleSaveThought(thoughtId);
        setActiveUserState((prev) => (prev ? { ...prev, savedThoughts } : prev));
        setThinksState((prev) =>
          prev.map((t) => (t.id === thoughtId ? { ...t, isSaved } : t))
        );
      } catch (err) {
        showToast('Bookmark Failed', err.message || 'Could not update saved thought.', 'error');
      }
    },
    [showToast]
  );

  const toggleSaveJob = useCallback(
    async (jobId) => {
      try {
        const { isSaved, savedJobIds: nextSaved } = await apiToggleSaveJob(jobId);
        setSavedJobIds(nextSaved);
        setActiveUserState((prev) => (prev ? { ...prev, savedJobIds: nextSaved } : prev));
        showToast(
          isSaved ? 'Job Saved' : 'Job Unsaved',
          'Job listing updated permanently in your account.',
          'info'
        );
      } catch (err) {
        showToast('Save Failed', err.message || 'Could not update saved job.', 'error');
      }
    },
    [showToast]
  );

  const applyJob = useCallback(
    async (jobId, applicationDetails = null) => {
      const targetJob = INITIAL_JOBS.find((j) => j.id === jobId);
      try {
        const { application, applicantsCount } = await apiApplyJob(jobId, {
          ...(applicationDetails || {}),
          jobTitle: targetJob?.title || '',
          company: targetJob?.company || '',
        });

        if (application) {
          setAppliedJobsById((prev) => ({ ...prev, [jobId]: application }));
        }
        if (typeof applicantsCount === 'number') {
          setJobApplicantCounts((prev) => ({ ...prev, [jobId]: applicantsCount }));
        }
        showToast(
          'Application Submitted',
          'Your application has been permanently saved in the database.',
          'success'
        );
        return application;
      } catch (err) {
        showToast('Application Failed', err.message || 'Could not submit application.', 'error');
        return null;
      }
    },
    [showToast]
  );

  const openChatWithThought = useCallback((thoughtId, conversationId = null) => {
    const conv =
      (conversationId &&
        (conversationsRef.current || []).find((c) => c.id === conversationId)) ||
      (thoughtId &&
        (conversationsRef.current || []).find((c) => c.thinkId === thoughtId)) ||
      null;

    setActiveChatThoughtId(thoughtId || conv?.thinkId || null);

    if (conv) {
      setSelectedThoughtId(null);
      setActiveConversationId(conv.id);
      setActiveTab('messages');
      return;
    }

    setActiveConversationId(null);
    const currentRole = activeUserRef.current?.role;
    if (currentRole === 'consultant' || currentRole === 'admin') {
      setSelectedThoughtId(thoughtId);
      setActiveTab('browse_thoughts');
    } else {
      setSelectedThoughtId(null);
      setActiveTab('chat');
    }
  }, []);

  const startNewChat = useCallback(() => {
    setActiveChatThoughtId(null);
    setSelectedThoughtId(null);
    setActiveConversationId(null);
    setActiveTab('chat');
    setIsNewThoughtModalOpen(false);
  }, []);

  const subscribeNewsletter = useCallback(
    (email, source = 'landing_footer') => apiSubscribeNewsletter(email, source),
    []
  );

  const handleSocketMessageNew = useCallback(
    (payload) => {
      if (!payload) return;
      const rawConv = payload.conversation || null;
      const convId =
        payload.conversationId ||
        rawConv?._id ||
        rawConv?.id ||
        payload.message?.conversationId ||
        null;
      const normalizedConv = rawConv ? normalizeConversation(rawConv) : null;
      const normalizedMsg = payload.message
        ? normalizeMessage(payload.message, convId || normalizedConv?.id)
        : null;
      const targetConvId = normalizedConv?.id || (convId != null ? String(convId) : null);
      if (!targetConvId) return;

      const currentUserId = activeUserRef.current?.id;

      setConversationsState((prev) => {
        const list = prev || [];
        const existingIndex = list.findIndex((c) => String(c.id) === String(targetConvId));

        if (existingIndex === -1) {
          const baseConv =
            normalizedConv || {
              id: targetConvId,
              messages: normalizedMsg ? [normalizedMsg] : [],
              updatedAt: normalizedMsg?.createdAt || new Date().toISOString(),
            };
          if (
            normalizedConv &&
            normalizedMsg &&
            !(normalizedConv.messages || []).some((m) => String(m.id) === String(normalizedMsg.id))
          ) {
            baseConv.messages = [...(normalizedConv.messages || []), normalizedMsg];
          }
          const nextList = [baseConv, ...list];
          conversationsRef.current = nextList;
          return nextList;
        }

        const nextList = list.map((c, idx) => {
          if (idx !== existingIndex) return c;
          const baseMsgs = c.messages || [];
          let nextMsgs = baseMsgs;

          if (normalizedMsg) {
            const alreadyIdx = baseMsgs.findIndex(
              (m) => m.id && normalizedMsg.id && String(m.id) === String(normalizedMsg.id)
            );
            if (alreadyIdx !== -1) {
              nextMsgs = baseMsgs.map((m, mIdx) =>
                mIdx === alreadyIdx ? { ...m, ...normalizedMsg, clientKey: m.clientKey || m.id } : m
              );
            } else {
              const isFromMe =
                currentUserId &&
                normalizedMsg.senderId &&
                String(normalizedMsg.senderId) === String(currentUserId);
              const optMatch = isFromMe
                ? baseMsgs.find(
                    (m) =>
                      m.isOptimistic &&
                      String(m.text || '').trim() === String(normalizedMsg.text || '').trim() &&
                      (m.attachments?.length || 0) === (normalizedMsg.attachments?.length || 0)
                  )
                : null;

              if (optMatch) {
                nextMsgs = baseMsgs.map((m) =>
                  m.id === optMatch.id
                    ? { ...normalizedMsg, clientKey: optMatch.clientKey || optMatch.id }
                    : m
                );
              } else {
                nextMsgs = [...baseMsgs, normalizedMsg];
              }
            }
          } else if (normalizedConv?.messages?.length) {
            const optMsgs = baseMsgs.filter((m) => m.isOptimistic);
            const srvIds = new Set(normalizedConv.messages.map((m) => m.id));
            nextMsgs = [
              ...normalizedConv.messages,
              ...optMsgs.filter((m) => !srvIds.has(m.id)),
            ];
          }

          return {
            ...c,
            ...(normalizedConv ? { ...normalizedConv, messages: nextMsgs } : { messages: nextMsgs }),
            updatedAt:
              normalizedMsg?.createdAt ||
              normalizedConv?.updatedAt ||
              c.updatedAt,
          };
        });

        conversationsRef.current = nextList;
        return nextList;
      });
    },
    []
  );

  const handleSocketMessageDeleted = useCallback((payload) => {
    const convId = payload?.conversationId;
    const messageId = payload?.messageId;
    if (!convId || !messageId) return;

    setConversationsState((prev) => {
      const next = (prev || []).map((c) =>
        String(c.id) === String(convId)
          ? {
              ...c,
              messages: (c.messages || []).filter((m) => String(m.id) !== String(messageId)),
            }
          : c
      );
      conversationsRef.current = next;
      return next;
    });
  }, []);

  const handleSocketConversationRead = useCallback((payload) => {
    const convId = payload?.conversationId;
    const readBy = payload?.readBy;
    if (!convId) return;

    const markedAt = Date.now();
    setConversationsState((prev) => {
      const next = (prev || []).map((c) => {
        if (String(c.id) !== String(convId)) return c;
        let changed = false;
        const nextMessages = (c.messages || []).map((m) => {
          if (m.isRead) return m;
          const shouldMark = readBy
            ? !m.senderId || String(m.senderId) !== String(readBy)
            : true;
          if (!shouldMark) return m;
          changed = true;
          if (m.id && activeUserRef.current?.id && String(m.senderId) !== String(activeUserRef.current.id)) {
            locallyReadMsgIdsRef.current.set(m.id, markedAt);
          }
          return { ...m, isRead: true };
        });
        return changed ? { ...c, messages: nextMessages } : c;
      });
      conversationsRef.current = next;
      return next;
    });
  }, []);

  const handleSocketConversationCreated = useCallback(
    (payload) => {
      const rawConv = payload?.conversation || payload;
      const normalized = normalizeConversation(rawConv);
      if (!normalized?.id) return;

      const session = sessionRef.current;
      const nextConvs = (() => {
        const list = conversationsRef.current || [];
        const exists = list.some((c) => String(c.id) === String(normalized.id));
        if (exists) {
          return list.map((c) => (String(c.id) === String(normalized.id) ? normalized : c));
        }
        return [normalized, ...list];
      })();

      applyFetchedConversations(nextConvs, Date.now(), session, {
        syncThoughtsFromConvs: true,
      });
    },
    [applyFetchedConversations]
  );

  const handleSocketNotificationNew = useCallback((payload) => {
    const rawNotif = payload?.notification || payload;
    const normalized = normalizeNotification(rawNotif);
    if (!normalized?.id) return;

    setNotificationsState((prev) => {
      const list = prev || [];
      if (list.some((n) => String(n.id) === String(normalized.id))) {
        return list.map((n) => (String(n.id) === String(normalized.id) ? { ...n, ...normalized } : n));
      }
      return [normalized, ...list];
    });
  }, []);

  const startCall = useCallback(
    (params) => callControllerRef.current.startCall?.(params),
    []
  );

  const endCall = useCallback(
    (reason) => callControllerRef.current.endCall?.(reason),
    []
  );

  const registerCallController = useCallback((controller) => {
    callControllerRef.current = {
      startCall: controller?.startCall || null,
      endCall: controller?.endCall || null,
      cleanupOnLogout: controller?.cleanupOnLogout || null,
    };
  }, []);

  const realtimeHandlers = useMemo(
    () => ({
      onMessageNew: handleSocketMessageNew,
      onMessageDeleted: handleSocketMessageDeleted,
      onConversationRead: handleSocketConversationRead,
      onConversationCreated: handleSocketConversationCreated,
      onNotificationNew: handleSocketNotificationNew,
      setIsSocketConnected,
      setActiveCallSnapshot,
      registerCallController,
    }),
    [
      handleSocketMessageNew,
      handleSocketMessageDeleted,
      handleSocketConversationRead,
      handleSocketConversationCreated,
      handleSocketNotificationNew,
      registerCallController,
    ]
  );

  const consultantUser =
    activeUser?.role === 'consultant'
      ? activeUser
      : consultants.find((c) => c.id === activeUser?.id) || activeUser;

  const allMessages = useMemo(
    () => conversations.flatMap((c) => c.messages || []),
    [conversations]
  );

  const syncedJobs = useMemo(
    () => syncJobsCatalog(savedJobIds, appliedJobsById, jobApplicantCounts),
    [savedJobIds, appliedJobsById, jobApplicantCounts]
  );

  // Sync unread message count into browser tab title while authenticated
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (!isAuthenticated || !activeUser?.id) {
      document.title = 'OverThink — Every Thought Deserves a Solution';
      return;
    }
    const uid = String(activeUser.id);
    const unreadMsgs = (conversations || []).reduce((sum, conv) => {
      const count = (conv.messages || []).filter(
        (m) =>
          m.messageType !== 'call' &&
          m.senderId &&
          String(m.senderId) !== uid &&
          !m.isRead
      ).length;
      return sum + count;
    }, 0);
    document.title =
      unreadMsgs > 0
        ? `(${unreadMsgs}) OverThink — Consultation Workspace`
        : 'OverThink — Every Thought Deserves a Solution';
  }, [activeUser?.id, conversations, isAuthenticated]);

  const value = {
    activeUser,
    currentUser: activeUser,
    consultantUser,
    role,
    isAuthLoading,

    thinks,
    thoughts: thinks,
    conversations,
    messages: allMessages,
    notifications,

    fetchThoughtDetails,
    submitThink,
    acceptThink,
    updateThinkStatus,
    submitReply,
    getRepliesForThought: apiGetRepliesForThought,
    sendChatMessage,
    sendMessage,
    deleteMessage,
    clearChat,
    triggerAIFallback,
    toggleSaveJob,
    applyJob,
    markConversationRead,
    markNotificationRead,
    markAllNotificationsRead,
    updateConsultantProfile,
    updateUserProfile,
    subscribeNewsletter,

    activeTab,
    setActiveTab,
    activeChatThoughtId,
    setActiveChatThoughtId,
    selectedThoughtId,
    setSelectedThoughtId,
    activeConversationId,
    setActiveConversationId,
    isNewThoughtModalOpen,
    setIsNewThoughtModalOpen,
    preferredConsultant,
    setPreferredConsultant,
    pendingLandingThought,
    setPendingLandingThought,
    workspaceTheme,
    setWorkspaceTheme,
    toggleWorkspaceTheme,
    startNewChat,
    openChatWithThought,
    toggleSaveThought,

    toast,
    showToast,
    closeToast,

    activeCall,
    startCall,
    endCall,
    isSocketConnected,
    realtimeHandlers,

    isAuthenticated,
    sessionSid,
    linkBlockedInfo,
    setLinkBlockedInfo,
    clearLinkBlockedInfo,
    privacyAlert,
    setPrivacyAlert,
    consultants,
    jobs: syncedJobs,
    logoutUser,
    loginUser,
    login: loginUser,
    loginDemoConsultant,
    register,
    resetPassword,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
