import { useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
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
import { AreaF, BoolF, NumF, PercentF, TextF, useDraft } from '@/backoffice/fields';
import { PageHeader } from '@/backoffice/ui';
import '@/styles/office-content.css';

/** Lỗi theo đường dẫn ô nhập */
function validate(d: SystemSetting): Record<string, string> {
  const e: Record<string, string> = {};
  if (!d.siteName.trim()) e.siteName = 'Nhập tên website';
  if (d.serviceFeeRate < 0 || d.serviceFeeRate > 0.2) e.serviceFeeRate = 'Phí dịch vụ từ 0% đến 20%';
  if (d.taxRate < 0 || d.taxRate > 0.2) e.taxRate = 'Thuế từ 0% đến 20%';
  if (d.defaultDepositRate < 0.1 || d.defaultDepositRate > 1) e.defaultDepositRate = 'Tỷ lệ cọc từ 10% đến 100%';
  if (d.holdMinutes < 10 || d.holdMinutes > 24 * 60) e.holdMinutes = 'Thời gian giữ chỗ từ 10 phút đến 24 giờ';
  if (!Object.values(d.paymentMethods).some(Boolean)) e.paymentMethods = 'Cần bật ít nhất một phương thức thanh toán';
  if (d.bank.bankName.trim() || d.bank.accountNumber.trim() || d.bank.accountName.trim()) {
    if (!d.bank.bankName.trim()) e['bank.bankName'] = 'Nhập tên ngân hàng';
    if (!/^\d{6,20}$/.test(d.bank.accountNumber.replace(/\s/g, ''))) e['bank.accountNumber'] = 'Số tài khoản gồm 6–20 chữ số';
    if (!d.bank.accountName.trim()) e['bank.accountName'] = 'Nhập chủ tài khoản';
  }
  if (d.bank.bankBin && !/^\d{6}$/.test(d.bank.bankBin)) e['bank.bankBin'] = 'Mã BIN ngân hàng gồm 6 chữ số';
  d.peakSeasons.forEach((p, i) => {
    if (!p.name.trim()) e[`peakSeasons.${i}.name`] = 'Nhập tên mùa';
    for (const k of ['start', 'end'] as const) if (!/^\d{2}-\d{2}$/.test(p[k])) e[`peakSeasons.${i}.${k}`] = 'Ngày dạng MM-DD';
  });
  for (const [k, c] of Object.entries(d.cancellation)) {
    if (c.freeBeforeDays < 0) e[`cancellation.${k}.freeBeforeDays`] = 'Số ngày từ 0 trở lên';
    if (c.refundPercentAfter < 0 || c.refundPercentAfter > 1) e[`cancellation.${k}.refundPercentAfter`] = 'Từ 0% đến 100%';
  }
  return e;
}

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
  const form = useRef<HTMLDivElement>(null);
  const [tried, setTried] = useState(false);
  const [holidayInput, setHolidayInput] = useState('');
  const err = tried ? validate(d) : {};
  const wrong = Object.values(err);

  const save = async () => {
    setTried(true);
    if (Object.keys(validate(d)).length) {
      requestAnimationFrame(() => {
        const el = form.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid]');
        el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
        el?.focus({ preventScroll: true });
      });
      return;
    }
    const clean: Partial<SystemSetting> = { ...d, bank: { ...d.bank, accountNumber: d.bank.accountNumber.replace(/\s/g, '') }, holidays: [...new Set(d.holidays)].sort() };
    if (await attempt(() => updateSettings(actor, clean), 'Đã lưu cấu hình')) f.setDirty(false);
  };

  const sample = 2_000_000;
  const years = [...new Set(d.holidays.map((h) => h.slice(0, 4)))].sort();
  return (
    <>
      <PageHeader title="Cấu hình" description={`Áp dụng cho các đơn tạo sau khi lưu; đơn đã tạo giữ nguyên giá và chính sách lúc đặt. Lưu lần cuối ${formatDate(initial.updatedAt.slice(0, 10))}.`} />
      <div ref={form}>
        <Section title="Thông tin chung" note="Tên và khẩu hiệu dùng chung trên website.">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <TextF f={f} path="siteName" label="Tên website" required error={err.siteName} />
            <TextF f={f} path="slogan" label="Khẩu hiệu" />
          </div>
          <div className="oc-sub">
            <BoolF f={f} path="demoMode" label="Chế độ trình diễn" description="Hiện thông báo dữ liệu mẫu và thanh toán mô phỏng trên website. Chỉ tắt khi đã kết nối cổng thanh toán và dữ liệu thật." />
          </div>
        </Section>

        <Section
          title="Phí, thuế & giữ chỗ"
          note={
            <>
              Ví dụ đơn {formatVND(sample)}: phí {formatVND(Math.round(sample * d.serviceFeeRate))}, thuế {formatVND(Math.round(sample * (1 + d.serviceFeeRate) * d.taxRate))}, cọc trước {formatPercent0(d.defaultDepositRate)} tổng đơn.
            </>
          }
        >
          <div className="grid grid-cols-1 gap-x-4 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
            <PercentF f={f} path="serviceFeeRate" label="Phí dịch vụ" hint="Cộng vào tổng đơn" error={err.serviceFeeRate} />
            <PercentF f={f} path="taxRate" label="Thuế VAT" error={err.taxRate} />
            <PercentF f={f} path="defaultDepositRate" label="Đặt cọc mặc định" hint="Khi sản phẩm không đặt riêng" error={err.defaultDepositRate} />
            <PercentF f={f} path="defaultCommissionRate" label="Hoa hồng mặc định" hint="Cho đối tác mới đăng ký" max={50} />
            <NumF f={f} path="holdMinutes" label="Thời gian giữ chỗ" suffix="phút" min={10} max={1440} hint="Quá hạn chưa thanh toán, đơn tự huỷ" error={err.holdMinutes} />
          </div>
        </Section>

        <Section title="Phương thức thanh toán" note="Chỉ nhập tài khoản thật của doanh nghiệp. Để trống, trang thanh toán sẽ không hiển thị chuyển khoản thay vì hiện số tài khoản giả.">
          <div className="oc-switches">
            {(Object.keys(PAYMENT_METHOD_LABEL) as PaymentMethod[]).map((m) => (
              <div key={m}>
                <BoolF f={f} path={`paymentMethods.${m}`} label={PAYMENT_METHOD_LABEL[m]} description={m === 'online' ? 'Cổng thanh toán trực tuyến (hiện ở chế độ mô phỏng)' : m === 'pay_later' ? 'Chỉ áp dụng với dịch vụ cho phép thanh toán tại nơi sử dụng' : 'Khách chuyển khoản / quét VietQR, kế toán xác nhận thủ công'} />
              </div>
            ))}
          </div>
          {err.paymentMethods && (
            <p className="mt-3 text-[14px] font-semibold text-danger" role="alert" data-invalid>
              {err.paymentMethods}
            </p>
          )}
          <div className="oc-sub">
            <h3 className="oc-sub-title">Tài khoản nhận chuyển khoản</h3>
            <div className="grid grid-cols-1 gap-x-4 gap-y-5 sm:grid-cols-2">
              <TextF f={f} path="bank.bankName" label="Ngân hàng" placeholder="Vietcombank" error={err['bank.bankName']} />
              <TextF f={f} path="bank.bankBin" label="Mã BIN (VietQR)" hint="6 chữ số, để tạo mã QR chuẩn" error={err['bank.bankBin']} />
              <TextF f={f} path="bank.accountNumber" label="Số tài khoản" error={err['bank.accountNumber']} />
              <TextF f={f} path="bank.accountName" label="Chủ tài khoản" placeholder="CONG TY …" error={err['bank.accountName']} />
              <TextF f={f} path="bank.branch" label="Chi nhánh" className="sm:col-span-2" />
            </div>
            {d.paymentMethods.bank_transfer && !d.bank.accountNumber && <p className="mt-4 rounded-[12px] bg-warning-50 px-4 py-3 text-[14.5px]">Chuyển khoản đang bật nhưng chưa có tài khoản: khách sẽ không thấy lựa chọn này khi thanh toán.</p>}
          </div>
        </Section>

        <Section title="Chính sách huỷ" note="Mỗi sản phẩm chọn một trong các mức này. Huỷ trước mốc thì miễn phí, sau mốc hoàn theo tỷ lệ.">
          <div className="oc-rows" style={{ '--cols': 'minmax(0,1.6fr) minmax(0,1fr) minmax(0,1fr)' } as CSSProperties}>
            {(Object.keys(d.cancellation) as CancellationPolicy[]).map((k) => (
              <div key={k} className="oc-row" role="group" aria-label={CANCELLATION_LABEL[k]}>
                <TextF f={f} path={`cancellation.${k}.label`} label="Tên hiển thị" className="oc-wide" />
                {k === 'non_refundable' ? (
                  <p className="oc-note col-span-2 sm:pt-0.5">Không hoàn tiền trong mọi trường hợp (trừ du thuyền huỷ vì thời tiết).</p>
                ) : (
                  <>
                    <NumF f={f} path={`cancellation.${k}.freeBeforeDays`} label="Miễn phí trước" suffix="ngày" error={err[`cancellation.${k}.freeBeforeDays`]} />
                    <PercentF f={f} path={`cancellation.${k}.refundPercentAfter`} label="Hoàn sau mốc đó" error={err[`cancellation.${k}.refundPercentAfter`]} />
                  </>
                )}
              </div>
            ))}
          </div>
        </Section>

        <Section title="Mùa cao điểm" note="Phòng và cabin áp dụng giá cao điểm đã khai báo theo từng loại phòng. Ngày nhập dạng MM-DD, ví dụ 06-01 là 1 tháng 6.">
          {d.peakSeasons.length === 0 && <p className="oc-note mb-4">Chưa có mùa cao điểm: giá cao điểm sẽ không được áp dụng.</p>}
          <div className="oc-rows" style={{ '--cols': 'minmax(0,1.6fr) minmax(0,1fr) minmax(0,1fr) 44px' } as CSSProperties}>
            {d.peakSeasons.map((p, i) => (
              <div key={i} className="oc-row" role="group" aria-label={p.name || `Mùa ${i + 1}`}>
                <TextF f={f} path={`peakSeasons.${i}.name`} label="Tên mùa" className="oc-wide" error={err[`peakSeasons.${i}.name`]} />
                <TextF f={f} path={`peakSeasons.${i}.start`} label="Từ (MM-DD)" placeholder="06-01" error={err[`peakSeasons.${i}.start`]} />
                <TextF f={f} path={`peakSeasons.${i}.end`} label="Đến (MM-DD)" placeholder="08-25" error={err[`peakSeasons.${i}.end`]} />
                <Button variant="ghost" className="oc-bin px-2.5 text-danger hover:bg-danger-50" aria-label={`Xoá ${p.name || `mùa ${i + 1}`}`} onClick={() => f.set('peakSeasons', d.peakSeasons.filter((_, j) => j !== i))}>
                  <Trash2 className="size-4" /> <span className="sm:hidden">Xoá mùa này</span>
                </Button>
              </div>
            ))}
          </div>
          <Button variant="outline" className={d.peakSeasons.length ? 'mt-5' : undefined} onClick={() => f.set('peakSeasons', [...d.peakSeasons, { name: '', start: '', end: '' }])}>
            <Plus className="size-4" /> Thêm mùa
          </Button>
        </Section>

        <Section title="Ngày lễ" note={`${d.holidays.length} ngày áp dụng giá ngày lễ đã khai báo theo từng loại phòng. Bấm một ngày để bỏ.`}>
          {years.length === 0 && <p className="oc-note">Chưa có ngày lễ: giá ngày lễ sẽ không được áp dụng.</p>}
          {years.map((y) => (
            <div key={y} className="oc-year">
              <h3>{y}</h3>
              <ul className="oc-dates">
                {d.holidays
                  .filter((h) => h.startsWith(y))
                  .sort()
                  .map((h) => (
                    <li key={h}>
                      <button type="button" className="oc-date" onClick={() => f.set('holidays', d.holidays.filter((x) => x !== h))} aria-label={`Bỏ ngày lễ ${formatDate(h)}`}>
                        {formatDate(h).slice(0, 5)} <X className="size-3.5" aria-hidden />
                      </button>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
          <div className="mt-5 flex flex-wrap gap-2.5">
            <Input type="date" aria-label="Ngày lễ mới" className="h-11 w-[180px]" value={holidayInput} onChange={(e) => setHolidayInput(e.target.value)} />
            <Button
              variant="outline"
              disabled={!holidayInput || d.holidays.includes(holidayInput)}
              onClick={() => {
                f.set('holidays', [...d.holidays, holidayInput]);
                setHolidayInput('');
              }}
            >
              <Plus className="size-4" /> Thêm ngày lễ
            </Button>
          </div>
        </Section>

        <Section title="SEO mặc định" note="Tiêu đề và mô tả hiện trên trang tìm kiếm và khi chia sẻ liên kết.">
          <div className="space-y-5">
            <TextF f={f} path="seo.title" label="Tiêu đề trang chủ" hint={`${d.seo.title.length}/60 ký tự`} />
            <AreaF f={f} path="seo.description" label="Mô tả" rows={3} hint={`${d.seo.description.length}/160 ký tự`} />
            <TextF f={f} path="seo.keywords" label="Từ khoá" />
            <TextF f={f} path="seo.ogImage" label="Ảnh chia sẻ mạng xã hội" hint="Tệp trong thư mục public, VD: og-image.jpg" />
          </div>
        </Section>
      </div>
      {f.dirty && (
        <div className="oc-save mt-6 animate-fade-up" data-dirty="true">
          <p className="oc-save-note" role="status">
            {wrong.length ? (
              <>
                <strong>Còn {wrong.length} chỗ cần sửa</strong>
                {wrong[0]}
              </>
            ) : (
              <strong>Có thay đổi chưa lưu</strong>
            )}
          </p>
          <Button variant="cta" loading={pending} onClick={save}>
            Lưu cấu hình
          </Button>
        </div>
      )}
    </>
  );
}

/** Một phần cấu hình: tên và câu giải thích bên trái, ô nhập bên phải */
function Section({ title, note, children }: { title: string; note: ReactNode; children: ReactNode }) {
  return (
    <section className="oc-section">
      <div className="oc-section-head">
        <h2 className="office-h2">{title}</h2>
        <p>{note}</p>
      </div>
      <div className="office-panel oc-section-body">{children}</div>
    </section>
  );
}

const formatPercent0 = (v: number) => `${Math.round(v * 100)}%`;
