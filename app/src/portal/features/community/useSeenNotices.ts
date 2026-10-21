// Per-user "seen" markers for the notice board, backed by User.readNoticeIds
// (community.markNoticeRead). Same hook shape as before; no local storage.

import { useCallback, useMemo } from 'react';
import { community, useStore } from '@/data';

export function useSeenNotices(userId: string | undefined) {
  const readIds = useStore((st) => (userId ? st.state.users[userId]?.readNoticeIds : undefined));
  const seen = useMemo(() => new Set<string>(readIds ?? []), [readIds]);
  const markSeen = useCallback(
    (ids: string[]) => {
      if (!userId || ids.length === 0) return;
      community.markNoticeRead(userId, ids);
    },
    [userId],
  );
  return { seen, markSeen };
}
