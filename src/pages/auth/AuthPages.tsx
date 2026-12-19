import { useState, type FormEvent, type InputHTMLAttributes, type ReactNode, type Ref } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, Eye, EyeOff, KeyRound, MailCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Seo } from '@/components/seo/Seo';
import { Img } from '@/components/media/Img';
import { Logo } from '@/components/brand/Logo';
import { Button } from '@/components/ui/button';
import { Checkbox, Field, Input, Textarea } from '@/components/ui/form';
import { login, passwordIssues, registerCustomer, registerPartner, requestPasswordReset, resetPassword, verifyResetCode, type SessionUser } from '@/services/authService';
import { syncLocalFavorites } from '@/services/favoriteService';
import { useAuthStore } from '@/stores/authStore';
import { useLocalFavorites } from '@/stores/favoriteStore';
import { useSettings } from '@/hooks/useData';
import { DEMO_ACCOUNTS, DEMO_PASSWORD, VERTICAL_LABEL } from '@/constants/labels';
import type { Vertical } from '@/types/models';

/* ---------------- Khung trang xác thực ---------------- */
function AuthShell({ title, subtitle, children, image = 'bay-golden', wide }: { title: string; subtitle?: ReactNode; children: ReactNode; image?: string; wide?: boolean }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <div className="relative hidden overflow-hidden bg-navy lg:block">
        <Img src={image} alt="" priority sizes="50vw" className="absolute inset-0 size-full opacity-80" />
        <div className="absolute inset-0 bg-gradient-to-t from-navy via-navy/30 to-transparent" />
        <div className="absolute inset-x-12 bottom-12 text-white">
          <p className="font-serif font-medium text-[34px] leading-tight">Khám phá kỳ quan,
            <br />
            tận hưởng từng khoảnh khắc</p>
          <p className="mt-3 max-w-md text-white/75">Du thuyền, khách sạn, villa và trải nghiệm trên vịnh Hạ Long – giá minh bạch, hỗ trợ bởi người địa phương.</p>
        </div>
      </div>
      <div className="flex flex-col px-5 py-6 sm:px-10 lg:px-16">
        <div className="flex items-center justify-between">
          <Link to="/" aria-label="Booking Hạ Long – trang chủ">
            <Logo />
          </Link>
          <Link to="/" className="inline-flex min-h-11 items-center gap-1.5 text-[14px] font-medium text-muted hover:text-navy">
            <ArrowLeft className="size-4" aria-hidden />
            Trang chủ
          </Link>
        </div>
        <main id="main" className={`mx-auto flex w-full flex-1 flex-col justify-center py-10 ${wide ? 'max-w-[560px]' : 'max-w-[420px]'}`}>
          <h1 className="text-h2">{title}</h1>
          {subtitle && <p className="mt-2 text-[15px] text-muted">{subtitle}</p>}
          <div className="mt-8">{children}</div>
        </main>
      </div>
    </div>
  );
}

function PasswordInput(props: InputHTMLAttributes<HTMLInputElement> & { inputRef?: Ref<HTMLInputElement> }) {
  const [show, setShow] = useState(false);
  const { inputRef, ...rest } = props;
  return (
    <div className="relative">
      <Input {...rest} ref={inputRef} type={show ? 'text' : 'password'} className="pr-12" />
      <button type="button" onClick={() => setShow((v) => !v)} className="absolute right-1 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full text-muted hover:text-navy" aria-label={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}>
        {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
      </button>
    </div>
  );
}

/** Đường dẫn sau đăng nhập: theo tham số ?tiep (chỉ đường dẫn nội bộ) hoặc theo vai trò. */
function useAfterLogin() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const setUser = useAuthStore((s) => s.setUser);
  const local = useLocalFavorites();
  return async (u: SessionUser) => {
    setUser(u);
    if (local.items.length) {
      const n = await syncLocalFavorites(u.id, local.items);
      local.clear();
      if (n) toast.success(`Đã chuyển ${n} mục yêu thích vào tài khoản`);
    }
    const next = params.get('tiep');
    const safe = next && next.startsWith('/') && !next.startsWith('//') ? next : null;
    navigate(safe ?? (u.role === 'admin' || u.role === 'staff' ? '/quan-tri' : u.role === 'partner' ? '/doi-tac' : '/tai-khoan'), { replace: true });
  };
}

