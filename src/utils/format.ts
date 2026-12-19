import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const vnd = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 });
const num = new Intl.NumberFormat('vi-VN');

export function formatVND(v: number | null | undefined): string {
  return vnd.format(Math.round(v ?? 0));
}

export function formatNumber(v: number | null | undefined): string {
  return num.format(v ?? 0);
}

/** 1.250.000 -> 1,25 tr */
export function formatCompactVND(v: number): string {
  if (Math.abs(v) >= 1_000_000_000) return `${(v / 1_000_000_000).toFixed(2).replace('.', ',')} tỷ`;
  if (Math.abs(v) >= 1_000_000) return `${(v / 1_000_000).toFixed(1).replace('.', ',')} tr`;
  if (Math.abs(v) >= 1_000) return `${Math.round(v / 1_000)}k`;
  return String(v);
}

export function formatPercent(v: number, digits = 0): string {
  return `${(v * 100).toFixed(digits).replace('.', ',')}%`;
}

export function slugify(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** So khớp tìm kiếm tiếng Việt không dấu. */
export function matchText(haystack: string, needle: string): boolean {
  if (!needle.trim()) return true;
  return slugify(haystack).includes(slugify(needle));
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

export function maskEmail(email: string): string {
  const [u, d] = email.split('@');
  if (!d) return email;
  return `${u.slice(0, 2)}***@${d}`;
}

export function downloadFile(filename: string, content: string, mime = 'application/json') {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Xuất CSV (UTF-8 BOM để Excel đọc đúng tiếng Việt). */
export function toCSV(rows: Record<string, unknown>[]): string {
  if (!rows.length) return '';
  const headers = Object.keys(rows[0]);
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '﻿' + [headers.join(','), ...rows.map((r) => headers.map((h) => esc(r[h])).join(','))].join('\n');
}

export function exportCSV(filename: string, rows: Record<string, unknown>[]) {
  downloadFile(filename, toCSV(rows), 'text/csv');
}

/** Ghép đơn vị giá: "1.250.000 ₫/đêm" */
export function priceWithUnit(v: number, unit: string): string {
  return `${formatVND(v)}${unit}`;
}

export function pluralize(n: number, word: string): string {
  return `${formatNumber(n)} ${word}`;
}
