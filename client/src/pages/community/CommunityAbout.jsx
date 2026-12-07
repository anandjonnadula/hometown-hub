import { Link, useOutletContext } from 'react-router-dom';
import { format } from 'date-fns';
import { CalendarDays, Clock, Globe, Hash, Lock, MapPin, MessageSquare, ScrollText, ShieldCheck, Sparkles, Users } from 'lucide-react';
import { useDocumentTitle } from '@/hooks';
import { Avatar, Badge, FadeIn } from '@/components/ui';
import { RoleBadge } from '@/components/community/CommunityBits';
import { categoryMeta } from '@/components/community/meta';
import { cn, formatCount, timeAgo } from '@/lib/utils';

function StatTile({ icon: Icon, label, value, tone, index }) {
  return (
    <FadeIn index={index} className="card relative overflow-hidden p-4">
      <div className={cn('mb-3 flex h-10 w-10 items-center justify-center rounded-xl', tone)}>
        <Icon size={19} />
      </div>
      <p className="font-display text-2xl font-semibold tabular-nums text-ink">{value}</p>
      <p className="text-[12px] font-semibold uppercase tracking-wider text-subtle">{label}</p>
    </FadeIn>
  );
}

function LocationRow({ label, value }) {
  if (!value) return null;
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="text-right text-sm font-semibold text-ink">{value}</dd>
    </div>
  );
}

