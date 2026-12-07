import { forwardRef } from 'react';
import { Link } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

const variants = {
  primary:
    'bg-brand-gradient text-white shadow-(--shadow-glow) hover:brightness-110 active:brightness-95 disabled:opacity-60 disabled:shadow-none',
  secondary:
    'bg-ink text-bg hover:opacity-90 active:opacity-100 disabled:opacity-50',
  outline:
    'border border-line-strong bg-surface text-ink hover:bg-surface-2 hover:border-ink/25 disabled:opacity-50',
  ghost: 'text-ink hover:bg-surface-2 disabled:opacity-50',
  soft: 'bg-brand-50 text-brand-700 hover:bg-brand-100 dark:bg-brand-500/15 dark:text-brand-300 dark:hover:bg-brand-500/25 disabled:opacity-50',
  teal: 'bg-teal-600 text-white hover:bg-teal-700 shadow-[0_10px_30px_-12px_rgb(2_158_143/0.7)] disabled:opacity-60',
  danger: 'bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-60',
  'danger-soft': 'bg-rose-50 text-rose-700 hover:bg-rose-100 dark:bg-rose-500/15 dark:text-rose-300 dark:hover:bg-rose-500/25',
  link: 'text-brand-600 hover:underline underline-offset-4 dark:text-brand-400 px-0 h-auto',
};

// On touch screens (coarse pointer) small buttons grow to a 40px minimum tap target;
// desktop sizes stay as designed.
const COARSE_H = '[@media(pointer:coarse)]:min-h-10';
const COARSE_SQ = '[@media(pointer:coarse)]:min-h-10 [@media(pointer:coarse)]:min-w-10';

const sizes = {
  xs: 'h-7 px-2.5 text-xs gap-1 rounded-lg',
  sm: `h-9 px-3.5 text-sm gap-1.5 rounded-xl ${COARSE_H}`,
  md: 'h-11 px-5 text-sm gap-2 rounded-xl',
  lg: 'h-13 px-7 text-base gap-2.5 rounded-2xl',
  icon: `h-10 w-10 rounded-xl ${COARSE_SQ}`,
  'icon-sm': `h-8 w-8 rounded-lg ${COARSE_SQ}`,
};

/**
 * <Button variant="primary|secondary|outline|ghost|soft|teal|danger|danger-soft|link" size="xs|sm|md|lg|icon|icon-sm"
 *   loading leftIcon={Icon} rightIcon={Icon} to="/route" href="https://..." />
 * Renders a react-router <Link> when `to` is given, an <a> for `href`, otherwise a <button>.
 */
export const Button = forwardRef(function Button(
  { variant = 'primary', size = 'md', loading = false, leftIcon: Left, rightIcon: Right, className, children, to, href, disabled, type = 'button', ...props },
  ref
) {
  const classes = cn(
    'relative inline-flex select-none items-center justify-center whitespace-nowrap font-semibold transition-all duration-200 active:scale-[0.97] disabled:active:scale-100',
    variants[variant],
    sizes[size],
    className
  );
  const iconSize = size === 'lg' ? 20 : size === 'xs' ? 14 : 17;
  const content = (
    <>
      {loading ? <Loader2 size={iconSize} className="animate-spin" /> : Left ? <Left size={iconSize} /> : null}
      {children}
      {!loading && Right ? <Right size={iconSize} /> : null}
    </>
  );

  if (to) {
    return (
      <Link ref={ref} to={to} className={classes} {...props}>
        {content}
      </Link>
    );
  }
  if (href) {
    return (
      <a ref={ref} href={href} className={classes} target="_blank" rel="noopener noreferrer" {...props}>
        {content}
      </a>
    );
  }
  return (
    <button ref={ref} type={type} className={classes} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
      {content}
    </button>
  );
});

export default Button;
