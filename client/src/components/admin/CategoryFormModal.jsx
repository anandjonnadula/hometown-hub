import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Building2, FileText, Plus, Save } from 'lucide-react';
import { adminApi } from '@/api';
import { Button, Input, Modal, Switch, Textarea } from '@/components/ui';
import { cn } from '@/lib/utils';
import { CategoryIcon, IconPicker } from './CategoryIcon';
import { fieldErrorsFrom } from './adminUtils';
import { useLatest } from './CommunityReview';

const TYPES = [
  { value: 'community', label: 'Community', icon: Building2, hint: 'Used when creating communities' },
  { value: 'post', label: 'Post', icon: FileText, hint: 'Used to tag posts' },
];

function validate(form) {
  const errors = {};
  const name = form.name.trim();
  if (!name) errors.name = 'Category name is required';
  else if (name.length < 2) errors.name = 'Category name must be at least 2 characters';
  else if (name.length > 40) errors.name = 'Category name must be 40 characters or fewer';
  else if (!/[a-z0-9]/i.test(name)) errors.name = 'Category name must include letters or numbers';
  if (form.description.trim().length > 200) errors.description = 'Description must be 200 characters or fewer';
  if (!['community', 'post'].includes(form.type)) errors.type = 'Choose a type';
  return errors;
}

const empty = (type) => ({ name: '', type: type || 'community', description: '', icon: '', isActive: true });

/**
 * Create / edit a category. <CategoryFormModal open category={existing|null} defaultType="community" onClose />
 */
export function CategoryFormModal({ open, category: current, defaultType, onClose }) {
  const qc = useQueryClient();
  const category = useLatest(current);
  const editing = Boolean(current?._id || (!open && category?._id));
  const [form, setForm] = useState(() => empty(defaultType));
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm(
      current
        ? {
            name: current.name || '',
            type: current.type || 'community',
            description: current.description || '',
            icon: current.icon || '',
            isActive: current.isActive !== false,
          }
        : empty(defaultType)
    );
  }, [open, current, defaultType]);

  const mutation = useMutation({
    mutationFn: (payload) => (current?._id ? adminApi.updateCategory(current._id, payload) : adminApi.createCategory(payload)),
    onSuccess: (saved) => {
      toast.success(current?._id ? `"${saved?.name || form.name}" updated` : `"${saved?.name || form.name}" created`);
      qc.invalidateQueries({ queryKey: ['admin', 'categories'] });
      qc.invalidateQueries({ queryKey: ['categories'] });
      onClose();
    },
    onError: (err) => {
      const fieldErrors = fieldErrorsFrom(err);
      if (err.status === 409) fieldErrors.name = err.message || 'A category with this name already exists';
      setErrors(fieldErrors);
      toast.error(err.status === 409 ? 'That name is already taken' : err.message || 'Could not save the category');
    },
  });

  const set = (key, value) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const submit = (e) => {
    e?.preventDefault();
    if (mutation.isPending) return;
    const v = validate(form);
    setErrors(v);
    if (Object.keys(v).length) return;
    mutation.mutate({
      name: form.name.trim(),
      type: form.type,
      description: form.description.trim(),
      icon: form.icon,
      isActive: form.isActive,
    });
  };

  return (
    <Modal
      open={open}
      onClose={mutation.isPending ? () => {} : onClose}
      size="lg"
      title={editing ? 'Edit category' : 'New category'}
      description={editing ? 'Changes apply everywhere this category is offered.' : 'Categories help members find and organise communities and posts.'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button onClick={submit} loading={mutation.isPending} leftIcon={editing ? Save : Plus}>
            {editing ? 'Save changes' : 'Create category'}
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-5" noValidate>
        <div className="flex items-center gap-4 rounded-2xl border border-line bg-surface-2/50 p-4">
          <CategoryIcon name={form.icon} seed={form.name || 'new'} size={52} />
          <div className="min-w-0">
            <p className="truncate font-semibold text-ink">{form.name.trim() || 'Category name'}</p>
            <p className="truncate text-sm text-muted">{form.description.trim() || 'A short description appears here'}</p>
          </div>
        </div>

        <Input
          label="Name"
          required
          value={form.name}
          maxLength={40}
          autoComplete="off"
          placeholder="e.g. Village"
          onChange={(e) => set('name', e.target.value)}
          error={errors.name}
          data-autofocus
        />

        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold text-ink">
            Type<span className="ml-0.5 text-brand-500">*</span>
          </legend>
          <div role="radiogroup" aria-label="Category type" className="grid grid-cols-2 gap-2">
            {TYPES.map((t) => {
              const active = form.type === t.value;
              return (
                <button
                  key={t.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => set('type', t.value)}
                  className={cn(
                    'flex min-h-14 items-center gap-3 rounded-xl border p-3 text-left transition-all',
                    active
                      ? 'border-brand-400 bg-brand-50/70 ring-4 ring-brand-500/15 dark:bg-brand-500/10'
                      : 'border-line-strong bg-surface hover:border-ink/25'
                  )}
                >
                  <t.icon size={18} className={active ? 'text-brand-600 dark:text-brand-300' : 'text-muted'} />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-ink">{t.label}</span>
                    <span className="block truncate text-xs text-muted">{t.hint}</span>
                  </span>
                </button>
              );
            })}
          </div>
          {errors.type && <p className="mt-1.5 text-[13px] font-medium text-rose-600 dark:text-rose-400">{errors.type}</p>}
        </fieldset>

        <Textarea
          label="Description"
          value={form.description}
          maxLength={200}
          rows={2}
          placeholder="What belongs in this category?"
          onChange={(e) => set('description', e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) submit(e);
          }}
          error={errors.description}
        />

        <IconPicker value={form.icon} onChange={(v) => set('icon', v)} />
        {errors.icon && <p className="text-[13px] font-medium text-rose-600 dark:text-rose-400">{errors.icon}</p>}

        <Switch
          checked={form.isActive}
          onChange={(v) => set('isActive', v)}
          label="Active"
          description="Inactive categories stay on existing content but are hidden from pickers."
          className="rounded-2xl border border-line p-4"
        />
        <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
      </form>
    </Modal>
  );
}

export default CategoryFormModal;
