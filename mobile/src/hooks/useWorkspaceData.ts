import { useMutation, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { INITIAL_JOBS } from '@/constants/jobsCatalog';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { getConsultants } from '@/services/authService';
import { getCalls } from '@/services/callsService';
import {
  deleteMessage,
  getConversations,
  markMessagesAsRead,
  sendMessage,
} from '@/services/chatService';
import {
  applyJobOnServer,
  getJobsState,
  toggleSavedJobOnServer,
} from '@/services/jobsService';
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '@/services/notificationsService';
import { QUERY_KEYS, queryClient, scheduleUserQueryPersist } from '@/services/queryClient';
import {
  acceptThink,
  createReply,
  getAllThoughts,
  getMyThoughts,
  getRepliesForThought,
  getThoughtById,
  saveThink,
  toggleSavedThoughtOnServer,
  updateThinkStatus,
} from '@/services/thoughtsService';
import {
  AppNotification,
  Attachment,
  Conversation,
  ForwardedFromMeta,
  JobApplication,
  JobListing,
  ReplyPreviewMeta,
  Thought,
  User,
} from '@/types';
import { analyzeThought, generateAISolution } from '@/utils/aiEngine';
import { inspectMessageForPrivacy } from '@/utils/contactPrivacy';

export function useConsultantsQuery() {
  return useQuery<User[]>({
    queryKey: QUERY_KEYS.CONSULTANTS,
    queryFn: getConsultants,
    staleTime: 60_000,
  });
}

export function useThoughtsQuery() {
  const { user, isAuthenticated, role } = useAuth();
  const { data: consultants = [] } = useConsultantsQuery();
  const isStaff = role === 'consultant' || role === 'admin';

  const normalizeOpts = useMemo(() => {
    const consultantsById = new Map<string, User>();
    consultants.forEach((c) => {
      if (c.id) consultantsById.set(c.id, c);
    });
    return {
      savedIdsSet: new Set(user?.savedThoughts || []),
      consultantsById,
    };
  }, [consultants, user?.savedThoughts]);

  return useQuery<Thought[]>({
    queryKey: isStaff ? QUERY_KEYS.ALL_THOUGHTS : QUERY_KEYS.MY_THOUGHTS,
    enabled: isAuthenticated && Boolean(user?.id),
    refetchInterval: 20_000,
    placeholderData: (prev) => prev,
    queryFn: async () => {
      const res = isStaff
        ? await getAllThoughts({ limit: 100 }, normalizeOpts)
        : await getMyThoughts({ limit: 100 }, normalizeOpts);
      scheduleUserQueryPersist(user?.id);
      return res.thoughts;
    },
  });
}

export function useThoughtDetailQuery(thoughtId?: string | null) {
  const { user, isAuthenticated } = useAuth();
  const { data: consultants = [] } = useConsultantsQuery();

  const normalizeOpts = useMemo(() => {
    const consultantsById = new Map<string, User>();
    consultants.forEach((c) => {
      if (c.id) consultantsById.set(c.id, c);
    });
    return {
      savedIdsSet: new Set(user?.savedThoughts || []),
      consultantsById,
    };
  }, [consultants, user?.savedThoughts]);

  return useQuery<Thought | null>({
    queryKey: QUERY_KEYS.THOUGHT_DETAIL(thoughtId || ''),
    enabled: isAuthenticated && Boolean(thoughtId) && !String(thoughtId).startsWith('temp_'),
    queryFn: async () => {
      if (!thoughtId) return null;
      const [thoughtRes, repliesRes] = await Promise.allSettled([
        getThoughtById(thoughtId, normalizeOpts),
        getRepliesForThought(thoughtId),
      ]);
      if (thoughtRes.status !== 'fulfilled' || !thoughtRes.value) return null;
      const replies =
        repliesRes.status === 'fulfilled' && repliesRes.value.length > 0
          ? repliesRes.value
          : thoughtRes.value.replies || [];
      return {
        ...thoughtRes.value,
        replies,
        solutions: replies.length > 0 ? replies : thoughtRes.value.solutions,
      };
    },
  });
}

export function useConversationsQuery() {
  const { isAuthenticated, user } = useAuth();
  return useQuery<Conversation[]>({
    queryKey: QUERY_KEYS.CONVERSATIONS,
    enabled: isAuthenticated && Boolean(user?.id),
    refetchInterval: 15_000,
    placeholderData: (prev) => prev,
    queryFn: async () => {
      const list = await getConversations();
      scheduleUserQueryPersist(user?.id);
      return list;
    },
  });
}

export function useNotificationsQuery() {
  const { isAuthenticated, user } = useAuth();
  return useQuery<AppNotification[]>({
    queryKey: QUERY_KEYS.NOTIFICATIONS,
    enabled: isAuthenticated && Boolean(user?.id),
    refetchInterval: 20_000,
    queryFn: getNotifications,
  });
}

export function useJobsStateQuery() {
  const { isAuthenticated, user } = useAuth();
  return useQuery({
    queryKey: QUERY_KEYS.JOBS_STATE,
    enabled: isAuthenticated && Boolean(user?.id),
    queryFn: getJobsState,
  });
}

export function useSyncedJobs(): JobListing[] {
  const { data: jobsState } = useJobsStateQuery();

  return useMemo(() => {
    const savedSet = new Set(jobsState?.savedJobIds || []);
    const applicantCounts = jobsState?.applicantCounts || {};
    const appMap: Record<string, JobApplication> = {};
    (jobsState?.applications || []).forEach((app) => {
      if (app?.jobId) appMap[app.jobId] = app;
    });

    return INITIAL_JOBS.map((seedJob) => {
      const application = appMap[seedJob.id] || null;
      const dbCount = applicantCounts[seedJob.id] || 0;
      return {
        ...seedJob,
        isSaved: savedSet.has(seedJob.id),
        isApplied: Boolean(application),
        appliedAt: application?.submittedAt || null,
        applicationSummary: application,
        applicantsCount: (seedJob.applicantsCount || 0) + dbCount,
      };
    });
  }, [jobsState]);
}

export function useCallsQuery() {
  const { isAuthenticated, user } = useAuth();
  return useQuery({
    queryKey: QUERY_KEYS.CALLS,
    enabled: isAuthenticated && Boolean(user?.id),
    queryFn: () => getCalls({ limit: 50 }),
  });
}

export function useSubmitThoughtMutation() {
  const { user, role } = useAuth();
  const { showToast } = useToast();
  const queryKey = role === 'consultant' || role === 'admin' ? QUERY_KEYS.ALL_THOUGHTS : QUERY_KEYS.MY_THOUGHTS;

  return useMutation({
    mutationFn: async (input: {
      title: string;
      description?: string;
      category?: string | null;
      attachments?: Attachment[];
      urgency?: string;
      tags?: string[];
    }) => {
      const aiAnalysis = analyzeThought(input.title, input.description, input.attachments || []);
      const assignedCategory = input.category || aiAnalysis.category || 'General Consultation';
      const tags = input.tags || aiAnalysis.tags || [assignedCategory];
      return saveThink({
        name: user?.name,
        email: user?.email,
        title: input.title.trim(),
        description: (input.description || input.title).trim(),
        category: assignedCategory,
        urgency: input.urgency || 'Standard',
        solverType: 'human',
        tags,
        attachments: input.attachments || [],
      });
    },
    onMutate: (input) => {
      const tempId = `temp_think_${Date.now()}`;
      const aiAnalysis = analyzeThought(input.title, input.description, input.attachments || []);
      const assignedCategory = input.category || aiAnalysis.category || 'General Consultation';
      const optimistic: Thought = {
        id: tempId,
        isOptimistic: true,
        clientId: user?.id || null,
        clientName: user?.name || 'You',
        clientEmail: user?.email || null,
        clientAvatar: user?.avatar || null,
        consultantId: null,
        assignedConsultantId: null,
        assignedConsultantName: null,
        assignedConsultantAvatar: null,
        title: input.title.trim(),
        description: (input.description || input.title).trim(),
        backendCategory: 'other',
        category: assignedCategory,
        urgency: input.urgency || 'Standard',
        solverType: 'human',
        status: 'pending',
        tags: input.tags || aiAnalysis.tags || [assignedCategory],
        attachments: input.attachments || [],
        replies: [],
        solutions: [],
        isSaved: false,
        createdAt: new Date().toISOString(),
      };
      queryClient.setQueryData<Thought[]>(queryKey, (prev = []) => [optimistic, ...prev]);
      return { tempId };
    },
    onSuccess: (created, _vars, ctx) => {
      queryClient.setQueryData<Thought[]>(queryKey, (prev = []) => {
        const filtered = prev.filter((t) => t.id !== ctx?.tempId && t.id !== created.id);
        return [created, ...filtered];
      });
      showToast(
        'OverThink Submitted!',
        `"${created.title.slice(0, 42)}..." is now live for consultants to review.`,
        'success'
      );
    },
    onError: (err: any, _vars, ctx) => {
      if (ctx?.tempId) {
        queryClient.setQueryData<Thought[]>(queryKey, (prev = []) =>
          prev.filter((t) => t.id !== ctx.tempId)
        );
      }
      showToast('Submission Failed', err?.message || 'Could not submit OverThink.', 'error');
    },
  });
}

export function useAcceptThoughtMutation() {
  const { user, role } = useAuth();
  const { showToast } = useToast();
  const thoughtsKey = role === 'consultant' || role === 'admin' ? QUERY_KEYS.ALL_THOUGHTS : QUERY_KEYS.MY_THOUGHTS;

  return useMutation({
    mutationFn: (thinkId: string) => acceptThink(thinkId),
    onSuccess: ({ think, conversation, alreadyAccepted }) => {
      if (think) {
        queryClient.setQueryData<Thought[]>(thoughtsKey, (prev = []) => {
          const exists = prev.some((t) => t.id === think.id);
          return exists
            ? prev.map((t) => (t.id === think.id ? { ...t, ...think } : t))
            : [think, ...prev];
        });
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.THOUGHT_DETAIL(think.id) });
      }
      if (conversation) {
        queryClient.setQueryData<Conversation[]>(QUERY_KEYS.CONVERSATIONS, (prev = []) => {
          const exists = prev.some((c) => c.id === conversation.id);
          return exists
            ? prev.map((c) => (c.id === conversation.id ? conversation : c))
            : [conversation, ...prev];
        });
      }
      showToast(
        alreadyAccepted ? 'Already Accepted' : 'OverThink Accepted!',
        alreadyAccepted
          ? 'Opening your consultation conversation...'
          : `Assigned to ${user?.name || 'Consultant'}. Shared conversation created.`,
        alreadyAccepted ? 'info' : 'success'
      );
    },
    onError: (err: any) => {
      showToast('Acceptance Failed', err?.message || 'Could not accept OverThink.', 'error');
    },
  });
}

