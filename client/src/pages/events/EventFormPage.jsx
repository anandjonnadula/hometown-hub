import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { ArrowLeft, CalendarDays, CalendarPlus, CalendarX, Compass, Hourglass, Lock, Pencil, ShieldAlert, Users } from 'lucide-react';
import { eventsApi, qk } from '@/api';
import { Button, CommunityAvatar, ErrorState, PageHeader, Skeleton } from '@/components/ui';
import { EventForm } from '@/components/events/EventForm';
import { JoinButton } from '@/components/community/JoinButton';
import { useCommunity } from '@/hooks/useCommunity';
import { useDocumentTitle } from '@/hooks';
import { cn } from '@/lib/utils';

function Screen({ icon: Icon, tone = 'brand', title, description, children }) {
  const tones = {
    brand: 'from-brand-50 to-amber-50 text-brand-600 border-brand-200 dark:from-brand-500/15 dark:to-amber-500/10 dark:text-brand-300 dark:border-brand-500/30',
    teal: 'from-teal-50 to-sky-50 text-teal-700 border-teal-200 dark:from-teal-500/15 dark:to-sky-500/10 dark:text-teal-300 dark:border-teal-500/30',
  };
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="card bg-mesh mx-auto max-w-2xl px-6 py-16 text-center sm:py-20">
      <div className={cn('mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-[1.75rem] border bg-linear-to-br shadow-(--shadow-soft)', tones[tone])}>
        <Icon size={36} strokeWidth={1.7} />
      </div>
      <h1 className="text-3xl font-semibold text-ink">{title}</h1>
      {description && <p className="mx-auto mt-2 max-w-md text-[15px] leading-relaxed text-muted">{description}</p>}
      {children && <div className="mt-8 flex flex-wrap items-center justify-center gap-3">{children}</div>}
    </motion.div>
  );
}

function FormSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading">
      <div className="space-y-3">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-10 w-72 max-w-full" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          {[0, 1, 2].map((i) => (
            <div key={i} className="card space-y-4 p-6">
              <Skeleton className="h-5 w-40" />
              <Skeleton className={i === 0 ? 'aspect-[16/9] w-full rounded-2xl' : 'h-12 w-full rounded-xl'} />
              <Skeleton className="h-12 w-full rounded-xl" />
            </div>
          ))}
        </div>
        <div className="hidden space-y-3 lg:block">
          <Skeleton className="h-4 w-28" />
          <div className="card overflow-hidden">
            <Skeleton className="aspect-[16/9] w-full rounded-none" />
            <div className="space-y-3 p-5">
              <Skeleton className="h-5 w-4/5" />
              <Skeleton className="h-4 w-3/5" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function BackLink({ to, children }) {
  return (
    <Link to={to} className="mb-4 inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-muted transition hover:text-ink">
      <ArrowLeft size={16} /> {children}
    </Link>
  );
}

function invalidateEventLists(queryClient, communityId, slug) {
  queryClient.invalidateQueries({ queryKey: ['events'] });
  if (communityId) queryClient.invalidateQueries({ queryKey: ['community', communityId, 'events'] });
  if (slug) queryClient.invalidateQueries({ queryKey: ['community', slug] });
  queryClient.invalidateQueries({ queryKey: ['users'] });
}

/* ------------------------------------------------------------------ create */

