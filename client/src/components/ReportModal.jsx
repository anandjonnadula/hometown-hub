import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { Check, Info, ShieldCheck } from 'lucide-react';
import { reportsApi } from '@/api';
import { Button, Modal, Spinner, Textarea } from '@/components/ui';
import { cn, REPORT_REASONS } from '@/lib/utils';

const DETAILS_MAX = 1000;

const mineKey = (targetType, targetId) => ['reports', 'mine', targetType, targetId];

const TARGET_LABEL = {
  post: 'post',
  comment: 'comment',
  user: 'member',
  community: 'community',
};

const REASON_HINTS = {
  spam: 'Ads, scams, repeated or misleading posts',
  harassment: 'Targeting, threatening or shaming someone',
  hate_speech: 'Attacks based on caste, religion, gender or identity',
  misinformation: 'Fake news or harmful rumours',
  inappropriate: 'Violent, explicit or disturbing content',
  impersonation: 'Pretending to be someone else',
  other: 'Something not listed here',
};

function SuccessState({ already, onClose }) {
  return (
    <div className="flex flex-col items-center px-2 pb-2 pt-4 text-center">
      <div className="relative mb-5">
        <motion.span
          className="absolute inset-0 rounded-full bg-emerald-400/30"
          initial={{ scale: 0.6, opacity: 0.9 }}
          animate={{ scale: 1.8, opacity: 0 }}
          transition={{ duration: 1.1, ease: 'easeOut' }}
        />
        <motion.div
          initial={{ scale: 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 360, damping: 18 }}
          className={cn(
            'relative flex h-20 w-20 items-center justify-center rounded-full text-white shadow-lg',
            already ? 'bg-linear-to-br from-sky-400 to-sky-600' : 'bg-linear-to-br from-emerald-400 to-emerald-600'
          )}
        >
          {already ? (
            <Info size={36} strokeWidth={2.4} />
          ) : (
            <svg viewBox="0 0 52 52" width="40" height="40" aria-hidden="true">
              <motion.path
                d="M14 27 L23 36 L39 18"
                fill="none"
                stroke="currentColor"
                strokeWidth="5"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ delay: 0.18, duration: 0.45, ease: 'easeOut' }}
              />
            </svg>
          )}
        </motion.div>
      </div>
      <h3 className="text-xl font-semibold text-ink">{already ? 'Already reported' : 'Thanks, our moderators will review this'}</h3>
      <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted">
        {already
          ? "You've already reported this and it is still under review. We'll let you know once a moderator takes a look."
          : "Reports are confidential. We'll send you a notification when it has been reviewed. Thank you for keeping your hometown community safe."}
      </p>
      <Button className="mt-6 w-full sm:w-auto" onClick={onClose} data-autofocus>
        Done
      </Button>
    </div>
  );
}

