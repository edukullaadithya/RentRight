import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cn } from '../../lib/format';

export const controlClass =
  'w-full rounded-lg border border-mist bg-white px-3.5 text-[15px] text-ink placeholder:text-stone/60 transition-colors focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/15 disabled:bg-paper-2 aria-[invalid=true]:border-rust';

interface WrapProps { label: string; hint?: string; error?: string; children: (id: string) => ReactNode; className?: string }

export function Field({ label, hint, error, children, className }: WrapProps) {
  const id = useId();
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-[13px] font-medium text-ink">{label}</label>
      {children(id)}
      {error ? <p className="text-[13px] text-rust">{error}</p> : hint ? <p className="text-[13px] text-stone">{hint}</p> : null}
    </div>
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(({ className, ...p }, ref) => (
  <input ref={ref} className={cn(controlClass, 'h-11', className)} {...p} />
));
Input.displayName = 'Input';

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(({ className, ...p }, ref) => (
  <select ref={ref} className={cn(controlClass, 'h-11 appearance-none bg-[url("data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A//www.w3.org/2000/svg%27%20viewBox%3D%270%200%2020%2020%27%20fill%3D%27%235f6b64%27%3E%3Cpath%20d%3D%27M5.5%207.5l4.5%204.5%204.5-4.5%27%20stroke%3D%27%235f6b64%27%20stroke-width%3D%271.6%27%20fill%3D%27none%27/%3E%3C/svg%3E")] bg-[length:18px] bg-[right_12px_center] bg-no-repeat pr-10', className)} {...p} />
));
Select.displayName = 'Select';

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...p }, ref) => (
  <textarea ref={ref} className={cn(controlClass, 'min-h-24 py-2.5 leading-relaxed', className)} {...p} />
));
Textarea.displayName = 'Textarea';

/** Toggle chip used for multi-select filters. */
export function Chip({ active, onClick, children, className }: { active: boolean; onClick: () => void; children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'h-9 rounded-full border px-3.5 text-[13px] font-medium transition-colors',
        active ? 'border-forest bg-forest text-paper' : 'border-mist bg-white text-ink hover:border-forest/50',
        className,
      )}
    >
      {children}
    </button>
  );
}