/* ---------------- Đăng nhập ---------------- */
const loginSchema = z.object({ identifier: z.string().trim().min(3, 'Nhập email hoặc số điện thoại'), password: z.string().min(1, 'Nhập mật khẩu'), remember: z.boolean() });

export function LoginPage() {
  const user = useAuthStore((s) => s.user);
  const settings = useSettings();
  const after = useAfterLogin();
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, setValue, watch, formState } = useForm<z.infer<typeof loginSchema>>({ resolver: zodResolver(loginSchema), defaultValues: { identifier: '', password: '', remember: true } });
  const pwd = register('password');
  if (user) return <Navigate to={user.role === 'customer' ? '/tai-khoan' : user.role === 'partner' ? '/doi-tac' : '/quan-tri'} replace />;
  const submit = handleSubmit(async (v) => {
    setError(null);
    try {
      await after(await login(v.identifier, v.password));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Đăng nhập không thành công');
    }
  });
  return (
    <AuthShell title="Đăng nhập" subtitle={<>Chưa có tài khoản? <Link to="/dang-ky" className="font-semibold text-teal hover:underline">Đăng ký miễn phí</Link></>}>
      <Seo title="Đăng nhập" noindex />
      <form onSubmit={submit} noValidate className="space-y-4">
        <Field label="Email hoặc số điện thoại" error={formState.errors.identifier?.message}>
          {(p) => <Input {...p} {...register('identifier')} autoComplete="username" />}
        </Field>
        <Field label="Mật khẩu" error={formState.errors.password?.message}>
          {(p) => <PasswordInput {...p} name={pwd.name} onChange={pwd.onChange} onBlur={pwd.onBlur} inputRef={pwd.ref} autoComplete="current-password" />}
        </Field>
        <div className="flex items-center justify-between">
          <Checkbox checked={watch('remember')} onChange={(v) => setValue('remember', v)} label="Ghi nhớ đăng nhập" />
          <Link to="/quen-mat-khau" className="text-[14px] font-medium text-teal hover:underline">
            Quên mật khẩu?
          </Link>
        </div>
        {error && (
          <p role="alert" className="rounded-[10px] bg-danger-50 px-3.5 py-2.5 text-[14px] text-danger">
            {error}
          </p>
        )}
        <Button type="submit" size="lg" block loading={formState.isSubmitting} disabled={formState.isSubmitting}>
          Đăng nhập
        </Button>
      </form>
      {settings.demoMode && (
        <div className="mt-8 rounded-card border border-dashed border-line-strong bg-ivory p-4 text-[13.5px]">
          <p className="font-semibold text-navy">Tài khoản trình diễn (dữ liệu mẫu)</p>
          <p className="mt-0.5 text-muted">Mật khẩu chung: {DEMO_PASSWORD}. Bấm để điền nhanh.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {DEMO_ACCOUNTS.map((a) => (
              <button
                key={a.email}
                type="button"
                onClick={() => {
                  setValue('identifier', a.email);
                  setValue('password', DEMO_PASSWORD);
                }}
                className="h-9 rounded-full border border-line bg-white px-3 text-[13px] font-medium text-navy hover:border-teal"
              >
                {a.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </AuthShell>
  );
}

/* ---------------- Đăng ký ---------------- */
const phoneOk = (v: string) => /^(\+?84|0)\d{9,10}$/.test(v.replace(/[\s.-]/g, ''));
const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Nhập họ tên'),
    email: z.string().trim().email('Email chưa đúng định dạng'),
    phone: z.string().trim().refine(phoneOk, 'Số điện thoại chưa đúng'),
    password: z.string().superRefine((v, ctx) => {
      const i = passwordIssues(v);
      if (i) ctx.addIssue({ code: 'custom', message: i });
    }),
    confirm: z.string(),
    agree: z.boolean().refine((v) => v, 'Vui lòng đồng ý điều khoản'),
  })
  .refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'Mật khẩu nhập lại không khớp' });

export function RegisterPage() {
  const user = useAuthStore((s) => s.user);
  const after = useAfterLogin();
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, setValue, watch, formState } = useForm<z.infer<typeof registerSchema>>({ resolver: zodResolver(registerSchema), mode: 'onTouched', defaultValues: { fullName: '', email: '', phone: '', password: '', confirm: '', agree: false } });
  const pwd = register('password');
  const cf = register('confirm');
  if (user) return <Navigate to="/tai-khoan" replace />;
  const submit = handleSubmit(async (v) => {
    setError(null);
    try {
      const u = await registerCustomer({ fullName: v.fullName, email: v.email, phone: v.phone, password: v.password });
      toast.success('Tạo tài khoản thành công');
      await after(u);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không tạo được tài khoản');
    }
  });
  return (
    <AuthShell title="Tạo tài khoản" subtitle={<>Đã có tài khoản? <Link to="/dang-nhap" className="font-semibold text-teal hover:underline">Đăng nhập</Link></>} image="lan-ha-boats">
      <Seo title="Đăng ký tài khoản" noindex />
      <form onSubmit={submit} noValidate className="space-y-4">
        <Field label="Họ và tên" required error={formState.errors.fullName?.message}>
          {(p) => <Input {...p} {...register('fullName')} autoComplete="name" />}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Email" required error={formState.errors.email?.message}>
            {(p) => <Input {...p} {...register('email')} type="email" autoComplete="email" />}
          </Field>
          <Field label="Số điện thoại" required error={formState.errors.phone?.message}>
            {(p) => <Input {...p} {...register('phone')} type="tel" autoComplete="tel" />}
          </Field>
        </div>
        <Field label="Mật khẩu" required hint="Tối thiểu 8 ký tự, gồm chữ và số" error={formState.errors.password?.message}>
          {(p) => <PasswordInput {...p} name={pwd.name} onChange={pwd.onChange} onBlur={pwd.onBlur} inputRef={pwd.ref} autoComplete="new-password" />}
        </Field>
        <Field label="Nhập lại mật khẩu" required error={formState.errors.confirm?.message}>
          {(p) => <PasswordInput {...p} name={cf.name} onChange={cf.onChange} onBlur={cf.onBlur} inputRef={cf.ref} autoComplete="new-password" />}
        </Field>
        <div>
          <Checkbox
            checked={watch('agree')}
            onChange={(v) => setValue('agree', v, { shouldValidate: true })}
            label={
              <>
                Tôi đồng ý với{' '}
                <Link to="/chinh-sach/dieu-khoan" target="_blank" className="font-medium text-teal underline">
                  điều khoản sử dụng
                </Link>{' '}
                và{' '}
                <Link to="/chinh-sach/bao-mat" target="_blank" className="font-medium text-teal underline">
                  chính sách bảo mật
                </Link>
              </>
            }
          />
          {formState.errors.agree && (
            <p role="alert" className="text-[13px] text-danger">
              {formState.errors.agree.message}
            </p>
          )}
        </div>
        {error && (
          <p role="alert" className="rounded-[10px] bg-danger-50 px-3.5 py-2.5 text-[14px] text-danger">
            {error}
          </p>
        )}
        <Button type="submit" size="lg" block loading={formState.isSubmitting} disabled={formState.isSubmitting}>
          Tạo tài khoản
        </Button>
        <p className="text-center text-[13px] text-muted">
          Bạn là khách sạn, du thuyền hay đơn vị tour?{' '}
          <Link to="/dang-ky-doi-tac" className="font-medium text-teal hover:underline">
            Đăng ký đối tác
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}

/* ---------------- Đăng ký đối tác ---------------- */
const PARTNER_VERTICALS: Vertical[] = ['hotel', 'villa', 'cruise', 'tour', 'transfer'];
const partnerSchema = registerSchema.and(
  z.object({
    businessName: z.string().trim().min(2, 'Nhập tên cơ sở / doanh nghiệp'),
    address: z.string().trim().min(5, 'Nhập địa chỉ'),
    taxCode: z.string().trim().regex(/^(\d{10}|\d{10}-\d{3}|)$/, 'Mã số thuế gồm 10 hoặc 13 số'),
    verticals: z.array(z.string()).min(1, 'Chọn ít nhất 1 nhóm dịch vụ'),
    description: z.string().trim().max(1000, 'Tối đa 1.000 ký tự'),
  }),
);

export function PartnerSignupPage() {
  const user = useAuthStore((s) => s.user);
  const after = useAfterLogin();
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, setValue, watch, formState } = useForm<z.infer<typeof partnerSchema>>({
    resolver: zodResolver(partnerSchema),
    mode: 'onTouched',
    defaultValues: { fullName: '', email: '', phone: '', password: '', confirm: '', agree: false, businessName: '', address: '', taxCode: '', verticals: [], description: '' },
  });
  const pwd = register('password');
  const cf = register('confirm');
  const verticals = watch('verticals');
  if (user?.role === 'partner') return <Navigate to="/doi-tac" replace />;
  const submit = handleSubmit(async (v) => {
    setError(null);
    try {
      const u = await registerPartner({ fullName: v.fullName, email: v.email, phone: v.phone, password: v.password, businessName: v.businessName, address: v.address, taxCode: v.taxCode, verticals: v.verticals as Vertical[], description: v.description });
      toast.success('Đã gửi hồ sơ đối tác, chúng tôi sẽ duyệt trong 1–2 ngày làm việc');
      await after(u);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không gửi được hồ sơ');
    }
  });
  const e = formState.errors;
  return (
    <AuthShell wide title="Trở thành đối tác" subtitle="Đưa khách sạn, du thuyền, tour hay xe của bạn tới khách du lịch Hạ Long. Hồ sơ được duyệt trước khi mở bán." image="bay-golden">
      <Seo title="Đăng ký đối tác" description="Đăng ký bán phòng, du thuyền, tour và xe đưa đón trên Booking Hạ Long." />
      {user && (
        <p className="mb-6 rounded-[10px] bg-warning-50 px-3.5 py-2.5 text-[14px] text-ink">
          Bạn đang đăng nhập bằng tài khoản khách hàng. Hồ sơ đối tác cần một email riêng cho doanh nghiệp.
        </p>
      )}
      <form onSubmit={submit} noValidate className="space-y-6">
        <fieldset className="space-y-4">
          <legend className="mb-3 text-[13px] font-semibold uppercase tracking-[0.12em] text-muted">Cơ sở kinh doanh</legend>
          <Field label="Tên cơ sở / doanh nghiệp" required error={e.businessName?.message}>
            {(p) => <Input {...p} {...register('businessName')} autoComplete="organization" />}
          </Field>
          <div className="grid gap-4 sm:grid-cols-[1.6fr_1fr]">
            <Field label="Địa chỉ" required error={e.address?.message}>
              {(p) => <Input {...p} {...register('address')} autoComplete="street-address" />}
            </Field>
            <Field label="Mã số thuế" hint="Không bắt buộc" error={e.taxCode?.message}>
              {(p) => <Input {...p} {...register('taxCode')} inputMode="numeric" />}
            </Field>
          </div>
          <div>
            <p className="mb-2 text-[14px] font-medium text-navy">
              Nhóm dịch vụ <span className="text-danger">*</span>
            </p>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Nhóm dịch vụ">
              {PARTNER_VERTICALS.map((v) => {
                const on = verticals.includes(v);
                return (
                  <button key={v} type="button" aria-pressed={on} onClick={() => setValue('verticals', on ? verticals.filter((x) => x !== v) : [...verticals, v], { shouldValidate: true })} className={`h-10 rounded-full border px-4 text-[14px] font-medium ${on ? 'border-teal bg-mist text-teal' : 'border-line bg-white text-navy hover:border-line-strong'}`}>
                    {VERTICAL_LABEL[v]}
                  </button>
                );
              })}
            </div>
            {e.verticals && (
              <p role="alert" className="mt-1.5 text-[13px] text-danger">
                {e.verticals.message}
              </p>
            )}
          </div>
          <Field label="Giới thiệu ngắn" hint="Quy mô, số phòng / cabin, điểm nổi bật" error={e.description?.message}>
            {(p) => <Textarea {...p} {...register('description')} rows={3} />}
          </Field>
        </fieldset>
        <fieldset className="space-y-4">
          <legend className="mb-3 text-[13px] font-semibold uppercase tracking-[0.12em] text-muted">Người liên hệ & đăng nhập</legend>
          <Field label="Họ và tên" required error={e.fullName?.message}>
            {(p) => <Input {...p} {...register('fullName')} autoComplete="name" />}
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Email" required error={e.email?.message}>
              {(p) => <Input {...p} {...register('email')} type="email" autoComplete="email" />}
            </Field>
            <Field label="Số điện thoại" required error={e.phone?.message}>
              {(p) => <Input {...p} {...register('phone')} type="tel" autoComplete="tel" />}
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Mật khẩu" required hint="Tối thiểu 8 ký tự, gồm chữ và số" error={e.password?.message}>
              {(p) => <PasswordInput {...p} name={pwd.name} onChange={pwd.onChange} onBlur={pwd.onBlur} inputRef={pwd.ref} autoComplete="new-password" />}
            </Field>
            <Field label="Nhập lại mật khẩu" required error={e.confirm?.message}>
              {(p) => <PasswordInput {...p} name={cf.name} onChange={cf.onChange} onBlur={cf.onBlur} inputRef={cf.ref} autoComplete="new-password" />}
            </Field>
          </div>
        </fieldset>
        <div>
          <Checkbox
            checked={watch('agree')}
            onChange={(v) => setValue('agree', v, { shouldValidate: true })}
            label={
              <>
                Tôi đồng ý với{' '}
                <Link to="/chinh-sach/dieu-khoan" target="_blank" className="font-medium text-teal underline">
                  điều khoản hợp tác
                </Link>
              </>
            }
          />
          {e.agree && (
            <p role="alert" className="text-[13px] text-danger">
              {e.agree.message}
            </p>
          )}
        </div>
        {error && (
          <p role="alert" className="rounded-[10px] bg-danger-50 px-3.5 py-2.5 text-[14px] text-danger">
            {error}
          </p>
        )}
        <Button type="submit" size="lg" block loading={formState.isSubmitting} disabled={formState.isSubmitting}>
          Gửi hồ sơ đối tác
        </Button>
        <p className="text-center text-[13px] text-muted">
          Đã có tài khoản đối tác?{' '}
          <Link to="/dang-nhap?tiep=/doi-tac" className="font-medium text-teal hover:underline">
            Đăng nhập
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}

/* ---------------- Quên mật khẩu → Xác minh → Đặt lại ---------------- */
const RESET_KEY = 'hl.reset';
interface ResetState {
  requestId: string | null;
  identifier: string;
  demoCode: string | null;
  code?: string;
}
const readReset = (): ResetState | null => {
  try {
    return JSON.parse(sessionStorage.getItem(RESET_KEY) ?? 'null') as ResetState | null;
  } catch {
    return null;
  }
};

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (identifier.trim().length < 3) return setError('Nhập email hoặc số điện thoại của tài khoản');
    setBusy(true);
    const r = await requestPasswordReset(identifier);
    sessionStorage.setItem(RESET_KEY, JSON.stringify({ requestId: r.requestId, identifier, demoCode: r.demoCode } satisfies ResetState));
    setBusy(false);
    navigate('/xac-minh');
  };
  return (
    <AuthShell title="Quên mật khẩu" subtitle="Nhập email hoặc số điện thoại đã đăng ký. Chúng tôi sẽ gửi mã xác minh 6 số để đặt lại mật khẩu.">
      <Seo title="Quên mật khẩu" noindex />
      <form onSubmit={submit} noValidate className="space-y-4">
        <Field label="Email hoặc số điện thoại" error={error ?? undefined}>
          {(p) => <Input {...p} value={identifier} onChange={(e) => setIdentifier(e.target.value)} autoComplete="username" />}
        </Field>
        <Button type="submit" size="lg" block loading={busy} disabled={busy}>
          <KeyRound aria-hidden />
          Gửi mã xác minh
        </Button>
        <p className="text-center text-[14px]">
          <Link to="/dang-nhap" className="font-medium text-teal hover:underline">
            Quay lại đăng nhập
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}

