import { db, ALL_TABLES, DB_NAME, type TableName } from './db';
import { generateSeed, SEED_VERSION } from '@/data/seed/generate';
import { DEFAULT_CMS, DEFAULT_SETTINGS } from '@/data/defaults';
import { upgradeCmsRow } from '@/data/homeUpgrade';
import { DEMO_PASSWORD } from '@/constants/labels';
import { sha256 } from '@/utils/id';
import { nowISO, todayISO } from '@/utils/date';
import type { CmsContent } from '@/types/models';

const APP_ID = 'booking-ha-long';
let seeding: Promise<void> | null = null;

/** Khởi tạo dữ liệu mẫu khi CSDL trống hoặc khi phiên bản dữ liệu mẫu thay đổi. Gọi nhiều lần vẫn an toàn. */
export function ensureSeeded(): Promise<void> {
  if (!seeding) {
    seeding = (async () => {
      const meta = await db.meta.get('seedVersion');
      if (meta && meta.value === SEED_VERSION) return;
      if (meta && (await db.meta.get('customized'))) return; // dữ liệu đã được quản trị chỉnh sửa / nhập từ file: không ghi đè
      await seedDatabase();
    })().catch((e) => {
      seeding = null;
      throw e;
    });
  }
  return seeding;
}

export async function seedDatabase(today = todayISO()): Promise<void> {
  const data = generateSeed(today, await sha256(DEMO_PASSWORD));
  const now = nowISO();
  await db.transaction('rw', db.tables, async () => {
    await Promise.all(db.tables.map((t) => t.clear()));
    await db.settings.put({ ...DEFAULT_SETTINGS, updatedAt: now });
    await db.cms.bulkPut(Object.entries(DEFAULT_CMS).map(([id, value]) => ({ id, value, updatedAt: now })));
    for (const [key, rows] of Object.entries(data)) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (db.table(key) as any).bulkPut(rows);
    }
    await db.meta.bulkPut([
      { key: 'seedVersion', value: SEED_VERSION },
      { key: 'seededAt', value: now },
      { key: 'seedToday', value: today },
    ]);
  });
}

/** Xoá toàn bộ và tạo lại dữ liệu mẫu ban đầu (chức năng Quản trị › Sao lưu). */
export async function resetDemoData(): Promise<void> {
  seeding = null;
  await seedDatabase();
  seeding = Promise.resolve();
}

/** Đánh dấu dữ liệu đã được tuỳ chỉnh để không bị thay thế khi nâng phiên bản dữ liệu mẫu. */
export async function markCustomized(): Promise<void> {
  await db.meta.put({ key: 'customized', value: true });
}

export interface BackupFile {
  app: typeof APP_ID;
  database: string;
  version: number;
  exportedAt: string;
  tables: Partial<Record<TableName, unknown[]>>;
}

export async function exportAllData(): Promise<BackupFile> {
  const tables: Partial<Record<TableName, unknown[]>> = {};
  for (const name of ALL_TABLES) tables[name] = await db.table(name).toArray();
  return { app: APP_ID, database: DB_NAME, version: SEED_VERSION, exportedAt: nowISO(), tables };
}

export function validateBackup(data: unknown): data is BackupFile {
  if (!data || typeof data !== 'object') return false;
  const d = data as Partial<BackupFile>;
  return d.app === APP_ID && typeof d.tables === 'object' && d.tables !== null && Array.isArray(d.tables.users);
}

/** Nhập file sao lưu: thay thế toàn bộ dữ liệu. Chỉ nhận file xuất từ Booking Hạ Long. */
export async function importAllData(data: unknown): Promise<void> {
  if (!validateBackup(data)) throw new Error('File sao lưu không hợp lệ hoặc không phải của Booking Hạ Long.');
  await db.transaction('rw', db.tables, async () => {
    await Promise.all(db.tables.map((t) => t.clear()));
    for (const name of ALL_TABLES) {
      const rows = data.tables[name];
      if (Array.isArray(rows) && rows.length) await db.table(name).bulkPut(name === 'cms' ? (rows as CmsContent[]).map(upgradeCmsRow) : rows);
    }
    await db.meta.bulkPut([
      { key: 'seedVersion', value: SEED_VERSION },
      { key: 'customized', value: true },
    ]);
  });
}
