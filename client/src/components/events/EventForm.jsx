import { useEffect, useRef, useState } from 'react';
import { useBlocker } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { CalendarCheck, Eye, Infinity as InfinityIcon, Lightbulb, MapPin, PartyPopper, Save, Video } from 'lucide-react';
import { Button, ConfirmDialog, Input, Select, SingleImagePicker, Switch, Textarea } from '@/components/ui';
import { useObjectUrls } from '@/hooks';
import { assetUrl, cn, toLocalInputValue } from '@/lib/utils';
import { EventCard } from './EventCard';
import { defaultStart, isHttpUrl } from './eventUtils';

const TWO_HOURS = 2 * 60 * 60 * 1000;
const LIMITS = { titleMin: 3, title: 120, description: 3000, venue: 200, meetingLink: 500, capacity: 100000 };

const parseLocal = (v) => {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};

function initialValues(mode, event) {
  if (mode === 'edit' && event) {
    return {
      title: event.title || '',
      description: event.description || '',
      isOnline: Boolean(event.isOnline),
      venue: event.venue || '',
      meetingLink: event.meetingLink || '',
      startDateTime: toLocalInputValue(event.startDateTime),
      endDateTime: toLocalInputValue(event.endDateTime),
      capacity: event.capacity > 0 ? String(event.capacity) : '',
      status: event.status === 'cancelled' ? 'cancelled' : 'upcoming',
    };
  }
  const start = defaultStart();
  return {
    title: '',
    description: '',
    isOnline: false,
    venue: '',
    meetingLink: '',
    startDateTime: toLocalInputValue(start),
    endDateTime: toLocalInputValue(new Date(start.getTime() + TWO_HOURS)),
    capacity: '',
    status: 'upcoming',
  };
}

/** Client-side mirror of the server's event rules. */
function validate(values, { mode, initial, attendeeCount }) {
  const errors = {};
  const title = values.title.trim();
  if (title.length < LIMITS.titleMin) errors.title = 'Give your event a title of at least 3 characters';
  else if (title.length > LIMITS.title) errors.title = 'Keep the title under 120 characters';

  if (values.description.trim().length > LIMITS.description) errors.description = 'Keep the description under 3000 characters';

  const start = parseLocal(values.startDateTime);
  const startChanged = mode === 'create' || values.startDateTime !== initial.startDateTime;
  if (!values.startDateTime) errors.startDateTime = 'Pick a start date and time for your event';
  else if (!start) errors.startDateTime = 'Pick a valid date and time';
  else if (startChanged && start.getTime() <= Date.now()) errors.startDateTime = 'Pick a start time in the future';

  const end = parseLocal(values.endDateTime);
  if (values.endDateTime && !end) errors.endDateTime = 'Pick a valid date and time';
  else if (end && start && end.getTime() <= start.getTime()) errors.endDateTime = 'The end time must be after the start time';

  if (values.isOnline) {
    const link = values.meetingLink.trim();
    if (!link) errors.meetingLink = 'Add a meeting link for your online event';
    else if (link.length > LIMITS.meetingLink) errors.meetingLink = 'The meeting link is too long';
    else if (!isHttpUrl(link)) errors.meetingLink = 'Enter a meeting link that starts with http:// or https://';
  } else {
    const venue = values.venue.trim();
    if (!venue) errors.venue = 'Add a venue or mark the event as online';
    else if (venue.length > LIMITS.venue) errors.venue = 'Keep the venue under 200 characters';
  }

  const cap = values.capacity.trim();
  if (cap !== '') {
    const n = Number(cap);
    if (!Number.isFinite(n) || !Number.isInteger(n)) errors.capacity = 'Capacity must be a whole number';
    else if (n < 0) errors.capacity = 'Capacity cannot be negative';
    else if (n > LIMITS.capacity) errors.capacity = 'Capacity can be at most 100,000';
    else if (n > 0 && attendeeCount > n) {
      errors.capacity = `Capacity cannot be lower than the ${attendeeCount} ${attendeeCount === 1 ? 'person' : 'people'} already attending`;
    }
  }
  return errors;
}

const FIELD_ORDER = ['title', 'description', 'startDateTime', 'endDateTime', 'venue', 'meetingLink', 'capacity', 'status'];