function CreateEvent({ slug }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data, isPending, isError, error, refetch } = useCommunity(slug);
  const community = data?.community;
  useDocumentTitle(community?.name ? `Plan an event · ${community.name}` : 'Plan an event');

  if (isPending) return <FormSkeleton />;
  if (isError) {
    if (error?.status === 404 || error?.status === 400) {
      return (
        <Screen icon={Compass} title="Community not found" description="We couldn't find this community. It may have been removed or the link is not quite right.">
          <Button to="/explore" leftIcon={Compass}>
            Explore communities
          </Button>
        </Screen>
      );
    }
    return (
      <div className="card">
        <ErrorState error={error} onRetry={refetch} title="We couldn't load this community" />
      </div>
    );
  }

  const { membership, permissions } = data;
  if (community.status && community.status !== 'approved') {
    return (
      <Screen icon={Hourglass} title="Almost there" description={`${community.name} is still awaiting approval. You can plan events as soon as it goes live.`}>
        <Button variant="outline" to={`/c/${community.slug}`} leftIcon={ArrowLeft}>
          Back to community
        </Button>
      </Screen>
    );
  }
  if (!permissions?.canPost) {
    const pending = membership?.status === 'pending';
    return (
      <Screen
        icon={pending ? Hourglass : Users}
        tone="teal"
        title={pending ? 'Your request is pending' : `Join ${community.name} to plan events`}
        description={
          pending
            ? 'A community admin will review your request soon. Once you are in, you can start planning meetups.'
            : 'Only members can create events. Join the community and bring everyone together.'
        }
      >
        <JoinButton community={community} membership={membership} />
        <Button variant="outline" to={`/c/${community.slug}/events`} leftIcon={CalendarDays}>
          See events
        </Button>
      </Screen>
    );
  }

  return (
    <div>
      <BackLink to={`/c/${community.slug}/events`}>Back to {community.name}</BackLink>
      <PageHeader
        className="mb-8"
        eyebrow="New event"
        icon={CalendarPlus}
        title="Plan a meetup"
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            Bring people from home together in
            <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
              <CommunityAvatar community={community} size={22} className="rounded-md" />
              {community.name}
            </span>
          </span>
        }
      />
      <EventForm
        mode="create"
        community={community}
        mutationFn={({ fields, files }) => eventsApi.create(community._id, fields, files)}
        onSuccess={(created) => {
          if (created?._id) queryClient.setQueryData(qk.event(created._id), created);
          invalidateEventLists(queryClient, community._id, community.slug);
          toast.success('Your event is live!', { description: `Members of ${community.name} have been notified.` });
          navigate(created?._id ? `/events/${created._id}` : `/c/${community.slug}/events`, { replace: true });
        }}
        onCancel={() => navigate(`/c/${community.slug}/events`)}
      />
    </div>
  );
}

/* -------------------------------------------------------------------- edit */

function EditEvent({ id }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: event, isPending, isError, error, refetch } = useQuery({
    queryKey: qk.event(id),
    queryFn: () => eventsApi.get(id),
    enabled: Boolean(id),
    // Keep the form stable while editing.
    refetchOnWindowFocus: false,
  });
  useDocumentTitle(event?.title ? `Edit · ${event.title}` : 'Edit event');

  if (isPending) return <FormSkeleton />;
  if (isError) {
    if (error?.status === 404 || error?.status === 400) {
      return (
        <Screen icon={CalendarX} title="Event not found" description="This event may have been removed, or the link is not quite right.">
          <Button to="/events" leftIcon={CalendarDays}>
            Your events
          </Button>
        </Screen>
      );
    }
    if (error?.status === 403) {
      return (
        <Screen icon={Lock} tone="teal" title="This event is members only" description={error.message}>
          <Button to="/explore" leftIcon={Compass}>
            Explore communities
          </Button>
        </Screen>
      );
    }
    return (
      <div className="card">
        <ErrorState error={error} onRetry={refetch} title="We couldn't load this event" />
      </div>
    );
  }

  if (!event?.permissions?.canEdit) {
    return (
      <Screen icon={ShieldAlert} title="You can't edit this event" description="Only the organizer and community moderators can make changes to this event.">
        <Button to={`/events/${event._id}`} leftIcon={ArrowLeft}>
          Back to event
        </Button>
      </Screen>
    );
  }

  return (
    <div>
      <BackLink to={`/events/${event._id}`}>Back to event</BackLink>
      <PageHeader
        className="mb-8"
        eyebrow={event.community?.name || 'Edit event'}
        icon={Pencil}
        title="Edit event"
        description="Changes show up for everyone right away."
      />
      <EventForm
        key={event._id}
        mode="edit"
        event={event}
        community={event.community}
        mutationFn={({ fields, files }) => eventsApi.update(event._id, fields, files)}
        onSuccess={(updated) => {
          if (updated?._id) queryClient.setQueryData(qk.event(updated._id), updated);
          invalidateEventLists(queryClient, event.community?._id, event.community?.slug);
          toast.success(updated?.status === 'cancelled' && event.status !== 'cancelled' ? 'Event cancelled. Attendees have been notified.' : 'Changes saved');
          navigate(`/events/${event._id}`, { replace: true });
        }}
        onCancel={() => navigate(`/events/${event._id}`)}
      />
    </div>
  );
}

export default function EventFormPage() {
  const { slug, id } = useParams();
  return id ? <EditEvent id={id} /> : <CreateEvent slug={slug} />;
}
