'use client';
import { useState } from 'react';
import type { Site } from '@/lib/model';
import { siteScopes, type SiteScope } from '@/lib/site-update';
import { api, useAction } from './action';

export function useSiteAction(initial: Site, scope: SiteScope) {
  const [saved, setSaved] = useState(initial);
  const action = useAction();
  function save(draft: Site, asDraft = false) {
    const keys = siteScopes[scope].filter(
      (key) => JSON.stringify(saved[key]) !== JSON.stringify(draft[key]),
    );
    return action.run(
      async () => {
        if (!keys.length && !asDraft) return;
        await api('site', {
          scope,
          draft: asDraft,
          baseline: Object.fromEntries(
            keys.map((key) => [key, saved[key] ?? null]),
          ),
          changes: Object.fromEntries(
            keys.map((key) => [key, draft[key] ?? null]),
          ),
        });
        if (!asDraft) setSaved(draft);
      },
      asDraft ? 'Taslak kaydedildi.' : undefined,
    );
  }
  return { ...action, save };
}
