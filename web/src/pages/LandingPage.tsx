import { useEffect, useState } from 'react';
import BrandLogo from '../components/BrandLogo';
import HeroAsciiArt from '../components/HeroAsciiArt';
import Icon from '../components/Icon';
import SiteFooter from './SiteFooter';
import './landing-art.css';

type AuthMode = 'login' | 'register';
type Theme = 'light' | 'dark';

interface LandingPageProps {
  theme: Theme;
  onToggleTheme: () => void;
  onOpenAuth: (mode: AuthMode) => void;
  isAuthenticated: boolean;
  onOpenDashboard: () => void;
}

const navigation = [
  { href: '#features', label: 'Care areas' },
  { href: '#how-it-works', label: 'How it works' },
  { href: '#about', label: 'About Neo' },
  { href: '#privacy', label: 'FAQ & Privacy' },
];

const heroHighlights = [
  'What Matters Most.',
  'Familiar Faces.',
  'Voice Memories.',
  'Daily Routines.',
  'Quiet Moments.',
];

const heroCards = [
  {
    icon: 'people' as const,
    title: 'Familiar Circle',
    description: 'Keep faces, relationships, and shared stories ready for every conversation.',
  },
  {
    icon: 'shield' as const,
    title: 'Offline & Private',
    description: 'Saved directly on your phone with opt-in sync — zero call recordings.',
  },
  {
    icon: 'heart' as const,
    title: 'Daily Care & Routines',
    description: 'Gentle puzzles, care logs, and timely reminders for families and caregivers.',
  },
];

const heroStrip = [
  { icon: 'people' as const, label: 'Familiar Circle' },
  { icon: 'mic' as const, label: 'Voice Memories' },
  { icon: 'activities' as const, label: 'Gentle Puzzles' },
  { icon: 'layers' as const, label: 'Daily Routines' },
  { icon: 'shield' as const, label: 'On-Device First' },
  { icon: 'heart' as const, label: 'Help Card' },
];

const metrics = [
  { value: '4', label: 'Entry types', detail: 'Memories, people, items & reminders' },
  { value: '13+', label: 'Guided activities', detail: 'No timers, scores, or pressure' },
  { value: '100%', label: 'Offline ready', detail: 'Works locally on your phone anytime' },
  { value: 'Zero', label: 'Call recordings', detail: 'Private account access, by choice' },
];

const steps = [
  {
    num: '01',
    icon: 'people' as const,
    tone: 'bg-[var(--accent-pale)] text-[var(--accent)]',
    title: 'Add someone familiar',
    description: 'Save a name, relationship, photo, and the personal cues that make every greeting warm.',
  },
  {
    num: '02',
    icon: 'mic' as const,
    tone: 'bg-[color:color-mix(in_srgb,var(--green)_15%,var(--surface))] text-[var(--green)]',
    title: 'Capture in a tap or voice note',
    description: 'Speak naturally or jot down where an item was left, a story from today, or a gentle reminder.',
  },
  {
    num: '03',
    icon: 'shield' as const,
    tone: 'bg-[#efebf5] text-[#6d5c8c] dark:bg-[#393346] dark:text-[#c1b4e1]',
    title: 'Revisit across phone & web',
    description: 'Everything works offline on your device, and you choose if and when people or memories sync.',
  },
];

const faqs = [
  {
    q: 'Does NeoMemory work without an internet connection?',
    a: 'Yes. Your mobile app keeps memories, people, items, reminders, and care activities saved directly on your phone so everything remains accessible offline.',
  },
  {
    q: 'Are photos and voice recordings automatically uploaded?',
    a: 'No. Items, reminders, and voice recordings stay on your phone. Syncing people and memories to your cloud account—and private photo sync—require your explicit consent.',
  },
  {
    q: 'How can family members or caregivers help?',
    a: 'Caregivers can organize familiar-person profiles, maintain daily care logs and medication/routine checklists, and export a clear 7-day care summary.',
  },
  {
    q: 'How is the Neo companion prototype different from this account?',
    a: 'Neo is a separate, optional local research extension for desktop video calls. It runs locally on the user’s computer and is not part of this NeoMemory cloud account or a medical device.',
  },
];

