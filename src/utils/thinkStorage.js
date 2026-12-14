import { apiRequest, resolveAssetUrl } from './apiClient';
import {
  mapCategoryToBackend,
  mapUrgencyToBackend,
  normalizeConversation,
  normalizeMessage,
  normalizeNotification,
  normalizeReply,
  normalizeThought,
  normalizeUser,
} from './normalizers';

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Could not read file "${file.name}".`));
    reader.onload = () => resolve(String(reader.result || ''));
    reader.readAsDataURL(file);
  });
}

function formatAttachmentSize(bytes = 0) {
  if (!bytes || bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round((bytes || 0) / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export async function uploadAttachmentFile(file) {
  if (!file) throw new Error('No file selected.');
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error(`"${file.name}" exceeds the 5 MB limit.`);
  }

  const dataBase64 = await readFileAsDataUrl(file);
  const res = await apiRequest('/uploads', {
    method: 'POST',
    body: {
      name: file.name,
      mimeType: file.type || 'application/octet-stream',
      dataBase64,
    },
  });

  const uploaded = res.data?.upload || {};
  const rawUrl = uploaded.url || '';
  const detectedType = file.type?.startsWith('image/')
    ? 'image'
    : file.type?.startsWith('audio/')
      ? 'audio'
      : file.type?.startsWith('video/')
        ? 'video'
        : 'document';
  return {
    id: uploaded.id || `att-${Date.now()}`,
    name: uploaded.name || file.name,
    size: uploaded.size || formatAttachmentSize(file.size),
    type: uploaded.type || detectedType,
    url: resolveAssetUrl(rawUrl),
  };
}

export async function uploadAttachmentFiles(files) {
  const list = Array.from(files || []);
  return Promise.all(list.map((file) => uploadAttachmentFile(file)));
}

export async function checkApiHealth() {
  const res = await apiRequest('/health', { skipAuth: true });
  return res.data;
}

export async function getConsultants() {
  const res = await apiRequest('/auth/consultants', { skipAuth: true });
  const list = res.data?.consultants || [];
  return list.map(normalizeUser);
}

export async function getMyThoughts(params = {}, normalizeOpts = {}) {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.status) qs.set('status', params.status);
  if (params.category) qs.set('category', params.category);

  const query = qs.toString() ? `?${qs.toString()}` : '';
  const res = await apiRequest(`/thoughts/my${query}`);
  const rawList = res.data?.thoughts || [];
  return {
    thoughts: rawList.map((t) => normalizeThought(t, normalizeOpts)),
    pagination: res.data?.pagination || null,
  };
}

export async function getAllThoughts(params = {}, normalizeOpts = {}) {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.status) qs.set('status', params.status);
  if (params.category) qs.set('category', params.category);
  if (params.solverType) qs.set('solverType', params.solverType);
  if (params.q) qs.set('q', params.q);

  const query = qs.toString() ? `?${qs.toString()}` : '';
  const res = await apiRequest(`/thoughts${query}`);
  const rawList = res.data?.thoughts || [];
  return {
    thoughts: rawList.map((t) => normalizeThought(t, normalizeOpts)),
    pagination: res.data?.pagination || null,
  };
}

export async function getThoughtById(thinkId, normalizeOpts = {}) {
  const res = await apiRequest(`/thoughts/${thinkId}`);
  return normalizeThought(res.data?.thought, normalizeOpts);
}

export async function saveThink(thinkData, normalizeOpts = {}) {
  const title = (thinkData.title || '').trim();
  const description = (thinkData.description || '').trim();
  const message = (thinkData.message || description || title).trim().slice(0, 3000);
  const displayCategory = thinkData.category || 'General Consultation';
  const backendCategory = mapCategoryToBackend(displayCategory);
  const urgency = mapUrgencyToBackend(thinkData.urgency);

  const baseTags = Array.isArray(thinkData.tags) ? thinkData.tags : [];
  const mergedTags = Array.from(
    new Set([displayCategory, ...baseTags].filter(Boolean))
  );

  const attachments = (thinkData.attachments || []).map((att) => ({
    name: att.name,
    size: att.size || '',
    type: att.type || 'document',
    url: att.url || '',
  }));

  const payload = {
    name: thinkData.name || thinkData.clientName,
    email: thinkData.email || thinkData.clientEmail,
    title: title || message.slice(0, 80),
    description: description || message,
    message,
    category: backendCategory,
    solverType: thinkData.solverType || 'human',
    urgency,
    tags: mergedTags,
    attachments,
  };

  const res = await apiRequest('/thoughts', {
    method: 'POST',
    body: payload,
  });

  return normalizeThought(res.data?.thought, normalizeOpts);
}

export async function acceptThink(thinkId, normalizeOpts = {}) {
  const res = await apiRequest(`/thoughts/${thinkId}/accept`, {
    method: 'POST',
    body: {},
  });

  const conversation = res.data?.conversation
    ? normalizeConversation(res.data.conversation)
    : null;
  const think = res.data?.thought
    ? normalizeThought(
        {
          ...res.data.thought,
          assignedConsultantName:
            res.data.thought.assignedConsultantName ||
            conversation?.consultantName,
          assignedConsultantAvatar:
            res.data.thought.assignedConsultantAvatar ||
            conversation?.consultantAvatar,
        },
        normalizeOpts
      )
    : null;

  return {
    think,
    conversation,
    alreadyAccepted: Boolean(res.data?.alreadyAccepted),
  };
}

export async function updateThink(thinkId, updates, normalizeOpts = {}) {
  const body = {
    status: updates.status,
  };
  if (updates.solution !== undefined) body.solution = updates.solution;
  if (updates.aiResponse !== undefined) body.aiResponse = updates.aiResponse;
  if (updates.aiDiagnosticPlan !== undefined) {
    body.aiDiagnosticPlan = updates.aiDiagnosticPlan;
  }

  const res = await apiRequest(`/thoughts/${thinkId}/status`, {
    method: 'PATCH',
    body,
  });

  return normalizeThought(res.data?.thought, normalizeOpts);
}

export async function toggleSavedThoughtOnServer(thoughtId) {
  const res = await apiRequest(`/thoughts/${thoughtId}/save`, {
    method: 'POST',
    body: {},
  });
  return {
    isSaved: Boolean(res.data?.isSaved),
    savedThoughts: res.data?.savedThoughts || [],
  };
}

export async function createReply({
  thoughtId,
  message,
  responderType = 'consultant',
  actionChecklist = [],
}) {
  const res = await apiRequest('/replies', {
    method: 'POST',
    body: {
      thought: thoughtId,
      thoughtId,
      message,
      responderType,
      actionChecklist,
    },
  });

  return {
    reply: normalizeReply(res.data?.reply),
    thought: res.data?.thought ? normalizeThought(res.data.thought) : null,
    emailNotification: res.data?.emailNotification || null,
  };
}

export async function getRepliesForThought(thoughtId) {
  const res = await apiRequest(`/replies/${thoughtId}`);
  const replies = res.data?.replies || [];
  return replies.map((r) => normalizeReply(r));
}

export async function getConversations() {
  const res = await apiRequest('/conversations');
  const list = res.data?.conversations || [];
  return list.map(normalizeConversation);
}

export async function sendMessage(conversationId, text, attachments = [], options = {}) {
  const cleanAttachments = (attachments || []).map((att) => ({
    name: att.name,
    size: att.size || '',
    type: att.type || 'document',
    url: att.url || '',
  }));

  const body = {
    text: (text || '').trim(),
    attachments: cleanAttachments,
  };
  if (options?.replyTo) {
    body.replyTo = {
      id: options.replyTo.id || null,
      senderId: options.replyTo.senderId || null,
      senderName: options.replyTo.senderName || 'Participant',
      text: String(options.replyTo.text || '').slice(0, 240),
      hasAttachments: Boolean(options.replyTo.hasAttachments || options.replyTo.attachments?.length),
    };
  }
  if (options?.forwardedFrom) {
    body.forwardedFrom = options.forwardedFrom;
  }

  const res = await apiRequest(`/conversations/${conversationId}/messages`, {
    method: 'POST',
    body,
  });

  return {
    message: normalizeMessage(res.data?.message, conversationId),
    conversation: res.data?.conversation
      ? normalizeConversation(res.data.conversation)
      : null,
  };
}

export async function markMessagesAsRead(conversationId) {
  const res = await apiRequest(`/conversations/${conversationId}/read`, {
    method: 'PATCH',
  });
  return res.data?.updatedCount ?? 0;
}

export async function deleteMessage(conversationId, messageId) {
  const res = await apiRequest(
    `/conversations/${conversationId}/messages/${messageId}`,
    {
      method: 'DELETE',
    }
  );
  return res.data?.deletedMessageId || messageId;
}

export async function getNotifications() {
  const res = await apiRequest('/notifications');
  const list = res.data?.notifications || [];
  return list.map(normalizeNotification);
}

export async function markNotificationRead(notifId) {
  const res = await apiRequest(`/notifications/${notifId}/read`, {
    method: 'PATCH',
  });
  return normalizeNotification(res.data?.notification);
}

export async function markAllNotificationsRead() {
  const res = await apiRequest('/notifications/read-all', {
    method: 'PATCH',
  });
  return res.data?.modifiedCount ?? 0;
}

export async function getJobsState() {
  const res = await apiRequest('/jobs/state');
  return {
    savedJobIds: res.data?.savedJobIds || [],
    applications: res.data?.applications || [],
    applicantCounts: res.data?.applicantCounts || {},
  };
}

export async function toggleSavedJobOnServer(jobId) {
  const res = await apiRequest(`/jobs/${encodeURIComponent(jobId)}/save`, {
    method: 'POST',
    body: {},
  });
  return {
    isSaved: Boolean(res.data?.isSaved),
    savedJobIds: res.data?.savedJobIds || [],
  };
}

export async function applyJobOnServer(jobId, payload) {
  const res = await apiRequest(`/jobs/${encodeURIComponent(jobId)}/apply`, {
    method: 'POST',
    body: payload,
  });
  return {
    application: res.data?.application || null,
    applicantsCount: res.data?.applicantsCount ?? null,
  };
}

export async function startCallOnServer(payload) {
  const res = await apiRequest('/calls', {
    method: 'POST',
    body: payload,
  });
  return res.data?.call || null;
}

export async function endCallOnServer(callId, durationSeconds, reason = 'hangup') {
  const res = await apiRequest(`/calls/${encodeURIComponent(callId)}/end`, {
    method: 'PATCH',
    body: { durationSeconds, reason },
  });
  return res.data?.call || null;
}

export async function subscribeNewsletter(email, source = 'landing_footer') {
  const res = await apiRequest('/newsletter', {
    method: 'POST',
    body: { email: (email || '').trim(), source },
    skipAuth: true,
  });
  return {
    subscription: res.data?.subscription || null,
    alreadySubscribed: Boolean(res.data?.alreadySubscribed),
    message: res.message,
  };
}
