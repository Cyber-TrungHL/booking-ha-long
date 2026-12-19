import { db } from '@/database/db';
import type { InventoryOverride, ISODate, ModerationStatus, PartnerStatus, PermissionCode, RoleCode, ServiceKind } from '@/types/models';
import { audit, BusinessError, isBackoffice, notify, requirePermission, type Actor } from './core';
import { recalcRating, serviceTable } from './bookingWorkflow';
import { markCustomized } from '@/database/seed';
import { nowISO } from '@/utils/date';
import { uid } from '@/utils/id';
import { slugify } from '@/utils/format';

/**
 * CATALOG SERVICE – CRUD cho đối tác / quản trị, có kiểm tra quyền sở hữu và nhật ký.
 * Sản phẩm chính không xoá cứng mà chuyển `inactive` để giữ lịch sử đơn.
 */
export type CatalogTable =
  | 'properties' | 'cruises' | 'activities' | 'combos' | 'vehicles' | 'units' | 'packages' | 'seasonRates' | 'transferRoutes'
  | 'coupons' | 'promotions' | 'addons' | 'areas' | 'posts' | 'leads' | 'customers';

const ADMIN_ONLY: CatalogTable[] = ['addons', 'areas', 'posts', 'promotions', 'transferRoutes', 'leads', 'customers'];
const SLUGGED: CatalogTable[] = ['properties', 'cruises', 'activities', 'combos', 'vehicles', 'areas', 'posts', 'promotions'];
const PRODUCT_TABLES: CatalogTable[] = ['properties', 'cruises', 'activities', 'combos', 'vehicles'];
const SOFT_DELETE: CatalogTable[] = ['properties', 'cruises', 'activities', 'combos', 'vehicles', 'units', 'packages'];

type AnyRow = { id?: string; partnerId?: string | null; slug?: string; name?: string; title?: string; [k: string]: unknown };

/** Quyền cần có để ghi vào từng bảng (kiểm tra ở tầng nghiệp vụ, không chỉ giao diện). */
const WRITE_PERM: Record<CatalogTable, { backoffice: PermissionCode; partner?: PermissionCode }> = {
  properties: { backoffice: 'catalog:manage:all', partner: 'catalog:manage:partner' },
  cruises: { backoffice: 'catalog:manage:all', partner: 'catalog:manage:partner' },
  activities: { backoffice: 'catalog:manage:all', partner: 'catalog:manage:partner' },
  combos: { backoffice: 'catalog:manage:all', partner: 'catalog:manage:partner' },
  vehicles: { backoffice: 'catalog:manage:all', partner: 'catalog:manage:partner' },
  units: { backoffice: 'catalog:manage:all', partner: 'catalog:manage:partner' },
  packages: { backoffice: 'catalog:manage:all', partner: 'catalog:manage:partner' },
  seasonRates: { backoffice: 'inventory:manage', partner: 'inventory:manage' },
  transferRoutes: { backoffice: 'catalog:manage:all' },
  addons: { backoffice: 'catalog:manage:all' },
  coupons: { backoffice: 'promotion:manage', partner: 'promotion:manage' },
  promotions: { backoffice: 'promotion:manage' },
  areas: { backoffice: 'content:manage' },
  posts: { backoffice: 'content:manage' },
  leads: { backoffice: 'lead:manage' },
  customers: { backoffice: 'user:manage' },
};

async function assertOwnership(table: CatalogTable, row: AnyRow, actor: Actor) {
  const perm = WRITE_PERM[table];
  if (isBackoffice(actor)) return requirePermission(actor, perm.backoffice);
  if (actor.role === 'partner' && perm.partner) requirePermission(actor, perm.partner);
  if (actor.role !== 'partner' || !actor.partnerId) throw new BusinessError('Bạn không có quyền chỉnh sửa.', 'FORBIDDEN');
  if (ADMIN_ONLY.includes(table)) throw new BusinessError('Chỉ quản trị viên được sửa nội dung này.', 'FORBIDDEN');
  if ('partnerId' in row && row.partnerId !== undefined && row.partnerId !== actor.partnerId) throw new BusinessError('Dữ liệu không thuộc đối tác của bạn.', 'FORBIDDEN');
  if (table === 'seasonRates' && typeof row.parentId === 'string') {
    const parent = (await db.properties.get(row.parentId)) ?? (await db.cruises.get(row.parentId));
    if (parent && parent.partnerId !== actor.partnerId) throw new BusinessError('Dữ liệu không thuộc đối tác của bạn.', 'FORBIDDEN');
  }
}

