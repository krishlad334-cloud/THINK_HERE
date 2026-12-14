import { MAX_UPLOAD_BYTES } from '@/constants/config';
import { Attachment, ReplyOrSolution, Thought } from '@/types';
import {
  mapCategoryToBackend,
  mapUrgencyToBackend,
  normalizeConversation,
  normalizeReply,
  normalizeThought,
  NormalizeThoughtOptions,
  resolveAssetUrl,
} from '@/utils/normalizers';
import { apiRequest } from './apiClient';

export async function uploadBase64Attachment(file: {
  name: string;
  mimeType: string;
  sizeBytes?: number;
  base64: string;
}): Promise<Attachment> {
  if (file.sizeBytes && file.sizeBytes > MAX_UPLOAD_BYTES) {
    throw new Error(`"${file.name}" exceeds the 5 MB limit.`);
  }

  const dataUrl = file.base64.startsWith('data:')
    ? file.base64
    : `data:${file.mimeType || 'application/octet-stream'};base64,${file.base64}`;

  const res = await apiRequest<{ upload?: any }>('/uploads', {
    method: 'POST',
    data: {
      name: file.name,
      mimeType: file.mimeType || 'application/octet-stream',
      dataBase64: dataUrl,
    },
  });

  const uploaded = res.data?.upload || {};
  const rawUrl = uploaded.url || '';
  const sizeLabel =
    uploaded.size ||
    (file.sizeBytes
      ? file.sizeBytes < 1024 * 1024
        ? `${Math.max(1, Math.round(file.sizeBytes / 1024))} KB`
        : `${(file.sizeBytes / (1024 * 1024)).toFixed(1)} MB`
      : '1.0 MB');

  const detectedType = file.mimeType?.startsWith('image/')
    ? 'image'
    : file.mimeType?.startsWith('audio/')
      ? 'audio'
      : file.mimeType?.startsWith('video/')
        ? 'video'
        : 'document';

  return {
    id: String(uploaded.id || `att-${Date.now()}`),
    name: uploaded.name || file.name,
    size: sizeLabel,
    type: uploaded.type || detectedType,
    url: resolveAssetUrl(rawUrl),
  };
}

export async function getMyThoughts(
  params: { page?: number; limit?: number; status?: string; category?: string } = {},
  normalizeOpts: NormalizeThoughtOptions = {}
) {
  const res = await apiRequest<{ thoughts?: any[]; pagination?: any }>('/thoughts/my', {
    params,
  });
  const rawList = res.data?.thoughts || [];
  return {
    thoughts: rawList
      .map((t) => normalizeThought(t, normalizeOpts))
      .filter(Boolean) as Thought[],
    pagination: res.data?.pagination || null,
  };
}

export async function getAllThoughts(
  params: {
    page?: number;
    limit?: number;
    status?: string;
    category?: string;
    solverType?: string;
    q?: string;
  } = {},
  normalizeOpts: NormalizeThoughtOptions = {}
) {
  const res = await apiRequest<{ thoughts?: any[]; pagination?: any }>('/thoughts', {
    params,
  });
  const rawList = res.data?.thoughts || [];
  return {
    thoughts: rawList
      .map((t) => normalizeThought(t, normalizeOpts))
      .filter(Boolean) as Thought[],
    pagination: res.data?.pagination || null,
  };
}

export async function getThoughtById(
  thinkId: string,
  normalizeOpts: NormalizeThoughtOptions = {}
): Promise<Thought | null> {
  const res = await apiRequest<{ thought?: any }>(`/thoughts/${thinkId}`);
  return normalizeThought(res.data?.thought, normalizeOpts);
}

export async function saveThink(
  thinkData: {
    name?: string;
    clientName?: string;
    email?: string;
    clientEmail?: string;
    title: string;
    description?: string;
    message?: string;
    category?: string | null;
    solverType?: string;
    urgency?: string;
    tags?: string[];
    attachments?: Attachment[];
  },
  normalizeOpts: NormalizeThoughtOptions = {}
): Promise<Thought> {
  const title = (thinkData.title || '').trim();
  const description = (thinkData.description || '').trim();
  const message = (thinkData.message || description || title).trim().slice(0, 3000);
  const displayCategory = thinkData.category || 'General Consultation';
  const backendCategory = mapCategoryToBackend(displayCategory);
  const urgency = mapUrgencyToBackend(thinkData.urgency);

  const baseTags = Array.isArray(thinkData.tags) ? thinkData.tags : [];
  const mergedTags = Array.from(new Set([displayCategory, ...baseTags].filter(Boolean)));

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

  const res = await apiRequest<{ thought: any }>('/thoughts', {
    method: 'POST',
    data: payload,
  });

  const normalized = normalizeThought(res.data?.thought, normalizeOpts);
  if (!normalized) throw new Error('Invalid thought returned from server.');
  return normalized;
}

export async function acceptThink(
  thinkId: string,
  normalizeOpts: NormalizeThoughtOptions = {}
) {
  const res = await apiRequest<{
    thought?: any;
    conversation?: any;
    alreadyAccepted?: boolean;
  }>(`/thoughts/${thinkId}/accept`, {
    method: 'POST',
    data: {},
  });

  const conversation = res.data?.conversation
    ? normalizeConversation(res.data.conversation)
    : null;
  const think = res.data?.thought
    ? normalizeThought(
        {
          ...res.data.thought,
          assignedConsultantName:
            res.data.thought.assignedConsultantName || conversation?.consultantName,
          assignedConsultantAvatar:
            res.data.thought.assignedConsultantAvatar || conversation?.consultantAvatar,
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

export async function updateThinkStatus(
  thinkId: string,
  updates: {
    status: string;
    solution?: any;
    aiResponse?: string;
    aiDiagnosticPlan?: string[];
  },
  normalizeOpts: NormalizeThoughtOptions = {}
): Promise<Thought | null> {
  const body: Record<string, any> = {
    status: updates.status,
  };
  if (updates.solution !== undefined) body.solution = updates.solution;
  if (updates.aiResponse !== undefined) body.aiResponse = updates.aiResponse;
  if (updates.aiDiagnosticPlan !== undefined) {
    body.aiDiagnosticPlan = updates.aiDiagnosticPlan;
  }

  const res = await apiRequest<{ thought?: any }>(`/thoughts/${thinkId}/status`, {
    method: 'PATCH',
    data: body,
  });

  return normalizeThought(res.data?.thought, normalizeOpts);
}

export async function toggleSavedThoughtOnServer(thoughtId: string) {
  const res = await apiRequest<{ isSaved?: boolean; savedThoughts?: string[] }>(
    `/thoughts/${thoughtId}/save`,
    {
      method: 'POST',
      data: {},
    }
  );
  return {
    isSaved: Boolean(res.data?.isSaved),
    savedThoughts: (res.data?.savedThoughts || []).map(String),
  };
}

export async function createReply({
  thoughtId,
  message,
  responderType = 'consultant',
  actionChecklist = [],
}: {
  thoughtId: string;
  message: string;
  responderType?: string;
  actionChecklist?: string[];
}) {
  const res = await apiRequest<{
    reply?: any;
    thought?: any;
    emailNotification?: any;
  }>('/replies', {
    method: 'POST',
    data: {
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

export async function getRepliesForThought(thoughtId: string): Promise<ReplyOrSolution[]> {
  const res = await apiRequest<{ replies?: any[] }>(`/replies/${thoughtId}`);
  const replies = res.data?.replies || [];
  return replies.map((r) => normalizeReply(r)).filter(Boolean) as ReplyOrSolution[];
}
