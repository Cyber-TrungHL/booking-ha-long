import { db } from '@/database/db';
import { exportAllData, importAllData, markCustomized, resetDemoData, type BackupFile } from '@/database/seed';
import type { Lead } from '@/types/models';
import { nowISO } from '@/utils/date';
import { audit, BusinessError, requirePermission, type Actor } from './core';

/* ---------------- YÊU CẦU TƯ VẤN ---------------- */

export async function updateLead(id: string, patch: Partial<Pick<Lead, 'status' | 'assignee' | 'note'>>, actor: Actor): Promise<void> {
  requirePermission(actor, 'lead:manage');
  const before = await db.leads.get(id);
  if (!before) throw new BusinessError('Không tìm thấy yêu cầu.', 'NOT_FOUND');
  await db.leads.update(id, { ...patch, updatedAt: nowISO() });
  await audit(actor, 'lead.update', 'Lead', id, { status: before.status, assignee: before.assignee, note: before.note }, patch);
}

/* ---------------- SAO LƯU / KHÔI PHỤC ---------------- */

export async function exportBackup(actor: Actor): Promise<BackupFile> {
  requirePermission(actor, 'data:backup');
  const data = await exportAllData();
  await audit(actor, 'data.export', 'Database', null, undefined, { tables: Object.keys(data.tables).length });
  return data;
}

export async function importBackup(data: unknown, actor: Actor): Promise<void> {
  requirePermission(actor, 'data:backup');
  await importAllData(data);
  await audit(actor, 'data.import', 'Database', null);
}

export async function resetDemo(actor: Actor): Promise<void> {
  requirePermission(actor, 'data:backup');
  await resetDemoData();
  await audit(actor, 'data.reset', 'Database', null);
}

/** Đánh dấu dữ liệu đã được quản trị chỉnh sửa – phiên bản dữ liệu mẫu mới sẽ không ghi đè. */
export async function touchCustomized(): Promise<void> {
  await markCustomized();
}