function FormSection({ step, title, description, children }) {
  return (
    <section className="card p-5 sm:p-6">
      <div className="mb-5 flex items-start gap-3">
        <span className="bg-brand-gradient flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white shadow-(--shadow-glow)">{step}</span>
        <div className="min-w-0">
          <h2 className="font-sans text-base font-bold tracking-normal text-ink">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
        </div>
      </div>
      <div className="space-y-5">{children}</div>
    </section>
  );
}

function Chip({ active, onClick, children, icon: Icon }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'inline-flex h-10 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold transition',
        active
          ? 'border-brand-300 bg-brand-50 text-brand-700 dark:border-brand-500/40 dark:bg-brand-500/15 dark:text-brand-300'
          : 'border-line-strong bg-surface text-muted hover:border-ink/25 hover:text-ink'
      )}
    >
      {Icon && <Icon size={15} />}
      {children}
    </button>
  );
}

/**
 * Create / edit form for events with a live preview card.
 * <EventForm mode="create|edit" community event mutationFn={({ fields, files }) => ...} onSuccess={(event) => ...} onCancel />
 */
export function EventForm({ mode = 'create', community, event, mutationFn, onSuccess, onCancel }) {
  // Frozen at mount: background refetches must not reset what the person is typing.
  const [initial] = useState(() => initialValues(mode, event));
  const [values, setValues] = useState(initial);
  const [cover, setCover] = useState(null);
  const [removeCover, setRemoveCover] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const savedRef = useRef(false);
  const [coverPreview] = useObjectUrls(cover ? [cover] : []);
  const attendeeCount = mode === 'edit' ? Number(event?.attendeeCount) || 0 : 0;
  const [nowMin] = useState(() => toLocalInputValue(new Date()));

  const dirty =
    cover !== null || removeCover || Object.keys(initial).some((k) => String(values[k]) !== String(initial[k]));

  useEffect(() => {
    if (!dirty) return undefined;
    const onBeforeUnload = (e) => {
      if (savedRef.current) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  // In-app navigation (links, back button) away from unsaved input asks first.
  // leaveRef is set once the person has confirmed, so their own Cancel/Discard is not blocked again.
  const leaveRef = useRef(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty &&
      !savedRef.current &&
      !leaveRef.current &&
      (currentLocation.pathname !== nextLocation.pathname || currentLocation.search !== nextLocation.search)
  );
  const blocked = blocker.state === 'blocked';

  const requestCancel = () => {
    if (!dirty) {
      onCancel?.();
      return;
    }
    setConfirmLeave(true);
  };

  const keepEditing = () => {
    setConfirmLeave(false);
    if (blocked) blocker.reset();
  };

  const discardAndLeave = () => {
    leaveRef.current = true;
    setConfirmLeave(false);
    if (blocked) blocker.proceed();
    else onCancel?.();
  };

  const mutation = useMutation({
    mutationFn,
    onSuccess: (data) => {
      savedRef.current = true;
      onSuccess?.(data);
    },
    onError: (err) => {
      const fieldErrors = {};
      (err?.errors || []).forEach((e) => {
        if (e?.field && FIELD_ORDER.includes(e.field) && !fieldErrors[e.field]) fieldErrors[e.field] = e.message;
      });
      if (Object.keys(fieldErrors).length) {
        setErrors(fieldErrors);
        focusFirst(fieldErrors);
      }
      toast.error(err?.message || 'We could not save your event. Please try again.');
    },
  });

  const ctx = { mode, initial, attendeeCount };

  /** Applies new values and re-checks fields that already show an error (plus the edited ones after a submit attempt). */
  const apply = (next, changedKeys) => {
    setValues(next);
    const shouldCheck = submitted || changedKeys.some((k) => errors[k]);
    if (!shouldCheck) return;
    const nextErrors = validate(next, ctx);
    const merged = { ...errors };
    Object.keys(merged)
      .concat(changedKeys)
      .forEach((k) => {
        if (nextErrors[k]) merged[k] = nextErrors[k];
        else delete merged[k];
      });
    setErrors(merged);
  };

  const set = (key, value) => apply({ ...values, [key]: value }, [key]);

  const onStartChange = (value) => {
    const next = { ...values, startDateTime: value };
    const oldStart = parseLocal(values.startDateTime);
    const oldEnd = parseLocal(values.endDateTime);
    const newStart = parseLocal(value);
    if (newStart && oldEnd) {
      // Keep the event's duration when the start moves, like calendar apps do.
      const duration = oldStart && oldEnd > oldStart ? oldEnd - oldStart : TWO_HOURS;
      next.endDateTime = toLocalInputValue(new Date(newStart.getTime() + duration));
    }
    apply(next, ['startDateTime', 'endDateTime']);
  };

  const onBlurField = (key) => {
    const fieldError = validate(values, ctx)[key];
    // Only surface blur errors for fields with content, so tabbing through stays calm.
    if (fieldError && (submitted || String(values[key] ?? '').trim() !== '')) {
      setErrors((prev) => ({ ...prev, [key]: fieldError }));
    }
  };

  function focusFirst(errs) {
    const first = FIELD_ORDER.find((k) => errs[k]);
    if (!first) return;
    const el = document.getElementById(`event-${first}`);
    if (el) {
      el.focus({ preventScroll: true });
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  const setDuration = (hours) => {
    const start = parseLocal(values.startDateTime);
    if (!start) {
      toast.info('Pick a start time first');
      return;
    }
    set('endDateTime', toLocalInputValue(new Date(start.getTime() + hours * 60 * 60 * 1000)));
  };

  const currentDurationHours = (() => {
    const s = parseLocal(values.startDateTime);
    const e = parseLocal(values.endDateTime);
    return s && e ? (e - s) / (60 * 60 * 1000) : null;
  })();

  const buildPayload = () => {
    const fields = {
      title: values.title.trim(),
      description: values.description.trim(),
      isOnline: values.isOnline,
      venue: values.isOnline ? '' : values.venue.trim(),
      meetingLink: values.isOnline ? values.meetingLink.trim() : '',
      capacity: values.capacity.trim() === '' ? 0 : Number(values.capacity),
    };
    const startISO = new Date(values.startDateTime).toISOString();
    const endISO = values.endDateTime ? new Date(values.endDateTime).toISOString() : '';
    if (mode === 'create') {
      fields.startDateTime = startISO;
      if (endISO) fields.endDateTime = endISO;
    } else {
      if (values.startDateTime !== initial.startDateTime) fields.startDateTime = startISO;
      // '' clears the end time on the server (works for JSON and multipart).
      if (values.endDateTime !== initial.endDateTime) fields.endDateTime = endISO;
      if (values.status !== initial.status) fields.status = values.status;
      if (removeCover && !cover) fields.removeCover = true;
    }
    return { fields, files: cover ? { cover } : undefined };
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (mutation.isPending) return;
    setSubmitted(true);
    const errs = validate(values, ctx);
    setErrors(errs);
    if (Object.keys(errs).length) {
      focusFirst(errs);
      toast.error('Please fix the highlighted fields');
      return;
    }
    mutation.mutate(buildPayload());
  };

  const existingCover = mode === 'edit' && !removeCover ? event?.coverImageUrl : '';
  const previewStart = parseLocal(values.startDateTime) || defaultStart();
  const previewEnd = parseLocal(values.endDateTime);
  const capNum = Number(values.capacity) > 0 ? Math.floor(Number(values.capacity)) : 0;
  const previewCount = mode === 'edit' ? attendeeCount : 1;
  const previewEvent = {
    _id: event?._id || 'preview',
    title: values.title.trim() || 'Your event title',
    community: community || event?.community,
    coverImageUrl: coverPreview || existingCover || '',
    venue: values.venue.trim(),
    isOnline: values.isOnline,
    startDateTime: previewStart.toISOString(),
    endDateTime: previewEnd && previewEnd > previewStart ? previewEnd.toISOString() : null,
    capacity: capNum,
    attendeeCount: previewCount,
    isAttending: true,
    isFull: capNum > 0 && previewCount >= capNum,
    isPast: false,
    status: values.status,
  };

  const pending = mutation.isPending;
  const descLen = values.description.length;

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
      <form onSubmit={handleSubmit} noValidate className="min-w-0 space-y-6" aria-busy={pending || undefined}>
        <FormSection step={1} title="The basics" description="A great title and photo help people say yes.">
          <div>
            <p className="mb-1.5 text-sm font-semibold text-ink">Cover photo</p>
            <SingleImagePicker
              value={cover}
              currentUrl={existingCover ? assetUrl(existingCover) : null}
              onChange={(file) => {
                setCover(file);
                if (file) setRemoveCover(false);
              }}
              onRemove={() => {
                if (mode === 'edit') setRemoveCover(true);
              }}
              aspect="aspect-[16/9]"
              rounded="rounded-2xl"
              label="Add a cover photo"
            />
            <p className="mt-1.5 text-[13px] text-muted">Optional. JPG, PNG, WEBP or GIF up to 5 MB. We will design a festive cover if you skip this.</p>
          </div>

          <Input
            id="event-title"
            label="Event title"
            required
            value={values.title}
            onChange={(e) => set('title', e.target.value)}
            onBlur={() => onBlurField('title')}
            error={errors.title}
            maxLength={LIMITS.title}
            placeholder="e.g. Sankranti get-together at the lake"
            autoComplete="off"
            enterKeyHint="next"
            aside={<span className={cn('text-xs tabular-nums', values.title.length > LIMITS.title * 0.9 ? 'text-brand-600' : 'text-subtle')}>{values.title.length}/{LIMITS.title}</span>}
          />

          <Textarea
            id="event-description"
            label="Description"
            value={values.description}
            onChange={(e) => set('description', e.target.value)}
            onBlur={() => onBlurField('description')}
            error={errors.description}
            maxLength={LIMITS.description}
            rows={6}
            placeholder="What is the plan? Mention what to bring, who it is for, and anything first-timers should know."
            hint={descLen === 0 ? 'Line breaks are preserved.' : undefined}
          />
        </FormSection>

        <FormSection step={2} title="When" description="Times are in your local time zone.">
          <div className="grid gap-5 sm:grid-cols-2">
            <Input
              id="event-startDateTime"
              type="datetime-local"
              label="Starts"
              required
              value={values.startDateTime}
              min={mode === 'create' ? nowMin : undefined}
              inputClassName="min-w-0 appearance-none text-left"
              onChange={(e) => onStartChange(e.target.value)}
              onBlur={() => onBlurField('startDateTime')}
              error={errors.startDateTime}
            />
            <Input
              id="event-endDateTime"
              type="datetime-local"
              label="Ends"
              value={values.endDateTime}
              min={values.startDateTime || undefined}
              inputClassName="min-w-0 appearance-none text-left"
              onChange={(e) => set('endDateTime', e.target.value)}
              onBlur={() => onBlurField('endDateTime')}
              error={errors.endDateTime}
              hint="Optional, but helps people plan."
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-xs font-bold uppercase tracking-wider text-subtle">Duration</span>
            {[1, 2, 3, 4].map((h) => (
              <Chip key={h} active={currentDurationHours === h} onClick={() => setDuration(h)}>
                {h}h
              </Chip>
            ))}
            {mode === 'edit' && values.endDateTime && (
              <Chip active={false} onClick={() => set('endDateTime', '')}>
                No end time
              </Chip>
            )}
          </div>
        </FormSection>

        <FormSection step={3} title="Where" description="Meet in person or gather online with folks from home.">
          <div className="rounded-2xl border border-line bg-surface-2/60 p-4">
            <Switch
              checked={values.isOnline}
              onChange={(checked) => {
                setValues({ ...values, isOnline: checked });
                const next = { ...errors };
                delete next.venue;
                delete next.meetingLink;
                setErrors(next);
              }}
              label="This is an online event"
              description="Perfect for families spread across cities and countries."
            />
          </div>
          <motion.div key={values.isOnline ? 'online' : 'venue'} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
            {values.isOnline ? (
              <Input
                id="event-meetingLink"
                type="url"
                inputMode="url"
                label="Meeting link"
                required
                leftIcon={Video}
                value={values.meetingLink}
                onChange={(e) => set('meetingLink', e.target.value)}
                onBlur={() => onBlurField('meetingLink')}
                error={errors.meetingLink}
                maxLength={LIMITS.meetingLink}
                placeholder="https://meet.google.com/abc-defg-hij"
                autoComplete="url"
                autoCapitalize="none"
                spellCheck={false}
                hint="Only people who RSVP (and organizers) can see this link."
              />
            ) : (
              <Input
                id="event-venue"
                label="Venue"
                required
                leftIcon={MapPin}
                value={values.venue}
                onChange={(e) => set('venue', e.target.value)}
                onBlur={() => onBlurField('venue')}
                error={errors.venue}
                maxLength={LIMITS.venue}
                placeholder="e.g. Punnami Ghat, Vijayawada"
                autoComplete="street-address"
                hint="Add a landmark so people can find it on the map."
              />
            )}
          </motion.div>
        </FormSection>

        <FormSection step={4} title="Guests" description="Set a limit if space is tight.">
          <Input
            id="event-capacity"
            type="number"
            inputMode="numeric"
            min={0}
            max={LIMITS.capacity}
            step={1}
            label="Capacity"
            value={values.capacity}
            onChange={(e) => set('capacity', e.target.value)}
            onBlur={() => onBlurField('capacity')}
            error={errors.capacity}
            placeholder="Unlimited"
            hint={
              attendeeCount > 0
                ? `Leave empty or 0 for unlimited. ${attendeeCount} ${attendeeCount === 1 ? 'person is' : 'people are'} already going.`
                : 'Leave empty or 0 for unlimited spots.'
            }
          />
          <div className="flex flex-wrap gap-2">
            <Chip icon={InfinityIcon} active={values.capacity.trim() === '' || Number(values.capacity) === 0} onClick={() => set('capacity', '')}>
              Unlimited
            </Chip>
            {[20, 50, 100, 250].map((n) => (
              <Chip key={n} active={Number(values.capacity) === n} onClick={() => set('capacity', String(n))}>
                {n}
              </Chip>
            ))}
          </div>
        </FormSection>

        {mode === 'edit' && event?.status !== 'completed' && (
          <FormSection step={5} title="Status" description="Cancelling lets everyone who RSVPed know right away.">
            <Select
              id="event-status"
              label="Event status"
              value={values.status}
              onChange={(e) => set('status', e.target.value)}
              error={errors.status}
              options={[
                { value: 'upcoming', label: 'Upcoming (on as planned)' },
                { value: 'cancelled', label: 'Cancelled' },
              ]}
            />
          </FormSection>
        )}

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
          <Button variant="ghost" onClick={requestCancel} disabled={pending}>
            {mode === 'edit' ? 'Discard changes' : 'Cancel'}
          </Button>
          <Button type="submit" size="lg" loading={pending} leftIcon={mode === 'edit' ? Save : PartyPopper} className="sm:min-w-48">
            {pending ? (mode === 'edit' ? 'Saving...' : 'Publishing...') : mode === 'edit' ? 'Save changes' : 'Publish event'}
          </Button>
        </div>
      </form>

      <aside className="hidden lg:block">
        <div className="sticky top-24 space-y-4">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-subtle">
            <Eye size={14} /> Live preview
          </p>
          <EventCard event={previewEvent} showCommunity preview />
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-200">
            <p className="mb-1.5 flex items-center gap-2 font-semibold">
              <Lightbulb size={16} /> Tips for a great turnout
            </p>
            <ul className="list-disc space-y-1 pl-5 text-[13px] leading-relaxed opacity-90">
              <li>Weekend evenings get the most RSVPs.</li>
              <li>Mention food, kids and parking so families can plan.</li>
              <li>A real photo of the place beats a stock image.</li>
            </ul>
          </div>
          {mode === 'create' && (
            <p className="flex items-center gap-2 text-[13px] text-muted">
              <CalendarCheck size={15} className="text-teal-600 dark:text-teal-400" /> You will be added as the first attendee.
            </p>
          )}
        </div>
      </aside>

      <ConfirmDialog
        open={confirmLeave || blocked}
        onClose={keepEditing}
        onConfirm={discardAndLeave}
        title={mode === 'edit' ? 'Discard your changes?' : 'Discard this event?'}
        description={
          mode === 'edit'
            ? 'Your edits to this event have not been saved. If you leave now, they will be lost.'
            : 'You have started planning an event. If you leave now, what you entered will be lost.'
        }
        confirmLabel={mode === 'edit' ? 'Discard changes' : 'Discard event'}
        cancelLabel="Keep editing"
      />
    </div>
  );
}

export default EventForm;
