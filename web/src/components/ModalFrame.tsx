import type { ReactNode } from 'react';
import Icon from './Icon';

interface ModalFrameProps {
  title: string;
  children: ReactNode;
  onClose: () => void;
}

export default function ModalFrame({ title, children, onClose }: ModalFrameProps) {
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-heading">
        <div className="modal-heading">
          <div>
            <span className="small-kicker">NEOMEMORY</span>
            <h2 id="modal-heading">{title}</h2>
          </div>
          <button className="icon-button" aria-label="Close dialog" onClick={onClose}>
            <Icon name="close" />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}