export async function saveEntity<T extends object>(table: CatalogTable, input: T, actor: Actor): Promise<T & { id: string }> {
  const data = { ...(input as AnyRow) };
  await assertOwnership(table, data, actor);
  const t = db.table(table);
  const now = nowISO();
  const before = data.id ? ((await t.get(data.id)) as AnyRow | undefined) : undefined;
  if (before) await assertOwnership(table, before, actor);
  if (actor.role === 'partner') {
    // Đối tác không tự đổi chủ sở hữu, nổi bật, điểm đánh giá hay trạng thái kiểm duyệt
    if (table !== 'seasonRates') data.partnerId = actor.partnerId;
    if (PRODUCT_TABLES.includes(table)) {
      delete data.featured;
      delete data.ratingAvg;
      delete data.ratingCount;
      // Mọi chỉnh sửa sản phẩm của đối tác đều cần duyệt lại (trừ khi lưu nháp)
      data.moderation = data.moderation === 'draft' && (!before || before.moderation === 'draft' || before.moderation === 'rejected') ? 'draft' : 'pending';
    }
    // Phòng / cabin / gói vé phải thuộc sản phẩm của chính đối tác
    if ((table === 'units' || table === 'packages') && typeof (data.parentId ?? before?.parentId) === 'string') {
      const pid = String(data.parentId ?? before?.parentId);
      const parent = (await db.properties.get(pid)) ?? (await db.cruises.get(pid)) ?? (await db.activities.get(pid));
      if (!parent || parent.partnerId !== actor.partnerId) throw new BusinessError('Sản phẩm cha không thuộc đối tác của bạn.', 'FORBIDDEN');
    }
  }
  const row = { ...before, ...data } as AnyRow;
  if (!row.id) row.id = uid(table.slice(0, 4));
  if (SLUGGED.includes(table)) {
    if (!row.slug) row.slug = slugify(String(row.name ?? row.title ?? row.id));
    row.slug = slugify(String(row.slug));
    const clash = await t.where('slug').equals(row.slug as string).first();
    if (clash && clash.id !== row.id) row.slug = `${row.slug}-${String(row.id).slice(-4)}`;
  }
  if (table === 'coupons' && typeof row.code === 'string') {
    row.code = row.code.trim().toUpperCase();
    const clash = await db.coupons.where('code').equals(row.code as string).first();
    if (clash && clash.id !== row.id) throw new BusinessError('Mã ưu đãi đã tồn tại.', 'DUPLICATE');
  }
  row.updatedAt = now;
  if (!before) {
    row.createdAt = now;
    row.createdBy = actor.id;
  }
  await t.put(row);
  if (actor.role !== 'customer' && actor.role !== 'guest') await markCustomized();
  await audit(actor, before ? `${table}.update` : `${table}.create`, table, row.id as string, before, row);
  return row as T & { id: string };
}

export async function deleteEntity(table: CatalogTable, id: string, actor: Actor): Promise<void> {
  const t = db.table(table);
  const before = (await t.get(id)) as AnyRow | undefined;
  if (!before) return;
  await assertOwnership(table, before, actor);
  if (SOFT_DELETE.includes(table)) {
    await t.update(id, { status: 'inactive', updatedAt: nowISO() });
    await audit(actor, `${table}.deactivate`, table, id, before, { status: 'inactive' });
    return;
  }
  await t.delete(id);
  await audit(actor, `${table}.delete`, table, id, before, undefined);
}

/* ---------------- LỊCH GIÁ & TỒN ---------------- */

