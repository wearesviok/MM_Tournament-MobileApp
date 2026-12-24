import { MessagingError, type ConversationSummary, type Message, type MessagingPort } from './port';

type ConvRow = {
  id: string;
  kind: 'direct' | 'group';
  key: string | null;
  title: string;
  members: Set<string>;
  messages: Message[];
  archived: boolean;
  /** Idempotency keys of messages already accepted (retries never duplicate). */
  clientIds: Set<string>;
  /** Per member: how many of the messages they have seen. */
  seen: Map<string, number>;
};

/**
 * In-app adapter for the Messages port: conversations and messages kept in memory (reset on reload), with the same
 * membership rules the shared Messages service enforces. Replace with an HTTP adapter when the app is wired to it.
 */
/** `dump` / `restore` let the Squad server keep conversations between restarts. */
export function createInAppMessages(): MessagingPort & { reset(): void; dump(): unknown; restore(saved: unknown): void; forget(userId: string): void } {
  let convs = new Map<string, ConvRow>();
  let byKey = new Map<string, string>();
  let seq = 0;
  const nextId = (p: string) => `${p}-${++seq}`;

  const find = (id: string) => {
    const c = convs.get(id);
    if (!c) throw new MessagingError('NOT_FOUND', 'This conversation no longer exists.');
    return c;
  };
  const guard = (c: ConvRow, userId: string) => {
    if (!c.members.has(userId)) throw new MessagingError('FORBIDDEN', 'Only members can open this conversation.');
  };
  const summary = (c: ConvRow, userId: string): ConversationSummary => {
    const last = c.messages.at(-1);
    return {
      id: c.id,
      kind: c.kind,
      title: c.title,
      key: c.key,
      memberCount: c.members.size,
      lastMessage: last ? { text: last.text, senderId: last.senderId, senderName: last.senderName, sentAt: last.sentAt } : null,
      archived: c.archived,
      unread: c.messages.slice(c.seen.get(userId) ?? 0).filter((m) => m.senderId !== userId).length,
    };
  };

  return {
    dump() {
      return { convs, byKey, seq };
    },
    restore(saved) {
      ({ convs, byKey, seq } = saved as { convs: typeof convs; byKey: typeof byKey; seq: number });
    },
    /** A deleted account: its messages go, and nobody can write to it again. */
    forget(userId) {
      for (const c of convs.values()) {
        c.messages = c.messages.filter((m) => m.senderId !== userId);
        if (c.members.delete(userId) && c.key?.startsWith('direct:')) c.archived = true;
      }
    },
    reset() {
      convs = new Map();
      byKey = new Map();
    },
    createGroup({ key, title, memberIds }) {
      const existing = byKey.get(key);
      if (existing) {
        const c = find(existing);
        memberIds.forEach((m) => c.members.add(m));
        c.archived = false;
        return c.id;
      }
      const id = nextId('conv');
      convs.set(id, { id, kind: 'group', key, title, members: new Set(memberIds), messages: [], archived: false, clientIds: new Set(), seen: new Map() });
      byKey.set(key, id);
      return id;
    },
    renameGroup(id, title) {
      find(id).title = title;
    },
    addMember(id, userId) {
      find(id).members.add(userId);
    },
    removeMember(id, userId) {
      find(id).members.delete(userId);
    },
    archive(id) {
      find(id).archived = true;
    },
    openDirect(a, b) {
      const key = `direct:${[a, b].sort().join(':')}`;
      const existing = byKey.get(key);
      if (existing) return existing;
      const id = nextId('dm');
      convs.set(id, { id, kind: 'direct', key, title: '', members: new Set([a, b]), messages: [], archived: false, clientIds: new Set(), seen: new Map() });
      byKey.set(key, id);
      return id;
    },
    isMember(id, userId) {
      return !!convs.get(id)?.members.has(userId);
    },
    getConversation(id, userId) {
      const c = find(id);
      guard(c, userId);
      return summary(c, userId);
    },
    listMessages(id, userId, { before, limit = 50 } = {}) {
      const c = find(id);
      guard(c, userId);
      const end = before ? Math.max(0, c.messages.findIndex((m) => m.id === before)) : c.messages.length;
      const start = Math.max(0, end - Math.min(100, Math.max(1, limit)));
      return { messages: c.messages.slice(start, end), nextBefore: start > 0 ? c.messages[start]!.id : null };
    },
    send(id, sender, text, clientMessageId) {
      const c = find(id);
      guard(c, sender.id);
      if (c.archived) throw new MessagingError('ARCHIVED', 'This conversation is closed.');
      const body = text.trim();
      if (!body) throw new MessagingError('VALIDATION', 'Message is empty.');
      if (body.length > 2000) throw new MessagingError('VALIDATION', 'Message is too long (2000 characters max).');
      if (clientMessageId && c.clientIds.has(clientMessageId)) return c.messages.find((m) => m.id === `${id}:${clientMessageId}`)!;
      const msg: Message = {
        id: clientMessageId ? `${id}:${clientMessageId}` : nextId('msg'),
        conversationId: id,
        senderId: sender.id,
        senderName: sender.name,
        text: body,
        sentAt: new Date().toISOString(),
      };
      if (clientMessageId) c.clientIds.add(clientMessageId);
      c.messages.push(msg);
      return msg;
    },
    listForUser(userId) {
      return [...convs.values()].filter((c) => c.members.has(userId)).map((c) => summary(c, userId));
    },
    markRead(id, userId) {
      const c = find(id);
      guard(c, userId);
      c.seen.set(userId, c.messages.length);
    },
  };
}
