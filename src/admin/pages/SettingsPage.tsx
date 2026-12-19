import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { db } from '@/database/db';
import { useAsyncAction, useLive } from '@/hooks/useData';
import { useActor } from '@/stores/authStore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/form';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { updateSettings } from '@/services/core';
import { DEFAULT_SETTINGS } from '@/data/defaults';
import { CANCELLATION_LABEL, PAYMENT_METHOD_LABEL } from '@/constants/labels';
import type { CancellationPolicy, PaymentMethod, SystemSetting } from '@/types/models';
import { formatDate } from '@/utils/date';
import { formatVND } from '@/utils/format';
import { AreaF, BoolF, NumF, PercentF, SectionTitle, TextF, useDraft } from '@/backoffice/fields';
import { PageHeader, Panel } from '@/backoffice/ui';

export default function SettingsPage() {
  const stored = useLive(async () => {
    const s = await db.settings.get('system');
    return { ...DEFAULT_SETTINGS, ...s, bank: { ...DEFAULT_SETTINGS.bank, ...s?.bank }, seo: { ...DEFAULT_SETTINGS.seo, ...s?.seo } } as SystemSetting;
  }, []);
  if (!stored) return <PageSkeleton />;
  return <SettingsForm key={stored.updatedAt} initial={stored} />;
}

