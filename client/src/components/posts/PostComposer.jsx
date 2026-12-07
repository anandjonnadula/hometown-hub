import { useEffect, useId, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { toast } from 'sonner';
import { Megaphone, SendHorizontal } from 'lucide-react';
import { postsApi } from '@/api';
import { useAuth } from '@/context/AuthContext';
import { Avatar, Button, Switch, validateImages } from '@/components/ui';
import { DRAFT_PREFIX } from '@/lib/drafts';
import { cn } from '@/lib/utils';
import { CategorySelect, CharRing, ImagePreviews, PhotoButton, TagsInput, useAutoGrow, usePostCategories } from './ComposerParts';
import { fieldErrors, invalidatePostLists, MAX_IMAGES, MOD_KEY, parseTags, POST_MAX, prependPostToCaches } from './postHelpers';

function readDraft(key) {
  if (!key) return '';
  try {
    return sessionStorage.getItem(DRAFT_PREFIX + key) || '';
  } catch {
    return '';
  }
}

function writeDraft(key, value) {
  if (!key) return;
  try {
    if (value) sessionStorage.setItem(DRAFT_PREFIX + key, value);
    else sessionStorage.removeItem(DRAFT_PREFIX + key);
  } catch {
    /* storage unavailable */
  }
}

/**
 * Post composer for a community.
 * <PostComposer community={community} canAnnounce onPosted={(post) => ...} />
 * Optional: variant="card|plain", startExpanded, autoFocus, toastOnSuccess (default true).
 */
export function PostComposer({
  community,
  canAnnounce = false,
  onPosted,
  variant = 'card',
  startExpanded = false,
  autoFocus = false,
  toastOnSuccess = true,
  className,
}) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const textareaRef = useRef(null);
  const rootRef = useRef(null);
  const textareaId = useId();
  // Drafts are per user and community, so a different account on this tab never sees them.
  const draftKey = community?._id && user?._id ? `${user._id}:${community._id}` : undefined;

  const [content, setContent] = useState(() => readDraft(draftKey));
  const [files, setFiles] = useState([]);
  const [category, setCategory] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [announce, setAnnounce] = useState(false);
  const [expanded, setExpanded] = useState(startExpanded || Boolean(readDraft(draftKey)));
  const [errors, setErrors] = useState({});

  useAutoGrow(textareaRef, `${content}|${expanded}`, { max: variant === 'plain' ? 320 : 420 });

  const { data: categories = [] } = usePostCategories(expanded);
  const { tags, error: tagsError } = parseTags(tagsText);
  const trimmed = content.trim();
  const overLimit = content.length > POST_MAX;
  const pristine = !content && !files.length && !category && !tagsText && !announce;
  const canSubmit = (trimmed.length > 0 || files.length > 0) && !overLimit && !tagsError;

  useEffect(() => {
    writeDraft(draftKey, content);
  }, [draftKey, content]);

  useEffect(() => {
    if (!autoFocus) return undefined;
    const t = setTimeout(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus({ preventScroll: true });
      const end = el.value.length;
      el.setSelectionRange(end, end);
    }, 80);
    return () => clearTimeout(t);
  }, [autoFocus]);

  // Collapse an untouched composer when the user clicks elsewhere.
  useEffect(() => {
    if (!expanded || startExpanded || !pristine) return undefined;
    const onDown = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setExpanded(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown, { passive: true });
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
    };
  }, [expanded, startExpanded, pristine]);

  const mutation = useMutation({
    mutationFn: ({ fields, images }) => postsApi.create(community._id, fields, images),
    onSuccess: (post) => {
      writeDraft(draftKey, '');
      setContent('');
      setFiles([]);
      setCategory('');
      setTagsText('');
      setAnnounce(false);
      setErrors({});
      if (!startExpanded) setExpanded(false);
      if (post?._id) prependPostToCaches(queryClient, post);
      invalidatePostLists(queryClient, community);
      if (toastOnSuccess) {
        toast.success(post?.type === 'announcement' ? 'Announcement posted' : `Posted in ${community.name}`, {
          description: post?.type === 'announcement' ? 'Every member has been notified.' : 'Your neighbours can see it now.',
        });
      }
      onPosted?.(post);
    },
    onError: (err) => {
      const mapped = fieldErrors(err);
      const next = {};
      if (mapped.content) next.content = mapped.content;
      if (mapped.tags) next.tags = mapped.tags;
      if (mapped.category) next.category = mapped.category;
      if (mapped.images) next.images = mapped.images;
      setErrors(next);
      toast.error(err.message || "We couldn't publish your post. Please try again.");
    },
  });

  const submit = () => {
    if (mutation.isPending || !community?._id) return;
    const next = {};
    if (!trimmed && !files.length) next.content = 'Write something or add a photo.';
    if (overLimit) next.content = `Posts can be at most ${POST_MAX} characters.`;
    if (tagsError) next.tags = tagsError;
    setErrors(next);
    if (Object.keys(next).length) {
      textareaRef.current?.focus();
      return;
    }
    mutation.mutate({
      fields: {
        content: trimmed,
        type: announce && canAnnounce ? 'announcement' : 'post',
        tags,
        category: category || '',
      },
      images: files,
    });
  };

  const addFiles = (list) => {
    setFiles((prev) => [...prev, ...list].slice(0, MAX_IMAGES));
    setErrors((e) => ({ ...e, content: undefined, images: undefined }));
    setExpanded(true);
  };

  const onPaste = (e) => {
    const pasted = Array.from(e.clipboardData?.files || []).filter((f) => f.type.startsWith('image/'));
    if (!pasted.length) return;
    e.preventDefault();
    const valid = validateImages(pasted, { max: MAX_IMAGES, current: files.length });
    if (valid.length) addFiles(valid);
  };

  const onDrop = (e) => {
    const dropped = Array.from(e.dataTransfer?.files || []);
    if (!dropped.length) return;
    e.preventDefault();
    const valid = validateImages(dropped, { max: MAX_IMAGES, current: files.length });
    if (valid.length) addFiles(valid);
  };

  const pending = mutation.isPending;
  const showBody = expanded || !pristine;
  const placeholder = community?.name ? `Share an update with ${community.name}...` : 'Share an update...';

  return (
    <div
      ref={rootRef}
      className={cn(
        variant === 'card' && 'card p-4 transition-shadow duration-300 sm:p-5',
        variant === 'card' && showBody && 'shadow-(--shadow-lift)',
        announce && canAnnounce && variant === 'card' && 'border-brand-300 dark:border-brand-500/40',
        className
      )}
      onDragOver={(e) => {
        if (e.dataTransfer?.types?.includes('Files')) e.preventDefault();
      }}
      onDrop={onDrop}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        noValidate
      >
        <div className="flex gap-3">
          <Avatar user={user} size="md" className={cn('mt-0.5', variant === 'plain' && 'hidden sm:inline-flex')} />
          <div className="min-w-0 flex-1">
            <label htmlFor={textareaId} className="sr-only">
              Write a post for {community?.name || 'your community'}
            </label>
            <textarea
              id={textareaId}
              ref={textareaRef}
              value={content}
              rows={showBody ? 3 : 1}
              data-autofocus={autoFocus || undefined}
              readOnly={pending}
              aria-busy={pending || undefined}
              placeholder={placeholder}
              onFocus={() => setExpanded(true)}
              onChange={(e) => {
                setContent(e.target.value);
                if (errors.content) setErrors((er) => ({ ...er, content: undefined }));
              }}
              onPaste={onPaste}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  submit();
                } else if (e.key === 'Escape' && pristine && !startExpanded) {
                  e.currentTarget.blur();
                  setExpanded(false);
                }
              }}
              aria-invalid={Boolean(errors.content) || undefined}
              className={cn(
                'block w-full resize-none rounded-2xl border bg-surface-2/60 px-4 py-3 text-[15px] leading-relaxed text-ink outline-none transition-all duration-200 placeholder:text-subtle',
                'focus:border-brand-300 focus:bg-surface focus:ring-4 focus:ring-brand-500/10 disabled:opacity-70',
                errors.content ? 'border-rose-400' : 'border-transparent hover:bg-surface-2',
                showBody ? 'min-h-[96px]' : 'min-h-[48px]'
              )}
            />
            {errors.content && (
              <p className="mt-1.5 text-[13px] font-medium text-rose-600 dark:text-rose-400" role="alert">
                {errors.content}
              </p>
            )}

            <AnimatePresence initial={false}>
              {showBody && (
                <motion.div
                  key="body"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden"
                >
                  <div className="-mx-1 space-y-3 px-1 pb-1 pt-3">
                    <ImagePreviews files={files} disabled={pending} onRemove={(i) => setFiles((prev) => prev.filter((_, j) => j !== i))} />
                    {errors.images && (
                      <p className="text-[13px] font-medium text-rose-600 dark:text-rose-400" role="alert">
                        {errors.images}
                      </p>
                    )}

                    <div className="grid gap-2 sm:grid-cols-2">
                      <CategorySelect
                        value={category}
                        onChange={(v) => {
                          setCategory(v);
                          if (errors.category) setErrors((er) => ({ ...er, category: undefined }));
                        }}
                        categories={categories}
                        error={errors.category}
                        disabled={pending}
                      />
                      <TagsInput
                        value={tagsText}
                        onChange={(v) => {
                          setTagsText(v);
                          if (errors.tags) setErrors((er) => ({ ...er, tags: undefined }));
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            if (e.metaKey || e.ctrlKey) submit();
                          }
                        }}
                        tags={tags}
                        error={errors.tags || tagsError}
                        disabled={pending}
                      />
                    </div>

                    {canAnnounce && (
                      <div
                        className={cn(
                          'rounded-2xl border p-3 transition-colors',
                          announce
                            ? 'border-brand-200 bg-linear-to-r from-brand-50 to-amber-50 dark:border-brand-500/30 dark:from-brand-500/10 dark:to-amber-500/5'
                            : 'border-line bg-surface-2/40'
                        )}
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={cn(
                              'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors',
                              announce ? 'bg-brand-gradient text-white shadow-(--shadow-glow)' : 'bg-surface-3 text-muted'
                            )}
                            aria-hidden="true"
                          >
                            <Megaphone size={17} />
                          </span>
                          <Switch
                            className="flex-1 items-center"
                            checked={announce}
                            onChange={setAnnounce}
                            disabled={pending}
                            label="Post as announcement"
                            description="Highlighted in the feed and every member gets notified."
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className={cn('flex items-center gap-2', showBody ? 'mt-3 border-t border-line pt-3' : 'mt-2')}>
              <PhotoButton count={files.length} onAdd={addFiles} disabled={pending} className="-ml-2" />
              <div className="ml-auto flex items-center gap-3">
                <CharRing length={content.length} max={POST_MAX} />
                {showBody && (
                  <span className="hidden text-xs text-subtle md:inline">
                    <kbd className="font-sans">{MOD_KEY}</kbd> + <kbd className="font-sans">Enter</kbd> to post
                  </span>
                )}
                <Button
                  type="submit"
                  size="sm"
                  loading={pending}
                  disabled={!canSubmit}
                  rightIcon={pending ? undefined : announce && canAnnounce ? Megaphone : SendHorizontal}
                  className="min-w-[96px]"
                >
                  {pending ? 'Posting' : announce && canAnnounce ? 'Announce' : 'Post'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}

export default PostComposer;