export function useUpdateThoughtStatusMutation() {
  const { role } = useAuth();
  const { showToast } = useToast();
  const thoughtsKey = role === 'consultant' || role === 'admin' ? QUERY_KEYS.ALL_THOUGHTS : QUERY_KEYS.MY_THOUGHTS;

  return useMutation({
    mutationFn: ({
      thinkId,
      status,
      extra = {},
    }: {
      thinkId: string;
      status: string;
      extra?: { aiResponse?: string; aiDiagnosticPlan?: string[] };
    }) => updateThinkStatus(thinkId, { status, ...extra }),
    onSuccess: (updated, vars) => {
      if (updated) {
        queryClient.setQueryData<Thought[]>(thoughtsKey, (prev = []) =>
          prev.map((t) => (t.id === vars.thinkId ? { ...t, ...updated } : t))
        );
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.THOUGHT_DETAIL(vars.thinkId) });
      }
      queryClient.setQueryData<Conversation[]>(QUERY_KEYS.CONVERSATIONS, (prev = []) =>
        prev.map((c) => (c.thinkId === vars.thinkId ? { ...c, status: vars.status as any } : c))
      );
      showToast(
        'Status Updated',
        `OverThink status changed to ${vars.status.replace('_', ' ').toUpperCase()}`,
        'success'
      );
    },
    onError: (err: any) => {
      showToast('Status Update Failed', err?.message || 'Could not update status.', 'error');
    },
  });
}