function ReportForm({ targetType, targetId, onClose }) {
  const queryClient = useQueryClient();
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [errors, setErrors] = useState({});
  const [done, setDone] = useState(null); // 'sent' | 'already'

  // Ask first whether this person already has an open report on the target, so the
  // "Already reported" state shows up front instead of after a 409 from submitting.
  // If the check itself fails, the form still works (the server keeps the 409 guard).
  const mine = useQuery({
    queryKey: mineKey(targetType, targetId),
    queryFn: () => reportsApi.mine(targetType, targetId),
    staleTime: 0,
    gcTime: 60_000,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const checking = mine.isPending;

  const mutation = useMutation({
    mutationFn: (payload) => reportsApi.create(payload),
    onSuccess: () => {
      setDone('sent');
      queryClient.setQueryData(mineKey(targetType, targetId), { reported: true });
      queryClient.invalidateQueries({ queryKey: ['admin', 'reports'] });
    },
    onError: (err) => {
      if (err.status === 409) {
        setDone('already');
        return;
      }
      const map = {};
      (err.errors || []).forEach((e) => {
        const key = String(e.field || '').split('.')[0];
        if (key && !map[key]) map[key] = e.message;
      });
      if (map.reason || map.details) setErrors(map);
      toast.error(err.message || "We couldn't send your report. Please try again.");
    },
  });

  if (done) return <SuccessState already={done === 'already'} onClose={onClose} />;
  if (mine.data?.reported) return <SuccessState already onClose={onClose} />;
  // Brief check on first open: a spinner instead of a form that might flip to 'Already reported'.
  if (checking && !mine.data) {
    return (
      <div className="flex justify-center py-14" role="status" aria-label="Checking your earlier reports">
        <Spinner />
      </div>
    );
  }

  const submit = (e) => {
    e?.preventDefault();
    if (mutation.isPending || checking) return;
    const next = {};
    if (!reason) next.reason = 'Please choose a reason.';
    if (details.trim().length > DETAILS_MAX) next.details = `Details must be ${DETAILS_MAX} characters or fewer.`;
    setErrors(next);
    if (Object.keys(next).length) return;
    mutation.mutate({ targetType, targetId, reason, details: details.trim() });
  };

  return (
    <form onSubmit={submit} noValidate>
      <fieldset>
        <legend className="mb-3 text-sm font-semibold text-ink">Why are you reporting this {TARGET_LABEL[targetType] || 'content'}?</legend>
        <div role="radiogroup" className="grid gap-2 sm:grid-cols-2">
          {REPORT_REASONS.map((r) => {
            const active = reason === r.value;
            return (
              <label
                key={r.value}
                className={cn(
                  'relative flex min-h-[64px] cursor-pointer items-start gap-3 rounded-2xl border p-3 transition-all',
                  'has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-brand-500/20',
                  active
                    ? 'border-brand-400 bg-brand-50/80 shadow-(--shadow-soft) dark:border-brand-500/60 dark:bg-brand-500/10'
                    : 'border-line bg-surface hover:border-line-strong hover:bg-surface-2/60'
                )}
              >
                <input
                  type="radio"
                  name="report-reason"
                  value={r.value}
                  checked={active}
                  onChange={() => {
                    setReason(r.value);
                    setErrors((e) => ({ ...e, reason: undefined }));
                  }}
                  className="sr-only"
                />
                <span
                  className={cn(
                    'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors',
                    active ? 'border-brand-500 bg-brand-500 text-white' : 'border-line-strong'
                  )}
                  aria-hidden="true"
                >
                  {active && (
                    <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 20 }}>
                      <Check size={12} strokeWidth={3.5} />
                    </motion.span>
                  )}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-ink">{r.label}</span>
                  <span className="mt-0.5 block text-xs leading-snug text-muted">{REASON_HINTS[r.value]}</span>
                </span>
              </label>
            );
          })}
        </div>
        {errors.reason && (
          <p className="mt-2 text-[13px] font-medium text-rose-600 dark:text-rose-400" role="alert">
            {errors.reason}
          </p>
        )}
      </fieldset>

      <Textarea
        className="mt-5"
        label="Anything else we should know?"
        hint="Optional. Add context that helps moderators understand the problem."
        placeholder="Share details, links or what happened..."
        rows={3}
        maxLength={DETAILS_MAX}
        value={details}
        error={errors.details}
        onChange={(e) => {
          setDetails(e.target.value);
          if (errors.details) setErrors((er) => ({ ...er, details: undefined }));
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit(e);
        }}
      />

      <div className="mt-5 flex items-start gap-2.5 rounded-2xl bg-surface-2/70 p-3 text-xs leading-relaxed text-muted">
        <ShieldCheck size={16} className="mt-px shrink-0 text-teal-600 dark:text-teal-400" />
        Your report is anonymous to the person you are reporting. False reports may lead to action on your account.
      </div>

      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="ghost" onClick={onClose} disabled={mutation.isPending}>
          Cancel
        </Button>
        <Button type="submit" variant="danger" loading={mutation.isPending} disabled={!reason || checking}>
          Submit report
        </Button>
      </div>
    </form>
  );
}

/**
 * Report a post, comment, member or community.
 * <ReportModal open onClose targetType="post|comment|user|community" targetId="..." />
 */
export function ReportModal({ open, onClose, targetType = 'post', targetId }) {
  const label = TARGET_LABEL[targetType] || 'content';
  return (
    <Modal
      open={Boolean(open && targetId)}
      onClose={onClose}
      title={`Report ${label}`}
      description="Help us understand what's wrong. Our moderators review every report."
      size="lg"
    >
      {open && targetId ? <ReportForm key={`${targetType}-${targetId}`} targetType={targetType} targetId={targetId} onClose={onClose} /> : null}
    </Modal>
  );
}

export default ReportModal;
