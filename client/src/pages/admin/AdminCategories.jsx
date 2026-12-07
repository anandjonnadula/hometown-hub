import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { toast } from 'sonner';
import { Building2, EyeOff, FileText, Pencil, Plus, Tags, Trash2 } from 'lucide-react';
import { adminApi, qk } from '@/api';
import { Badge, Button, ConfirmDialog, EmptyState, ErrorState, PageHeader, Skeleton, Switch, Tabs } from '@/components/ui';
import { useDocumentTitle } from '@/hooks';
import { patchEntityInCaches, removeEntityFromCaches, restoreCaches } from '@/lib/cache';
import { cn } from '@/lib/utils';
import { CategoryIcon } from '@/components/admin/CategoryIcon';
import { CategoryFormModal } from '@/components/admin/CategoryFormModal';
import { useLatest } from '@/components/admin/CommunityReview';

const COLUMNS = [
  { type: 'community', title: 'Community categories', subtitle: 'Offered when creating a community', icon: Building2 },
  { type: 'post', title: 'Post categories', subtitle: 'Used to tag posts in feeds', icon: FileText },
];

function RowSkeleton() {
  return (
    <div className="flex items-center gap-4 px-5 py-4">
      <Skeleton className="h-11 w-11 rounded-xl" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-3 w-48" />
      </div>
      <Skeleton className="h-7 w-12 rounded-full" />
    </div>
  );
}

function CategoryColumn({ column, hidden, onCreate, onEdit, onDelete, onToggle, toggling }) {
  const query = useQuery({
    queryKey: qk.admin.categories(column.type),
    queryFn: () => adminApi.categories(column.type),
  });
  const items = Array.isArray(query.data) ? query.data : [];
  const activeCount = items.filter((c) => c.isActive !== false).length;

  return (
    <section className={cn('card min-w-0 overflow-clip', hidden && 'hidden lg:block')} aria-labelledby={`col-${column.type}`}>
      <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-muted">
            <column.icon size={19} />
          </span>
          <div className="min-w-0">
            <h2 id={`col-${column.type}`} className="truncate font-sans text-base font-bold tracking-normal text-ink">
              {column.title}
            </h2>
            <p className="truncate text-[13px] text-muted">
              {query.data ? `${activeCount} active of ${items.length}` : column.subtitle}
            </p>
          </div>
        </div>
        <Button size="sm" variant="soft" leftIcon={Plus} onClick={() => onCreate(column.type)} className="h-10">
          Add
        </Button>
      </header>

      {query.isPending ? (
        <div className="divide-y divide-line">
          {Array.from({ length: 5 }).map((_, i) => (
            <RowSkeleton key={i} />
          ))}
        </div>
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={query.refetch} title="We couldn't load categories" />
      ) : items.length === 0 ? (
        <EmptyState
          compact
          icon={Tags}
          title="No categories yet"
          description={`Create the first ${column.type} category to help members organise things.`}
          action={
            <Button size="sm" leftIcon={Plus} onClick={() => onCreate(column.type)}>
              New category
            </Button>
          }
        />
      ) : (
        <ul className="divide-y divide-line">
          <AnimatePresence initial={false}>
            {items.map((c, i) => {
              const active = c.isActive !== false;
              return (
                <motion.li
                  key={c._id}
                  layout="position"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i, 10) * 0.03 } }}
                  exit={{ opacity: 0, height: 0, transition: { duration: 0.2 } }}
                  className="group flex items-start gap-4 px-5 py-4 transition-colors hover:bg-surface-2/50"
                >
                  <CategoryIcon name={c.icon} seed={c.slug || c.name} muted={!active} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <p className={cn('font-semibold', active ? 'text-ink' : 'text-muted')}>{c.name}</p>
                      <span className="rounded-md bg-surface-2 px-1.5 py-0.5 font-mono text-[11px] text-subtle">{c.slug}</span>
                      {!active && (
                        <Badge tone="neutral" size="xs" icon={EyeOff}>
                          Hidden
                        </Badge>
                      )}
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-sm text-muted">{c.description || 'No description'}</p>
                    <div className="mt-2 flex gap-1 sm:hidden">
                      <Button variant="ghost" size="sm" leftIcon={Pencil} onClick={() => onEdit(c)} className="h-10">
                        Edit
                      </Button>
                      <Button variant="ghost" size="sm" leftIcon={Trash2} onClick={() => onDelete(c)} className="h-10 text-rose-600 dark:text-rose-400">
                        Delete
                      </Button>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Switch
                      checked={active}
                      disabled={toggling.has(c._id)}
                      onChange={(v) => onToggle(c, v)}
                      label={<span className="sr-only">{active ? `Deactivate ${c.name}` : `Activate ${c.name}`}</span>}
                      className="mr-1 gap-0"
                    />
                    <Button variant="ghost" size="icon" onClick={() => onEdit(c)} aria-label={`Edit ${c.name}`} className="hidden sm:inline-flex">
                      <Pencil size={16} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => onDelete(c)}
                      aria-label={`Delete ${c.name}`}
                      className="hidden text-muted hover:text-rose-600 sm:inline-flex dark:hover:text-rose-400"
                    >
                      <Trash2 size={16} />
                    </Button>
                  </div>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      )}
    </section>
  );
}

