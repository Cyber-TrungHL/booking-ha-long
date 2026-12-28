import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Logo } from '@/components/brand/Logo';
import { MotionButton } from '@/features/scene/PageHero';
import { ReliefPhoto } from '@/features/scene/ReliefPhoto';
import { Scene3DProvider } from '@/features/scene/scene3d';
import { cn } from '@/utils/format';
import { BIG_FORM } from './bigForm';
import '@/styles/account.css';

/** Khung trang đăng nhập / đăng ký: ảnh vịnh có chiều sâu đứng yên một bên, biểu mẫu cuộn bên kia. Điện thoại: dải ảnh thấp phía trên. */
export function AuthShell({
  title,
  subtitle,
  children,
  photo = 'bay-golden',
  position,
  headline = 'Khám phá kỳ quan,\ntận hưởng từng khoảnh khắc',
  line = 'Du thuyền, khách sạn, villa và trải nghiệm trên vịnh Hạ Long. Giá minh bạch, hỗ trợ bởi người địa phương.',
  wide,
}: {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  photo?: string;
  position?: string;
  headline?: string;
  line?: string;
  wide?: boolean;
}) {
  return (
    <Scene3DProvider>
      <div className="auth" data-wide={!!wide}>
        <div className="auth-photo">
          <ReliefPhoto src={photo} position={position} priority sizes="(min-width: 1024px) 75vw, 100vw" />
          <div className="auth-veil" aria-hidden />
          <Link to="/" aria-label="Booking Hạ Long, trang chủ" className="auth-logo">
            <Logo tone="light" />
          </Link>
          <div className="auth-words">
            <p className="auth-headline">{headline}</p>
            <p className="mt-4 max-w-[34em] text-[17px] leading-relaxed text-white/85">{line}</p>
          </div>
          <MotionButton className="auth-motion" />
        </div>
        <Link to="/" className="auth-home inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold">
          <ArrowLeft className="size-4" aria-hidden />
          Trang chủ
        </Link>
        <div className="auth-side">
          <main id="main" className="auth-main" data-wide={!!wide}>
            <h1 className="text-h1">{title}</h1>
            {subtitle && <p className="mt-2.5 text-[16px] text-muted">{subtitle}</p>}
            <div className={cn('mt-7 lg:mt-8', BIG_FORM)}>{children}</div>
          </main>
        </div>
      </div>
    </Scene3DProvider>
  );
}

/** Lỗi chung của biểu mẫu (sai mật khẩu, trùng email…). */
export function FormError({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-[12px] bg-danger-50 px-4 py-3 text-[15px] font-medium text-danger">
      {children}
    </p>
  );
}