const primaryAction =
  'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[12px] border border-[var(--control-border)] bg-[var(--primary-orange)] [background-image:linear-gradient(180deg,rgba(255,255,255,0.16)_0%,rgba(255,255,255,0.03)_45%,rgba(0,0,0,0.08)_100%)] px-4 text-[13px] font-semibold tracking-[-0.015em] text-white shadow-[inset_0_1px_0_var(--specular-accent),var(--button-shadow)] transition hover:bg-[var(--accent-hover)] active:scale-[0.97] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary-orange)]';

const splitCtaBase =
  'group inline-flex items-center gap-3 rounded-[10px] border border-white/25 bg-[var(--primary-orange)] [background-image:linear-gradient(180deg,rgba(255,255,255,0.18)_0%,rgba(255,255,255,0.03)_48%,rgba(0,0,0,0.08)_100%)] p-1 pl-4 text-[13px] font-semibold tracking-[-0.015em] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.38),0_4px_14px_rgba(0,0,0,0.22)] transition hover:bg-[var(--accent-hover)] active:scale-[0.97] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary-orange)]';

const secondaryPillAction =
  'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[12px] border border-[var(--control-border)] bg-[var(--surface-muted)] px-4 text-[13px] font-semibold tracking-[-0.015em] text-[var(--ink)] shadow-[inset_0_1px_0_var(--specular),var(--button-shadow)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] active:scale-[0.97]';

const surfaceCard =
  'rounded-[20px] border border-[var(--line)] bg-[var(--surface)] shadow-[inset_0_1px_0_var(--specular),var(--card-shadow)]';

