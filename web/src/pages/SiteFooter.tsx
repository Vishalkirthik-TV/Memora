import type { ReactNode } from 'react';
import BrandLogo from '../components/BrandLogo';
import Icon from '../components/Icon';

type AuthMode = 'login' | 'register';

interface SiteFooterProps {
  onOpenAuth: (mode: AuthMode) => void;
  isAuthenticated: boolean;
  onOpenDashboard: () => void;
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
      className="inline-flex items-center gap-1 text-[13px] leading-[1.5] text-[var(--ink-soft)] transition-colors hover:text-[var(--accent)]"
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

export default function SiteFooter({ onOpenAuth, isAuthenticated, onOpenDashboard }: SiteFooterProps) {
  return (
    <footer className="w-full bg-[var(--landing-blush)]">
      <div className="relative w-full overflow-hidden border-t border-[color:color-mix(in_srgb,var(--accent)_12%,transparent)] bg-[var(--landing-cream)] px-[clamp(24px,7vw,100px)] pb-[52px] pt-[55px] max-md:px-[22px] max-md:pb-[34px] max-md:pt-[34px]">
        <div className="relative z-10 mx-auto grid max-w-[1440px] grid-cols-[.88fr_1.03fr_1fr_1.15fr] gap-x-[clamp(18px,4.8vw,72px)] max-md:grid-cols-2 max-md:gap-x-[17px] max-md:gap-y-7">
          <div className="flex flex-col items-start gap-[9px] max-md:gap-2">
            <h2 className="mb-[3px] font-serif text-base font-normal text-[var(--ink)]">Explore</h2>
            <FooterLink href="#features">Features</FooterLink>
            <FooterLink href="#how-it-works">How it works</FooterLink>
            <FooterLink href="#about">About the Neo companion</FooterLink>
            <FooterLink href="#privacy">Our privacy promise</FooterLink>
            <FooterLink href="#top">Back to top <Icon name="arrow" size={14} /></FooterLink>
          </div>
          <div className="flex flex-col items-start gap-[9px] max-md:gap-2">
            <h2 className="mb-[3px] font-serif text-base font-normal text-[var(--ink)]">For families</h2>
            <FooterLink href="#people">People who matter</FooterLink>
            <FooterLink href="#memories">Memory keeping</FooterLink>
            {isAuthenticated ? (
              <FooterLink href="#dashboard" onClick={onOpenDashboard}>Open your space <Icon name="arrow" size={14} /></FooterLink>
            ) : (
              <>
                <FooterLink href="#dashboard" onClick={() => onOpenAuth('login')}>Caregiver sign in <Icon name="arrow" size={14} /></FooterLink>
                <FooterLink href="#get-started" onClick={() => onOpenAuth('register')}>Create an account <Icon name="arrow" size={14} /></FooterLink>
              </>
            )}
          </div>
          <div className="flex flex-col items-start gap-[9px] max-md:gap-2">
            <h2 className="mb-[3px] font-serif text-base font-normal text-[var(--ink)]">NeoMemory</h2>
            <FooterLink href="#about">About Neo</FooterLink>
            <FooterLink href="#how-it-works">Designed with care</FooterLink>
            <FooterLink href="#privacy">Your data, your choice</FooterLink>
            {!isAuthenticated && <FooterLink href="#get-started" onClick={() => onOpenAuth('register')}>Get started <Icon name="arrow" size={14} /></FooterLink>}
          </div>
          <div className="flex flex-col items-start gap-[9px] max-md:gap-2">
            <h2 className="mb-[3px] font-serif text-base font-normal text-[var(--ink)]">A gentler way to remember</h2>
            <p className="mb-[3px] max-w-[260px] text-sm leading-[1.7] text-[var(--ink-soft)]">
              Made for the people, stories, and little details that make a life feel like yours.
            </p>
            <a
              className="inline-flex items-center gap-1 text-[13px] font-semibold text-[var(--accent)]"
              href={isAuthenticated ? '#dashboard' : '#get-started'}
              onClick={(event) => {
                event.preventDefault();
                if (isAuthenticated) onOpenDashboard();
                else onOpenAuth('register');
              }}
            >
              {isAuthenticated ? 'Open your space' : 'Keep what matters close'} <Icon name="arrow" size={15} />
            </a>
          </div>
        </div>
        <div className="relative z-10 mx-auto mt-[38px] flex max-w-[1440px] items-center justify-between gap-[15px] border-t border-[color:color-mix(in_srgb,var(--accent)_12%,transparent)] pt-[20px] max-md:mt-[28px] max-md:items-end">
          <BrandLogo className="footer-brand" />
          <span className="max-w-[250px] text-right text-[11px] text-[color:color-mix(in_srgb,var(--ink-faint)_88%,transparent)]">
            © {new Date().getFullYear()} NeoMemory. Made with care.
          </span>
        </div>
      </div>
    </footer>
  );
}
