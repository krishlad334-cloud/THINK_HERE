import { INITIAL_JOBS } from '../data/mockSeedData';
import { redirectByRole } from '../utils/thinkAuth';

const STAFF_BLOCKED_TABS = new Set([
  'my_thoughts',
  'consultant_responses',
  'ai_responses',
  'saved_solutions',
  'jobs',
  'find_consultants',
  'assessment',
]);

const CLIENT_BLOCKED_TABS = new Set([
  'browse_thoughts',
  'my_consultations',
  'profile',
  'analytics',
  'completed',
]);

/** Resolve an allowed initial workspace tab for the authenticated user's role. */
export function resolveAllowedTab(userRole, candidateTab) {
  const defaultTab = redirectByRole(userRole);
  if (!candidateTab) return defaultTab;
  const isStaff = userRole === 'consultant' || userRole === 'admin';
  const blocked = isStaff ? STAFF_BLOCKED_TABS : CLIENT_BLOCKED_TABS;
  return blocked.has(candidateTab) ? defaultTab : candidateTab;
}

/** Merge persisted saved/applied job state onto the static jobs catalog. */
export function syncJobsCatalog(savedJobIds = [], appliedJobsById = {}, applicantCounts = {}) {
  const savedSet = new Set(savedJobIds || []);
  return INITIAL_JOBS.map((seedJob) => {
    const application = appliedJobsById[seedJob.id] || null;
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
}

/** Backfill consultant/client display info onto thoughts from matching conversations. */
export function enrichThoughtsFromConversations(thoughtsList, conversationsList) {
  if (!Array.isArray(thoughtsList) || thoughtsList.length === 0) return thoughtsList || [];
  const convByThinkId = new Map();
  (conversationsList || []).forEach((c) => {
    if (c.thinkId) convByThinkId.set(c.thinkId, c);
  });

  return thoughtsList.map((t) => {
    const conv = convByThinkId.get(t.id);
    if (!conv) return t;
    const isPending = t.status === 'pending' || t.status === 'pending_human';
    return {
      ...t,
      status: isPending && conv.status ? conv.status : t.status,
      assignedConsultantId: t.assignedConsultantId || conv.consultantId || null,
      consultantId: t.consultantId || conv.consultantId || null,
      assignedConsultantName: t.assignedConsultantName || conv.consultantName || null,
      assignedConsultantAvatar: t.assignedConsultantAvatar || conv.consultantAvatar || null,
      clientName: t.clientName || conv.clientName,
      clientAvatar: t.clientAvatar || conv.clientAvatar,
    };
  });
}

/** Detect whether conversations contain newly assigned consultant or status details for thoughts. */
export function hasThoughtConversationDiff(thoughtsList, conversationsList) {
  if (!Array.isArray(thoughtsList) || !Array.isArray(conversationsList)) return false;
  const convByThinkId = new Map();
  conversationsList.forEach((c) => {
    if (c?.thinkId) convByThinkId.set(c.thinkId, c);
  });

  return thoughtsList.some((t) => {
    const conv = convByThinkId.get(t.id);
    if (!conv) return false;
    const isPending = t.status === 'pending' || t.status === 'pending_human';
    return (
      (isPending && Boolean(conv.status) && conv.status !== t.status) ||
      (!t.assignedConsultantId && Boolean(conv.consultantId)) ||
      (!t.assignedConsultantName && Boolean(conv.consultantName))
    );
  });
}

const LOCAL_READ_TTL_MS = 60000;

/**
 * Prevent an older in-flight GET /conversations from reverting incoming messages
 * that were just marked read via PATCH /read, while trusting the server for outgoing messages.
 */
export function reconcileLocallyReadMessages(
  fetchedConvs,
  locallyReadMap,
  fetchStartedAt,
  activeUserId
) {
  if (!Array.isArray(fetchedConvs) || !locallyReadMap || locallyReadMap.size === 0) {
    return fetchedConvs || [];
  }

  const now = Date.now();
  for (const [msgId, markedAt] of locallyReadMap.entries()) {
    if (now - markedAt > LOCAL_READ_TTL_MS) {
      locallyReadMap.delete(msgId);
    }
  }
  if (locallyReadMap.size === 0) return fetchedConvs;

  return fetchedConvs.map((c) => {
    let changed = false;
    const nextMessages = (c.messages || []).map((m) => {
      if (!m?.id) return m;
      const isOutgoing =
        Boolean(m.senderId && activeUserId) && String(m.senderId) === String(activeUserId);
      if (isOutgoing) return m;

      if (m.isRead) {
        locallyReadMap.delete(m.id);
        return m;
      }

      const markedAt = locallyReadMap.get(m.id);
      if (markedAt !== undefined) {
        if (markedAt >= fetchStartedAt) {
          changed = true;
          return { ...m, isRead: true };
        }
        locallyReadMap.delete(m.id);
      }
      return m;
    });

    return changed ? { ...c, messages: nextMessages } : c;
  });
}

/** Collect queued pendingMessages for thoughts that now have an accepted conversation. */
export function collectPendingMessageBatches(thinksList, fetchedConvs, flushedIdsSet) {
  const pendingToFlush = [];
  const flushedThoughtIds = new Set();

  (thinksList || []).forEach((t) => {
    if (!t?.pendingMessages?.length) return;
    const matchedConv = (fetchedConvs || []).find((c) => c.thinkId === t.id);
    if (!matchedConv) return;

    const freshMsgs = t.pendingMessages.filter((m) => !flushedIdsSet.has(m.id));
    if (freshMsgs.length > 0) {
      freshMsgs.forEach((m) => flushedIdsSet.add(m.id));
      pendingToFlush.push({ convId: matchedConv.id, messages: freshMsgs });
    }
    flushedThoughtIds.add(t.id);
  });

  return { pendingToFlush, flushedThoughtIds };
}

/** Merge server conversations while preserving in-flight optimistic and newly flushed messages. */
export function mergeWorkspaceConversations(prevConvs, fetchedConvs, pendingToFlush = []) {
  const prevOptimisticByConv = new Map();
  (prevConvs || []).forEach((c) => {
    const opts = (c.messages || []).filter((m) => m.isOptimistic);
    if (opts.length > 0) prevOptimisticByConv.set(c.id, opts);
  });

  const flushByConv = new Map();
  pendingToFlush.forEach(({ convId, messages: msgs }) => {
    flushByConv.set(
      convId,
      msgs.map((m) => ({
        ...m,
        conversationId: convId,
        isPendingAcceptance: false,
        isOptimistic: true,
      }))
    );
  });

  if (prevOptimisticByConv.size === 0 && flushByConv.size === 0) {
    return fetchedConvs;
  }

  return fetchedConvs.map((c) => {
    const opts = prevOptimisticByConv.get(c.id) || [];
    const flushed = flushByConv.get(c.id) || [];
    if (opts.length === 0 && flushed.length === 0) return c;
    const existingIds = new Set((c.messages || []).map((m) => m.id));
    const remaining = [...opts, ...flushed].filter((m) => !existingIds.has(m.id));
    return {
      ...c,
      messages: [...(c.messages || []), ...remaining],
    };
  });
}

/** Merge server thoughts while preserving optimistic thoughts and still-queued follow-up notes. */
export function mergeWorkspaceThoughts(prevThinks, enrichedThoughts, flushedThoughtIds) {
  const serverIds = new Set(enrichedThoughts.map((t) => t.id));
  const prevById = new Map((prevThinks || []).map((t) => [t.id, t]));

  const mergedServer = enrichedThoughts.map((t) => {
    const existing = prevById.get(t.id);
    if (existing?.pendingMessages?.length && !flushedThoughtIds.has(t.id)) {
      return { ...t, pendingMessages: existing.pendingMessages };
    }
    return t;
  });

  const optimisticOnly = (prevThinks || []).filter(
    (t) => t.isOptimistic && !serverIds.has(t.id)
  );
  return [...optimisticOnly, ...mergedServer];
}

export function createOptimisticThought({
  tempId,
  user,
  title,
  description,
  category,
  urgency,
  solverType,
  tags,
  attachments,
}) {
  return {
    id: tempId,
    clientKey: tempId,
    isOptimistic: true,
    clientId: user?.id || null,
    clientName: user?.name || 'Client',
    clientEmail: user?.email || null,
    clientAvatar: user?.profileImage || user?.avatar || null,
    title,
    description,
    category,
    urgency,
    solverType,
    status: 'pending',
    tags,
    attachments: attachments || [],
    replies: [],
    solutions: [],
    pendingMessages: [],
    isSaved: false,
    createdAt: new Date().toISOString(),
  };
}

export function createLocalMessage({
  id,
  user,
  text,
  attachments = [],
  conversationId = null,
  thoughtId = null,
  isOptimistic = false,
  isPendingAcceptance = false,
  replyTo = null,
  forwardedFrom = null,
}) {
  return {
    id,
    clientKey: id,
    ...(conversationId ? { conversationId } : {}),
    ...(thoughtId ? { thoughtId } : {}),
    senderId: user?.id || null,
    senderName: user?.name || 'You',
    senderAvatar: user?.profileImage || user?.avatar || null,
    senderRole: user?.role === 'user' ? 'client' : user?.role || 'client',
    text,
    attachments: attachments || [],
    ...(replyTo ? { replyTo } : {}),
    ...(forwardedFrom ? { forwardedFrom } : {}),
    createdAt: new Date().toISOString(),
    isRead: false,
    ...(isOptimistic ? { isOptimistic: true } : {}),
    ...(isPendingAcceptance ? { isPendingAcceptance: true } : {}),
  };
}

/** Replace an optimistic thought with its saved server record, migrating any queued notes. */
export function reconcileOptimisticThought(thinksList, tempId, savedThought) {
  const tempEntry = (thinksList || []).find((t) => t.id === tempId);
  const pendingMsgs = tempEntry?.pendingMessages || [];
  const merged = pendingMsgs.length
    ? {
        ...savedThought,
        pendingMessages: pendingMsgs.map((m) => ({
          ...m,
          thoughtId: savedThought.id,
        })),
      }
    : savedThought;

  if (!tempEntry) return [merged, ...(thinksList || [])];
  return thinksList.map((t) => (t.id === tempId ? merged : t));
}

/** Replace an optimistic message in a conversation safely without dropping concurrent sends. */
export function reconcileOptimisticMessage(
  conversationsList,
  convId,
  tempId,
  serverMessage,
  serverConversation = null
) {
  return (conversationsList || []).map((c) => {
    if (c.id !== convId) return c;
    const currentMsgs = c.messages || [];
    let nextMsgs;

    if (serverMessage) {
      const alreadyExists =
        serverMessage.id && currentMsgs.some((m) => m.id === serverMessage.id);
      if (alreadyExists) {
        nextMsgs = currentMsgs.filter((m) => m.id !== tempId);
      } else {
        let replaced = false;
        nextMsgs = currentMsgs.map((m) => {
          if (m.id === tempId) {
            replaced = true;
            return { ...serverMessage, clientKey: tempId };
          }
          return m;
        });
        if (!replaced) {
          nextMsgs = [...nextMsgs, { ...serverMessage, clientKey: tempId }];
        }
      }

      if (serverConversation?.messages?.length) {
        const serverById = new Map(
          serverConversation.messages.filter((m) => m?.id).map((m) => [m.id, m])
        );
        const existingIds = new Set(nextMsgs.map((m) => m.id));
        const syncedExisting = nextMsgs.map((m) => {
          const srv = serverById.get(m.id);
          return srv ? { ...srv, clientKey: m.clientKey || m.id } : m;
        });
        const missingServerMsgs = serverConversation.messages.filter(
          (m) => m?.id && !existingIds.has(m.id)
        );
        if (missingServerMsgs.length > 0) {
          const stillOptimistic = syncedExisting.filter((m) => m.isOptimistic);
          const persisted = syncedExisting.filter((m) => !m.isOptimistic);
          nextMsgs = [...persisted, ...missingServerMsgs, ...stillOptimistic];
        } else {
          nextMsgs = syncedExisting;
        }
      }
    } else if (serverConversation?.messages) {
      const otherOpts = currentMsgs.filter((m) => m.isOptimistic && m.id !== tempId);
      const base = serverConversation.messages;
      const baseIds = new Set(base.map((m) => m.id));
      nextMsgs = [...base, ...otherOpts.filter((m) => !baseIds.has(m.id))];
    } else {
      nextMsgs = currentMsgs.map((m) =>
        m.id === tempId ? { ...m, isOptimistic: false } : m
      );
    }

    return {
      ...c,
      status: serverConversation?.status || c.status,
      updatedAt: serverConversation?.updatedAt || serverMessage?.createdAt || c.updatedAt,
      messages: nextMsgs,
    };
  });
}
