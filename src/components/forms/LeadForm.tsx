import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { submitLead } from '@/services/catalogService';
import { useActor } from '@/stores/authStore';
import { useAsyncAction } from '@/hooks/useData';
import { todayISO } from '@/utils/date';
import { cn } from '@/utils/format';
import type { ServiceKind } from '@/types/models';

const schema = z.object({
  fullName: z.string().trim().min(2, 'Vui lòng nhập họ tên'),
  phone: z
    .string()
    .trim()
    .refine((v) => /^(\+?84|0)\d{9,10}$/.test(v.replace(/[\s.-]/g, '')), 'Số điện thoại chưa đúng (VD: 0912 345 678)'),
  email: z.union([z.literal(''), z.string().trim().email('Email chưa đúng định dạng')]),
  topic: z.string().min(1),
  travelDate: z.string().optional(),
  travelers: z.string().optional(),
  message: z.string().trim().min(10, 'Mô tả nhu cầu tối thiểu 10 ký tự'),
});
type Values = z.infer<typeof schema>;

export const LEAD_TOPICS = ['Lên lịch trình trọn gói', 'Du thuyền', 'Khách sạn / villa', 'Tour & vé', 'Xe đưa đón', 'Đoàn công ty / sự kiện', 'Hỗ trợ đơn hàng', 'Hợp tác', 'Khác'];

// Gửi xong form biến mất, đưa tiêu điểm tới lời xác nhận
const focusOnMount = (el: HTMLElement | null) => el?.focus();

/** Form yêu cầu tư vấn – lưu vào mục Liên hệ của quản trị, có trạng thái xử lý. */
export function LeadForm({ source, refKind, refId, defaultTopic, tone = 'light', compact }: { source: 'contact' | 'consult' | 'product'; refKind?: ServiceKind; refId?: string; defaultTopic?: string; tone?: 'light' | 'dark'; compact?: boolean }) {
  const actor = useActor();
  const { pending, run } = useAsyncAction();
  const [done, setDone] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { fullName: '', phone: '', email: '', topic: defaultTopic ?? LEAD_TOPICS[0], travelDate: '', travelers: '', message: '' } });

  const onSubmit = handleSubmit(async (v) => {
    const id = await run(() =>
      submitLead(
        { source, fullName: v.fullName, phone: v.phone, email: v.email, topic: v.topic, message: v.message, travelDate: v.travelDate || null, travelers: v.travelers ? Number(v.travelers) : null, refKind: refKind ?? null, refId: refId ?? null },
        actor,
      ),
    );
    if (id) {
      setDone(true);
      reset();
    }
  });

  const dark = tone === 'dark';
  if (done)
    return (
      <div ref={focusOnMount} tabIndex={-1} className="py-6 outline-none" role="status">
        <CheckCircle2 className={cn('size-12', dark ? 'text-gold' : 'text-success')} strokeWidth={1.6} aria-hidden />
        <p className={cn('mt-4 font-serif text-[26px] font-medium leading-tight', dark ? 'text-white' : 'text-navy')}>Đã nhận yêu cầu của bạn</p>
        <p className={cn('mt-3 max-w-[30em] text-[16px] leading-relaxed', dark ? 'text-white/80' : 'text-muted')}>Chuyên viên sẽ liên hệ trong giờ làm việc. Bạn có thể gửi thêm yêu cầu khác nếu cần.</p>
        <Button variant={dark ? 'light' : 'outline'} className="mt-6" onClick={() => setDone(false)}>
          Gửi yêu cầu khác
        </Button>
      </div>
    );

  return (
    <form onSubmit={onSubmit} noValidate className={cn('grid gap-x-4 gap-y-5 sm:grid-cols-2 [&_input]:h-[52px] [&_input]:text-[16px] [&_label]:text-[15px] [&_select]:h-[52px] [&_select]:text-[16px] [&_textarea]:text-[16px]', dark && '[&_label]:text-white/85')}>
      <Field label="Họ và tên" required error={errors.fullName?.message}>
        {(a) => <Input {...a} autoComplete="name" {...register('fullName')} />}
      </Field>
      <Field label="Số điện thoại" required error={errors.phone?.message}>
        {(a) => <Input {...a} type="tel" inputMode="tel" autoComplete="tel" {...register('phone')} />}
      </Field>
      {!compact && (
        <Field label="Email" error={errors.email?.message}>
          {(a) => <Input {...a} type="email" autoComplete="email" {...register('email')} />}
        </Field>
      )}
      <Field label="Bạn cần tư vấn" className={compact ? 'sm:col-span-2' : undefined}>
        {(a) => (
          <Select {...a} {...register('topic')}>
            {LEAD_TOPICS.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </Select>
        )}
      </Field>
      <Field label="Ngày dự kiến đi">
        {(a) => <Input {...a} type="date" min={todayISO()} {...register('travelDate')} />}
      </Field>
      <Field label="Số khách">
        {(a) => <Input {...a} type="number" min={1} max={200} inputMode="numeric" {...register('travelers')} />}
      </Field>
      <Field label="Mong muốn của bạn" required error={errors.message?.message} className="sm:col-span-2">
        {(a) => <Textarea {...a} rows={compact ? 3 : 4} placeholder="VD: Gia đình 4 người, 2 bé 6 và 9 tuổi, muốn ngủ 1 đêm trên du thuyền và 1 đêm resort gần biển…" {...register('message')} />}
      </Field>
      <div className="flex flex-col gap-3 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
        <p className={cn('text-[14px]', dark ? 'text-white/75' : 'text-muted')}>Thông tin chỉ dùng để tư vấn chuyến đi của bạn.</p>
        <Button type="submit" variant={dark ? 'light' : 'cta'} loading={pending} size="lg" className="text-[16px]">
          Gửi yêu cầu tư vấn
        </Button>
      </div>
    </form>
  );
}
