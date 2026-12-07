import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';

const GAP = 8; // space between the trigger and the menu
const EDGE = 8; // minimum distance from the viewport edges
const ITEMS = '[role="menuitem"]:not([disabled]), [data-menu-item]:not([disabled])';
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Fixed-position coordinates for the menu, flipped upward when the space below is short. */
function placeMenu(triggerEl, menuEl, align) {
  const rect = triggerEl.getBoundingClientRect();
  // offsetWidth/Height ignore the entrance scale transform
  const width = menuEl.offsetWidth;
  const height = menuEl.scrollHeight;
  const vw = document.documentElement.clientWidth || window.innerWidth;
  const vh = window.innerHeight;

  const below = vh - rect.bottom - GAP - EDGE;
  const above = rect.top - GAP - EDGE;
  const up = height > below && above > below;
  const maxHeight = Math.max(120, up ? above : below);

  let left = align === 'right' ? rect.right - width : rect.left;
  left = Math.min(Math.max(EDGE, left), Math.max(EDGE, vw - width - EDGE));

  return {
    left,
    top: up ? undefined : rect.bottom + GAP,
    bottom: up ? vh - rect.top + GAP : undefined,
    maxHeight,
    up,
  };
}

/**
 * <Dropdown trigger={(open) => <button>...</button>} align="right|left" width="w-56">
 *   <DropdownItem icon={Pencil} onClick={...}>Edit</DropdownItem>
 *   <DropdownItem to="/x">Go</DropdownItem>
 *   <DropdownSeparator />
 *   <DropdownItem danger>Delete</DropdownItem>
 * </Dropdown>
 * Items close the menu automatically. The menu renders in a portal on document.body with
 * fixed positioning, so cards with overflow-hidden never clip it. Keyboard: the first item
 * is focused on open, ArrowUp/ArrowDown/Home/End move between items, Escape and Tab close
 * the menu and return focus to the trigger.
 * Pass role="dialog" (plus label) for rich panels such as the notification preview.
 */