export default function LandingPage({
  theme,
  onToggleTheme,
  onOpenAuth,
  isAuthenticated,
  onOpenDashboard,
}: LandingPageProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number>(0);
  const [scrolled, setScrolled] = useState(false);
  const [highlightIndex, setHighlightIndex] = useState(0);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;
    const timer = window.setInterval(() => {
      setHighlightIndex((current) => (current + 1) % heroHighlights.length);
    }, 1550);
    return () => window.clearInterval(timer);
  }, []);

  const immersed = !scrolled;
  const activeHighlight = heroHighlights[highlightIndex] ?? heroHighlights[0];

  function openAuth(mode: AuthMode) {
    setMenuOpen(false);
    onOpenAuth(mode);
  }

  function openDashboard() {
    setMenuOpen(false);
    onOpenDashboard();
  }

  return (
    <main id="top" className="landing-shell min-h-screen overflow-x-clip bg-[var(--page)] text-[var(--ink)]">
      {/* Immersive Apple-Style Navigation (transparent glass over hero, frosted pill on scroll) */}
      <div
        className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
          scrolled ? 'px-4 pt-3 sm:px-6' : 'px-0 pt-0'
        }`}
      >
        <header
          className={`relative mx-auto flex h-[66px] max-w-[1320px] items-center justify-between gap-6 transition-all duration-300 ${
            scrolled
              ? 'rounded-2xl border border-[var(--line)] bg-[var(--chrome-bg)] px-4 shadow-[inset_0_1px_0_var(--specular),var(--card-shadow)] backdrop-blur-xl backdrop-saturate-[180%] sm:px-5'
              : 'border-b border-white/[0.08] bg-transparent px-5 backdrop-blur-[6px] sm:px-8'
          }`}
        >
          <BrandLogo className="site-brand" forceDarkSurface={immersed} />

          <nav
            className={`${menuOpen ? 'grid' : 'hidden'} absolute left-4 right-4 top-[70px] z-50 gap-0 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 text-[var(--ink)] shadow-[var(--shadow)] md:static md:flex md:items-center md:gap-7 md:border md:p-0 md:shadow-none ${
              immersed
                ? 'md:rounded-full md:border-white/[0.14] md:bg-white/[0.08] md:px-5 md:py-2 md:text-white md:backdrop-blur-md'
                : 'md:border-transparent md:bg-transparent md:text-[var(--ink-soft)]'
            }`}
            aria-label="Main navigation"
          >
            {navigation.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className={`border-b border-[var(--line)] py-3 text-[13px] font-medium tracking-[-0.01em] transition last:border-0 md:border-0 md:py-0 ${
                  immersed
                    ? 'md:text-white/90 md:hover:text-white'
                    : 'text-[var(--ink-soft)] hover:text-[var(--accent)]'
                }`}
              >
                {item.label}
              </a>
            ))}
            <div className="mt-3 flex items-center justify-between gap-2 pt-2 md:hidden">
              {isAuthenticated ? (
                <button className={`${splitCtaBase} w-full justify-between`} onClick={openDashboard}>
                  <span>Open your space</span>
                  <span className="grid h-8 w-8 place-items-center rounded-[7px] bg-[#14171f] text-white">
                    <Icon name="arrowUpRight" size={15} />
                  </span>
                </button>
              ) : (
                <>
                  <button
                    className="min-h-10 rounded-xl px-3 text-[13px] font-semibold text-[var(--ink-soft)]"
                    onClick={() => openAuth('login')}
                  >
                    Sign in
                  </button>
                  <button className={splitCtaBase} onClick={() => openAuth('register')}>
                    <span>Get started</span>
                    <span className="grid h-8 w-8 place-items-center rounded-[7px] bg-[#14171f] text-white">
                      <Icon name="arrowUpRight" size={15} />
                    </span>
                  </button>
                </>
              )}
            </div>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              className={`grid h-9 w-9 place-items-center rounded-full border transition active:scale-95 ${
                immersed
                  ? 'border-white/20 bg-white/[0.08] text-white/85 backdrop-blur-md hover:border-white/40 hover:bg-white/[0.14] hover:text-white'
                  : 'border-[var(--control-border)] bg-[var(--surface-muted)] text-[var(--ink-soft)] shadow-[inset_0_1px_0_var(--specular)] hover:border-[var(--accent)] hover:text-[var(--accent)]'
              }`}
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
              onClick={onToggleTheme}
            >
              <Icon name={theme === 'light' ? 'moon' : 'sun'} size={16} />
            </button>

            {isAuthenticated ? (
              <button className={`${splitCtaBase} max-md:hidden`} onClick={openDashboard}>
                <span>Your space</span>
                <span className="grid h-8 w-8 place-items-center rounded-[7px] bg-[#14171f] text-white transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                  <Icon name="arrowUpRight" size={15} />
                </span>
              </button>
            ) : (
              <>
                <button
                  className={`rounded-xl px-2.5 py-2 text-[13px] font-semibold tracking-[-0.01em] transition max-md:hidden ${
                    immersed
                      ? 'text-white/85 hover:text-white'
                      : 'text-[var(--ink-soft)] hover:text-[var(--accent)]'
                  }`}
                  onClick={() => openAuth('login')}
                >
                  Sign in
                </button>
                <button className={`${splitCtaBase} max-md:hidden`} onClick={() => openAuth('register')}>
                  <span>Get started</span>
                  <span className="grid h-8 w-8 place-items-center rounded-[7px] bg-[#14171f] text-white transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                    <Icon name="arrowUpRight" size={15} />
                  </span>
                </button>
              </>
            )}

            <button
              className={`grid h-9 w-9 place-items-center rounded-full border md:hidden ${
                immersed
                  ? 'border-white/20 bg-white/[0.08] text-white backdrop-blur-md'
                  : 'border-[var(--control-border)] bg-[var(--surface-muted)] text-[var(--ink-soft)] shadow-[inset_0_1px_0_var(--specular)]'
              }`}
              aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
            >
              <Icon name={menuOpen ? 'close' : 'menu'} size={18} />
            </button>
          </div>
        </header>
      </div>

      {/* Rooftr-Inspired Full-Bleed Full-Viewport Atmospheric Hero */}
      <section className="rooftr-hero relative flex min-h-[100svh] flex-col overflow-hidden pt-[66px] text-white">
        <HeroAsciiArt />

        <div className="relative z-10 mx-auto flex w-full max-w-[1320px] flex-1 flex-col justify-between px-5 pb-7 pt-8 sm:px-8 lg:pb-8 lg:pt-10">
          <div className="my-auto grid grid-cols-1 items-center gap-10 py-4 lg:grid-cols-[minmax(0,540px)_1fr_minmax(0,340px)] lg:gap-6">
            {/* Left Editorial Column */}
            <div className="text-left">
              <span className="inline-flex items-center gap-2 rounded-[8px] border border-white/15 bg-black/25 px-3 py-1.5 text-[12px] font-medium tracking-[-0.01em] text-white/90 backdrop-blur-md">
                <span className="h-2 w-2 rounded-full bg-[#ed956a] shadow-[0_0_8px_#ed956a]" />
                Private memory &amp; care companion
              </span>

              <h1 className="mt-5 text-[clamp(32px,3.6vw,50px)] font-bold leading-[1.08] tracking-[-0.04em] text-white">
                <span className="block sm:whitespace-nowrap">Memory Care Protecting</span>
                <span
                  key={activeHighlight}
                  className="hero-word-swap block text-[#ffb088] sm:whitespace-nowrap"
                >
                  {activeHighlight}
                </span>
              </h1>

              <p className="mt-5 max-w-[400px] text-[15px] leading-[1.6] tracking-[-0.01em] text-white/80">
                Familiar faces, voice memories, and daily care routines — kept private on your phone and calm across every screen.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                {isAuthenticated ? (
                  <button className={splitCtaBase} onClick={openDashboard}>
                    <span>Open your space</span>
                    <span className="grid h-9 w-9 place-items-center rounded-[7px] bg-[#14171f] text-white transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                      <Icon name="arrowUpRight" size={16} />
                    </span>
                  </button>
                ) : (
                  <button className={splitCtaBase} onClick={() => openAuth('register')}>
                    <span>Create your space</span>
                    <span className="grid h-9 w-9 place-items-center rounded-[7px] bg-[#14171f] text-white transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                      <Icon name="arrowUpRight" size={16} />
                    </span>
                  </button>
                )}

                <a
                  href="#how-it-works"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] border border-white/20 bg-white/10 px-4 text-[13px] font-semibold text-white/95 backdrop-blur-md transition hover:bg-white/15"
                >
                  How it works
                </a>
              </div>
            </div>

            {/* Center Spacer for ASCII Sanctuary Art on Desktop */}
            <div className="hidden min-h-[320px] lg:block" aria-hidden="true" />

            {/* Right Column: 3 Stacked Frosted Glass Feature Cards */}
            <div className="grid gap-3">
              {heroCards.map((card) => (
                <div
                  key={card.title}
                  className="rounded-xl border border-white/20 bg-white/[0.11] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_10px_28px_rgba(0,0,0,0.16)] backdrop-blur-md transition hover:bg-white/[0.15]"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#ed956a]/20 text-[#ffbea0]">
                      <Icon name={card.icon} size={15} />
                    </span>
                    <h2 className="m-0 text-[15px] font-semibold tracking-[-0.02em] text-white">
                      {card.title}
                    </h2>
                  </div>
                  <p className="mb-0 mt-1.5 text-[12px] leading-[1.55] text-white/75">
                    {card.description}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Bottom Capability Strip inside Hero */}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-white/15 pt-5 text-white/70">
            {heroStrip.map((item) => (
              <span
                key={item.label}
                className="inline-flex items-center gap-2 text-[13px] font-semibold tracking-[-0.015em]"
              >
                <Icon name={item.icon} size={16} className="text-[#ed956a]" />
                {item.label}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Metrics & Trust Bento Bar */}
      <section className="mx-auto max-w-[1280px] px-5 pb-14 pt-12 sm:px-8">
        <div className={`${surfaceCard} grid grid-cols-2 divide-y divide-[var(--line)] overflow-hidden md:grid-cols-4 md:divide-x md:divide-y-0`}>
          {metrics.map((item) => (
            <div key={item.label} className="p-5 sm:p-6">
              <div className="text-[30px] font-bold leading-none tracking-[-0.03em] tabular-nums text-[var(--accent)]">
                {item.value}
              </div>
              <div className="mt-2 text-[14px] font-bold tracking-[-0.02em] text-[var(--ink)]">
                {item.label}
              </div>
              <p className="mb-0 mt-1 text-[12px] leading-relaxed text-[var(--ink-faint)]">
                {item.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Bento Grid: Areas of Support */}
      <section id="features" className="mx-auto max-w-[1280px] scroll-mt-28 px-5 py-12 sm:px-8 lg:py-16">
        <div className="mx-auto max-w-[640px] text-center">
          <span className="small-kicker">SMALL DETAILS · DEEPER CONNECTION</span>
          <h2 className="mt-2.5 text-[clamp(30px,3.8vw,46px)] font-bold leading-[1.08] tracking-[-0.035em]">
            Everything familiar,{' '}
            <span className="text-[var(--accent)]">calmly organized.</span>
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-[var(--ink-soft)]">
            Designed with generous typography, calm colors, and zero clutter so memories feel approachable every day.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-12">
          <article id="people" className={`${surfaceCard} flex scroll-mt-28 flex-col justify-between p-6 md:col-span-7`}>
            <div>
              <div className="flex items-center justify-between">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-[var(--accent-pale)] text-[var(--accent)]">
                  <Icon name="people" size={21} />
                </span>
                <span className="text-[11px] font-bold tracking-[0.1em] text-[var(--ink-faint)]">
                  01 / PEOPLE
                </span>
              </div>
              <h3 className="mt-5 text-[22px] font-bold tracking-[-0.025em]">
                Faces, names, and shared history.
              </h3>
              <p className="mt-2 max-w-[460px] text-[14px] leading-relaxed text-[var(--ink-soft)]">
                Keep a photo, how you know each person, and meaningful details together so conversations start with comfort and confidence.
              </p>
            </div>
            <div className="mt-6 flex flex-wrap gap-2">
              {['Family & friends', 'Photos & notes', 'Related memories'].map((tag) => (
                <span
                  key={tag}
                  className="rounded-full border border-[var(--line)] bg-[var(--surface-muted)] px-3 py-1 text-[12px] font-medium text-[var(--ink-soft)]"
                >
                  {tag}
                </span>
              ))}
            </div>
          </article>

          <article id="memories" className={`${surfaceCard} flex scroll-mt-28 flex-col justify-between p-6 md:col-span-5`}>
            <div>
              <div className="flex items-center justify-between">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-[color:color-mix(in_srgb,var(--green)_15%,var(--surface))] text-[var(--green)]">
                  <Icon name="mic" size={21} />
                </span>
                <span className="text-[11px] font-bold tracking-[0.1em] text-[var(--ink-faint)]">
                  02 / CAPTURE
                </span>
              </div>
              <h3 className="mt-5 text-[22px] font-bold tracking-[-0.025em]">
                Speak or write in seconds.
              </h3>
              <p className="mt-2 text-[14px] leading-relaxed text-[var(--ink-soft)]">
                Record a quick voice memory, snap a photo, or note where you placed an everyday item—even offline.
              </p>
            </div>
            <div className="mt-6 rounded-xl border border-[var(--line)] bg-[var(--surface-muted)] px-3.5 py-2.5 text-[12px] font-medium text-[var(--ink-soft)]">
              On-device transcription &amp; instant playback
            </div>
          </article>

          <article className={`${surfaceCard} flex flex-col justify-between p-6 md:col-span-5`}>
            <div>
              <div className="flex items-center justify-between">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#efebf5] text-[#6d5c8c] dark:bg-[#393346] dark:text-[#c1b4e1]">
                  <Icon name="activities" size={20} />
                </span>
                <span className="text-[11px] font-bold tracking-[0.1em] text-[var(--ink-faint)]">
                  03 / CARE ACTIVITIES
                </span>
              </div>
              <h3 className="mt-5 text-[22px] font-bold tracking-[-0.025em]">
                Gentle puzzles &amp; quiet moments.
              </h3>
              <p className="mt-2 text-[14px] leading-relaxed text-[var(--ink-soft)]">
                Explore calm matching games, visual prompts, and seated breathing breaks with zero timers or scores.
              </p>
            </div>
            <div className="mt-6 flex items-center gap-2 text-[12px] font-semibold text-[var(--accent)]">
              <Icon name="heart" size={14} /> Built to feel welcoming, never clinical
            </div>
          </article>

          <article className={`${surfaceCard} flex flex-col justify-between p-6 md:col-span-7`}>
            <div>
              <div className="flex items-center justify-between">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-[var(--accent-pale)] text-[var(--accent)]">
                  <Icon name="layers" size={20} />
                </span>
                <span className="text-[11px] font-bold tracking-[0.1em] text-[var(--ink-faint)]">
                  04 / CAREGIVER TOOLS
                </span>
              </div>
              <h3 className="mt-5 text-[22px] font-bold tracking-[-0.025em]">
                Daily routines, care logs &amp; trusted help cards.
              </h3>
              <p className="mt-2 max-w-[480px] text-[14px] leading-relaxed text-[var(--ink-soft)]">
                Keep daily checklists, meal and medication notes, emergency contact cards, and shareable 7-day summaries ready when family steps in.
              </p>
            </div>
            <div className="mt-6 grid grid-cols-3 gap-2.5 max-sm:grid-cols-1">
              {[
                ['Daily log', 'Meals & notes'],
                ['Routines', 'Reminders & tasks'],
                ['Help card', 'One-tap dialer'],
              ].map(([title, sub]) => (
                <div
                  key={title}
                  className="rounded-xl border border-[var(--line)] bg-[var(--surface-muted)] px-3 py-2.5"
                >
                  <strong className="block text-[12px] font-semibold">{title}</strong>
                  <span className="text-[11px] text-[var(--ink-faint)]">{sub}</span>
                </div>
              ))}
            </div>
          </article>
        </div>
      </section>

      {/* 3-Step Onboarding Strip */}
      <section id="how-it-works" className="scroll-mt-24 border-y border-[var(--line)] bg-[var(--surface)] py-16 lg:py-20">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
          <div className="text-center">
            <span className="small-kicker">A SIMPLE PLACE TO BEGIN</span>
            <h2 className="mt-2.5 text-[clamp(28px,3.6vw,42px)] font-bold tracking-[-0.035em]">
              Built around your pace.
            </h2>
            <p className="mt-2 text-[15px] text-[var(--ink-soft)]">
              Start on your phone or right here on the web in less than a minute.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-3">
            {steps.map((step) => (
              <article
                key={step.num}
                className="rounded-2xl border border-[var(--line)] bg-[var(--page)] p-6 shadow-[inset_0_1px_0_var(--specular)]"
              >
                <div className="flex items-center justify-between">
                  <span className={`grid h-12 w-12 place-items-center rounded-2xl border border-[var(--line)] ${step.tone}`}>
                    <Icon name={step.icon} size={22} />
                  </span>
                  <span className="text-[13px] font-bold tabular-nums text-[var(--ink-faint)]">
                    {step.num}
                  </span>
                </div>
                <h3 className="mt-5 text-[18px] font-bold tracking-[-0.025em]">{step.title}</h3>
                <p className="mb-0 mt-2 text-[14px] leading-relaxed text-[var(--ink-soft)]">
                  {step.description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ + Privacy + Companion Research Disclosure */}
      <section id="privacy" className="mx-auto max-w-[1280px] scroll-mt-24 px-5 py-16 sm:px-8 lg:py-20">
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:gap-12">
          <div className="grid gap-6">
            <div>
              <span className="small-kicker">TRUST &amp; CLARITY</span>
              <h2 className="mt-2.5 text-[clamp(28px,3.6vw,42px)] font-bold leading-[1.1] tracking-[-0.035em]">
                Care begins with <span className="text-[var(--accent)]">privacy.</span>
              </h2>
              <p className="mt-3 text-[15px] leading-relaxed text-[var(--ink-soft)]">
                Your saved details belong to you. Keep everything on your phone, or sign in to sync familiar people and memories privately between mobile and web.
              </p>
            </div>

            <aside id="about" className={`${surfaceCard} scroll-mt-28 p-6`}>
              <span className="small-kicker">SEPARATE LOCAL PROTOTYPE</span>
              <h3 className="mt-2 text-[18px] font-bold tracking-[-0.025em]">
                About the Neo companion demo
              </h3>
              <p className="mb-0 mt-2 text-[13px] leading-relaxed text-[var(--ink-soft)]">
                Neo is an experimental browser extension that can display familiar-person cues during a video call by sending live tab audio/video to a local engine on that same computer. It is separate from your NeoMemory cloud account.
              </p>
              <p className="mb-0 mt-3 text-[12px] font-semibold text-[var(--accent)]">
                Research prototype only — not a medical device. Use only with everyone’s awareness and consent.
              </p>
            </aside>
          </div>

          <div className={`${surfaceCard} divide-y divide-[var(--line)] overflow-hidden`} aria-label="Frequently asked questions">
            {faqs.map((faq, index) => {
              const isOpen = openFaq === index;
              return (
                <div key={faq.q}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? -1 : index)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition hover:bg-[var(--surface-muted)]"
                  >
                    <span className="text-[15px] font-semibold tracking-[-0.02em] text-[var(--ink)]">
                      {faq.q}
                    </span>
                    <span
                      className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border border-[var(--line)] bg-[var(--surface-muted)] text-[var(--ink-soft)] transition-transform ${
                        isOpen ? 'rotate-180 text-[var(--accent)]' : ''
                      }`}
                    >
                      <Icon name="chevronDown" size={15} />
                    </span>
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-[14px] leading-relaxed text-[var(--ink-soft)]">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Framed Tactile CTA Card */}
      <section id="get-started" className="mx-auto max-w-[1280px] scroll-mt-24 px-5 pb-16 sm:px-8 lg:pb-20">
        <div className={`${surfaceCard} relative overflow-hidden px-6 py-12 text-center sm:px-12 sm:py-16`}>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 -top-24 mx-auto h-56 w-[520px] rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--primary-orange)_16%,transparent),transparent_70%)]"
          />
          <span className="small-kicker relative z-10">THERE&apos;S ROOM FOR ONE MORE STORY</span>
          <h2 className="relative z-10 mx-auto mt-3 max-w-[600px] text-[clamp(30px,4vw,48px)] font-bold leading-[1.08] tracking-[-0.035em]">
            Keep what matters <span className="text-[var(--accent)]">close to heart.</span>
          </h2>
          <p className="relative z-10 mx-auto mt-3 max-w-[440px] text-[15px] leading-relaxed text-[var(--ink-soft)]">
            Create a calm, private space for your familiar circle, memories, and daily care.
          </p>
          <div className="relative z-10 mt-7 flex flex-wrap items-center justify-center gap-3">
            {isAuthenticated ? (
              <button className={`${primaryAction} min-h-[48px] px-6`} onClick={openDashboard}>
                Open your space <Icon name="arrow" size={16} />
              </button>
            ) : (
              <>
                <button className={`${primaryAction} min-h-[48px] px-6`} onClick={() => openAuth('register')}>
                  Create your private space <Icon name="arrow" size={16} />
                </button>
                <button className={`${secondaryPillAction} min-h-[48px] px-5`} onClick={() => openAuth('login')}>
                  Sign in
                </button>
              </>
            )}
          </div>
        </div>
      </section>

      <SiteFooter
        onOpenAuth={onOpenAuth}
        isAuthenticated={isAuthenticated}
        onOpenDashboard={onOpenDashboard}
      />
    </main>
  );
}