export default function AdminCategories() {
  useDocumentTitle('Categories · Admin');
  const qc = useQueryClient();
  const [mobileTab, setMobileTab] = useState('community');
  const [form, setForm] = useState({ open: false, category: null, type: 'community' });
  const [deleting, setDeleting] = useState(null);
  const shownDeleting = useLatest(deleting);
  const [toggling, setToggling] = useState(() => new Set());

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['admin', 'categories'] });
    qc.invalidateQueries({ queryKey: ['categories'] });
  };

  const toggle = useMutation({
    mutationFn: ({ category, isActive }) => adminApi.updateCategory(category._id, { isActive }),
    onMutate: async ({ category, isActive }) => {
      setToggling((s) => new Set(s).add(category._id));
      await qc.cancelQueries({ queryKey: ['admin', 'categories'] });
      return { snapshot: patchEntityInCaches(qc, category._id, () => ({ isActive })) };
    },
    onError: (err, _v, ctx) => {
      restoreCaches(qc, ctx?.snapshot);
      toast.error(err.message || 'Could not update the category');
    },
    onSuccess: (_d, { category, isActive }) => {
      toast.success(isActive ? `"${category.name}" is active` : `"${category.name}" is hidden from pickers`);
    },
    onSettled: (_d, _e, { category }) => {
      setToggling((s) => {
        const next = new Set(s);
        next.delete(category._id);
        return next;
      });
      invalidate();
    },
  });

  const remove = useMutation({
    mutationFn: (category) => adminApi.deleteCategory(category._id),
    onSuccess: (_d, category) => {
      removeEntityFromCaches(qc, category._id);
      toast.success(`"${category.name}" was deleted`);
      setDeleting(null);
    },
    onError: (err) => toast.error(err.message || 'Could not delete the category'),
    onSettled: invalidate,
  });

  const openCreate = (type) => setForm({ open: true, category: null, type: type || mobileTab });
  const openEdit = (category) => setForm({ open: true, category, type: category.type });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Taxonomy"
        icon={Tags}
        title="Categories & tags"
        description="Shape how communities and posts are organised. Hide a category to retire it without touching existing content."
        actions={
          <Button leftIcon={Plus} onClick={() => openCreate()}>
            New category
          </Button>
        }
      />

      <Tabs
        variant="pill"
        value={mobileTab}
        onChange={setMobileTab}
        className="lg:hidden"
        items={COLUMNS.map((c) => ({ value: c.type, label: c.type === 'community' ? 'Communities' : 'Posts', icon: c.icon }))}
      />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        {COLUMNS.map((column) => (
          <CategoryColumn
            key={column.type}
            column={column}
            hidden={mobileTab !== column.type}
            onCreate={openCreate}
            onEdit={openEdit}
            onDelete={setDeleting}
            onToggle={(category, isActive) => !toggling.has(category._id) && toggle.mutate({ category, isActive })}
            toggling={toggling}
          />
        ))}
      </div>

      <CategoryFormModal
        open={form.open}
        category={form.open ? form.category : null}
        defaultType={form.type}
        onClose={() => setForm((f) => ({ ...f, open: false }))}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && !remove.isPending && remove.mutate(deleting)}
        title="Delete this category?"
        description={
          shownDeleting
            ? `"${shownDeleting.name}" will be removed from the ${shownDeleting.type} picker. Existing ${shownDeleting.type === 'post' ? 'posts' : 'communities'} keep their label. Consider hiding it instead if you might bring it back.`
            : undefined
        }
        confirmLabel="Delete category"
        loading={remove.isPending}
      />
    </div>
  );
}
