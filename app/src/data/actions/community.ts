// Community: posts, replies, likes, moderation; notices (publish/schedule/pin);
// news; polls; leader elections (nominate / approve / vote / close).

import { events } from '../../lib/events.ts';
import { ELECTION_RULES, addMonths, daysBetween } from '../rules.ts';
import { runTx, type Result, type Tx } from '../store.ts';
import type { Election, ID, NewsItem, Notice, Poll, Post } from '../types.ts';
import { audit, requireStaff, requireUser } from './admin.ts';
import { notify } from './notifications.ts';

const BANNED = /\b(scam|fraud|nid\s*\d{10,})\b/i;

function cleanText(tx: Tx, text: string, max = 2000): string {
  const t = text?.trim() ?? '';
  if (t.length < 2) tx.fail('INVALID', 'Write something first.');
  if (t.length > max) tx.fail('TOO_LONG', `Keep it under ${max} characters.`);
  return t;
}

// ---------- posts ----------

export function createPost(userId: ID, channel: Post['channel'], text: string): Result<Post> {
  return runTx(
    'post.create',
    (tx: Tx) => {
      const u = requireUser(tx, userId);
      if (u.kyc.status !== 'approved') tx.fail('KYC_REQUIRED', 'Community posting opens after KYC approval.');
      if (channel !== 'general' && !tx.s.properties[channel]) tx.fail('NOT_FOUND', 'Channel not found.');
      const body = cleanText(tx, text);
      const post: Post = { id: tx.id('post'), channel, authorId: userId, text: body, createdAt: tx.now, likes: 0, likedBy: [], replies: [], hidden: BANNED.test(body) };
      tx.put('posts', post);
      return post;
    },
    { targetId: userId },
  );
}

export function replyToPost(userId: ID, postId: ID, text: string): Result<Post> {
  return runTx(
    'post.reply',
    (tx: Tx) => {
      const u = requireUser(tx, userId) ?? tx.s.staff[userId];
      if (u.role !== 'admin' && u.kyc.status !== 'approved') tx.fail('KYC_REQUIRED', 'Community posting opens after KYC approval.');
      const p = tx.s.posts[postId];
      if (!p) tx.fail('NOT_FOUND', 'Post not found.');
      const body = cleanText(tx, text, 1000);
      return tx.patch('posts', postId, { replies: [...p.replies, { id: tx.id('rep'), authorId: userId, text: body, createdAt: tx.now }] });
    },
    { targetId: postId },
  );
}

export function toggleLike(userId: ID, postId: ID): Result<Post> {
  return runTx(
    'post.like',
    (tx: Tx) => {
      const p = tx.s.posts[postId];
      if (!p) tx.fail('NOT_FOUND', 'Post not found.');
      const likedBy = p.likedBy ?? [];
      const has = likedBy.includes(userId);
      return tx.patch('posts', postId, { likedBy: has ? likedBy.filter((x) => x !== userId) : [...likedBy, userId], likes: Math.max(0, p.likes + (has ? -1 : 1)) });
    },
    { targetId: postId },
  );
}

export function setPostHidden(actorId: ID, postId: ID, hidden: boolean, note?: string): Result<Post> {
  return runTx(
    'post.hide',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'community.moderate');
      const p = tx.s.posts[postId];
      if (!p) tx.fail('NOT_FOUND', 'Post not found.');
      if (hidden && !note?.trim()) tx.fail('NOTE_REQUIRED', 'Give the moderation reason.');
      const next = tx.patch('posts', postId, { hidden });
      audit.log(tx, { actorId, action: hidden ? 'post.hide' : 'post.unhide', targetType: 'post', targetId: postId, note });
      if (hidden) notify(tx, p.authorId, 'broadcast', { title: 'Your post was hidden', body: note ?? '' }, { channels: ['in_app'] });
      return next;
    },
    { actorId, targetId: postId },
  );
}

export function deletePost(actorId: ID, postId: ID, note: string): Result<void> {
  return runTx(
    'post.delete',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'community.moderate');
      if (!tx.s.posts[postId]) tx.fail('NOT_FOUND', 'Post not found.');
      if (!note?.trim()) tx.fail('NOTE_REQUIRED', 'Give the moderation reason.');
      tx.del('posts', postId);
      audit.log(tx, { actorId, action: 'post.delete', targetType: 'post', targetId: postId, note });
    },
    { actorId, targetId: postId },
  );
}