/** Chủ sở hữu thật của đối tượng tồn kho (phòng, gói vé, combo, xe) – không tin dữ liệu gửi lên. */
async function assertInventoryAccess(targetId: string, actor: Actor) {
  requirePermission(actor, 'inventory:manage');
  if (isBackoffice(actor)) return;
  const owner = (await db.units.get(targetId)) ?? (await db.packages.get(targetId)) ?? (await db.combos.get(targetId)) ?? (await db.vehicles.get(targetId));
  if (!owner || owner.partnerId !== actor.partnerId) throw new BusinessError('Không có quyền với lịch của sản phẩm này.', 'FORBIDDEN');
}

export type InventoryPatch = Partial<Pick<InventoryOverride, 'blocked' | 'adjustment' | 'stopSell' | 'priceOverride' | 'note'>>;

/** Cập nhật tồn / giá theo khoảng ngày cho Unit, gói vé (có thể theo khung giờ), combo hoặc xe. */
export async function upsertInventory(target: { kind: InventoryOverride['targetKind']; id: string; parentId: string; partnerId: string }, dates: ISODate[], patch: InventoryPatch, actor: Actor, slot?: string | null): Promise<void> {
  await assertInventoryAccess(target.id, actor);
  if (patch.priceOverride !== undefined && patch.priceOverride !== null && patch.priceOverride < 0) throw new BusinessError('Giá không hợp lệ.', 'INVALID');
  if (patch.blocked !== undefined && patch.blocked < 0) throw new BusinessError('Số khoá không hợp lệ.', 'INVALID');
  const now = nowISO();
  await db.transaction('rw', db.inventory, db.auditLogs, async () => {
    for (const date of dates) {
      const existing = (await db.inventory.where('[targetId+date]').equals([target.id, date]).toArray()).find((o) => (o.slot ?? null) === (slot ?? null));
      const row: InventoryOverride = {
        id: existing?.id ?? uid('inv'),
        targetKind: target.kind,
        targetId: target.id,
        parentId: target.parentId,
        date,
        slot: slot ?? null,
        blocked: existing?.blocked ?? 0,
        adjustment: existing?.adjustment ?? 0,
        stopSell: existing?.stopSell ?? false,
        priceOverride: existing?.priceOverride ?? null,
        note: existing?.note,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
        createdBy: existing?.createdBy ?? actor.id,
        ...patch,
      };
      await db.inventory.put(row);
    }
    await audit(actor, 'inventory.update', 'InventoryOverride', target.id, undefined, { dates: dates.length > 6 ? `${dates[0]} → ${dates[dates.length - 1]} (${dates.length} ngày)` : dates, slot, ...patch });
  });
}

export async function clearInventory(targetId: string, dates: ISODate[], actor: Actor) {
  await assertInventoryAccess(targetId, actor);
  const rows = (await db.inventory.where('targetId').equals(targetId).toArray()).filter((o) => dates.includes(o.date));
  await db.inventory.bulkDelete(rows.map((r) => r.id));
  await audit(actor, 'inventory.reset', 'InventoryOverride', targetId, undefined, { dates: dates.length });
}

/* ---------------- QUẢN TRỊ ---------------- */

export async function setPartnerStatus(partnerId: string, status: PartnerStatus, actor: Actor, reason?: string) {
  requirePermission(actor, 'partner:approve');
  const p = await db.partners.get(partnerId);
  if (!p) throw new BusinessError('Không tìm thấy đối tác.', 'NOT_FOUND');
  if (status === 'rejected' && !reason?.trim()) throw new BusinessError('Vui lòng nhập lý do từ chối.', 'REASON_REQUIRED');
  await db.partners.update(partnerId, { status, rejectReason: status === 'rejected' ? reason : null, updatedAt: nowISO() });
  await notify({ userId: p.ownerUserId, audience: 'partner', partnerId, title: status === 'approved' ? 'Hồ sơ đối tác đã được duyệt' : status === 'rejected' ? 'Hồ sơ đối tác bị từ chối' : status === 'suspended' ? 'Tài khoản đối tác bị tạm khoá' : 'Cập nhật hồ sơ đối tác', message: reason ?? p.businessName, link: '/doi-tac', type: 'partner' });
  await audit(actor, `partner.${status}`, 'Partner', partnerId, { status: p.status }, { status }, reason);
}

