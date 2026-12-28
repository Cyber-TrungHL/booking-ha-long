import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { LoaderCircle } from 'lucide-react';
import { cn } from '@/utils/format';

export const buttonVariants = cva(
  'relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap font-semibold transition-[background-color,border-color,color,box-shadow,transform] duration-200 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal disabled:pointer-events-none disabled:opacity-45 active:translate-y-px [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary: 'bg-teal text-white hover:bg-teal-hover shadow-[0_1px_0_rgb(255_255_255/0.12)_inset]',
        /** Nút hành động chính của trang chủ: cam cánh buồm */
        cta: 'bg-sail text-white hover:bg-sail-hover',
        secondary: 'border border-teal bg-white text-teal hover:bg-mist',
        outline: 'border border-line-strong bg-white text-navy hover:border-navy/40 hover:bg-ivory',
        ghost: 'text-navy hover:bg-mist',
        text: 'h-auto px-0 text-teal underline-offset-4 hover:underline',
        dark: 'bg-navy text-white hover:bg-navy-800',
        light: 'bg-white text-navy hover:bg-ivory',
        glass: 'border border-white/40 bg-white/10 text-white backdrop-blur-sm hover:bg-white/20',
        danger: 'bg-danger text-white hover:bg-danger/90',
      },
      size: {
        sm: 'h-9 rounded-[9px] px-3.5 text-[13.5px] [&_svg]:size-4',
        md: 'h-11 rounded-button px-5 text-[14.5px] [&_svg]:size-[18px]',
        lg: 'h-[52px] rounded-button px-6 text-[15.5px] [&_svg]:size-5',
        icon: 'size-10 rounded-full [&_svg]:size-[18px]',
        iconSm: 'size-8 rounded-full [&_svg]:size-4',
      },
      block: { true: 'w-full' },
    },
    compoundVariants: [{ variant: 'text', className: 'h-auto px-0' }],
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, block, asChild, loading, children, disabled, ...props }, ref) => {
  if (asChild)
    return (
      <Slot ref={ref} className={cn(buttonVariants({ variant, size, block }), className)} {...props}>
        {children}
      </Slot>
    );
  return (
    <button ref={ref} className={cn(buttonVariants({ variant, size, block }), className)} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
      {loading && <LoaderCircle className="animate-spin" aria-hidden />}
      {children}
    </button>
  );
});
Button.displayName = 'Button';
