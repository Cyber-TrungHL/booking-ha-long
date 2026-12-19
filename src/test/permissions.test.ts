import { beforeAll, describe, expect, it } from 'vitest';
import { db } from '@/database/db';
import { ensureSeeded } from '@/database/seed';
import { BusinessError, requirePermission, type Actor } from '@/services/core';
import { clearInventory, saveEntity, setPartnerStatus, setUserRole, upsertInventory } from '@/services/catalogService';
import { exportBackup } from '@/services/adminService';

const admin: Actor = { id: 'u-admin', name: 'Admin', role: 'admin' };
const staff: Actor = { id: 'u-staff', name: 'Staff', role: 'staff' };
const customer: Actor = { id: 'u-cus', name: 'Khách', role: 'customer' };
let partner: Actor;
let otherPartnerId: string;

beforeAll(async () => {
  await ensureSeeded();
  const partners = await db.partners.where('status').equals('approved').toArray();
  const withStay = partners.find((p) => p.verticals.includes('hotel'))!;
  partner = { id: withStay.ownerUserId, name: withStay.contactName, role: 'partner', partnerId: withStay.id };
  otherPartnerId = (await db.units.filter((u) => u.partnerId !== withStay.id).first())!.partnerId;
});

describe('requirePermission', () => {
  it('cho phép vai trò có quyền và chặn vai trò không có', () => {
    expect(() => requirePermission(admin, 'data:backup')).not.toThrow();
    expect(() => requirePermission(staff, 'data:backup')).toThrow(BusinessError);
    expect(() => requirePermission(customer, 'payment:verify')).toThrow(/không có quyền/i);
  });

  it('dịch vụ quản trị từ chối người không đủ quyền', async () => {
    await expect(exportBackup(staff)).rejects.toThrow(BusinessError);
    await expect(setPartnerStatus(otherPartnerId, 'suspended', customer)).rejects.toThrow(BusinessError);
    await expect(setUserRole('u-any', 'admin', staff)).rejects.toThrow(BusinessError);
  });
});

describe('đối tác chỉ sửa được dữ liệu của mình', () => {
  it('không thể tự duyệt, tự gắn nổi bật hay đổi chủ sở hữu sản phẩm', async () => {
    const own = (await db.properties.where('partnerId').equals(partner.partnerId!).first())!;
    await expect(saveEntity('properties', { ...own, partnerId: otherPartnerId }, partner)).rejects.toThrow(BusinessError);
    const saved = await saveEntity('properties', { ...own, moderation: 'approved', featured: !own.featured, ratingAvg: 5 }, partner);
    expect(saved.moderation).toBe('pending');
    expect(saved.partnerId).toBe(partner.partnerId);
    expect(saved.featured).toBe(own.featured);
    expect(saved.ratingAvg).toBe(own.ratingAvg);
  });

  it('không thể sửa sản phẩm hoặc thêm phòng vào cơ sở của đối tác khác', async () => {
    const foreignUnit = (await db.units.where('partnerId').equals(otherPartnerId).first())!;
    const foreign = { id: foreignUnit.parentId };
    const table = foreignUnit.parentKind === 'property' ? 'properties' : 'cruises';
    await expect(saveEntity(table, { id: foreign.id, name: 'Chiếm quyền' }, partner)).rejects.toThrow(BusinessError);
    await expect(saveEntity('units', { parentKind: 'property', parentId: foreign.id, name: 'Phòng lạ', totalUnits: 1 }, partner)).rejects.toThrow(BusinessError);
  });

  it('không thể sửa lịch giá của đối tác khác dù khai partnerId của mình', async () => {
    const foreignUnit = (await db.units.where('partnerId').equals(otherPartnerId).first())!;
    const target = { kind: 'unit' as const, id: foreignUnit.id, parentId: foreignUnit.parentId, partnerId: partner.partnerId! };
    await expect(upsertInventory(target, ['2027-01-10'], { stopSell: true }, partner)).rejects.toThrow(BusinessError);
    await expect(clearInventory(foreignUnit.id, ['2027-01-10'], partner)).rejects.toThrow(BusinessError);
    const ownUnit = (await db.units.where('partnerId').equals(partner.partnerId!).first())!;
    await expect(upsertInventory({ kind: 'unit', id: ownUnit.id, parentId: ownUnit.parentId, partnerId: partner.partnerId! }, ['2027-01-10'], { blocked: 1 }, partner)).resolves.toBeUndefined();
  });
});
