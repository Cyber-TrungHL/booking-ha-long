import { db } from '@/database/db';
import type { Partner, User, Vertical } from '@/types/models';
import { audit, BusinessError, getSettings, notify, type Actor } from './core';
import { sha256, uid } from '@/utils/id';
import { nowISO } from '@/utils/date';
import { normalizePhone } from './bookingResultService';

/**
 * XÁC THỰC CHẠY TRÊN TRÌNH DUYỆT – kế thừa Booking Biển Quỳnh.
 * Giai đoạn backend: đăng nhập qua API (cookie HttpOnly), băm mật khẩu phía server, gửi mã qua email/SMS.
 */
export type SessionUser = Pick<User, 'id' | 'email' | 'fullName' | 'role' | 'partnerId' | 'phone'>;

export function toSession(u: User): SessionUser {
  return { id: u.id, email: u.email, fullName: u.fullName, role: u.role, partnerId: u.partnerId ?? null, phone: u.phone };
}

export function toActor(u: SessionUser | null): Actor {
  return u ? { id: u.id, name: u.fullName, role: u.role, partnerId: u.partnerId } : { id: null, name: 'Khách vãng lai', role: 'guest' };
}

async function findByIdentifier(identifier: string): Promise<User | undefined> {
  const id = identifier.trim().toLowerCase();
  if (id.includes('@')) return db.users.where('email').equals(id).first();
  const phone = normalizePhone(id);
  if (phone.length < 9) return undefined;
  return (await db.users.toArray()).find((u) => normalizePhone(u.phone) === phone);
}

export async function login(identifier: string, password: string): Promise<SessionUser> {
  const user = await findByIdentifier(identifier);
  if (!user || user.passwordHash !== (await sha256(password))) throw new BusinessError('Email / số điện thoại hoặc mật khẩu không đúng.', 'AUTH_FAILED');
  if (user.status === 'locked') throw new BusinessError('Tài khoản đã bị khoá. Vui lòng liên hệ hỗ trợ.', 'LOCKED');
  if (user.role === 'partner' && user.partnerId) {
    const p = await db.partners.get(user.partnerId);
    if (p?.status === 'suspended') throw new BusinessError('Tài khoản đối tác đang bị tạm khoá.', 'LOCKED');
  }
  await db.users.update(user.id, { lastLoginAt: nowISO() });
  await audit({ id: user.id, name: user.fullName, role: user.role }, 'auth.login', 'User', user.id);
  return toSession(user);
}

export interface RegisterInput {
  fullName: string;
  email: string;
  phone: string;
  password: string;
}

export function passwordIssues(pw: string): string | null {
  if (pw.length < 8) return 'Mật khẩu tối thiểu 8 ký tự.';
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return 'Mật khẩu cần có cả chữ và số.';
  return null;
}

export async function registerCustomer(input: RegisterInput): Promise<SessionUser> {
  const email = input.email.trim().toLowerCase();
  if (await db.users.where('email').equals(email).first()) throw new BusinessError('Email đã được sử dụng.', 'DUPLICATE');
  const issue = passwordIssues(input.password);
  if (issue) throw new BusinessError(issue, 'WEAK_PASSWORD');
  const now = nowISO();
  const user: User = { id: uid('u'), email, passwordHash: await sha256(input.password), fullName: input.fullName.trim(), phone: input.phone.trim(), role: 'customer', status: 'active', createdAt: now, updatedAt: now, isDemo: false };
  await db.transaction('rw', db.users, db.customers, db.auditLogs, async () => {
    await db.users.add(user);
    const existing = await db.customers.where('email').equals(email).first();
    if (existing && !existing.userId) await db.customers.update(existing.id, { userId: user.id, updatedAt: now });
    else await db.customers.add({ id: uid('c'), userId: user.id, fullName: user.fullName, email, phone: user.phone, city: '', status: 'active', createdAt: now, updatedAt: now });
    await audit({ id: user.id, name: user.fullName, role: 'customer' }, 'auth.register', 'User', user.id);
  });
  return toSession(user);
}

export interface PartnerRegisterInput extends RegisterInput {
  businessName: string;
  address: string;
  taxCode: string;
  verticals: Vertical[];
  description: string;
}

export async function registerPartner(input: PartnerRegisterInput): Promise<SessionUser> {
  const email = input.email.trim().toLowerCase();
  if (await db.users.where('email').equals(email).first()) throw new BusinessError('Email đã được sử dụng.', 'DUPLICATE');
  if (!input.verticals.length) throw new BusinessError('Chọn ít nhất 1 nhóm dịch vụ.', 'INVALID');
  const issue = passwordIssues(input.password);
  if (issue) throw new BusinessError(issue, 'WEAK_PASSWORD');
  const settings = await getSettings();
  const now = nowISO();
  const partnerId = uid('p');
  const user: User = { id: uid('u'), email, passwordHash: await sha256(input.password), fullName: input.fullName.trim(), phone: input.phone.trim(), role: 'partner', status: 'active', partnerId, createdAt: now, updatedAt: now, isDemo: false };
  const partner: Partner = { id: partnerId, ownerUserId: user.id, businessName: input.businessName.trim(), contactName: user.fullName, email, phone: user.phone, address: input.address, taxCode: input.taxCode, verticals: input.verticals, status: 'pending', commissionRate: settings.defaultCommissionRate, description: input.description, bankInfoMasked: '—', createdAt: now, updatedAt: now };
  await db.users.add(user);
  await db.partners.add(partner);
  await notify({ userId: null, audience: 'admin', title: 'Đối tác mới đăng ký', message: partner.businessName, link: '/quan-tri/doi-tac', type: 'partner' });
  await audit({ id: user.id, name: user.fullName, role: 'partner' }, 'partner.register', 'Partner', partnerId, undefined, { businessName: partner.businessName });
  return toSession(user);
}