export function VerifyCodePage() {
  const navigate = useNavigate();
  const settings = useSettings();
  const state = readReset();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!state) return <Navigate to="/quen-mat-khau" replace />;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!/^\d{6}$/.test(code)) return setError('Mã gồm 6 chữ số');
    if (!state.requestId) return setError('Mã xác minh không đúng.');
    setBusy(true);
    try {
      await verifyResetCode(state.requestId, code);
      sessionStorage.setItem(RESET_KEY, JSON.stringify({ ...state, code }));
      navigate('/dat-lai-mat-khau');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Mã không đúng');
    } finally {
      setBusy(false);
    }
  };
  return (
    <AuthShell title="Nhập mã xác minh" subtitle={`Nếu ${state.identifier} khớp với một tài khoản, mã 6 số đã được gửi tới đó. Mã có hiệu lực 15 phút.`}>
      <Seo title="Xác minh" noindex />
      {settings.demoMode && state.demoCode && (
        <p className="mb-5 flex gap-2.5 rounded-[12px] bg-info-50 px-4 py-3 text-[14px] text-info">
          <MailCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            Bản trình diễn chưa kết nối dịch vụ gửi email/SMS. Mã của bạn: <strong className="tabular tracking-widest">{state.demoCode}</strong>
          </span>
        </p>
      )}
      <form onSubmit={submit} noValidate className="space-y-4">
        <Field label="Mã xác minh" error={error ?? undefined}>
          {(p) => <Input {...p} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" className="text-center tabular text-[22px] tracking-[0.5em]" placeholder="••••••" />}
        </Field>
        <Button type="submit" size="lg" block loading={busy} disabled={busy}>
          Xác minh
        </Button>
        <p className="text-center text-[14px] text-muted">
          Không nhận được mã?{' '}
          <Link to="/quen-mat-khau" className="font-medium text-teal hover:underline">
            Gửi lại
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const state = readReset();
  const [pw, setPw] = useState('');
  const [cf, setCf] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!state?.requestId || !state.code) return <Navigate to="/quen-mat-khau" replace />;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const issue = passwordIssues(pw);
    if (issue) return setError(issue);
    if (pw !== cf) return setError('Mật khẩu nhập lại không khớp');
    setBusy(true);
    try {
      await resetPassword(state.requestId!, state.code!, pw);
      sessionStorage.removeItem(RESET_KEY);
      toast.success('Đã đặt lại mật khẩu, vui lòng đăng nhập');
      navigate('/dang-nhap', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không đặt lại được mật khẩu');
    } finally {
      setBusy(false);
    }
  };
  return (
    <AuthShell title="Đặt mật khẩu mới" subtitle="Mật khẩu tối thiểu 8 ký tự, gồm cả chữ và số.">
      <Seo title="Đặt lại mật khẩu" noindex />
      <form onSubmit={submit} noValidate className="space-y-4">
        <Field label="Mật khẩu mới">{(p) => <PasswordInput {...p} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" />}</Field>
        <Field label="Nhập lại mật khẩu mới" error={error ?? undefined}>
          {(p) => <PasswordInput {...p} value={cf} onChange={(e) => setCf(e.target.value)} autoComplete="new-password" />}
        </Field>
        <Button type="submit" size="lg" block loading={busy} disabled={busy}>
          Lưu mật khẩu
        </Button>
      </form>
    </AuthShell>
  );
}
