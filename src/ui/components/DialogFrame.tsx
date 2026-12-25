import type { ComponentChildren } from 'preact';
import { useRef } from 'preact/hooks';

/** Pointer clicks this soon after a dialog opens belong to the tap (or double tap) that opened it. */
const OPENING_TAP_GUARD_MS = 300;

interface DialogFrameProps {
  title: string;
  subtitle?: string;
  wide?: boolean;
  /** Extra class of the backdrop, to style one kind of dialog. */
  className?: string;
  /** Shows the red X in the top right corner. Omit only when the player must pick an option. */
  onClose?: () => void;
  closeOnBackdrop?: boolean;
  children?: ComponentChildren;
}

/**
 * Shared frame of every dialog. Design rule: dialogs are dismissed with the red X, never with a
 * Cancel/Close button, and the title bar with the X stays visible on every screen size.
 */
export function DialogFrame({
  title,
  subtitle,
  wide = false,
  className,
  onClose,
  closeOnBackdrop = true,
  children,
}: DialogFrameProps) {
  const openedAt = useRef(performance.now());
  const pressStartedHere = useRef(false);

  return (
    <div
      class={`dialog-backdrop${className ? ` ${className}` : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onPointerDownCapture={() => {
        pressStartedHere.current = true;
      }}
      onClickCapture={(e) => {
        const isPointerClick = e.detail !== 0;
        const isOpeningTap =
          !pressStartedHere.current ||
          performance.now() - openedAt.current < OPENING_TAP_GUARD_MS;
        if (isPointerClick && isOpeningTap) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
      onClick={(e) => {
        if (closeOnBackdrop && e.target === e.currentTarget) {
          onClose?.();
        }
      }}
    >
      <div class={`gothic-panel dialog-card${wide ? ' dialog-card-wide' : ''}`}>
        <header class="dialog-header">
          <h2 class="dialog-title">{title}</h2>
          {subtitle !== undefined && <p class="dialog-subtitle">{subtitle}</p>}
          {onClose && (
            <button type="button" class="dialog-close-btn" aria-label="Close" onClick={onClose}>
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path d="M3 3 L13 13 M13 3 L3 13" />
              </svg>
            </button>
          )}
        </header>
        <div class="dialog-body">{children}</div>
      </div>
    </div>
  );
}