export async function changePassword(userId: string, oldPassword: string, newPassword: string): Promise<void> {
  const user = await db.users.get(userId);
  if (!user) throw new BusinessError('Không tìm thấy tài khoản.', 'NOT_FOUND');
  if (user.passwordHash !== (await sha256(oldPassword))) throw new BusinessError('Mật khẩu hiện tại không đúng.', 'AUTH_FAILED');
  const issue = passwordIssues(newPassword);
  if (issue) throw new BusinessError(issue, 'WEAK_PASSWORD');
  await db.users.update(userId, { passwordHash: await sha256(newPassword), updatedAt: nowISO() });
  await audit({ id: user.id, name: user.fullName, role: user.role }, 'auth.change_password', 'User', user.id);
}

export async function updateProfile(userId: string, patch: { fullName: string; phone: string; nationality?: string; birthday?: string | null }): Promise<SessionUser> {
  const user = await db.users.get(userId);
  if (!user) throw new BusinessError('Không tìm thấy tài khoản.', 'NOT_FOUND');
  if (!patch.fullName.trim()) throw new BusinessError('Họ tên không được để trống.', 'INVALID');
  const next = { ...user, ...patch, updatedAt: nowISO() };
  await db.users.put(next);
  const c = await db.customers.where('userId').equals(userId).first();
  if (c) await db.customers.update(c.id, { fullName: patch.fullName, phone: patch.phone, updatedAt: nowISO() });
  await audit({ id: user.id, name: user.fullName, role: user.role }, 'user.update_profile', 'User', userId, { fullName: user.fullName, phone: user.phone }, patch);
  return toSession(next);
}

/* ---------------- QUÊN MẬT KHẨU ---------------- */

const RESET_TTL_MIN = 15;
const MAX_ATTEMPTS = 5;

/**
 * Tạo mã xác minh 6 số. Trả về mã để hiển thị khi chưa cấu hình dịch vụ gửi email/SMS
 * (môi trường demo); khi có backend, mã chỉ được gửi qua kênh liên lạc của tài khoản.
 * Luôn trả cùng một thông điệp dù tài khoản có tồn tại hay không.
 */
export async function requestPasswordReset(identifier: string): Promise<{ requestId: string | null; demoCode: string | null }> {
  const user = await findByIdentifier(identifier);
  if (!user || user.status === 'locked') return { requestId: null, demoCode: null };
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  const code = String(arr[0] % 1_000_000).padStart(6, '0');
  const now = nowISO();
  const id = uid('pr');
  await db.passwordResets.add({ id, userId: user.id, codeHash: await sha256(code), expiresAt: new Date(Date.now() + RESET_TTL_MIN * 60_000).toISOString(), attempts: 0, usedAt: null, createdAt: now, updatedAt: now });
  await audit({ id: user.id, name: user.fullName, role: user.role }, 'auth.reset_request', 'User', user.id);
  return { requestId: id, demoCode: code };
}

export async function verifyResetCode(requestId: string, code: string): Promise<void> {
  const r = await db.passwordResets.get(requestId);
  if (!r || r.usedAt) throw new BusinessError('Yêu cầu không hợp lệ, vui lòng gửi lại mã.', 'INVALID');
  if (Date.parse(r.expiresAt) < Date.now()) throw new BusinessError('Mã xác minh đã hết hạn.', 'EXPIRED');
  if (r.attempts >= MAX_ATTEMPTS) throw new BusinessError('Nhập sai quá nhiều lần, vui lòng gửi lại mã.', 'LOCKED');
  if (r.codeHash !== (await sha256(code.trim()))) {
    await db.passwordResets.update(r.id, { attempts: r.attempts + 1 });
    throw new BusinessError('Mã xác minh không đúng.', 'INVALID_CODE');
  }
}

export async function resetPassword(requestId: string, code: string, newPassword: string): Promise<void> {
  await verifyResetCode(requestId, code);
  const issue = passwordIssues(newPassword);
  if (issue) throw new BusinessError(issue, 'WEAK_PASSWORD');
  const r = (await db.passwordResets.get(requestId))!;
  const user = await db.users.get(r.userId);
  if (!user) throw new BusinessError('Không tìm thấy tài khoản.', 'NOT_FOUND');
  await db.users.update(user.id, { passwordHash: await sha256(newPassword), updatedAt: nowISO() });
  await db.passwordResets.update(r.id, { usedAt: nowISO() });
  await audit({ id: user.id, name: user.fullName, role: user.role }, 'auth.reset_password', 'User', user.id);
}
