import { db } from '@/database/db';
import type { ServiceKind } from '@/types/models';
import { nowISO } from '@/utils/date';
import { uid } from '@/utils/id';
import type { LocalFavorite } from '@/stores/favoriteStore';

export async function toggleFavorite(userId: string, kind: ServiceKind, refId: string): Promise<boolean> {
  const existing = await db.favorites.where('[userId+refId]').equals([userId, refId]).first();
  if (existing) {
    await db.favorites.delete(existing.id);
    return false;
  }
  const now = nowISO();
  await db.favorites.add({ id: uid('fav'), userId, kind, refId, createdAt: now, updatedAt: now });
  return true;
}

/** Gộp yêu thích lưu trên trình duyệt vào tài khoản sau khi đăng nhập. */
export async function syncLocalFavorites(userId: string, items: LocalFavorite[]): Promise<number> {
  let added = 0;
  for (const it of items) {
    const exists = await db.favorites.where('[userId+refId]').equals([userId, it.refId]).first();
    if (exists) continue;
    const now = nowISO();
    await db.favorites.add({ id: uid('fav'), userId, kind: it.kind, refId: it.refId, createdAt: now, updatedAt: now });
    added++;
  }
  return added;
}
