import { motion, useReducedMotion } from 'framer-motion';
import { MapPin, MessageCircleHeart, Quote } from 'lucide-react';
import { Reveal, SectionHeading } from './primitives';

export const TESTIMONIALS = [
  {
    quote: 'I moved to Pune for my first job and felt cut off. Now I see every temple festival update and even found two school friends living ten minutes away.',
    name: 'Anjali R.',
    role: 'Software engineer in Pune',
    from: 'From Tenali',
    img: 44,
  },
  {
    quote: 'Our village panchayat notices used to get lost in WhatsApp forwards. Pinned announcements changed everything. People actually read them now.',
    name: 'Suresh K.',
    role: 'Community admin',
    from: 'From Nunna',
    img: 13,
  },
  {
    quote: 'We organised a Sankranti meetup for Telugu families in Dubai with RSVPs right here. Forty-two people showed up. It felt like home.',
    name: 'Farah M.',
    role: 'Teacher in Dubai',
    from: 'From Guntur',
    img: 26,
  },
  {
    quote: 'As a student in Hyderabad, the alumni community helped me find a room, a mentor and the best mirchi bajji outside my hometown.',
    name: 'Vamsi T.',
    role: 'Engineering student',
    from: 'From Mangalagiri',
    img: 53,
  },
  {
    quote: 'Moderation tools mean I spend minutes, not hours, keeping our group kind and on topic. The reports queue is a lifesaver.',
    name: 'Meena S.',
    role: 'Moderator',
    from: 'From Vijayawada',
    img: 31,
  },
  {
    quote: 'My parents still live back home. I get notified the moment there is a local issue or event, so I can help even from London.',
    name: 'Arjun P.',
    role: 'Product designer in London',
    from: 'From Ongole',
    img: 60,
  },
];

function TestimonialCard({ t, i }) {
  const reduce = useReducedMotion();
  return (
    <Reveal delay={(i % 3) * 0.08} className="mb-5 break-inside-avoid">
      <motion.figure
        whileHover={reduce ? undefined : { y: -4, rotate: i % 2 ? 0.4 : -0.4 }}
        transition={{ type: 'spring', stiffness: 260, damping: 20 }}
        className="relative rounded-3xl border border-line bg-surface p-6 shadow-(--shadow-soft) transition-shadow hover:shadow-(--shadow-lift)"
      >
        <Quote size={30} className="text-brand-200 dark:text-brand-500/40" fill="currentColor" aria-hidden="true" />
        <blockquote className="mt-3 text-[15px] leading-relaxed text-ink">{t.quote}</blockquote>
        <figcaption className="mt-5 flex items-center gap-3 border-t border-line pt-4">
          <img src={`https://i.pravatar.cc/100?img=${t.img}`} alt="" width={44} height={44} loading="lazy" className="h-11 w-11 rounded-full object-cover" />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-ink">{t.name}</p>
            <p className="truncate text-xs text-muted">{t.role}</p>
          </div>
          <span className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-full bg-surface-2 px-2.5 py-1 text-[11px] font-semibold text-muted">
            <MapPin size={11} className="text-brand-500" />
            {t.from}
          </span>
        </figcaption>
      </motion.figure>
    </Reveal>
  );
}

export function Testimonials() {
  return (
    <section className="relative isolate overflow-hidden px-4 py-24 sm:px-6 sm:py-28 lg:px-8">
      <div className="bg-mesh absolute inset-0 -z-10 opacity-60" aria-hidden="true" />
      <SectionHeading
        eyebrow="Stories from home"
        icon={MessageCircleHeart}
        title={
          <>
            Miles apart, <span className="text-gradient">still neighbours</span>
          </>
        }
        lead="How people who moved away for work or study use Hometown Hub to stay rooted."
      />
      <div className="mx-auto mt-14 max-w-6xl columns-1 gap-5 md:columns-2 lg:columns-3">
        {TESTIMONIALS.map((t, i) => (
          <TestimonialCard key={t.name} t={t} i={i} />
        ))}
      </div>
      <p className="mt-4 text-center text-xs text-subtle">Illustrative personas based on the everyday needs of diaspora communities.</p>
    </section>
  );
}
