import { useState } from 'react';
import { Heart, MessageCircle, Send, ShieldCheck } from 'lucide-react';
import { community, type Post, type User } from '@/data';
import { useStore } from '@/data';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Textarea } from '@/components/ui/Textarea';
import { cn } from '@/lib/cn';
import { useT } from '@/i18n/useT';
import { resolveImage } from '@/portal/lib/images';
import { displayName, useFmt, useResult } from '../shared/usePortal';

const MAX_POST = 2000;

export function Composer({ user, channel, canPost }: { user: User; channel: Post['channel']; canPost: boolean }) {
  const { t } = useT();
  const run = useResult();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    const res = community.createPost(user.id, channel, text);
    setBusy(false);
    if (run(res, t('portalC.community.posted'))) setText('');
  };
  return (
    <Card as="section" padding="sm">
      <form onSubmit={submit} className="flex gap-3">
        <Avatar name={user.name} src={resolveImage(user.avatarUrl, user.name)} size="sm" className="mt-1 hidden sm:inline-flex" />
        <div className="min-w-0 flex-1">
          <Textarea
            aria-label={t('community.post')}
            placeholder={canPost ? t('portalC.community.composerPlaceholder') : t('portalC.community.kycGate')}
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={2}
            maxLength={MAX_POST}
            showCount={text.length > MAX_POST * 0.8}
            disabled={!canPost}
          />
          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="text-xs text-text-3">{canPost ? t('portalC.community.guideline') : t('portalC.community.kycGate')}</span>
            <Button type="submit" size="sm" icon={<Send />} loading={busy} disabled={!canPost || text.trim().length < 2}>
              {t('community.post')}
            </Button>
          </div>
        </div>
      </form>
    </Card>
  );
}

function useAuthor(id: string): User | undefined {
  return useStore((st) => st.state.users[id] ?? st.state.staff[id]);
}

function AuthorLine({ authorId, at }: { authorId: string; at: string }) {
  const { t, lang } = useT();
  const fmt = useFmt();
  const author = useAuthor(authorId);
  const name = displayName(author, lang) || t('portalC.community.member');
  const isStaff = author?.role === 'admin';
  return (
    <div className="flex min-w-0 items-center gap-2">
      <Avatar name={name} src={resolveImage(author?.avatarUrl, name)} size="sm" />
      <div className="min-w-0 leading-tight">
        <p className="flex items-center gap-1.5 truncate text-sm font-medium">
          {name}
          {isStaff && (
            <Badge tone="brand" size="sm" icon={<ShieldCheck className="size-3" />}>
              {t('portalC.community.staff')}
            </Badge>
          )}
        </p>
        <time dateTime={at} className="text-xs text-text-3" title={fmt.dateTime(at)}>
          {fmt.relative(at)}
        </time>
      </div>
    </div>
  );
}

export function PostCard({ post, user, canPost }: { post: Post; user: User; canPost: boolean }) {
  const { t } = useT();
  const fmt = useFmt();
  const run = useResult();
  const [open, setOpen] = useState(false);
  const [reply, setReply] = useState('');
  const liked = (post.likedBy ?? []).includes(user.id);

  const toggleLike = () => run(community.toggleLike(user.id, post.id));
  const sendReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (run(community.replyToPost(user.id, post.id, reply))) setReply('');
  };

  return (
    <Card as="article" padding="sm" className="lp-fade-up">
      <AuthorLine authorId={post.authorId} at={post.createdAt} />
      <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-text">{post.text}</p>
      <div className="mt-3 flex items-center gap-1">
        <Button variant="ghost" size="xs" onClick={toggleLike} aria-pressed={liked} icon={<Heart className={cn(liked && 'fill-danger text-danger')} />}>
          {fmt.number(post.likes)}
        </Button>
        <Button variant="ghost" size="xs" onClick={() => setOpen((v) => !v)} aria-expanded={open} icon={<MessageCircle />}>
          {post.replies.length ? t('portalC.community.replies', { n: post.replies.length }) : t('community.reply')}
        </Button>
      </div>
      {open && (
        <div className="mt-3 space-y-3 border-t border-line pt-3">
          {post.replies.map((r) => (
            <div key={r.id} className="rounded-md bg-surface-2 p-3">
              <AuthorLine authorId={r.authorId} at={r.createdAt} />
              <p className="mt-2 whitespace-pre-line text-sm text-text">{r.text}</p>
            </div>
          ))}
          <form onSubmit={sendReply} className="flex items-end gap-2">
            <Textarea
              aria-label={t('community.reply')}
              placeholder={canPost ? t('portalC.community.replyPlaceholder') : t('portalC.community.kycGate')}
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              rows={1}
              maxLength={1000}
              disabled={!canPost}
              wrapperClassName="flex-1"
            />
            <Button type="submit" size="sm" variant="secondary" disabled={!canPost || reply.trim().length < 2} iconOnly aria-label={t('community.reply')} icon={<Send />} />
          </form>
        </div>
      )}
    </Card>
  );
}

export function FeedList({ posts, user, canPost }: { posts: Post[]; user: User; canPost: boolean }) {
  const { t } = useT();
  const [limit, setLimit] = useState(12);
  if (!posts.length) return <EmptyState icon={<MessageCircle />} title={t('portalC.community.noPosts')} description={t('portalC.community.noPostsHint')} />;
  return (
    <div className="flex flex-col gap-3">
      {posts.slice(0, limit).map((p) => (
        <PostCard key={p.id} post={p} user={user} canPost={canPost} />
      ))}
      {posts.length > limit && (
        <Button variant="secondary" onClick={() => setLimit((l) => l + 12)} className="self-center">
          {t('common.showMore')}
        </Button>
      )}
    </div>
  );
}
