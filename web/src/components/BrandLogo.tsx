interface BrandLogoProps {
  className?: string;
}

export default function BrandLogo({ className = '' }: BrandLogoProps) {
  return (
    <a className={`brand-lockup ${className}`} href="/" aria-label="NeoMemory home">
      <img className="brand-image" src="/neomemory-logo.png" alt="NeoMemory" />
    </a>
  );
}