export function Dropdown({ trigger, children, align = 'right', width = 'w-56', className, role = 'menu', label }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const ref = useRef(null);
  const menuRef = useRef(null);
  const focusOnOpen = useRef('first');

  const triggerEl = useCallback(() => {
    const wrap = ref.current?.firstElementChild;
    return wrap?.matches?.(FOCUSABLE) ? wrap : wrap?.querySelector(FOCUSABLE) || wrap;
  }, []);

  const close = useCallback(
    (returnFocus) => {
      setOpen(false);
      if (returnFocus) triggerEl()?.focus({ preventScroll: true });
    },
    [triggerEl]
  );

  const items = () => Array.from(menuRef.current?.querySelectorAll(role === 'menu' ? ITEMS : FOCUSABLE) || []);

  const reposition = useCallback(() => {
    const t = triggerEl();
    if (!t || !menuRef.current) return;
    setPos(placeMenu(t, menuRef.current, align));
  }, [align, triggerEl]);

  // Measure and place before paint (the menu starts at opacity 0, so the unplaced first
  // render is never seen), then move focus into the menu, or onto the menu itself while
  // a panel is still loading its items.
  useLayoutEffect(() => {
    if (!open) return;
    reposition();
    const list = items();
    const target = focusOnOpen.current === 'last' ? list[list.length - 1] : list[0];
    (target || menuRef.current)?.focus({ preventScroll: true });
    focusOnOpen.current = 'first';
  }, [open, reposition]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (ref.current?.contains(e.target) || menuRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    const onKey = (e) => e.key === 'Escape' && close(true);
    let frame = 0;
    const onMove = (e) => {
      // Scrolling inside the menu itself (long lists) does not move the trigger.
      if (e?.type === 'scroll' && menuRef.current?.contains(e.target)) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(reposition);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onMove, true);
    window.addEventListener('resize', onMove);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onMove, true);
      window.removeEventListener('resize', onMove);
    };
  }, [open, close, reposition]);

  const onMenuKeyDown = (e) => {
    if (e.key === 'Tab') {
      // Menus close on Tab. Panels let Tab move inside and close once focus would leave.
      const focusables = role === 'menu' ? [] : Array.from(menuRef.current?.querySelectorAll(FOCUSABLE) || []);
      const j = focusables.indexOf(document.activeElement);
      const leaving = role === 'menu' || (e.shiftKey ? j <= 0 : j === focusables.length - 1);
      if (leaving) {
        e.preventDefault();
        close(true);
      }
      return;
    }
    const list = items();
    if (!list.length) return;
    const i = list.indexOf(document.activeElement);
    let next = null;
    if (e.key === 'ArrowDown') next = list[(i + 1) % list.length];
    else if (e.key === 'ArrowUp') next = i < 0 ? list[list.length - 1] : list[(i - 1 + list.length) % list.length];
    else if (e.key === 'Home') next = list[0];
    else if (e.key === 'End') next = list[list.length - 1];
    if (next) {
      e.preventDefault();
      next.focus();
    }
  };

  return (
    <div ref={ref} className={cn('relative inline-block', className)}>
      <div
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          focusOnOpen.current = 'first';
          setOpen((o) => !o);
        }}
        onKeyDown={(e) => {
          if (open || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return;
          e.preventDefault();
          focusOnOpen.current = e.key === 'ArrowUp' ? 'last' : 'first';
          setOpen(true);
        }}
      >
        {trigger(open)}
      </div>
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {open && (
              <motion.div
                ref={menuRef}
                role={role}
                aria-label={label}
                tabIndex={-1}
                initial={{ opacity: 0, y: pos?.up ? 6 : -6, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: pos?.up ? 6 : -6, scale: 0.97 }}
                transition={{ duration: 0.14 }}
                style={{
                  left: pos?.left ?? 0,
                  top: pos ? pos.top : 0,
                  bottom: pos?.bottom,
                  maxHeight: pos?.maxHeight,
                }}
                className={cn(
                  // z-60 sits above sticky headers and cards (z-40) and below modals (z-100)
                  'fixed z-[60] overflow-y-auto overscroll-contain rounded-2xl outline-none border border-line bg-elevated p-1.5 shadow-(--shadow-lift)',
                  pos?.up
                    ? align === 'right' ? 'origin-bottom-right' : 'origin-bottom-left'
                    : align === 'right' ? 'origin-top-right' : 'origin-top-left',
                  width
                )}
                onKeyDown={onMenuKeyDown}
                onClick={(e) => {
                  // Items handle their own click first (they are children); then the menu
                  // closes. Stopping here keeps menu clicks away from parent cards and rows
                  // (React bubbles portal events through the component tree).
                  e.stopPropagation();
                  const item = e.target.closest('[data-menu-item]');
                  if (item && !item.disabled) close(true);
                }}
              >
                {children}
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
}

export function DropdownItem({ icon: Icon, children, onClick, to, danger, disabled, className }) {
  const cls = cn(
    'flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium outline-none transition-colors disabled:opacity-50',
    danger
      ? 'text-rose-600 hover:bg-rose-50 focus-visible:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10 dark:focus-visible:bg-rose-500/10'
      : 'text-ink hover:bg-surface-2 focus-visible:bg-surface-2',
    className
  );
  const content = (
    <>
      {Icon && <Icon size={17} className={danger ? '' : 'text-muted'} />}
      <span className="flex-1">{children}</span>
    </>
  );
  if (to) {
    return (
      <Link to={to} className={cls} role="menuitem" tabIndex={-1} data-menu-item>
        {content}
      </Link>
    );
  }
  return (
    <button
      type="button"
      className={cls}
      role="menuitem"
      tabIndex={-1}
      data-menu-item
      disabled={disabled}
      onClick={onClick}
    >
      {content}
    </button>
  );
}

export function DropdownSeparator() {
  return <div role="separator" className="my-1 h-px bg-line" />;
}

export function DropdownLabel({ children }) {
  return <div className="px-3 pb-1 pt-2 text-[11px] font-bold uppercase tracking-wider text-subtle">{children}</div>;
}