// ---------- notices ----------

export interface NoticeInput {
  title: string;
  titleBn?: string;
  body: string;
  bodyBn?: string;
  source: Notice['source'];
  propertyId?: ID;
  pinned?: boolean;
  /** Future ISO date to schedule; omitted = publish now. */
  scheduledFor?: string;
  expiresAt?: string;
  /** Also notify holders/owners (in_app + email). Default true for property notices. */
  notifyUsers?: boolean;
}

export function publishNotice(actorId: ID, input: NoticeInput): Result<Notice> {
  return runTx(
    'notice.publish',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'notices.publish');
      if (!input.title?.trim() || !input.body?.trim()) tx.fail('INVALID', 'Title and body are required.');
      if (input.propertyId && !tx.s.properties[input.propertyId]) tx.fail('NOT_FOUND', 'Property not found.');
      const scheduled = input.scheduledFor && new Date(input.scheduledFor).getTime() > tx.nowMs ? input.scheduledFor : undefined;
      const notice: Notice = { id: tx.id('ntc'), title: input.title.trim(), titleBn: input.titleBn, body: input.body.trim(), bodyBn: input.bodyBn?.trim() || undefined, source: input.source, propertyId: input.propertyId, pinned: !!input.pinned, publishedAt: scheduled ?? tx.now, scheduledFor: scheduled, expiresAt: input.expiresAt };
      tx.put('notices', notice);
      audit.log(tx, { actorId, action: scheduled ? 'notice.schedule' : 'notice.publish', targetType: 'notice', targetId: notice.id, after: { title: notice.title, propertyId: notice.propertyId, scheduledFor: scheduled } });
      if (!scheduled) {
        tx.push('news', { id: tx.id('news'), text: notice.title, textBn: notice.titleBn, source: notice.source === 'admin' ? 'admin' : notice.source, propertyId: notice.propertyId, at: tx.now, importance: notice.pinned ? 'high' : 'normal' }, 'start');
        const shouldNotify = input.notifyUsers ?? !!input.propertyId;
        if (shouldNotify) {
          const targets = input.propertyId
            ? Array.from(new Set(Object.values(tx.s.lots).filter((l) => l.propertyId === input.propertyId && l.status !== 'sold').map((l) => l.userId)))
            : Object.values(tx.s.users).filter((u) => u.registrationStatus === 'approved').map((u) => u.id);
          for (const id of targets.slice(0, 500)) notify(tx, id, 'notice_published', { title: notice.title, body: notice.body }, { channels: ['in_app', 'email'] });
        }
        tx.defer(() => events.emit('live', { type: 'notice', notice }));
      }
      return notice;
    },
    { actorId },
  );
}

export function updateNotice(actorId: ID, noticeId: ID, patch: Partial<Omit<Notice, 'id'>>): Result<Notice> {
  return runTx(
    'notice.update',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'notices.publish');
      const before = tx.s.notices[noticeId];
      if (!before) tx.fail('NOT_FOUND', 'Notice not found.');
      const next = tx.patch('notices', noticeId, patch);
      audit.log(tx, { actorId, action: 'notice.update', targetType: 'notice', targetId: noticeId, before: { title: before.title, pinned: before.pinned }, after: patch });
      return next;
    },
    { actorId, targetId: noticeId },
  );
}

export function pinNotice(actorId: ID, noticeId: ID, pinned: boolean): Result<Notice> {
  return updateNotice(actorId, noticeId, { pinned });
}

export function deleteNotice(actorId: ID, noticeId: ID): Result<void> {
  return runTx(
    'notice.delete',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'notices.publish');
      if (!tx.s.notices[noticeId]) tx.fail('NOT_FOUND', 'Notice not found.');
      tx.del('notices', noticeId);
      audit.log(tx, { actorId, action: 'notice.delete', targetType: 'notice', targetId: noticeId });
    },
    { actorId, targetId: noticeId },
  );
}

/** Per-user read state for the notice board (User.readNoticeIds). Accepts one id or many. */
export function markNoticeRead(userId: ID, noticeId: ID | ID[]): Result<ID[]> {
  return runTx(
    'notice.read',
    (tx: Tx) => {
      const u = requireUser(tx, userId);
      const ids = Array.isArray(noticeId) ? noticeId : [noticeId];
      const set = new Set(u.readNoticeIds ?? []);
      let changed = false;
      for (const id of ids) {
        if (!tx.s.notices[id] || set.has(id)) continue;
        set.add(id);
        changed = true;
      }
      const readNoticeIds = Array.from(set);
      if (changed) tx.patch('users', userId, { readNoticeIds });
      return readNoticeIds;
    },
    { targetId: userId },
  );
}

