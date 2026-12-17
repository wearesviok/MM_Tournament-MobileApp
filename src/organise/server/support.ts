import { firstLine, SUPPORT_LIMITS, SUPPORT_TOPIC_IDS } from '@/support/config';
import type {
  FileRef,
  NewSupportRequest,
  NotificationEvent,
  NotificationTone,
  SupportAbout,
  SupportDiagnostics,
  SupportMessage,
  SupportRequest,
  SupportRequestSummary,
  SupportThread,
} from '../types';
import { OrganiseError } from './errors';
import type { Ctx } from './server';
import type { StoreData } from './store';

type Deps = {
  s: () => StoreData;
  iso: () => string;
  nowMs: () => number;
  id: (prefix: string) => string;
  requireUser: (ctx: Ctx) => { id: string; name: string };
  requireAdmin: (ctx: Ctx) => { id: string; name: string };
  notify: (userIds: string[], title: string, body: string, link: string | null, meta: { event: NotificationEvent; tone: NotificationTone } | null) => void;
  changed: <T>(x: T) => T;
  /** What the user can pick under "About": their tournaments, teams and matches. */
  aboutOptions: (ctx: Ctx) => Promise<SupportAbout[]>;
};

const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const ABOUT_TYPES = ['tournament', 'team', 'match'] as const;

/**
 * Help & support (the support_requests and support_messages tables). People read and write only their own requests;
 * Mera Maidaan support answers from the MM Admin console (`admin*`). Replies always notify: they are not
 * verification updates, so Profile's switch doesn't turn them off.
 */
