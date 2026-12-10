import { useEffect, useState } from 'react';
import Icon from './Icon';

interface ImagePreviewProps {
  src: string;
  alt: string;
  className: string;
}

export default function ImagePreview({ src, alt, className }: ImagePreviewProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        className={`image-preview ${className}`}
        aria-label={`View image: ${alt}`}
        onClick={() => setOpen(true)}
      >
        <img className="image-preview-image" src={src} alt={alt} loading="lazy" />
        <span className="image-preview-hint"><Icon name="eye" size={15} /> View image</span>
      </button>
      {open && (
        <div
          className="image-viewer-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          <section className="image-viewer-dialog" role="dialog" aria-modal="true" aria-label={alt}>
            <button
              type="button"
              className="image-viewer-close"
              aria-label="Close image"
              autoFocus
              onClick={() => setOpen(false)}
            >
              <Icon name="close" size={21} />
            </button>
            <img className="image-viewer-image" src={src} alt={alt} />
            <p className="image-viewer-caption">{alt}</p>
          </section>
        </div>
      )}
    </>
  );
}
