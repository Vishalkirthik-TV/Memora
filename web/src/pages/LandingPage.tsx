import { useState } from 'react';
import BrandLogo from '../components/BrandLogo';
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
  { href: '#features', label: 'What it helps with' },
  { href: '#how-it-works', label: 'How it works' },
  { href: '#about', label: 'About Neo' },
  { href: '#privacy', label: 'Privacy' },
];

const primaryAction = 'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[9px] bg-[var(--accent)] px-4 text-[11px] font-semibold text-white transition hover:-translate-y-0.5 hover:bg-[var(--accent-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]';
const secondaryAction = 'inline-flex items-center gap-2 text-[11px] text-[var(--ink-soft)] transition hover:text-[var(--accent)]';

export default function LandingPage({
  theme, onToggleTheme, onOpenAuth, isAuthenticated, onOpenDashboard,
}: LandingPageProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  function openAuth(mode: AuthMode) {
    setMenuOpen(false);
    onOpenAuth(mode);
  }

  function openDashboard() {
    setMenuOpen(false);
    onOpenDashboard();
  }

  return (
    <main id="top" className="landing-shell min-h-screen overflow-hidden bg-[var(--page)] text-[var(--ink)]">
      <header className="relative z-50 mx-auto flex h-[74px] max-w-[1330px] items-center gap-[30px] px-[5.2%] max-md:h-[64px] max-md:gap-2 max-md:px-5">
        <BrandLogo className="site-brand" />
        <button
          className="hidden h-[35px] w-[35px] place-items-center rounded-full border border-[var(--line)] bg-transparent text-[var(--ink-soft)] hover:border-[var(--accent)] hover:text-[var(--accent)] max-md:ml-0 max-md:grid max-md:order-3"
          aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <Icon name={menuOpen ? 'close' : 'menu'} size={20} />
        </button>
        <nav
          className={`${menuOpen ? 'grid' : 'hidden'} absolute left-3 right-3 top-[62px] z-50 gap-0 rounded-[14px] border border-[var(--line)] bg-[var(--surface)] p-[18px] shadow-[var(--shadow)] md:static md:ml-auto md:flex md:items-center md:gap-[clamp(20px,3vw,42px)] md:border-0 md:bg-transparent md:p-0 md:shadow-none`}
          aria-label="Main navigation"
        >
          {navigation.map((item) => (
            <a
              className="border-b border-[var(--line)] py-[13px] text-xs text-[var(--ink-soft)] transition hover:text-[var(--accent)] last:border-0 md:border-0 md:py-0"
              href={item.href}
              key={item.href}
              onClick={() => setMenuOpen(false)}
            >
              {item.label}
            </a>
          ))}
          <div className="mt-4 flex items-center justify-between gap-2 pt-1 md:hidden">
            {isAuthenticated ? (
              <button className={primaryAction} onClick={openDashboard}>Your space <Icon name="arrow" size={15} /></button>
            ) : (
              <>
                <button className="border-0 bg-transparent text-xs text-[var(--ink-soft)]" onClick={() => openAuth('login')}>Sign in</button>
                <button className={primaryAction} onClick={() => openAuth('register')}>Get started <Icon name="arrow" size={15} /></button>
              </>
            )}
          </div>
        </nav>
        <div className="flex items-center gap-4 max-md:ml-auto max-md:gap-2">
          <button
            className="grid h-[37px] w-[37px] place-items-center rounded-full border border-[var(--line)] bg-transparent text-[var(--ink-soft)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
            aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
            onClick={onToggleTheme}
          >
            <Icon name={theme === 'light' ? 'moon' : 'sun'} size={17} />
          </button>
          {isAuthenticated ? (
            <button className={`${primaryAction} min-h-[39px] px-[14px]`} onClick={openDashboard}>
              Your space <Icon name="arrow" size={15} />
            </button>
          ) : (
            <>
              <button className="border-0 bg-transparent px-1 py-2 text-xs text-[var(--ink-soft)] hover:text-[var(--accent)] max-md:hidden" onClick={() => openAuth('login')}>
                Sign in
              </button>
              <button className={`${primaryAction} min-h-[39px] px-[14px] max-md:hidden`} onClick={() => openAuth('register')}>
                Get started <Icon name="arrow" size={15} />
              </button>
            </>
          )}
        </div>
      </header>

      <section className="hero-backdrop relative mx-auto grid min-h-[625px] max-w-[1330px] grid-cols-[minmax(0,1fr)_minmax(390px,.92fr)] items-center gap-[clamp(45px,8vw,118px)] px-[7.3%] pb-[70px] pt-[47px] max-md:min-h-0 max-md:grid-cols-1 max-md:gap-1 max-md:px-[23px] max-md:pb-[42px] max-md:pt-16">
        <div className="relative z-10 pb-3 text-left max-md:text-center">
          <span className="inline-flex items-center gap-2 text-[10px] font-bold tracking-[.12em] text-[var(--accent)]">
            <span className="h-[7px] w-[7px] rounded-full bg-[var(--accent)]" /> A LITTLE HELP, HELD CLOSE
          </span>
          <h1 className="mb-[17px] mt-[22px] font-serif text-[clamp(55px,5.2vw,72px)] font-normal leading-[.99] tracking-[-.055em] max-md:mb-[14px] max-md:mt-[19px] max-md:text-[clamp(50px,13vw,69px)]">
            Keep the people<br />you love <em className="font-normal italic text-[var(--accent)]">close.</em>
          </h1>
          <p className="max-w-[485px] text-[15px] leading-[1.8] text-[var(--ink-soft)] max-md:mx-auto max-md:text-xs">
            A gentle memory companion for names, stories, and the small details that make familiar faces feel like home.
          </p>
          <div className="mt-[27px] flex flex-wrap items-center gap-[23px] max-md:mt-[21px] max-md:justify-center max-md:gap-[14px]">
            <button className={`${primaryAction} min-h-[47px] px-[18px] max-md:min-h-[43px] max-md:px-[13px]`} onClick={() => openAuth('register')}>
              Create your private space <Icon name="arrow" size={16} />
            </button>
            <a className={secondaryAction} href="#how-it-works">
              See how it works
              <span className="grid h-[25px] w-[25px] place-items-center rounded-full border border-[var(--line)] text-[var(--accent)]">
                <Icon name="arrow" size={13} />
              </span>
            </a>
          </div>
          <div className="mt-[35px] flex items-center gap-[9px] text-[10px] text-[var(--ink-faint)] max-md:mt-[22px] max-md:justify-center max-md:text-[8px]">
            <span className="grid h-[27px] w-[27px] place-items-center rounded-[9px] bg-[color:color-mix(in_srgb,var(--green)_14%,transparent)] text-[var(--green)]">
              <Icon name="shield" size={15} />
            </span>
            <span>Private by choice <i className="mx-[7px] inline-block h-[3px] w-[3px] rounded-full bg-[var(--ink-faint)]" /> No call recordings or video</span>
          </div>
        </div>

        <div className="relative isolate grid min-h-[485px] place-items-center max-md:mt-1 max-md:min-h-[385px]">
          <div className="hero-orbit hero-orbit-one" />
          <div className="hero-orbit hero-orbit-two" />
          <div className="floating-spark spark-a">✳</div>
          <div className="floating-spark spark-b">✦</div>
          <article className="relative z-10 w-[272px] rotate-[-2deg] rounded-[18px] border border-[color:color-mix(in_srgb,var(--line)_75%,transparent)] bg-[var(--surface)] px-[21px] pb-4 pt-[19px] text-center shadow-[0_24px_70px_rgb(75_52_35_/_13%)] max-md:w-[247px] max-md:px-[17px] max-md:pb-[14px] max-md:pt-4">
            <div className="flex items-center justify-between text-[var(--ink-faint)]">
              <span className="inline-flex items-center gap-1.5 text-[8px] font-bold tracking-[.12em]"><i className="h-1.5 w-1.5 rounded-full bg-[var(--green)]" /> SOMEONE FAMILIAR</span>
              <span className="text-[10px] tracking-[.1em]">•••</span>
            </div>
            <div className="person-portrait relative mx-auto mb-[10px] mt-5 grid h-[92px] w-[92px] place-items-center rounded-full border-[6px] border-[var(--accent-pale)] text-[#a35331] max-md:mb-2.5 max-md:mt-[15px] max-md:h-[78px] max-md:w-[78px]">
              <span className="font-serif text-[39px]">M</span>
              <i className="portrait-flower absolute -bottom-px -right-[5px] grid h-[27px] w-[27px] place-items-center rounded-full bg-[var(--surface)] text-[17px] not-italic text-[var(--accent)] shadow-[0_3px_12px_rgb(80_52_32_/_12%)]">✿</i>
            </div>
            <h2 className="mb-0.5 mt-1 font-serif text-[27px] font-normal">Maya</h2>
            <span className="text-[10px] text-[var(--ink-faint)]">Your daughter</span>
            <div className="my-[17px] h-px bg-[var(--line)]" />
            <div className="flex items-center gap-[10px] rounded-[10px] bg-[var(--surface-tint)] p-[10px] text-left">
              <span className="grid h-[31px] w-[31px] place-items-center rounded-[9px] bg-[color:color-mix(in_srgb,var(--green)_15%,var(--surface))] text-[var(--green)]">
                <Icon name="leaf" size={17} />
              </span>
              <span><strong className="mb-[3px] block text-[9px]">A little detail</strong><small className="block text-[9px] text-[var(--ink-soft)]">She loves tending to her garden.</small></span>
            </div>
            <div className="mt-3 inline-flex items-center gap-[5px] text-[8px] text-[var(--accent)]">
              <Icon name="heart" size={12} /> Keep this close
            </div>
          </article>
          <div className="orbit-note absolute right-[-2%] top-[10%] z-20 flex rotate-[2deg] items-center gap-[9px] rounded-[10px] bg-[var(--surface)] px-[13px] py-[10px] text-[9px] text-[var(--ink-soft)] shadow-[0_10px_35px_rgb(75_52_35_/_9%)] max-md:bottom-auto max-md:right-0 max-md:top-0">
            <span className="text-[var(--accent)]"><Icon name="spark" size={16} /></span> Familiar, when it matters.
          </div>
          <div className="garden-stem absolute bottom-[11px] left-[15%] -z-10 h-[129px] w-0.5 rounded-full bg-[color:color-mix(in_srgb,var(--green)_48%,transparent)]" />
          <div className="garden-stem stem-two absolute bottom-0 right-[14%] -z-10 h-[100px] w-0.5 rounded-full bg-[color:color-mix(in_srgb,var(--green)_48%,transparent)]" />
          <div className="garden-bloom bloom-one absolute bottom-[119px] left-[10%] text-[25px] text-[var(--accent)]">✿</div>
          <div className="garden-bloom bloom-two absolute bottom-[93px] right-[9%] text-[20px] text-[var(--green)]">✿</div>
        </div>
      </section>

      <section className="mx-auto flex min-h-[86px] max-w-[1090px] items-center justify-around gap-5 border-y border-[var(--line)] px-8 py-[15px] text-[var(--ink-soft)] max-md:grid max-md:min-h-0 max-md:w-[calc(100%-44px)] max-md:grid-cols-1 max-md:justify-start max-md:gap-[14px] max-md:px-6 max-md:py-5">
        <div className="flex items-center gap-[10px] text-[10px] max-md:text-[9px]"><Icon className="text-[var(--accent)]" name="heart" size={17} /> Made for meaningful moments</div>
        <i className="h-[21px] w-px bg-[var(--line)] max-md:hidden" />
        <div className="flex items-center gap-[10px] text-[10px] max-md:text-[9px]"><Icon className="text-[var(--accent)]" name="shield" size={17} /> Your memories stay yours</div>
        <i className="h-[21px] w-px bg-[var(--line)] max-md:hidden" />
        <div className="flex items-center gap-[10px] text-[10px] max-md:text-[9px]"><Icon className="text-[var(--accent)]" name="people" size={17} /> Created for families, together</div>
      </section>

      <section className="mx-auto max-w-[1210px] px-[5.5%] py-[119px] max-md:px-[22px] max-md:py-[76px]" id="features">
        <div className="mx-auto mb-11 max-w-[660px] text-center max-md:mb-[27px]">
          <span className="text-[10px] font-bold tracking-[.12em] text-[var(--ink-faint)]">SMALL DETAILS. DEEPER CONNECTION.</span>
          <h2 className="mb-[13px] mt-[14px] font-serif text-[clamp(39px,4vw,54px)] font-normal leading-[1.08] tracking-[-.04em] max-md:text-[39px]">
            A little more familiar,<br /><em className="font-normal text-[var(--accent)]">one moment at a time.</em>
          </h2>
          <p className="mx-auto max-w-[485px] text-xs leading-[1.8] text-[var(--ink-soft)] max-md:text-[10px]">
            Simple, thoughtful tools to hold on to the details that help the people you love feel close.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-4 max-md:grid-cols-1 max-md:gap-[10px]">
          <article className="relative min-h-[267px] overflow-hidden rounded-[13px] border border-[var(--line)] bg-[var(--surface)] p-6 max-md:min-h-[221px] max-md:p-[19px]" id="people">
            <span className="mb-5 grid h-[41px] w-[41px] place-items-center rounded-[13px] bg-[var(--accent-pale)] text-[var(--accent)] max-md:mb-[14px]"><Icon name="people" size={21} /></span>
            <span className="text-[8px] font-bold tracking-[.13em] text-[var(--ink-faint)]">01 / PEOPLE</span>
            <h3 className="mb-[7px] mt-[7px] font-serif text-[21px] font-normal">Faces have stories.</h3>
            <p className="max-w-[260px] text-[10px] leading-[1.75] text-[var(--ink-soft)]">Keep names, relationships, and the little things that make someone feel familiar.</p>
            <span className="feature-art-person absolute bottom-[17px] right-5 grid h-11 w-11 place-items-center rounded-full border border-[color:color-mix(in_srgb,var(--accent)_30%,transparent)] font-serif text-xl text-[color:color-mix(in_srgb,var(--accent)_40%,transparent)]" aria-hidden="true">M<i className="absolute -right-2 -top-2 text-[15px] not-italic text-[var(--accent)]">✿</i></span>
          </article>
          <article className="relative min-h-[267px] overflow-hidden rounded-[13px] border border-[var(--line)] bg-[var(--surface-tint)] p-6 max-md:min-h-[221px] max-md:p-[19px]" id="memories">
            <span className="mb-5 grid h-[41px] w-[41px] place-items-center rounded-[13px] bg-[color:color-mix(in_srgb,var(--green)_15%,var(--surface))] text-[var(--green)] max-md:mb-[14px]"><Icon name="memory" size={21} /></span>
            <span className="text-[8px] font-bold tracking-[.13em] text-[var(--ink-faint)]">02 / MEMORIES</span>
            <h3 className="mb-[7px] mt-[7px] font-serif text-[21px] font-normal">Stories stay with us.</h3>
            <p className="max-w-[260px] text-[10px] leading-[1.75] text-[var(--ink-soft)]">Save a favorite moment, a meaningful detail, or a helpful cue to revisit later.</p>
            <span className="absolute bottom-[17px] right-5 grid h-[54px] w-[54px] place-items-center rounded-[17px] bg-[color:color-mix(in_srgb,var(--accent)_8%,transparent)] text-[color:color-mix(in_srgb,var(--accent)_35%,transparent)]" aria-hidden="true"><Icon name="heart" size={24} /></span>
          </article>
          <article className="relative min-h-[267px] overflow-hidden rounded-[13px] border border-[var(--line)] bg-[var(--surface)] p-6 max-md:min-h-[221px] max-md:p-[19px]">
            <span className="mb-5 grid h-[41px] w-[41px] place-items-center rounded-[13px] bg-[#efebf5] text-[#8276a3] max-md:mb-[14px]"><Icon name="spark" size={21} /></span>
            <span className="text-[8px] font-bold tracking-[.13em] text-[var(--ink-faint)]">03 / GENTLE CUES</span>
            <h3 className="mb-[7px] mt-[7px] font-serif text-[21px] font-normal">Find your way back.</h3>
            <p className="max-w-[260px] text-[10px] leading-[1.75] text-[var(--ink-soft)]">Connect a familiar person to the memory that helps bring a moment into focus.</p>
            <span className="absolute bottom-[17px] right-5 flex items-center gap-2 text-[9px] text-[var(--green)]" aria-hidden="true">remember <Icon name="arrow" size={17} /></span>
          </article>
        </div>
      </section>

      <section className="border-y border-[var(--line)] bg-[var(--surface-tint)] px-[6%] py-[91px] max-md:px-[23px] max-md:py-[70px]" id="how-it-works">
        <div className="text-center">
          <span className="text-[10px] font-bold tracking-[.12em] text-[var(--ink-faint)]">A SIMPLE PLACE TO BEGIN</span>
          <h2 className="mb-2 mt-3 font-serif text-[clamp(34px,3.6vw,47px)] font-normal tracking-[-.035em] max-md:text-[34px]">Built around your people.</h2>
          <p className="text-[11px] text-[var(--ink-soft)] max-md:text-[10px]">No complicated setup. Just a few details, saved with care.</p>
        </div>
        <div className="mx-auto mt-[47px] grid max-w-[1050px] grid-cols-[1fr_90px_1fr_90px_1fr] items-center max-md:mt-[34px] max-md:grid-cols-1 max-md:gap-[25px]">
          <article className="relative text-center">
            <span className="absolute left-[calc(50%+33px)] top-[-4px] text-[8px] tracking-[.1em] text-[var(--ink-faint)]">01</span>
            <span className="mx-auto mb-4 grid h-[72px] w-[72px] place-items-center rounded-[24px_24px_24px_8px] bg-[var(--accent-pale)] text-[var(--accent)]"><Icon name="people" size={24} /></span>
            <h3 className="mb-[7px] font-serif text-lg font-normal">Add someone you love</h3>
            <p className="mx-auto max-w-[230px] text-[10px] leading-[1.7] text-[var(--ink-soft)]">Start with a name, a relationship, and what you would like to remember about them.</p>
          </article>
          <span className="step-connector text-center text-[13px] tracking-[.12em] text-[color:color-mix(in_srgb,var(--accent)_50%,transparent)] max-md:hidden" aria-hidden="true">· · · · · · · · · · · · · ·</span>
          <article className="relative text-center">
            <span className="absolute left-[calc(50%+33px)] top-[-4px] text-[8px] tracking-[.1em] text-[var(--ink-faint)]">02</span>
            <span className="mx-auto mb-4 grid h-[72px] w-[72px] place-items-center rounded-[24px_24px_24px_8px] bg-[color:color-mix(in_srgb,var(--green)_14%,var(--surface))] text-[var(--green)]"><Icon name="heart" size={24} /></span>
            <h3 className="mb-[7px] font-serif text-lg font-normal">Keep a meaningful detail</h3>
            <p className="mx-auto max-w-[230px] text-[10px] leading-[1.7] text-[var(--ink-soft)]">Save a favorite story or a small cue in words that feel natural to you.</p>
          </article>
          <span className="step-connector text-center text-[13px] tracking-[.12em] text-[color:color-mix(in_srgb,var(--accent)_50%,transparent)] max-md:hidden" aria-hidden="true">· · · · · · · · · · · · · ·</span>
          <article className="relative text-center">
            <span className="absolute left-[calc(50%+33px)] top-[-4px] text-[8px] tracking-[.1em] text-[var(--ink-faint)]">03</span>
            <span className="mx-auto mb-4 grid h-[72px] w-[72px] place-items-center rounded-[24px_24px_24px_8px] bg-[#efebf5] text-[#8276a3]"><Icon name="spark" size={24} /></span>
            <h3 className="mb-[7px] font-serif text-lg font-normal">Come back when you need</h3>
            <p className="mx-auto max-w-[230px] text-[10px] leading-[1.7] text-[var(--ink-soft)]">Your private space keeps the details together, ready for another day.</p>
          </article>
        </div>
      </section>

      <section className="border-y border-[var(--line)] bg-[var(--surface)] px-[7%] py-[88px] max-md:px-[23px] max-md:py-[66px]" id="about">
        <div className="mx-auto grid max-w-[1120px] grid-cols-[minmax(0,1.1fr)_minmax(280px,.9fr)] items-center gap-[9%] max-md:grid-cols-1 max-md:gap-7">
          <div>
            <span className="text-[11px] font-bold tracking-[.12em] text-[var(--ink-faint)]">A SEPARATE, LOCAL PROTOTYPE</span>
            <h2 className="mb-4 mt-3 font-serif text-[clamp(36px,4vw,50px)] font-normal leading-[1.08] tracking-[-.04em]">
              Meet the <em className="font-normal text-[var(--accent)]">Neo companion.</em>
            </h2>
            <p className="max-w-[620px] text-[15px] leading-[1.8] text-[var(--ink-soft)]">
              Neo is an experimental browser extension that can show familiar-person cues and caregiver-approved reminders during a video call. It is a separate local demo, not a feature of this NeoMemory cloud account.
            </p>
          </div>
          <aside className="rounded-[15px] border border-[var(--line)] bg-[var(--surface-tint)] p-6 max-md:p-5">
            <h3 className="mb-3 font-serif text-[21px] font-normal">How the demo works</h3>
            <p className="text-[14px] leading-[1.75] text-[var(--ink-soft)]">
              When someone chooses to start it, the prototype sends live call audio and video from the selected browser tab to a local engine running on that same computer. It is not sent to the NeoMemory cloud account.
            </p>
            <p className="mb-0 mt-3 text-[13px] font-semibold leading-[1.65] text-[var(--accent)]">
              This is a research demo, not a medical device. Only use it when everyone on the call has been informed and agrees.
            </p>
          </aside>
        </div>
      </section>

      <section className="mx-auto grid max-w-[1110px] grid-cols-2 items-center gap-[10%] px-[7%] py-[105px] max-md:grid-cols-1 max-md:gap-5 max-md:px-[27px] max-md:py-[70px]" id="privacy">
        <div className="relative grid min-h-[280px] place-items-center max-md:order-2 max-md:min-h-[210px]">
          <div className="privacy-ring privacy-ring-one" />
          <div className="privacy-ring privacy-ring-two" />
          <span className="privacy-heart relative z-10 grid h-[95px] w-[95px] rotate-[-8deg] place-items-center rounded-[32px_32px_32px_10px] bg-[color:color-mix(in_srgb,var(--green)_15%,var(--surface))] text-[var(--green)] shadow-[0_16px_40px_rgb(62_91_71_/_10%)]"><Icon name="shield" size={33} /></span>
          <span className="privacy-leaf privacy-leaf-one absolute right-[24%] top-[39px] h-[18px] w-9 rotate-[24deg] rounded-[100%_0_100%_0] bg-[color:color-mix(in_srgb,var(--green)_33%,transparent)]" />
          <span className="privacy-leaf privacy-leaf-two absolute bottom-[47px] left-[18%] h-[18px] w-9 rotate-[188deg] rounded-[100%_0_100%_0] bg-[color:color-mix(in_srgb,var(--green)_33%,transparent)]" />
        </div>
        <div className="text-center md:text-left">
          <span className="text-[10px] font-bold tracking-[.12em] text-[var(--ink-faint)]">YOUR STORIES, YOUR CHOICE</span>
          <h2 className="mb-3 mt-3 font-serif text-[clamp(40px,4vw,52px)] font-normal leading-[1.08] tracking-[-.04em] max-md:text-[42px]">Care begins<br />with <em className="font-normal text-[var(--accent)]">trust.</em></h2>
          <p className="mx-auto max-w-[450px] text-[11px] leading-[1.8] text-[var(--ink-soft)] md:mx-0 max-md:text-[10px]">
            Your saved details belong to your account. Choose what to add, change, or remove at any time. NeoMemory is here to support connection—not collect conversations.
          </p>
          <ul className="mt-5 grid justify-items-center gap-[11px] p-0 md:justify-items-start">
            <li className="flex items-center gap-[9px] text-[10px] text-[var(--ink-soft)]"><Icon className="text-[var(--green)]" name="shield" size={16} /> Private account access</li>
            <li className="flex items-center gap-[9px] text-[10px] text-[var(--ink-soft)]"><Icon className="text-[var(--green)]" name="heart" size={16} /> No call recordings or video</li>
          </ul>
        </div>
      </section>

      <section className="relative overflow-hidden border-t border-[var(--line)] bg-[var(--surface-tint)] px-5 py-[77px] text-center max-md:px-[22px] max-md:py-16" id="get-started">
        <span className="absolute right-[15%] top-[34px] text-[40px] text-[color:color-mix(in_srgb,var(--accent)_26%,transparent)] max-md:right-[5%] max-md:top-[18px] max-md:text-[29px]" aria-hidden="true">✿</span>
        <span className="text-[10px] font-bold tracking-[.12em] text-[var(--ink-faint)]">THERE'S ROOM FOR ONE MORE STORY</span>
        <h2 className="mb-[10px] mt-[13px] font-serif text-[clamp(41px,4.5vw,58px)] font-normal leading-[1.08] tracking-[-.04em] max-md:text-[43px]">
          Keep what matters<br /><em className="font-normal text-[var(--accent)]">close to heart.</em>
        </h2>
        <p className="mx-auto mb-[22px] max-w-[390px] text-[11px] leading-[1.7] text-[var(--ink-soft)] max-md:text-[10px]">Make a calm, private place for the people and memories that matter most.</p>
        <button className={primaryAction} onClick={() => openAuth('register')}>
          Create your private space <Icon name="arrow" size={16} />
        </button>
      </section>

      <SiteFooter
        onOpenAuth={openAuth}
        isAuthenticated={isAuthenticated}
        onOpenDashboard={openDashboard}
      />
    </main>
  );
}