/** Housekeeping: scheduled notices whose time has come are announced (engine calls this). */
export function releaseScheduledNotices(tx: Tx): Notice[] {
  const released: Notice[] = [];
  for (const n of Object.values(tx.s.notices)) {
    if (n.scheduledFor && new Date(n.scheduledFor).getTime() <= tx.nowMs) {
      const next = tx.patch('notices', n.id, { scheduledFor: undefined, publishedAt: n.scheduledFor });
      tx.push('news', { id: tx.id('news'), text: n.title, textBn: n.titleBn, source: n.source, propertyId: n.propertyId, at: tx.now, importance: 'normal' }, 'start');
      released.push(next);
      tx.defer(() => events.emit('live', { type: 'notice', notice: next }));
    }
  }
  return released;
}

// ---------- news ----------

export function publishNews(actorId: ID, input: Omit<NewsItem, 'id' | 'at'> & { at?: string }): Result<NewsItem> {
  return runTx(
    'news.publish',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'news.publish');
      if (!input.text?.trim()) tx.fail('INVALID', 'Text is required.');
      const item: NewsItem = { ...input, id: tx.id('news'), text: input.text.trim(), at: input.at ?? tx.now };
      tx.push('news', item, 'start');
      audit.log(tx, { actorId, action: 'news.publish', targetType: 'news', targetId: item.id, after: { text: item.text, importance: item.importance } });
      tx.defer(() => events.emit('live', { type: 'news', item }));
      return item;
    },
    { actorId },
  );
}

export function deleteNews(actorId: ID, newsId: ID): Result<void> {
  return runTx(
    'news.delete',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'news.publish');
      tx.setArray('news', tx.s.news.filter((n) => n.id !== newsId));
      audit.log(tx, { actorId, action: 'news.delete', targetType: 'news', targetId: newsId });
    },
    { actorId, targetId: newsId },
  );
}

// ---------- polls ----------

export function createPoll(actorId: ID, question: string, options: string[], closesAt: string): Result<Poll> {
  return runTx(
    'poll.create',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'community.moderate');
      if (!question?.trim()) tx.fail('INVALID', 'Question is required.');
      const opts = options.map((o) => o.trim()).filter(Boolean);
      if (opts.length < 2) tx.fail('INVALID', 'At least two options.');
      const poll: Poll = { id: tx.id('poll'), question: question.trim(), options: opts.map((text, i) => ({ id: `o${i + 1}`, text, votes: 0 })), closesAt, votedUserIds: [] };
      tx.put('polls', poll);
      audit.log(tx, { actorId, action: 'poll.create', targetType: 'poll', targetId: poll.id, after: { question } });
      return poll;
    },
    { actorId },
  );
}

export function votePoll(userId: ID, pollId: ID, optionId: ID): Result<Poll> {
  return runTx(
    'poll.vote',
    (tx: Tx) => {
      const u = requireUser(tx, userId);
      if (u.kyc.status !== 'approved') tx.fail('KYC_REQUIRED', 'Voting opens after KYC approval.');
      const poll = tx.s.polls[pollId];
      if (!poll) tx.fail('NOT_FOUND', 'Poll not found.');
      if (new Date(poll.closesAt).getTime() < tx.nowMs) tx.fail('CLOSED', 'This poll is closed.');
      if (poll.votedUserIds.includes(userId)) tx.fail('ALREADY_VOTED', 'You have already voted.');
      if (!poll.options.some((o) => o.id === optionId)) tx.fail('NOT_FOUND', 'Option not found.');
      return tx.patch('polls', pollId, { options: poll.options.map((o) => (o.id === optionId ? { ...o, votes: o.votes + 1 } : o)), votedUserIds: [...poll.votedUserIds, userId] });
    },
    { targetId: pollId },
  );
}