export async function setPartnerCommission(partnerId: string, rate: number, actor: Actor) {
  requirePermission(actor, 'finance:manage');
  if (rate < 0 || rate > 0.5) throw new BusinessError('Tỷ lệ hoa hồng từ 0% đến 50%.', 'INVALID');
  const p = await db.partners.get(partnerId);
  await db.partners.update(partnerId, { commissionRate: rate, updatedAt: nowISO() });
  await audit(actor, 'partner.commission', 'Partner', partnerId, { commissionRate: p?.commissionRate }, { commissionRate: rate });
}

export async function setUserStatus(userId: string, status: 'active' | 'locked', actor: Actor) {
  requirePermission(actor, 'user:manage');
  if (userId === actor.id) throw new BusinessError('Không thể tự khoá tài khoản của mình.', 'INVALID');
  const u = await db.users.get(userId);
  await db.users.update(userId, { status, updatedAt: nowISO() });
  await audit(actor, status === 'locked' ? 'user.lock' : 'user.unlock', 'User', userId, { status: u?.status }, { status });
}

export async function setUserRole(userId: string, role: RoleCode, actor: Actor) {
  requirePermission(actor, 'user:manage');
  if (userId === actor.id) throw new BusinessError('Không thể tự đổi quyền của mình.', 'INVALID');
  const u = await db.users.get(userId);
  if (role === 'partner' && !u?.partnerId) throw new BusinessError('Tài khoản chưa gắn với hồ sơ đối tác.', 'INVALID');
  await db.users.update(userId, { role, updatedAt: nowISO() });
  await audit(actor, 'user.role', 'User', userId, { role: u?.role }, { role });
}

export async function moderateService(kind: ServiceKind, id: string, moderation: ModerationStatus, actor: Actor, reason?: string) {
  requirePermission(actor, 'service:moderate');
  const table = kind === 'transfer' ? db.vehicles : serviceTable(kind)!;
  const row = await table.get(id);
  if (!row) throw new BusinessError('Không tìm thấy sản phẩm.', 'NOT_FOUND');
  if (moderation === 'rejected' && !reason?.trim()) throw new BusinessError('Vui lòng nhập lý do.', 'REASON_REQUIRED');
  await table.update(id, { moderation, updatedAt: nowISO() });
  await notify({ userId: null, audience: 'partner', partnerId: row.partnerId, title: `Kiểm duyệt: ${row.name}`, message: `${moderation === 'approved' ? 'Đã duyệt' : moderation === 'hidden' ? 'Đã ẩn' : moderation === 'rejected' ? 'Bị từ chối' : moderation}${reason ? ` – ${reason}` : ''}`, link: '/doi-tac/san-pham', type: 'system' });
  await audit(actor, `service.${moderation}`, kind, id, { moderation: row.moderation }, { moderation }, reason);
}

export async function setServiceFeatured(kind: ServiceKind, id: string, featured: boolean, actor: Actor) {
  requirePermission(actor, 'content:manage');
  const table = serviceTable(kind);
  if (!table) return;
  await table.update(id, { featured, updatedAt: nowISO() });
  await audit(actor, featured ? 'service.feature' : 'service.unfeature', kind, id);
}

export async function moderateReview(reviewId: string, status: 'published' | 'hidden', actor: Actor) {
  requirePermission(actor, 'review:moderate');
  const r = await db.reviews.get(reviewId);
  if (!r) throw new BusinessError('Không tìm thấy đánh giá.', 'NOT_FOUND');
  await db.reviews.update(reviewId, { status, updatedAt: nowISO() });
  await recalcRating(r.serviceKind, r.serviceId);
  await audit(actor, `review.${status}`, 'Review', reviewId, { status: r.status }, { status });
}

export async function reportReview(reviewId: string, reason: string, actor: Actor) {
  if (!reason.trim()) throw new BusinessError('Vui lòng nhập lý do báo cáo.', 'REASON_REQUIRED');
  await db.reviews.update(reviewId, { status: 'reported', reportReason: reason, updatedAt: nowISO() });
  await notify({ userId: null, audience: 'admin', title: 'Đánh giá bị báo cáo', message: reason, link: '/quan-tri/danh-gia', type: 'review' });
  await audit(actor, 'review.report', 'Review', reviewId, undefined, { reason });
}

