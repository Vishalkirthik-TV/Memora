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
      className="inline-flex items-center gap-1.5 text-[13px] font-medium leading-[1.5] text-[var(--ink-soft)] transition-colors hover:text-[var(--accent)]"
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
    <footer className="relative w-full overflow-hidden border-t border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]">
      {/* Subtle Ambient Orange Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-0 h-[320px] w-[560px] -translate-x-1/2 -translate-y-1/4 rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--primary-orange)_16%,transparent),transparent_68%)] blur-2xl"
      />

      <div className="relative z-10 mx-auto max-w-[1320px] px-5 pt-14 sm:px-8 sm:pt-16">
        {/* Top Row: Brand Story on Left + 3 Uppercase Link Columns on Right */}
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1.15fr_1.85fr] lg:gap-16">
          <div className="flex flex-col items-start">
            <BrandLogo className="footer-brand" />
            <p className="mb-0 mt-4 max-w-[300px] text-[13px] leading-[1.7] text-[var(--ink-soft)]">
              Made for the people, stories, and small details that make a life feel familiar and close.
            </p>
            <div className="mt-5 border-l-2 border-[var(--accent)] pl-3">
              <a
                className="inline-flex items-center gap-1.5 text-[13px] font-semibold tracking-[-0.015em] text-[var(--accent)] transition hover:opacity-80"
                href={isAuthenticated ? '#dashboard' : '#get-started'}
                onClick={(event) => {
                  event.preventDefault();
                  if (isAuthenticated) onOpenDashboard();
                  else onOpenAuth('register');
                }}
              >
                {isAuthenticated ? 'Open your space' : 'Keep what matters close'}
                <Icon name="arrow" size={14} />
              </a>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            <div className="flex flex-col items-start gap-2.5">
              <h2 className="mb-1 text-[11px] font-bold uppercase tracking-[0.11em] text-[var(--ink)]">
                Explore
              </h2>
              <FooterLink href="#features">Care areas</FooterLink>
              <FooterLink href="#how-it-works">How it works</FooterLink>
              <FooterLink href="#about">About Neo</FooterLink>
              <FooterLink href="#privacy">Privacy &amp; FAQ</FooterLink>
            </div>

            <div className="flex flex-col items-start gap-2.5">
              <h2 className="mb-1 text-[11px] font-bold uppercase tracking-[0.11em] text-[var(--ink)]">
                For Families
              </h2>
              <FooterLink href="#people">People who matter</FooterLink>
              <FooterLink href="#memories">Memory keeping</FooterLink>
              {isAuthenticated ? (
                <FooterLink href="#dashboard" onClick={onOpenDashboard}>
                  Open your space <Icon name="arrow" size={13} />
                </FooterLink>
              ) : (
                <>
                  <FooterLink href="#dashboard" onClick={() => onOpenAuth('login')}>
                    Caregiver sign in
                  </FooterLink>
                  <FooterLink href="#get-started" onClick={() => onOpenAuth('register')}>
                    Create account
                  </FooterLink>
                </>
              )}
            </div>

            <div className="flex flex-col items-start gap-2.5">
              <h2 className="mb-1 text-[11px] font-bold uppercase tracking-[0.11em] text-[var(--ink)]">
                NeoMemory
              </h2>
              <FooterLink href="#how-it-works">Designed with care</FooterLink>
              <FooterLink href="#privacy">Your data, your choice</FooterLink>
              <FooterLink href="#top">
                Back to top <Icon name="arrow" size={13} />
              </FooterLink>
            </div>
          </div>
        </div>

        {/* Middle Divider & Legal Strip */}
        <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--line)] py-6 text-[12px] text-[var(--ink-faint)]">
          <span>© {new Date().getFullYear()} NeoMemory. Made with care.</span>
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--green)]" />
              On-device first
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
              No call recordings
            </span>
          </div>
        </div>
      </div>

      {/* Giant Faded Edge-to-Edge NeoMemory Brand Mark */}
      <div
        aria-hidden="true"
        className="footer-watermark-mask pointer-events-none mx-auto max-w-[1380px] select-none overflow-hidden px-3 pt-2 sm:px-6 sm:pt-4"
      >
        <img
          src="/neomemory-logo.png"
          alt=""
          className="brand-image-light block w-full translate-y-[10%] opacity-[0.13]"
        />
        <img
          src="/neomemory-logo-dark.png"
          alt=""
          className="brand-image-dark block w-full translate-y-[10%] opacity-[0.16]"
        />
      </div>
    </footer>
  );
}