export function closePoll(actorId: ID, pollId: ID): Result<Poll> {
  return runTx(
    'poll.close',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'community.moderate');
      if (!tx.s.polls[pollId]) tx.fail('NOT_FOUND', 'Poll not found.');
      const next = tx.patch('polls', pollId, { closesAt: tx.now });
      audit.log(tx, { actorId, action: 'poll.close', targetType: 'poll', targetId: pollId });
      return next;
    },
    { actorId, targetId: pollId },
  );
}

// ---------- elections ----------

function holdingDays(tx: Tx, userId: ID): number {
  let earliest: string | undefined;
  for (const l of Object.values(tx.s.lots)) if (l.userId === userId && l.status !== 'sold' && (!earliest || l.purchasedAt < earliest)) earliest = l.purchasedAt;
  return earliest ? daysBetween(earliest, tx.now) : -1;
}

export function createElection(actorId: ID, input: { title: string; nominationsOpenAt?: string; votingOpensAt: string; votingClosesAt: string }): Result<Election> {
  return runTx(
    'election.create',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'elections.manage');
      if (Object.values(tx.s.elections).some((e) => e.status !== 'closed')) tx.fail('ACTIVE', 'Close the current election first.');
      const election: Election = { id: tx.id('election'), title: input.title, nominationsOpenAt: input.nominationsOpenAt ?? tx.now, votingOpensAt: input.votingOpensAt, votingClosesAt: input.votingClosesAt, candidates: [], votedUserIds: [], status: 'nominations' };
      tx.put('elections', election);
      audit.log(tx, { actorId, action: 'election.create', targetType: 'election', targetId: election.id, after: input });
      return election;
    },
    { actorId },
  );
}

/** Nominate a candidate (self or another member). Self-nomination registers the candidate with a statement. */
export function nominate(userId: ID, electionId: ID, candidateUserId: ID, statement?: string): Result<Election> {
  return runTx(
    'election.nominate',
    (tx: Tx) => {
      const u = requireUser(tx, userId);
      if (u.kyc.status !== 'approved') tx.fail('KYC_REQUIRED', 'Nominations open after KYC approval.');
      const e = tx.s.elections[electionId];
      if (!e) tx.fail('NOT_FOUND', 'Election not found.');
      if (e.status !== 'nominations') tx.fail('CLOSED', 'Nominations are closed.');
      const cand = tx.s.users[candidateUserId];
      if (!cand || cand.kyc.status !== 'approved') tx.fail('INELIGIBLE', 'Candidate must be a KYC-approved member.');
      if (holdingDays(tx, candidateUserId) < ELECTION_RULES.candidateMinHoldDays) tx.fail('INELIGIBLE', `Candidates must have held shares for at least ${ELECTION_RULES.candidateMinHoldDays} days.`);
      const existing = e.candidates.find((c) => c.userId === candidateUserId);
      let candidates = e.candidates;
      if (!existing) {
        if (candidateUserId !== userId && !statement) tx.fail('STATEMENT_REQUIRED', 'The candidate must accept with a statement first (self-nominate).');
        candidates = [...e.candidates, { userId: candidateUserId, statement: statement ?? '', nominations: candidateUserId === userId ? 0 : 1, approved: false, votes: 0 }];
      } else {
        if (candidateUserId === userId) tx.fail('SELF', 'You cannot nominate yourself twice.');
        candidates = e.candidates.map((c) => (c.userId === candidateUserId ? { ...c, nominations: c.nominations + 1 } : c));
      }
      return tx.patch('elections', electionId, { candidates });
    },
    { targetId: electionId },
  );
}

export function approveCandidate(actorId: ID, electionId: ID, candidateUserId: ID, approved: boolean, note?: string): Result<Election> {
  return runTx(
    'election.approve',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'elections.manage');
      const e = tx.s.elections[electionId];
      if (!e) tx.fail('NOT_FOUND', 'Election not found.');
      const c = e.candidates.find((x) => x.userId === candidateUserId);
      if (!c) tx.fail('NOT_FOUND', 'Candidate not found.');
      if (approved && c.nominations < ELECTION_RULES.nominationsRequired && !note?.trim()) tx.fail('NOMINATIONS', `Candidate has ${c.nominations}/${ELECTION_RULES.nominationsRequired} nominations; add a note to approve anyway.`);
      const next = tx.patch('elections', electionId, { candidates: e.candidates.map((x) => (x.userId === candidateUserId ? { ...x, approved } : x)) });
      audit.log(tx, { actorId, action: approved ? 'election.candidate.approve' : 'election.candidate.reject', targetType: 'election', targetId: electionId, after: { candidateUserId }, note });
      notify(tx, candidateUserId, 'broadcast', { title: approved ? 'Your candidacy is approved' : 'Your candidacy was not approved', body: note ?? e.title }, { channels: ['in_app', 'email'] });
      return next;
    },
    { actorId, targetId: electionId },
  );
}

