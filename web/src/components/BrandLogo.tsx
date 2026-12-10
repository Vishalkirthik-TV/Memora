interface BrandLogoProps {
  className?: string;
  onClick?: () => void;
}

export default function BrandLogo({ className = '', onClick }: BrandLogoProps) {
  return (
    <a
      className={`brand-lockup ${className}`}
      href="/"
      aria-label="NeoMemory home"
      onClick={(event) => {
        if (!onClick) return;
        event.preventDefault();
        onClick();
      }}
    >
      <img className="brand-image brand-image-light" src="/neomemory-logo.png" alt="NeoMemory" />
      <img className="brand-image brand-image-dark" src="/neomemory-logo-dark.png" alt="" aria-hidden="true" />
    </a>
  );
}
