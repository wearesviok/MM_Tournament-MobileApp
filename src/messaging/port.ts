/**
 * MESSAGES INTEGRATION LAYER.
 *
 * The Tournament app has no Messages module of its own (the backend design lists messaging as out of scope; the
 * Sports app `mera-maidaan-mobile` owns the Messages service: `/me/conversations`, `/conversations/{id}/messages`).
 * Every feature that needs chat (Squad first) talks ONLY to this port, so there is one messaging system:
 * - today: `inAppMessages` (src/messaging/inAppMessages.ts), an in-app adapter with the same conversation/message shape;
 * - later: an adapter over the shared Messages service. Swap the export in src/messaging/index.ts; callers stay unchanged.
 *
 * Access is membership-based: only members of a conversation can read or send. Squad grants access on join and
 * revokes it on leave/removal, through `addMember` / `removeMember`.
 */
export type ConversationKind = 'direct' | 'group';

export type ConversationSummary = {
  id: string;
  kind: ConversationKind;
  title: string;
  /** e.g. `squad:<id>` for a squad's group chat. */
  key: string | null;
  memberCount: number;
  lastMessage: { text: string; senderId: string; senderName: string; sentAt: string } | null;
  archived: boolean;
  /** Messages from others this member has not opened yet. */
  unread: number;
};

export type Message = { id: string; conversationId: string; senderId: string; senderName: string; text: string; sentAt: string };
export type MessagesPage = { messages: Message[]; nextBefore: string | null };

export class MessagingError extends Error {
  constructor(
    public readonly code: 'FORBIDDEN' | 'NOT_FOUND' | 'VALIDATION' | 'ARCHIVED',
    message: string,
  ) {
    super(message);
    this.name = 'MessagingError';
  }
}

export interface MessagingPort {
  /** Idempotent by `key`: calling again returns the same conversation (members are merged in). */
  createGroup(input: { key: string; title: string; memberIds: string[] }): string;
  renameGroup(conversationId: string, title: string): void;
  addMember(conversationId: string, userId: string): void;
  removeMember(conversationId: string, userId: string): void;
  /** Read-only from now on (e.g. the squad was archived). */
  archive(conversationId: string): void;
  /** One conversation per pair of users. */
  openDirect(a: string, b: string): string;
  isMember(conversationId: string, userId: string): boolean;
  /** Throws FORBIDDEN unless `userId` is a member. */
  getConversation(conversationId: string, userId: string): ConversationSummary;
  listMessages(conversationId: string, userId: string, query?: { before?: string; limit?: number }): MessagesPage;
  send(conversationId: string, sender: { id: string; name: string }, text: string, clientMessageId?: string): Message;
  listForUser(userId: string): ConversationSummary[];
  /** This member has seen everything sent so far. */
  markRead(conversationId: string, userId: string): void;
}