export function createSupport(d: Deps) {
  const data = () => {
    const s = d.s();
    s.supportRequests ??= {};
    s.supportMessages ??= [];
    s.supportSeq ??= 0;
    return s as StoreData & Required<Pick<StoreData, 'supportRequests' | 'supportMessages' | 'supportSeq'>>;
  };
  const messagesOf = (requestId: string) => data().supportMessages.filter((m) => m.requestId === requestId);
  const titleOf = (r: SupportRequest) => firstLine(messagesOf(r.id).find((m) => m.sender === 'user')?.body ?? '') || 'Support request';
  const unreadOf = (r: SupportRequest) => messagesOf(r.id).filter((m) => m.sender === 'support' && (!r.lastReadAt || m.createdAt > r.lastReadAt)).length;
  const summary = (r: SupportRequest): SupportRequestSummary => ({
    id: r.id,
    number: r.number,
    topic: r.topic,
    about: r.about,
    status: r.status,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
    title: titleOf(r),
    unread: unreadOf(r),
  });
  const thread = (r: SupportRequest): SupportThread => structuredClone({ request: r, title: titleOf(r), messages: messagesOf(r.id) });
  /** Someone else's request reads as "not found", so ids can't be probed. */
  const own = (ctx: Ctx, requestId: string) => {
    const u = d.requireUser(ctx);
    const r = data().supportRequests[requestId];
    if (!r || r.userId !== u.id) throw new OrganiseError('NOT_FOUND', 'Request not found.');
    return r;
  };
  const anyRequest = (requestId: string) => {
    const r = data().supportRequests[requestId];
    if (!r) throw new OrganiseError('NOT_FOUND', 'Request not found.');
    return r;
  };
  const body = (v: unknown) => {
    const b = clean(v, SUPPORT_LIMITS.messageMax + 1);
    if (!b) throw new OrganiseError('VALIDATION', 'Write a short message.', { body: 'required' });
    if (b.length > SUPPORT_LIMITS.messageMax) throw new OrganiseError('VALIDATION', `Keep it under ${SUPPORT_LIMITS.messageMax} characters.`, { body: 'too_long' });
    return b;
  };
  const photos = (list: unknown): FileRef[] => {
    const files = Array.isArray(list) ? (list as FileRef[]) : [];
    if (files.length > SUPPORT_LIMITS.photosMax) throw new OrganiseError('VALIDATION', `Add up to ${SUPPORT_LIMITS.photosMax} photos.`, { attachments: 'too_many' });
    for (const f of files) {
      if (!f?.uri || !SUPPORT_LIMITS.photoTypes.includes(f.mimeType)) throw new OrganiseError('VALIDATION', 'Photos must be JPG, PNG, WEBP or HEIC.', { attachments: 'type' });
      if (f.sizeBytes > SUPPORT_LIMITS.photoBytes) throw new OrganiseError('VALIDATION', 'Each photo must be 5 MB or less.', { attachments: 'size' });
    }
    return files.map((f) => ({ uri: f.uri, name: clean(f.name, 120) || 'photo.jpg', mimeType: f.mimeType, sizeBytes: f.sizeBytes }));
  };
  const about = (a: SupportAbout | null | undefined): SupportAbout | null => {
    if (!a) return null;
    if (!ABOUT_TYPES.includes(a.type) || !clean(a.id, 80)) throw new OrganiseError('VALIDATION', 'Pick what it is about again.', { about: 'invalid' });
    return { type: a.type, id: clean(a.id, 80), label: clean(a.label, 120) };
  };
  const diagnostics = (x: SupportDiagnostics | null | undefined): SupportDiagnostics | null =>
    x ? { appVersion: clean(x.appVersion, 40), os: clean(x.os, 60), device: clean(x.device, 80), lastScreen: clean(x.lastScreen, 160) } : null;
  const post = (requestId: string, sender: 'user' | 'support', text: string, attachments: FileRef[]) => {
    const m: SupportMessage = { id: d.id('smsg'), requestId, sender, body: text, attachments, createdAt: d.iso() };
    data().supportMessages.push(m);
    return m;
  };

  return {
    /** GET /support/requests: the caller's requests, newest activity first. */
    async supportRequests(ctx: Ctx): Promise<SupportRequestSummary[]> {
      const u = d.requireUser(ctx);
      return Object.values(data().supportRequests)
        .filter((r) => r.userId === u.id)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .map(summary);
    },
    /** GET /support/unread: how many of the caller's requests have support replies they haven't opened (the Profile pill). */
    async supportUnread(ctx: Ctx): Promise<number> {
      const u = d.requireUser(ctx);
      return Object.values(data().supportRequests)
        .filter((r) => r.userId === u.id)
        .reduce((n, r) => n + unreadOf(r), 0);
    },
    /** GET /support/about-options: the caller's tournaments, teams and matches for "About". */
    async supportAboutOptions(ctx: Ctx): Promise<SupportAbout[]> {
      d.requireUser(ctx);
      return d.aboutOptions(ctx);
    },
    /** GET /support/requests/:id */
    async supportThread(ctx: Ctx, requestId: string): Promise<SupportThread> {
      return thread(own(ctx, requestId));
    },
    /** POST /support/requests/:id/read: opening a request marks its replies read. */
    async markSupportRead(ctx: Ctx, requestId: string): Promise<{ ok: true }> {
      const r = own(ctx, requestId);
      r.lastReadAt = d.iso();
      return d.changed({ ok: true });
    },
    /** POST /support/requests: a new request (5 an hour per person). Problems carry the app's diagnostics; other topics none. */
    async createSupportRequest(ctx: Ctx, input: NewSupportRequest): Promise<SupportThread> {
      const u = d.requireUser(ctx);
      if (!SUPPORT_TOPIC_IDS.includes(input?.topic)) throw new OrganiseError('VALIDATION', 'Pick a topic.', { topic: 'required' });
      const text = body(input.body);
      const files = photos(input.attachments);
      const hourAgo = new Date(d.nowMs() - 60 * 60 * 1000).toISOString();
      const recent = Object.values(data().supportRequests).filter((r) => r.userId === u.id && r.createdAt > hourAgo).length;
      if (recent >= SUPPORT_LIMITS.perHour) throw new OrganiseError('RATE_LIMITED', 'You’ve sent a lot of requests in the last hour. Reply to one of them, or try again later.');
      const at = d.iso();
      const r: SupportRequest = {
        id: d.id('sup'),
        number: `S-${1000 + ++data().supportSeq}`,
        userId: u.id,
        topic: input.topic,
        about: about(input.about),
        status: 'sent',
        diagnostics: input.topic === 'problem' ? diagnostics(input.diagnostics) : null,
        closedBy: null,
        createdAt: at,
        updatedAt: at,
        lastReadAt: at,
      };
      data().supportRequests[r.id] = r;
      post(r.id, 'user', text, files);
      return d.changed(thread(r));
    },
    /** POST /support/requests/:id/messages: the user's reply. Replying to a closed request reopens it. */
    async replySupportRequest(ctx: Ctx, requestId: string, text: string, attachments: FileRef[] = []): Promise<SupportThread> {
      const r = own(ctx, requestId);
      const b = body(text);
      const files = photos(attachments);
      post(r.id, 'user', b, files);
      r.status = 'sent';
      r.closedBy = null;
      r.updatedAt = r.lastReadAt = d.iso();
      return d.changed(thread(r));
    },
    /** POST /support/requests/:id/close: "Yes, close it". */
    async closeSupportRequest(ctx: Ctx, requestId: string): Promise<SupportThread> {
      const r = own(ctx, requestId);
      r.status = 'closed';
      r.closedBy = 'user';
      r.updatedAt = r.lastReadAt = d.iso();
      return d.changed(thread(r));
    },

    // ---------- MM support staff (MM Admin console) ----------
    /** Every request, those waiting for support first. */
    async adminSupportRequests(ctx: Ctx): Promise<(SupportRequestSummary & { userName: string; userId: string })[]> {
      d.requireAdmin(ctx);
      const rank = { sent: 0, replied: 1, closed: 2 } as const;
      return Object.values(data().supportRequests)
        .sort((a, b) => rank[a.status] - rank[b.status] || b.updatedAt.localeCompare(a.updatedAt))
        .map((r) => ({ ...summary(r), userId: r.userId, userName: d.s().users[r.userId]?.name ?? r.userId }));
    },
    async adminSupportThread(ctx: Ctx, requestId: string): Promise<SupportThread & { userName: string }> {
      d.requireAdmin(ctx);
      const r = anyRequest(requestId);
      return { ...thread(r), userName: d.s().users[r.userId]?.name ?? r.userId };
    },
    /** Support answers: the person gets "Support replied" (always sent; not a verification update). */
    async adminSupportReply(ctx: Ctx, requestId: string, text: string): Promise<SupportThread> {
      d.requireAdmin(ctx);
      const r = anyRequest(requestId);
      const b = body(text);
      post(r.id, 'support', b, []);
      r.status = 'replied';
      r.closedBy = null;
      r.updatedAt = d.iso();
      d.notify([r.userId], 'Support replied', firstLine(b, 120), `/support/${r.id}`, { event: 'support_reply', tone: 'info' });
      return d.changed(thread(r));
    },
    async adminSupportClose(ctx: Ctx, requestId: string): Promise<SupportThread> {
      d.requireAdmin(ctx);
      const r = anyRequest(requestId);
      if (r.status === 'closed') return thread(r);
      r.status = 'closed';
      r.closedBy = 'support';
      r.updatedAt = d.iso();
      d.notify([r.userId], 'Request closed', 'Reply if you still need help.', `/support/${r.id}`, { event: 'support_closed', tone: 'info' });
      return d.changed(thread(r));
    },
  };
}
