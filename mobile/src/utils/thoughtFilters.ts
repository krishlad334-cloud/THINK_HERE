import { Thought, User } from '@/types';

export function isClientThought(thought: Thought | null | undefined, user: User | null | undefined): boolean {
  if (!thought || !user) return false;
  const thoughtUserId = thought.clientId;
  if (thoughtUserId && user.id) {
    return String(thoughtUserId) === String(user.id);
  }
  if (user.email && thought.clientEmail) {
    return thought.clientEmail.toLowerCase() === user.email.toLowerCase();
  }
  return false;
}

export function isConsultantThought(thought: Thought | null | undefined, user: User | null | undefined): boolean {
  if (!thought || !user?.id) return false;
  const consId = thought.consultantId || thought.assignedConsultantId;
  return Boolean(consId && String(consId) === String(user.id));
}