export function openVoting(actorId: ID, electionId: ID): Result<Election> {
  return runTx(
    'election.open',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'elections.manage');
      const e = tx.s.elections[electionId];
      if (!e) tx.fail('NOT_FOUND', 'Election not found.');
      if (e.status !== 'nominations') tx.fail('INVALID_STATE', `Election is ${e.status}.`);
      if (e.candidates.filter((c) => c.approved).length < 2) tx.fail('CANDIDATES', 'At least two approved candidates are needed.');
      const next = tx.patch('elections', electionId, { status: 'voting', votingOpensAt: tx.now });
      audit.log(tx, { actorId, action: 'election.open', targetType: 'election', targetId: electionId });
      tx.push('news', { id: tx.id('news'), text: `${e.title}: voting is open.`, source: 'admin', at: tx.now, importance: 'high' }, 'start');
      return next;
    },
    { actorId, targetId: electionId },
  );
}

export function voteElection(userId: ID, electionId: ID, candidateUserId: ID): Result<Election> {
  return runTx(
    'election.vote',
    (tx: Tx) => {
      const u = requireUser(tx, userId);
      if (u.kyc.status !== 'approved') tx.fail('KYC_REQUIRED', 'Voting opens after KYC approval.');
      const e = tx.s.elections[electionId];
      if (!e) tx.fail('NOT_FOUND', 'Election not found.');
      if (e.status !== 'voting' || new Date(e.votingClosesAt).getTime() < tx.nowMs) tx.fail('CLOSED', 'Voting is not open.');
      if (e.votedUserIds.includes(userId)) tx.fail('ALREADY_VOTED', 'You have already voted. One person, one vote.');
      if (holdingDays(tx, userId) < ELECTION_RULES.voterMinHoldDays) tx.fail('INELIGIBLE', `Voters must have held at least one share for ${ELECTION_RULES.voterMinHoldDays} days.`);
      const c = e.candidates.find((x) => x.userId === candidateUserId && x.approved);
      if (!c) tx.fail('NOT_FOUND', 'Candidate not found or not approved.');
      return tx.patch('elections', electionId, { candidates: e.candidates.map((x) => (x.userId === candidateUserId ? { ...x, votes: x.votes + 1 } : x)), votedUserIds: [...e.votedUserIds, userId] });
    },
    { targetId: electionId },
  );
}

export function closeElection(actorId: ID, electionId: ID): Result<Election> {
  return runTx(
    'election.close',
    (tx: Tx) => {
      requireStaff(tx, actorId, 'elections.manage');
      const e = tx.s.elections[electionId];
      if (!e) tx.fail('NOT_FOUND', 'Election not found.');
      if (e.status === 'closed') tx.fail('INVALID_STATE', 'Already closed.');
      const winner = [...e.candidates].filter((c) => c.approved).sort((a, b) => b.votes - a.votes)[0];
      const next = tx.patch('elections', electionId, { status: 'closed', votingClosesAt: tx.now, winnerId: winner?.userId, termEndsAt: winner ? addMonths(tx.now, ELECTION_RULES.termMonths) : undefined });
      const eligible = Object.values(tx.s.users).filter((u) => u.kyc.status === 'approved').length;
      audit.log(tx, { actorId, action: 'election.close', targetType: 'election', targetId: electionId, after: { winnerId: winner?.userId, votes: e.votedUserIds.length, turnoutPct: eligible ? Math.round((e.votedUserIds.length / eligible) * 100) : 0 } });
      if (winner) {
        const w = tx.s.users[winner.userId];
        tx.push('news', { id: tx.id('news'), text: `${e.title}: ${w?.name ?? 'the winner'} elected community leader with ${winner.votes} votes.`, source: 'admin', at: tx.now, importance: 'high' }, 'start');
        notify(tx, winner.userId, 'broadcast', { title: 'You are elected community leader', body: `Term ends ${next.termEndsAt?.slice(0, 10)}.` });
      }
      return next;
    },
    { actorId, targetId: electionId },
  );
}