export default function CommunityAbout() {
  const data = useOutletContext();
  const community = data?.community;
  useDocumentTitle(community ? `About ${community.name}` : 'About');
  if (!community) return null;

  const { stats = {}, team = [] } = data;
  const loc = community.location || {};
  const rules = community.rules || [];
  const tags = community.tags || [];
  const meta = categoryMeta(community.category);
  const locked = community.privacy === 'approval_required';
  const creator = community.createdBy && typeof community.createdBy === 'object' ? community.createdBy : null;

  return (
    <div className="space-y-6">
      {/* Description */}
      <FadeIn className="card p-6 sm:p-7">
        <p className="mb-3 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.14em] text-brand-600 dark:text-brand-400">
          <Sparkles size={14} /> Our story
        </p>
        <p className="whitespace-pre-line text-[15.5px] leading-[1.75] text-ink/90">{community.description}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          {community.category && (
            <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[13px] font-semibold', meta.chip)}>
              <meta.icon size={14} /> {community.category}
            </span>
          )}
          <Badge tone={locked ? 'amber' : 'teal'} icon={locked ? Lock : Globe} className="px-3 py-1 text-[13px]">
            {locked ? 'Approval required to join' : 'Public, anyone can join'}
          </Badge>
        </div>
        {tags.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5 border-t border-line pt-4">
            {tags.map((t) => (
              <Link
                key={t}
                to={`/explore?search=${encodeURIComponent(t)}`}
                className="inline-flex items-center gap-0.5 rounded-lg bg-surface-2 px-2.5 py-1 text-[13px] font-semibold text-muted transition hover:bg-brand-50 hover:text-brand-700 dark:hover:bg-brand-500/15 dark:hover:text-brand-300"
              >
                <Hash size={12} />
                {t}
              </Link>
            ))}
          </div>
        )}
      </FadeIn>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile index={1} icon={Users} label="Members" value={formatCount(stats.members ?? community.memberCount)} tone="bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300" />
        <StatTile index={2} icon={MessageSquare} label="Posts" value={formatCount(stats.posts ?? community.postCount)} tone="bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300" />
        <StatTile index={3} icon={CalendarDays} label="Upcoming events" value={formatCount(stats.upcomingEvents ?? 0)} tone="bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300" />
        <StatTile
          index={4}
          icon={Clock}
          label="Last active"
          value={community.lastActivityAt ? timeAgo(community.lastActivityAt) : 'New'}
          tone="bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300"
        />
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Location */}
        <FadeIn index={2} className="card overflow-hidden">
          <div className="relative h-24 overflow-hidden bg-linear-to-br from-teal-500 to-sky-600">
            <div className="bg-dots absolute inset-0 opacity-30" aria-hidden="true" />
            <svg className="absolute inset-0 h-full w-full opacity-30" viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden="true">
              <path d="M0 70 Q 60 40 120 62 T 240 55 T 400 48" fill="none" stroke="white" strokeWidth="2" strokeDasharray="6 6" />
              <path d="M0 90 Q 100 60 200 80 T 400 70" fill="none" stroke="white" strokeWidth="1.5" />
            </svg>
            <span className="absolute left-5 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-2xl bg-white text-teal-600 shadow-lg">
              <MapPin size={22} />
            </span>
          </div>
          <div className="p-5">
            <h2 className="font-sans text-[15px] font-bold tracking-normal text-ink">Where we're from</h2>
            <dl className="mt-2 divide-y divide-line">
              <LocationRow label="Village" value={loc.village} />
              <LocationRow label="City" value={loc.city} />
              <LocationRow label="District" value={loc.district} />
              <LocationRow label="State" value={loc.state} />
              <LocationRow label="Country" value={loc.country} />
            </dl>
          </div>
        </FadeIn>

        {/* Team */}
        <FadeIn index={3} className="card p-5">
          <h2 className="flex items-center gap-2 font-sans text-[15px] font-bold tracking-normal text-ink">
            <ShieldCheck size={17} className="text-teal-600 dark:text-teal-400" /> The team
          </h2>
          {team.length ? (
            <ul className="mt-3 space-y-1">
              {team.map((m) => (
                <li key={m._id}>
                  {m.user ? (
                    <Link to={`/u/${m.user._id}`} className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-2.5 transition hover:bg-surface-2">
                      <Avatar user={m.user} size="md" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-ink">{m.user.name}</p>
                        <p className="truncate text-xs text-muted">{m.user.currentCity ? `Lives in ${m.user.currentCity}` : 'Community team'}</p>
                      </div>
                      <RoleBadge role={m.role} />
                    </Link>
                  ) : (
                    <p className="py-2 text-sm text-muted">Former member</p>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-muted">The team will appear here once the community is live.</p>
          )}
          <div className="mt-4 border-t border-line pt-4 text-sm text-muted">
            {creator ? (
              <p className="flex flex-wrap items-center gap-1.5">
                Started by
                <Link to={`/u/${creator._id}`} className="link">
                  {creator.name || 'Former member'}
                </Link>
                {community.createdAt && <span>on {format(new Date(community.createdAt), 'MMMM d, yyyy')}</span>}
              </p>
            ) : (
              community.createdAt && <p>Started on {format(new Date(community.createdAt), 'MMMM d, yyyy')}</p>
            )}
          </div>
        </FadeIn>
      </div>

      {/* Rules */}
      <FadeIn index={4} className="card p-6 sm:p-7">
        <h2 className="flex items-center gap-2 text-xl font-semibold text-ink">
          <ScrollText size={20} className="text-brand-500" /> Community rules
        </h2>
        <p className="mt-1 text-sm text-muted">A few simple agreements that keep this a warm place for everyone.</p>
        {rules.length ? (
          <ol className="mt-5 space-y-3">
            {rules.map((rule, i) => (
              <li key={`${i}-${rule}`} className="flex gap-4 rounded-2xl border border-line bg-surface-2/50 p-4 transition hover:border-line-strong">
                <span className="bg-brand-gradient flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-display text-base font-semibold text-white shadow-(--shadow-glow)">
                  {i + 1}
                </span>
                <p className="self-center text-[15px] leading-relaxed text-ink">{rule}</p>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-4 rounded-2xl border border-dashed border-line-strong p-5 text-center text-sm text-muted">
            No rules yet. Be kind, be helpful and keep it about home.
          </p>
        )}
      </FadeIn>
    </div>
  );
}
