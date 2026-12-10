import type { ReactNode } from 'react';
import BrandLogo from '../components/BrandLogo';
import Icon from '../components/Icon';

type AuthMode = 'login' | 'register';

interface SiteFooterProps {
  onOpenAuth: (mode: AuthMode) => void;
}

interface FooterLinkProps {
  href: string;
  children: ReactNode;
  onClick?: () => void;
}

function FooterLink({ href, children, onClick }: FooterLinkProps) {
  return (
    <a
      href={href}
      className="inline-flex items-center gap-1 text-[9px] leading-snug text-[var(--ink-soft)] transition-colors hover:text-[var(--accent)]"
      onClick={(event) => {
        if (!onClick) return;
        event.preventDefault();
        onClick();
      }}
    >
      {children}
    </a>
  );
}

export default function SiteFooter({ onOpenAuth }: SiteFooterProps) {
  return (
    <footer className="bg-[var(--landing-blush)] px-[3.3%] pt-[55px] max-md:px-3 max-md:pt-[29px]">
      <div className="relative mx-auto min-h-[356px] max-w-[1350px] overflow-hidden border border-[color:color-mix(in_srgb,var(--accent)_10%,transparent)] bg-[var(--landing-cream)] px-[5.4%] pb-[91px] pt-[47px] shadow-[0_18px_54px_rgb(99_57_34_/_10%)] max-md:min-h-[360px] max-md:px-[21px] max-md:pb-[77px] max-md:pt-[30px]">
        <div className="relative z-10 grid grid-cols-[.88fr_1.03fr_1fr_1.15fr] gap-x-[clamp(18px,4.8vw,72px)] max-md:grid-cols-2 max-md:gap-x-[17px] max-md:gap-y-7">
          <div className="flex flex-col items-start gap-[9px] max-md:gap-2">
            <h2 className="mb-[3px] font-serif text-[13px] font-normal text-[var(--ink)] max-md:text-xs">Explore</h2>
            <FooterLink href="#features">Features</FooterLink>
            <FooterLink href="#how-it-works">How it works</FooterLink>
            <FooterLink href="#privacy">Our privacy promise</FooterLink>
            <FooterLink href="#top">Back to top <Icon name="arrow" size={12} /></FooterLink>
          </div>
          <div className="flex flex-col items-start gap-[9px] max-md:gap-2">
            <h2 className="mb-[3px] font-serif text-[13px] font-normal text-[var(--ink)] max-md:text-xs">For families</h2>
            <FooterLink href="#people">People who matter</FooterLink>
            <FooterLink href="#memories">Memory keeping</FooterLink>
            <FooterLink href="#dashboard" onClick={() => onOpenAuth('login')}>Caregiver sign in <Icon name="arrow" size={12} /></FooterLink>
            <FooterLink href="#get-started" onClick={() => onOpenAuth('register')}>Create an account <Icon name="arrow" size={12} /></FooterLink>
          </div>
          <div className="flex flex-col items-start gap-[9px] max-md:gap-2">
            <h2 className="mb-[3px] font-serif text-[13px] font-normal text-[var(--ink)] max-md:text-xs">NeoMemory</h2>
            <FooterLink href="#about">Our approach</FooterLink>
            <FooterLink href="#how-it-works">Designed with care</FooterLink>
            <FooterLink href="#privacy">Your data, your choice</FooterLink>
            <FooterLink href="#get-started" onClick={() => onOpenAuth('register')}>Get started <Icon name="arrow" size={12} /></FooterLink>
          </div>
          <div className="flex flex-col items-start gap-[9px] max-md:gap-2">
            <h2 className="mb-[3px] font-serif text-[13px] font-normal text-[var(--ink)] max-md:text-xs">A gentler way to remember</h2>
            <p className="mb-[3px] max-w-[210px] text-[9px] leading-[1.7] text-[var(--ink-soft)] max-md:text-[8px]">
              Made for the people, stories, and little details that make a life feel like yours.
            </p>
            <a
              className="inline-flex items-center gap-1 text-[9px] font-semibold text-[var(--accent)]"
              href="#get-started"
              onClick={(event) => { event.preventDefault(); onOpenAuth('register'); }}
            >
              Keep what matters close <Icon name="arrow" size={14} />
            </a>
          </div>
        </div>
        <div className="relative z-10 mt-[47px] flex items-center justify-between gap-[15px] max-md:mt-[29px] max-md:items-end">
          <BrandLogo className="footer-brand" />
          <span className="max-w-[135px] text-right text-[8px] text-[color:color-mix(in_srgb,var(--ink-faint)_78%,transparent)] max-md:text-[7px]">
            © {new Date().getFullYear()} NeoMemory. Made with care.
          </span>
        </div>
        <span
          className="pointer-events-none absolute bottom-[-.14em] left-[4.1%] z-0 select-none whitespace-nowrap font-serif text-[clamp(78px,13.2vw,178px)] leading-[.82] tracking-[-.065em] text-[color:color-mix(in_srgb,var(--accent)_19%,transparent)] max-md:bottom-[-.08em] max-md:left-[4%] max-md:text-[18vw] max-md:tracking-[-.07em]"
          aria-hidden="true"
        >
          NeoMemory
        </span>
      </div>
    </footer>
  );
}