export function useTriggerAIFallbackMutation() {
  const { showToast } = useToast();
  const updateStatus = useUpdateThoughtStatusMutation();

  return useMutation({
    mutationFn: async (thought: Thought) => {
      const aiSol = generateAISolution(thought);
      const aiSummary = aiSol.executiveSummary || 'Automated diagnostic analysis complete.';
      const aiPlan = (aiSol.actionPlan || []).map((step) =>
        `${step.title}${step.details ? `: ${step.details}` : ''}`
      );
      return updateStatus.mutateAsync({
        thinkId: thought.id,
        status: 'ai_fallback',
        extra: {
          aiResponse: aiSummary,
          aiDiagnosticPlan: aiPlan,
        },
      });
    },
    onSuccess: (_res, thought) => {
      showToast(
        'AI Triage Triggered',
        `Generated automated diagnostic response for #${thought.id}`,
        'info'
      );
    },
  });
}

export function useSubmitReplyMutation() {
  const { role } = useAuth();
  const { showToast } = useToast();
  const thoughtsKey = role === 'consultant' || role === 'admin' ? QUERY_KEYS.ALL_THOUGHTS : QUERY_KEYS.MY_THOUGHTS;

  return useMutation({
    mutationFn: (payload: {
      thoughtId: string;
      message: string;
      responderType?: string;
      actionChecklist?: string[];
    }) => createReply(payload),
    onSuccess: (res, vars) => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.THOUGHT_DETAIL(vars.thoughtId) });
      queryClient.invalidateQueries({ queryKey: thoughtsKey });
      queryClient.setQueryData<Conversation[]>(QUERY_KEYS.CONVERSATIONS, (prev = []) =>
        prev.map((c) => (c.thinkId === vars.thoughtId ? { ...c, status: 'answered' } : c))
      );
      const emailHint = res.emailNotification?.sent ? ' Client notified via email.' : '';
      showToast(
        'Solution Reply Delivered!',
        `Your reply has been published and marked as Answered.${emailHint}`,
        'success'
      );
    },
    onError: (err: any) => {
      showToast('Reply Failed', err?.message || 'Could not submit reply.', 'error');
    },
  });
}