export async function replyReview(reviewId: string, content: string, actor: Actor) {
  const r = await db.reviews.get(reviewId);
  if (!r) throw new BusinessError('Không tìm thấy đánh giá.', 'NOT_FOUND');
  if (actor.role === 'partner' && r.partnerId !== actor.partnerId) throw new BusinessError('Không có quyền.', 'FORBIDDEN');
  if (content.trim().length < 5) throw new BusinessError('Nội dung phản hồi quá ngắn.', 'INVALID');
  const existing = await db.reviewReplies.where('reviewId').equals(reviewId).first();
  const now = nowISO();
  if (existing) await db.reviewReplies.update(existing.id, { content, updatedAt: now });
  else await db.reviewReplies.add({ id: `rr_${reviewId}`, reviewId, partnerId: r.partnerId, content, createdAt: now, updatedAt: now });
  await audit(actor, 'review.reply', 'Review', reviewId, existing?.content, content);
}

/* ---------------- LEAD (tư vấn / liên hệ) ---------------- */

export interface LeadInput {
  source: 'contact' | 'consult' | 'product';
  fullName: string;
  phone: string;
  email: string;
  topic: string;
  message: string;
  travelDate?: string | null;
  travelers?: number | null;
  budget?: string | null;
  refKind?: ServiceKind | null;
  refId?: string | null;
}

export async function submitLead(input: LeadInput, actor: Actor): Promise<string> {
  if (!input.fullName.trim()) throw new BusinessError('Vui lòng nhập họ tên.', 'INVALID');
  if (input.phone.replace(/\D/g, '').length < 9) throw new BusinessError('Số điện thoại chưa đúng.', 'INVALID');
  if (input.email && !/^\S+@\S+\.\S+$/.test(input.email)) throw new BusinessError('Email chưa đúng định dạng.', 'INVALID');
  if (input.message.trim().length < 10) throw new BusinessError('Vui lòng mô tả nhu cầu (tối thiểu 10 ký tự).', 'INVALID');
  const now = nowISO();
  const id = uid('ld');
  await db.leads.add({ ...input, id, fullName: input.fullName.trim(), message: input.message.trim(), status: 'new', createdAt: now, updatedAt: now });
  await notify({ userId: null, audience: 'admin', title: input.source === 'consult' ? 'Yêu cầu tư vấn mới' : 'Liên hệ mới', message: `${input.fullName} · ${input.topic}`, link: '/quan-tri/lien-he', type: 'lead' });
  await audit(actor, 'lead.create', 'Lead', id, undefined, { topic: input.topic });
  return id;
}

/* ---------------- HỒ SƠ ĐỐI TÁC ---------------- */

export type PartnerProfilePatch = Partial<Pick<import('@/types/models').Partner, 'businessName' | 'contactName' | 'phone' | 'address' | 'taxCode' | 'description' | 'bankInfoMasked'>>;

/** Đối tác tự cập nhật hồ sơ; trạng thái duyệt và hoa hồng chỉ quản trị viên được đổi. */
export async function updatePartnerProfile(partnerId: string, patch: PartnerProfilePatch, actor: Actor): Promise<void> {
  if (!isBackoffice(actor) && actor.partnerId !== partnerId) throw new BusinessError('Bạn không có quyền sửa hồ sơ này.', 'FORBIDDEN');
  const before = await db.partners.get(partnerId);
  if (!before) throw new BusinessError('Không tìm thấy đối tác.', 'NOT_FOUND');
  if (patch.businessName !== undefined && patch.businessName.trim().length < 2) throw new BusinessError('Tên cơ sở quá ngắn.', 'INVALID');
  if (patch.phone !== undefined && patch.phone.replace(/\D/g, '').length < 9) throw new BusinessError('Số điện thoại chưa đúng.', 'INVALID');
  if (patch.taxCode && !/^\d{10}(-\d{3})?$/.test(patch.taxCode.trim())) throw new BusinessError('Mã số thuế gồm 10 hoặc 13 số.', 'INVALID');
  const clean = Object.fromEntries(Object.entries(patch).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]));
  await db.partners.update(partnerId, { ...clean, updatedAt: nowISO() });
  await audit(actor, 'partner.profile', 'Partner', partnerId, before, clean);
}
