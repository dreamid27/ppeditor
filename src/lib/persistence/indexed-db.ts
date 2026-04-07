// src/lib/persistence/indexed-db.ts

import { get, set, del, keys } from 'idb-keyval';
import type { Presentation } from '@/lib/document/types';

const PRESENTATIONS_PREFIX = 'presentation:';

export async function savePresentation(presentation: Presentation): Promise<void> {
  const key = `${PRESENTATIONS_PREFIX}${presentation.id}`;
  await set(key, presentation);
}

export async function loadPresentation(id: string): Promise<Presentation | null> {
  const key = `${PRESENTATIONS_PREFIX}${id}`;
  const presentation = await get<Presentation>(key);
  return presentation || null;
}

export async function deletePresentation(id: string): Promise<void> {
  const key = `${PRESENTATIONS_PREFIX}${id}`;
  await del(key);
}

export async function listPresentations(): Promise<Presentation[]> {
  const allKeys = await keys();
  const presentationKeys = allKeys.filter(
    (key) => typeof key === 'string' && key.startsWith(PRESENTATIONS_PREFIX)
  );

  const presentations: Presentation[] = [];
  for (const key of presentationKeys) {
    const presentation = await get<Presentation>(key as string);
    if (presentation) {
      presentations.push(presentation);
    }
  }

  return presentations.sort(
    (a, b) => new Date(b.meta.updatedAt).getTime() - new Date(a.meta.updatedAt).getTime()
  );
}
