'use client';

import { useRef } from 'react';
import { Menu, X } from 'lucide-react';
import { useDialogMotion } from './dialog-motion';

export function MobileNav({
  label,
  closeLabel,
  children,
}: {
  label: string;
  closeLabel: string;
  children: React.ReactNode;
}) {
  const menuRef = useRef<HTMLDialogElement>(null);
  const menu = useDialogMotion(menuRef);
  return (
    <div className="mobile-menu">
      <button
        className="icon-button"
        type="button"
        aria-label={label}
        onClick={() => menu.open()}
      >
        <Menu size={21} />
      </button>
      <dialog
        ref={menuRef}
        className="mobile-nav-dialog"
        aria-label={label}
        onCancel={(event) => {
          event.preventDefault();
          menu.close();
        }}
        onClick={(event) => {
          if (event.target instanceof Element && event.target.closest('a'))
            menu.close(true);
        }}
      >
        <div className="mobile-nav-top">
          <span>{label}</span>
          <button
            className="icon-button"
            type="button"
            aria-label={closeLabel}
            onClick={() => menu.close()}
          >
            <X size={22} />
          </button>
        </div>
        <nav aria-label={label}>{children}</nav>
      </dialog>
    </div>
  );
}
