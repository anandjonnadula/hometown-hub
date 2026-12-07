import { forwardRef, useId, useState } from 'react';
import { Eye, EyeOff, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

const base =
  'w-full rounded-xl border bg-surface px-3.5 text-[15px] text-ink placeholder:text-subtle transition-all duration-150 outline-none focus:border-brand-400 focus:ring-4 focus:ring-brand-500/15 disabled:opacity-60 disabled:cursor-not-allowed';
const stateCls = (error) => (error ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15' : 'border-line-strong hover:border-ink/25');

/** Wraps a control with label, hint and error text. */
export function Field({ label, hint, error, required, htmlFor, className, children, aside }) {
  return (
    <div className={cn('space-y-1.5', className)}>
      {(label || aside) && (
        <div className="flex items-center justify-between gap-2">
          {label && (
            <label htmlFor={htmlFor} className="text-sm font-semibold text-ink">
              {label}
              {required && <span className="ml-0.5 text-brand-500">*</span>}
            </label>
          )}
          {aside}
        </div>
      )}
      {children}
      {error ? (
        <p className="flex items-center gap-1 text-[13px] font-medium text-rose-600 dark:text-rose-400" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-[13px] text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

/** <Input label="Email" error={errors.email} leftIcon={Mail} ... /> ; type="password" gets a show/hide toggle */
export const Input = forwardRef(function Input(
  { label, hint, error, required, className, inputClassName, leftIcon: Left, type = 'text', id, aside, ...props },
  ref
) {
  const autoId = useId();
  const inputId = id || autoId;
  const [show, setShow] = useState(false);
  const isPassword = type === 'password';
  return (
    <Field label={label} hint={hint} error={error} required={required} htmlFor={inputId} className={className} aside={aside}>
      <div className="relative">
        {Left && <Left size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-subtle" />}
        <input
          ref={ref}
          id={inputId}
          type={isPassword && show ? 'text' : type}
          aria-invalid={Boolean(error) || undefined}
          className={cn(base, stateCls(error), 'h-12', Left && 'pl-10', isPassword && 'pr-11', inputClassName)}
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-subtle transition hover:bg-surface-2 hover:text-ink"
            aria-label={show ? 'Hide password' : 'Show password'}
          >
            {show ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        )}
      </div>
    </Field>
  );
});

export const Textarea = forwardRef(function Textarea(
  { label, hint, error, required, className, inputClassName, id, rows = 4, maxLength, value, aside, ...props },
  ref
) {
  const autoId = useId();
  const inputId = id || autoId;
  const counter =
    maxLength && typeof value === 'string' ? (
      <span className={cn('text-xs tabular-nums', value.length > maxLength * 0.9 ? 'text-brand-600' : 'text-subtle')}>
        {value.length}/{maxLength}
      </span>
    ) : null;
  return (
    <Field label={label} hint={hint} error={error} required={required} htmlFor={inputId} className={className} aside={aside || counter}>
      <textarea
        ref={ref}
        id={inputId}
        rows={rows}
        maxLength={maxLength}
        value={value}
        aria-invalid={Boolean(error) || undefined}
        className={cn(base, stateCls(error), 'resize-y py-3 leading-relaxed', inputClassName)}
        {...props}
      />
    </Field>
  );
});

/** <Select label options={[{value,label}]} placeholder="Choose..." /> */
export const Select = forwardRef(function Select(
  { label, hint, error, required, className, inputClassName, id, options = [], placeholder, children, ...props },
  ref
) {
  const autoId = useId();
  const inputId = id || autoId;
  return (
    <Field label={label} hint={hint} error={error} required={required} htmlFor={inputId} className={className}>
      <div className="relative">
        <select
          ref={ref}
          id={inputId}
          aria-invalid={Boolean(error) || undefined}
          className={cn(base, stateCls(error), 'h-12 appearance-none pr-10', inputClassName)}
          {...props}
        >
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options.map((o) => {
            const opt = typeof o === 'string' ? { value: o, label: o } : o;
            return (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            );
          })}
          {children}
        </select>
        <ChevronDown size={18} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-subtle" />
      </div>
    </Field>
  );
});

/** Accessible toggle switch. */
export function Switch({ checked, onChange, label, description, disabled, className, ariaLabel }) {
  const id = useId();
  return (
    <div className={cn('flex items-start justify-between gap-4', className)}>
      {(label || description) && (
        <label htmlFor={id} className="cursor-pointer">
          {label && <span className="block text-sm font-semibold text-ink">{label}</span>}
          {description && <span className="mt-0.5 block text-[13px] text-muted">{description}</span>}
        </label>
      )}
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => onChange?.(!checked)}
        className={cn(
          'relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors duration-200 disabled:opacity-50',
          // invisible 44px-tall hit area on touch screens; the track keeps its size
          "[@media(pointer:coarse)]:before:absolute [@media(pointer:coarse)]:before:-inset-x-1 [@media(pointer:coarse)]:before:-inset-y-2 [@media(pointer:coarse)]:before:content-['']",
          checked ? 'bg-brand-500' : 'bg-surface-3'
        )}
      >
        <span
          className={cn(
            'inline-block h-5 w-5 rounded-full bg-white shadow-md transition-transform duration-200',
            checked ? 'translate-x-6' : 'translate-x-1'
          )}
        />
      </button>
    </div>
  );
}
