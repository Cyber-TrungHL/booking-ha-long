import { useState, type InputHTMLAttributes, type Ref } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Input } from '@/components/ui/form';

/** Ô mật khẩu có nút hiện / ẩn. */
export function PasswordInput(props: InputHTMLAttributes<HTMLInputElement> & { inputRef?: Ref<HTMLInputElement> }) {
  const [show, setShow] = useState(false);
  const { inputRef, ...rest } = props;
  return (
    <div className="relative">
      <Input {...rest} ref={inputRef} type={show ? 'text' : 'password'} className="pr-14" />
      <button type="button" onClick={() => setShow((v) => !v)} className="absolute right-1 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full text-muted hover:text-navy" aria-label={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}>
        {show ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
      </button>
    </div>
  );
}