function SettingsForm({ initial }: { initial: SystemSetting }) {
  const actor = useActor();
  const { attempt, pending } = useAsyncAction();
  const f = useDraft(initial as unknown as Record<string, unknown>);
  const d = f.draft as unknown as SystemSetting;
  const [err, setErr] = useState<string[]>([]);
  const [holidayInput, setHolidayInput] = useState('');

  const save = async () => {
    const e: string[] = [];
    if (!d.siteName.trim()) e.push('Nhập tên website');
    if (d.serviceFeeRate < 0 || d.serviceFeeRate > 0.2) e.push('Phí dịch vụ từ 0% đến 20%');
    if (d.taxRate < 0 || d.taxRate > 0.2) e.push('Thuế từ 0% đến 20%');
    if (d.defaultDepositRate < 0.1 || d.defaultDepositRate > 1) e.push('Tỷ lệ cọc từ 10% đến 100%');
    if (d.holdMinutes < 10 || d.holdMinutes > 24 * 60) e.push('Thời gian giữ chỗ từ 10 phút đến 24 giờ');
    if (!Object.values(d.paymentMethods).some(Boolean)) e.push('Cần bật ít nhất một phương thức thanh toán');
    const bankAny = !!(d.bank.bankName.trim() || d.bank.accountNumber.trim() || d.bank.accountName.trim());
    if (bankAny && (!d.bank.bankName.trim() || !/^\d{6,20}$/.test(d.bank.accountNumber.replace(/\s/g, '')) || !d.bank.accountName.trim())) e.push('Tài khoản ngân hàng: nhập đủ ngân hàng, số tài khoản (6–20 chữ số) và chủ tài khoản');
    if (d.bank.bankBin && !/^\d{6}$/.test(d.bank.bankBin)) e.push('Mã BIN ngân hàng gồm 6 chữ số');
    if (d.peakSeasons.some((p) => !/^\d{2}-\d{2}$/.test(p.start) || !/^\d{2}-\d{2}$/.test(p.end) || !p.name.trim())) e.push('Mùa cao điểm: nhập tên và ngày dạng MM-DD');
    for (const [k, c] of Object.entries(d.cancellation)) if (c.refundPercentAfter < 0 || c.refundPercentAfter > 1 || c.freeBeforeDays < 0) e.push(`Chính sách "${CANCELLATION_LABEL[k as CancellationPolicy]}" không hợp lệ`);
    setErr(e);
    if (e.length) return document.getElementById('bo-main')?.scrollTo({ top: 0, behavior: 'smooth' });
    const clean: Partial<SystemSetting> = { ...d, bank: { ...d.bank, accountNumber: d.bank.accountNumber.replace(/\s/g, '') }, holidays: [...new Set(d.holidays)].sort() };
    if (await attempt(() => updateSettings(actor, clean), 'Đã lưu cấu hình')) f.setDirty(false);
  };

  const sample = 2_000_000;
  return (
    <>
      <PageHeader
        title="Cấu hình"
        description={`Áp dụng cho các đơn tạo sau khi lưu; đơn đã tạo giữ nguyên giá và chính sách lúc đặt. Lưu lần cuối ${formatDate(initial.updatedAt.slice(0, 10))}.`}
        actions={
          <div className="flex items-center gap-3">
            {f.dirty && <span className="text-[13px] text-warning">Có thay đổi chưa lưu</span>}
            <Button loading={pending} disabled={!f.dirty} onClick={save}>
              Lưu cấu hình
            </Button>
          </div>
        }
      />
      {err.length > 0 && (
        <div className="mb-4 rounded-[12px] border border-danger/30 bg-danger-50 px-4 py-3 text-[14px]" role="alert">
          <ul className="list-disc pl-5">
            {err.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
        <Panel>
          <SectionTitle>Thông tin chung</SectionTitle>
          <div className="space-y-4">
            <TextF f={f} path="siteName" label="Tên website" required />
            <TextF f={f} path="slogan" label="Khẩu hiệu" />
            <BoolF f={f} path="demoMode" label="Chế độ trình diễn" description="Hiện thông báo dữ liệu mẫu và thanh toán mô phỏng trên website. Chỉ tắt khi đã kết nối cổng thanh toán và dữ liệu thật." />
          </div>
        </Panel>

        <Panel>
          <SectionTitle>Phí, thuế & giữ chỗ</SectionTitle>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <PercentF f={f} path="serviceFeeRate" label="Phí dịch vụ" hint="Cộng vào tổng đơn" />
            <PercentF f={f} path="taxRate" label="Thuế VAT" />
            <PercentF f={f} path="defaultDepositRate" label="Tỷ lệ đặt cọc mặc định" hint="Khi sản phẩm không đặt riêng" />
            <PercentF f={f} path="defaultCommissionRate" label="Hoa hồng mặc định" hint="Cho đối tác mới đăng ký" max={50} />
            <NumF f={f} path="holdMinutes" label="Thời gian giữ chỗ" suffix="phút" min={10} max={1440} hint="Đơn chưa thanh toán tự huỷ sau thời gian này" />
          </div>
          <p className="mt-4 rounded-[10px] bg-admin px-3 py-2 text-[13.5px] text-muted">
            Ví dụ đơn {formatVND(sample)}: phí {formatVND(Math.round(sample * d.serviceFeeRate))}, thuế {formatVND(Math.round(sample * (1 + d.serviceFeeRate) * d.taxRate))}, cọc trước {formatPercent0(d.defaultDepositRate)} tổng đơn.
          </p>
        </Panel>

        <Panel>
          <SectionTitle>Phương thức thanh toán</SectionTitle>
          <div className="space-y-3">
            {(Object.keys(PAYMENT_METHOD_LABEL) as PaymentMethod[]).map((m) => (
              <BoolF key={m} f={f} path={`paymentMethods.${m}`} label={PAYMENT_METHOD_LABEL[m]} description={m === 'online' ? 'Cổng thanh toán trực tuyến (hiện ở chế độ mô phỏng)' : m === 'pay_later' ? 'Chỉ áp dụng với dịch vụ cho phép thanh toán tại nơi sử dụng' : 'Khách chuyển khoản / quét VietQR, kế toán xác nhận thủ công'} />
            ))}
          </div>
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextF f={f} path="bank.bankName" label="Ngân hàng" placeholder="Vietcombank" />
            <TextF f={f} path="bank.bankBin" label="Mã BIN (VietQR)" hint="6 chữ số – để tạo mã QR chuẩn" />
            <TextF f={f} path="bank.accountNumber" label="Số tài khoản" />
            <TextF f={f} path="bank.accountName" label="Chủ tài khoản" placeholder="CONG TY …" />
            <TextF f={f} path="bank.branch" label="Chi nhánh" className="sm:col-span-2" />
          </div>
          {d.paymentMethods.bank_transfer && !d.bank.accountNumber && <p className="mt-3 rounded-[10px] bg-warning-50 px-3 py-2 text-[13px]">Chuyển khoản đang bật nhưng chưa có tài khoản: khách sẽ không thấy lựa chọn này khi thanh toán.</p>}
          <p className="mt-3 text-[12.5px] text-muted">Chỉ nhập tài khoản thật của doanh nghiệp. Để trống, trang thanh toán sẽ không hiển thị chuyển khoản thay vì hiện số tài khoản giả.</p>
        </Panel>

        <Panel>
          <SectionTitle>Chính sách huỷ</SectionTitle>
          <div className="space-y-4">
            {(Object.keys(d.cancellation) as CancellationPolicy[]).map((k) => (
              <div key={k} className="grid grid-cols-1 gap-3 rounded-[12px] bg-admin/60 p-3 sm:grid-cols-3">
                <TextF f={f} path={`cancellation.${k}.label`} label="Tên hiển thị" />
                {k === 'non_refundable' ? (
                  <p className="self-end pb-3 text-[13.5px] text-muted sm:col-span-2">Không hoàn tiền trong mọi trường hợp (trừ du thuyền huỷ vì thời tiết).</p>
                ) : (
                  <>
                    <NumF f={f} path={`cancellation.${k}.freeBeforeDays`} label="Miễn phí trước" suffix="ngày" />
                    <PercentF f={f} path={`cancellation.${k}.refundPercentAfter`} label="Hoàn sau mốc đó" />
                  </>
                )}
              </div>
            ))}
          </div>
        </Panel>

        <Panel>
          <SectionTitle>Mùa cao điểm & ngày lễ</SectionTitle>
          <p className="mb-3 text-[13.5px] text-muted">Phòng và cabin áp dụng giá cao điểm / ngày lễ đã khai báo theo từng loại phòng.</p>
          <div className="space-y-2">
            {d.peakSeasons.map((_, i) => (
              <div key={i} className="grid grid-cols-[1fr_110px_110px_auto] items-end gap-2">
                <TextF f={f} path={`peakSeasons.${i}.name`} label={i === 0 ? 'Tên mùa' : ''} />
                <TextF f={f} path={`peakSeasons.${i}.start`} label={i === 0 ? 'Từ (MM-DD)' : ''} placeholder="06-01" />
                <TextF f={f} path={`peakSeasons.${i}.end`} label={i === 0 ? 'Đến (MM-DD)' : ''} placeholder="08-25" />
                <Button variant="ghost" aria-label={`Xoá ${d.peakSeasons[i].name}`} onClick={() => f.set('peakSeasons', d.peakSeasons.filter((_, j) => j !== i))}>
                  <Trash2 className="size-4" />
                </Button>
              </div>
            ))}
          </div>
          <Button size="sm" variant="outline" className="mt-3" onClick={() => f.set('peakSeasons', [...d.peakSeasons, { name: '', start: '', end: '' }])}>
            <Plus className="size-4" /> Thêm mùa
          </Button>
          <div className="mt-6">
            <p className="mb-2 text-[14px] font-medium">Ngày lễ ({d.holidays.length})</p>
            <div className="flex flex-wrap gap-1.5">
              {[...d.holidays].sort().map((h) => (
                <button key={h} type="button" onClick={() => f.set('holidays', d.holidays.filter((x) => x !== h))} className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-line bg-white px-3 text-[13px] hover:border-danger hover:text-danger" aria-label={`Bỏ ngày lễ ${formatDate(h)}`}>
                  {formatDate(h)} <span aria-hidden>×</span>
                </button>
              ))}
            </div>
            <div className="mt-3 flex gap-2">
              <Input type="date" aria-label="Ngày lễ mới" className="max-w-[200px]" value={holidayInput} onChange={(e) => setHolidayInput(e.target.value)} />
              <Button
                variant="outline"
                disabled={!holidayInput || d.holidays.includes(holidayInput)}
                onClick={() => {
                  f.set('holidays', [...d.holidays, holidayInput]);
                  setHolidayInput('');
                }}
              >
                Thêm ngày lễ
              </Button>
            </div>
          </div>
        </Panel>

        <Panel>
          <SectionTitle>SEO mặc định</SectionTitle>
          <div className="space-y-4">
            <TextF f={f} path="seo.title" label="Tiêu đề trang chủ" hint={`${d.seo.title.length}/60 ký tự`} />
            <AreaF f={f} path="seo.description" label="Mô tả" rows={3} hint={`${d.seo.description.length}/160 ký tự`} />
            <TextF f={f} path="seo.keywords" label="Từ khoá" />
            <TextF f={f} path="seo.ogImage" label="Ảnh chia sẻ mạng xã hội" hint="Tệp trong thư mục public, VD: og-image.jpg" />
          </div>
        </Panel>
      </div>
    </>
  );
}

const formatPercent0 = (v: number) => `${Math.round(v * 100)}%`;
