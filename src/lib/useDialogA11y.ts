import { useEffect, useRef, type RefObject } from 'react';

interface DialogA11yOptions {
  onClose: () => void;
  /** Element to focus when the dialog opens (defaults to the first focusable child). */
  initialFocusRef?: RefObject<HTMLElement | null>;
}

/**
 * Shared behavior for every overlay: locks background scroll, moves focus in,
 * traps Tab, closes on Escape and restores focus on unmount.
 *
 * A module-level stack makes it safe to nest dialogs: only the top-most one
 * reacts to Escape, and the scroll lock is only released when the last one
 * closes.
 */
const openDialogIds: symbol[] = [];
let scrollLockCount = 0;
let savedBodyOverflow = '';
let savedBodyPaddingRight = '';

function lockBodyScroll() {
  if (scrollLockCount === 0) {
    const body = document.body;
    savedBodyOverflow = body.style.overflow;
    savedBodyPaddingRight = body.style.paddingRight;
    // Compensate the removed scrollbar to avoid a layout jump.
    const scrollbar = window.innerWidth - document.documentElement.clientWidth;
    body.style.overflow = 'hidden';
    if (scrollbar > 0) body.style.paddingRight = `${scrollbar}px`;
  }
  scrollLockCount += 1;
}

function unlockBodyScroll() {
  scrollLockCount = Math.max(0, scrollLockCount - 1);
  if (scrollLockCount === 0) {
    document.body.style.overflow = savedBodyOverflow;
    document.body.style.paddingRight = savedBodyPaddingRight;
  }
}

export function useDialogA11y<T extends HTMLElement = HTMLDivElement>(
  isOpen: boolean,
  { onClose, initialFocusRef }: DialogA11yOptions
) {
  const dialogRef = useRef<T>(null);
  // Keep the latest callback without re-running the effect on every render.
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const dialog = dialogRef.current;
    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const dialogId = Symbol('dialog');
    openDialogIds.push(dialogId);
    lockBodyScroll();

    // Backdrop click closes the dialog. Attached imperatively so the overlay
    // stays a purely presentational element (Escape/focus are handled above).
    const backdrop = dialog?.parentElement;
    const onBackdropPointerDown = (event: PointerEvent) => {
      if (event.target === backdrop) onCloseRef.current();
    };
    backdrop?.addEventListener('pointerdown', onBackdropPointerDown);

    const focusableElements = () =>
      Array.from(
        (dialog ?? document).querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((element) => element.getClientRects().length > 0);

    const focusTimer = window.setTimeout(() => {
      const target =
        initialFocusRef?.current ?? focusableElements()[0] ?? dialog;
      target?.focus();
    }, 0);

    const onKeyDown = (event: KeyboardEvent) => {
      const isTopMost = openDialogIds[openDialogIds.length - 1] === dialogId;
      if (!isTopMost) return;

      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab') return;

      const nodes = focusableElements();
      if (nodes.length === 0) {
        event.preventDefault();
        dialog?.focus();
        return;
      }
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (!first || !last) return;
      const active = document.activeElement;
      if (!dialog?.contains(active)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', onKeyDown);
      backdrop?.removeEventListener('pointerdown', onBackdropPointerDown);
      const index = openDialogIds.indexOf(dialogId);
      if (index >= 0) openDialogIds.splice(index, 1);
      unlockBodyScroll();
      previouslyFocused?.focus();
    };
    // onClose is read through a ref; the dialog only re-initializes on open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialFocusRef]);

  return dialogRef;
}