export function useToggleSaveThoughtMutation() {
  const { role, refreshUser } = useAuth();
  const { showToast } = useToast();
  const thoughtsKey = role === 'consultant' || role === 'admin' ? QUERY_KEYS.ALL_THOUGHTS : QUERY_KEYS.MY_THOUGHTS;

  return useMutation({
    mutationFn: (thoughtId: string) => toggleSavedThoughtOnServer(thoughtId),
    onSuccess: ({ isSaved }, thoughtId) => {
      queryClient.setQueryData<Thought[]>(thoughtsKey, (prev = []) =>
        prev.map((t) => (t.id === thoughtId ? { ...t, isSaved } : t))
      );
      queryClient.setQueryData<Thought | null>(QUERY_KEYS.THOUGHT_DETAIL(thoughtId), (prev) =>
        prev ? { ...prev, isSaved } : prev
      );
      refreshUser().catch(() => {});
      showToast(
        isSaved ? 'Solution Saved' : 'Bookmark Removed',
        isSaved ? 'Added to your Saved Solutions.' : 'Removed from Saved Solutions.',
        'info'
      );
    },
    onError: (err: any) => {
      showToast('Bookmark Failed', err?.message || 'Could not update saved thought.', 'error');
    },
  });
}

export function useSendMessageMutation() {
  const { user } = useAuth();
  const { showToast, setPrivacyAlert } = useToast();

  return useMutation({
    mutationFn: async ({
      conversationId,
      text,
      attachments = [],
      replyTo = null,
      forwardedFrom = null,
    }: {
      conversationId: string;
      text: string;
      attachments?: Attachment[];
      replyTo?: ReplyPreviewMeta | null;
      forwardedFrom?: ForwardedFromMeta | null;
    }) => {
      let finalText = (text || '').trim();
      if (finalText) {
        const privacy = inspectMessageForPrivacy(finalText);
        if (privacy.isViolation) {
          finalText = privacy.cleanText;
          setPrivacyAlert({
            message: privacy.warningMessage || 'Off-platform contact sharing is restricted.',
            violations: privacy.violations,
          });
        }
      }
      const textToSend =
        finalText ||
        (attachments.length > 0
          ? `Shared attachment: ${attachments.map((a) => a.name).join(', ')}`
          : '');

      const tempId = `temp_msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const optimisticMsg = {
        id: tempId,
        conversationId,
        senderId: user?.id || null,
        senderName: user?.name || 'You',
        senderAvatar: user?.avatar || null,
        senderRole: user?.role || 'client',
        messageType: 'text',
        text: textToSend,
        attachments,
        replyTo,
        forwardedFrom,
        createdAt: new Date().toISOString(),
        isRead: false,
        isOptimistic: true,
      };

      queryClient.setQueryData<Conversation[]>(QUERY_KEYS.CONVERSATIONS, (prev = []) =>
        prev.map((c) =>
          c.id === conversationId
            ? { ...c, messages: [...(c.messages || []), optimisticMsg], updatedAt: optimisticMsg.createdAt }
            : c
        )
      );

      try {
        const res = await sendMessage(conversationId, textToSend, attachments, {
          replyTo,
          forwardedFrom,
        });
        queryClient.setQueryData<Conversation[]>(QUERY_KEYS.CONVERSATIONS, (prev = []) =>
          prev.map((c) => {
            if (c.id !== conversationId) return c;
            const filtered = (c.messages || []).filter(
              (m) => m.id !== tempId && m.id !== res.message?.id
            );
            return {
              ...c,
              messages: res.message ? [...filtered, res.message] : filtered,
              updatedAt: res.message?.createdAt || c.updatedAt,
            };
          })
        );
        return res;
      } catch (err) {
        queryClient.setQueryData<Conversation[]>(QUERY_KEYS.CONVERSATIONS, (prev = []) =>
          prev.map((c) =>
            c.id === conversationId
              ? { ...c, messages: (c.messages || []).filter((m) => m.id !== tempId) }
              : c
          )
        );
        throw err;
      }
    },
    onError: (err: any) => {
      showToast('Message Failed', err?.message || 'Could not send message.', 'error');
    },
  });
}

export function useDeleteMessageMutation() {
  const { showToast } = useToast();
  return useMutation({
    mutationFn: ({ conversationId, messageId }: { conversationId: string; messageId: string }) =>
      deleteMessage(conversationId, messageId),
    onSuccess: (_deletedId, vars) => {
      queryClient.setQueryData<Conversation[]>(QUERY_KEYS.CONVERSATIONS, (prev = []) =>
        prev.map((c) =>
          c.id === vars.conversationId
            ? { ...c, messages: (c.messages || []).filter((m) => m.id !== vars.messageId) }
            : c
        )
      );
      showToast('Message Deleted', 'Message removed from consultation.', 'info');
    },
    onError: (err: any) => {
      showToast('Delete Failed', err?.message || 'Could not delete message.', 'error');
    },
  });
}

export function useMarkConversationReadMutation() {
  const { user } = useAuth();
  return useMutation({
    mutationFn: (conversationId: string) => markMessagesAsRead(conversationId),
    onSuccess: (_count, conversationId) => {
      queryClient.setQueryData<Conversation[]>(QUERY_KEYS.CONVERSATIONS, (prev = []) =>
        prev.map((c) =>
          c.id === conversationId
            ? {
                ...c,
                messages: (c.messages || []).map((m) =>
                  m.senderId && user?.id && String(m.senderId) !== String(user.id)
                    ? { ...m, isRead: true }
                    : m
                ),
              }
            : c
        )
      );
    },
  });
}

export function useMarkNotificationReadMutation() {
  return useMutation({
    mutationFn: (notifId: string) => markNotificationRead(notifId),
    onMutate: (notifId) => {
      queryClient.setQueryData<AppNotification[]>(QUERY_KEYS.NOTIFICATIONS, (prev = []) =>
        prev.map((n) => (n.id === notifId ? { ...n, isRead: true } : n))
      );
    },
  });
}

export function useMarkAllNotificationsReadMutation() {
  return useMutation({
    mutationFn: () => markAllNotificationsRead(),
    onMutate: () => {
      queryClient.setQueryData<AppNotification[]>(QUERY_KEYS.NOTIFICATIONS, (prev = []) =>
        prev.map((n) => ({ ...n, isRead: true }))
      );
    },
  });
}

export function useToggleSaveJobMutation() {
  const { showToast } = useToast();
  return useMutation({
    mutationFn: (jobId: string) => toggleSavedJobOnServer(jobId),
    onSuccess: ({ isSaved, savedJobIds }) => {
      queryClient.setQueryData(QUERY_KEYS.JOBS_STATE, (prev: any) => ({
        ...(prev || { applications: [], applicantCounts: {} }),
        savedJobIds,
      }));
      showToast(
        isSaved ? 'Job Saved' : 'Job Unsaved',
        'Job listing updated permanently in your account.',
        'info'
      );
    },
    onError: (err: any) => {
      showToast('Save Failed', err?.message || 'Could not update saved job.', 'error');
    },
  });
}

export function useApplyJobMutation() {
  const { showToast } = useToast();
  return useMutation({
    mutationFn: ({ jobId, details }: { jobId: string; details: Record<string, any> }) => {
      const targetJob = INITIAL_JOBS.find((j) => j.id === jobId);
      return applyJobOnServer(jobId, {
        ...details,
        jobTitle: targetJob?.title || '',
        company: targetJob?.company || '',
      });
    },
    onSuccess: ({ application, applicantsCount }, vars) => {
      queryClient.setQueryData(QUERY_KEYS.JOBS_STATE, (prev: any) => {
        const current = prev || { savedJobIds: [], applications: [], applicantCounts: {} };
        return {
          ...current,
          applications: application
            ? [...(current.applications || []).filter((a: any) => a.jobId !== vars.jobId), application]
            : current.applications,
          applicantCounts:
            typeof applicantsCount === 'number'
              ? { ...(current.applicantCounts || {}), [vars.jobId]: applicantsCount }
              : current.applicantCounts,
        };
      });
      showToast(
        'Application Submitted',
        'Your application has been permanently saved in the database.',
        'success'
      );
    },
    onError: (err: any) => {
      showToast('Application Failed', err?.message || 'Could not submit application.', 'error');
    },
  });
}
