import { useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ImageIcon } from 'lucide-react';
import { postsApi } from '@/api';
import { Button, Modal } from '@/components/ui';
import { patchEntityInCaches } from '@/lib/cache';
import { cn } from '@/lib/utils';
import { CategorySelect, CharRing, TagsInput, useAutoGrow, usePostCategories } from './ComposerParts';
import { fieldErrors, MOD_KEY, parseTags, POST_MAX } from './postHelpers';

function EditForm({ post, onClose }) {
  const queryClient = useQueryClient();
  const textareaRef = useRef(null);
  const [content, setContent] = useState(post.content || '');
  const [category, setCategory] = useState(post.category || '');
  const [tagsText, setTagsText] = useState((post.tags || []).join(', '));
  const [errors, setErrors] = useState({});
  const { data: categories = [] } = usePostCategories(true);
  useAutoGrow(textareaRef, content, { max: 360 });

  const hasImages = (post.images || []).length > 0;
  const { tags, error: tagsError } = parseTags(tagsText);
  const trimmed = content.trim();
  const unchanged =
    trimmed === (post.content || '').trim() &&
    category === (post.category || '') &&
    tags.join(',') === (post.tags || []).join(',');

  const mutation = useMutation({
    mutationFn: (data) => postsApi.update(post._id, data),
    onSuccess: (updated) => {
      if (updated?._id) patchEntityInCaches(queryClient, post._id, () => updated);
      toast.success('Post updated');
      onClose();
    },
    onError: (err) => {
      const mapped = fieldErrors(err);
      setErrors({ content: mapped.content, tags: mapped.tags, category: mapped.category });
      toast.error(err.message || "We couldn't save your changes. Please try again.");
    },
  });

  const submit = (e) => {
    e?.preventDefault();
    if (mutation.isPending) return;
    const next = {};
    if (!trimmed && !hasImages) next.content = 'Write something for your post.';
    if (content.length > POST_MAX) next.content = `Posts can be at most ${POST_MAX} characters.`;
    if (tagsError) next.tags = tagsError;
    setErrors(next);
    if (Object.keys(next).length) return;
    if (unchanged) {
      onClose();
      return;
    }
    mutation.mutate({ content: trimmed, tags, category });
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div>
        <label htmlFor="edit-post-content" className="mb-1.5 block text-sm font-semibold text-ink">
          Your post
        </label>
        <textarea
          id="edit-post-content"
          ref={textareaRef}
          data-autofocus
          rows={4}
          value={content}
          readOnly={mutation.isPending}
          onChange={(e) => {
            setContent(e.target.value);
            if (errors.content) setErrors((er) => ({ ...er, content: undefined }));
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit(e);
          }}
          aria-invalid={Boolean(errors.content) || undefined}
          className={cn(
            'block min-h-[120px] w-full resize-none rounded-2xl border bg-surface px-4 py-3 text-[15px] leading-relaxed text-ink outline-none transition placeholder:text-subtle focus:border-brand-400 focus:ring-4 focus:ring-brand-500/15',
            errors.content ? 'border-rose-400' : 'border-line-strong'
          )}
          placeholder="What would you like to say?"
        />
        <div className="mt-1.5 flex min-h-6 items-center justify-between gap-3">
          {errors.content ? (
            <p className="text-[13px] font-medium text-rose-600 dark:text-rose-400" role="alert">
              {errors.content}
            </p>
          ) : (
            <span />
          )}
          <CharRing length={content.length} max={POST_MAX} />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <CategorySelect value={category} onChange={setCategory} categories={categories} error={errors.category} disabled={mutation.isPending} />
        <TagsInput
          value={tagsText}
          onChange={(v) => {
            setTagsText(v);
            if (errors.tags) setErrors((er) => ({ ...er, tags: undefined }));
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') submit(e);
          }}
          tags={tags}
          error={errors.tags || tagsError}
          disabled={mutation.isPending}
        />
      </div>

      {hasImages && (
        <p className="flex items-center gap-2 rounded-xl bg-surface-2/70 px-3 py-2.5 text-xs text-muted">
          <ImageIcon size={15} className="shrink-0" /> Photos can't be changed after posting.
        </p>
      )}

      <div className="flex flex-col-reverse items-stretch gap-2 pt-1 sm:flex-row sm:items-center sm:justify-end">
        <span className="mr-auto hidden text-xs text-subtle sm:inline">
          {MOD_KEY} + Enter to save
        </span>
        <Button variant="ghost" onClick={onClose} disabled={mutation.isPending}>
          Cancel
        </Button>
        <Button type="submit" loading={mutation.isPending} disabled={Boolean(tagsError) || content.length > POST_MAX}>
          Save changes
        </Button>
      </div>
    </form>
  );
}

/** Edit an existing post's text, tags and category. */
export function EditPostModal({ open, onClose, post }) {
  return (
    <Modal open={Boolean(open && post)} onClose={onClose} title="Edit post" description={post?.community?.name ? `In ${post.community.name}` : undefined} size="lg">
      {open && post ? <EditForm key={post._id} post={post} onClose={onClose} /> : null}
    </Modal>
  );
}

export default EditPostModal;
