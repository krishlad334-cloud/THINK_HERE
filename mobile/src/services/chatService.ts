import { Attachment, Conversation, ForwardedFromMeta, ReplyPreviewMeta } from '@/types';
import { normalizeConversation, normalizeMessage } from '@/utils/normalizers';
import { apiRequest } from './apiClient';

export async function getConversations(): Promise<Conversation[]> {
  const res = await apiRequest<{ conversations?: any[] }>('/conversations');
  const list = res.data?.conversations || [];
  return list.map(normalizeConversation).filter(Boolean) as Conversation[];
}

export async function sendMessage(
  conversationId: string,
  text: string,
  attachments: Attachment[] = [],
  options: {
    replyTo?: ReplyPreviewMeta | null;
    forwardedFrom?: ForwardedFromMeta | null;
  } = {}
) {
  const cleanAttachments = (attachments || []).map((att) => ({
    name: att.name,
    size: att.size || '',
    type: att.type || 'document',
    url: att.url || '',
  }));

  const body: Record<string, any> = {
    text: (text || '').trim(),
    attachments: cleanAttachments,
  };

  if (options?.replyTo) {
    body.replyTo = {
      id: options.replyTo.id || null,
      senderId: options.replyTo.senderId || null,
      senderName: options.replyTo.senderName || 'Participant',
      text: String(options.replyTo.text || '').slice(0, 240),
      hasAttachments: Boolean(options.replyTo.hasAttachments),
    };
  }

  if (options?.forwardedFrom) {
    body.forwardedFrom = options.forwardedFrom;
  }

  const res = await apiRequest<{ message?: any; conversation?: any }>(
    `/conversations/${conversationId}/messages`,
    {
      method: 'POST',
      data: body,
    }
  );

  return {
    message: normalizeMessage(res.data?.message, conversationId),
    conversation: res.data?.conversation
      ? normalizeConversation(res.data.conversation)
      : null,
  };
}

export async function markMessagesAsRead(conversationId: string): Promise<number> {
  const res = await apiRequest<{ updatedCount?: number }>(
    `/conversations/${conversationId}/read`,
    { method: 'PATCH' }
  );
  return res.data?.updatedCount ?? 0;
}

export async function deleteMessage(conversationId: string, messageId: string): Promise<string> {
  const res = await apiRequest<{ deletedMessageId?: string }>(
    `/conversations/${conversationId}/messages/${messageId}`,
    { method: 'DELETE' }
  );
  return res.data?.deletedMessageId || messageId;
}
