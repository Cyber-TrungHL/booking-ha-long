import { db } from '@/database/db';
import type { AuditLog, Notification, PermissionCode, RoleCode, SystemSetting } from '@/types/models';
import { PERMISSIONS, roleHasPermission } from '@/constants/labels';
import { DEFAULT_CMS, DEFAULT_SETTINGS, type CmsKey, type CmsValue } from '@/data/defaults';
import { nowISO } from '@/utils/date';
import { uid } from '@/utils/id';

/** Người thực hiện thao tác (dùng cho audit log, lịch sử trạng thái). */
export interface Actor {
  id: string | null;
  name: string;
  role: RoleCode;
  partnerId?: string | null;
}

export const SYSTEM_ACTOR: Actor = { id: 'system', name: 'Hệ thống', role: 'admin' };
export const GUEST_ACTOR: Actor = { id: null, name: 'Khách vãng lai', role: 'guest' };

/** Đối tượng có quyền quản trị toàn hệ thống. */
export const isBackoffice = (a: Actor) => a.role === 'admin' || a.role === 'staff';

export class BusinessError extends Error {
  constructor(
    message: string,
    public readonly code: string = 'BUSINESS_RULE',
  ) {
    super(message);
    this.name = 'BusinessError';
  }
}

/** Chặn thao tác khi vai trò không có quyền – kiểm tra ở tầng nghiệp vụ, không chỉ ẩn nút trên giao diện. */
export function requirePermission(actor: Actor, perm: PermissionCode): void {
  if (roleHasPermission(actor.role, perm)) return;
  const name = PERMISSIONS.find((p) => p.code === perm)?.name ?? perm;
  throw new BusinessError(`Bạn không có quyền: ${name.toLowerCase()}.`, 'FORBIDDEN');
}

/** Ghi nhật ký hệ thống: ai – khi nào – hành động – đối tượng – trước/sau. */
export async function audit(
  actor: Actor,
  action: string,
  entity: string,
  entityId: string | null,
  before?: unknown,
  after?: unknown,
  note?: string,
): Promise<void> {
  const log: AuditLog = {
    id: uid('al'),
    createdAt: nowISO(),
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action,
    entity,
    entityId,
    before: before === undefined ? undefined : JSON.parse(JSON.stringify(before)),
    after: after === undefined ? undefined : JSON.parse(JSON.stringify(after)),
    note,
  };
  await db.auditLogs.add(log);
}

export async function notify(n: Omit<Notification, 'id' | 'createdAt' | 'updatedAt' | 'read'>): Promise<void> {
  const now = nowISO();
  await db.notifications.add({ ...n, id: uid('nt'), read: false, createdAt: now, updatedAt: now });
}

export async function getSettings(): Promise<SystemSetting> {
  const row = await db.settings.get('system');
  return row ? { ...DEFAULT_SETTINGS, ...row, bank: { ...DEFAULT_SETTINGS.bank, ...row.bank } } : DEFAULT_SETTINGS;
}

export async function updateSettings(actor: Actor, patch: Partial<SystemSetting>): Promise<SystemSetting> {
  requirePermission(actor, 'settings:manage');
  const before = await getSettings();
  const after: SystemSetting = { ...before, ...patch, id: 'system', updatedAt: nowISO() };
  await db.settings.put(after);
  await db.meta.put({ key: 'customized', value: true });
  await audit(actor, 'settings.update', 'SystemSetting', 'system', before, after);
  return after;
}

export async function getCms<K extends CmsKey>(key: K): Promise<CmsValue<K>> {
  const row = await db.cms.get(key);
  return (row?.value as CmsValue<K>) ?? DEFAULT_CMS[key];
}

export async function setCms<K extends CmsKey>(actor: Actor, key: K, value: CmsValue<K>): Promise<void> {
  requirePermission(actor, 'content:manage');
  const before = await db.cms.get(key);
  await db.cms.put({ id: key, value, updatedAt: nowISO(), updatedBy: actor.id });
  await db.meta.put({ key: 'customized', value: true });
  await audit(actor, 'cms.update', 'CmsContent', key, before?.value, value);
}

export async function markNotificationsRead(ids: string[]): Promise<void> {
  await db.notifications.where('id').anyOf(ids).modify({ read: true, updatedAt: nowISO() });
}
