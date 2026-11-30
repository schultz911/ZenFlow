import { useCallback, useEffect, useLayoutEffect, useState, type RefObject } from 'react';

export interface PopoverPosition {
  top: number;
  left: number;
  maxHeight?: number;
}

interface UseAnchoredPopoverOptions {
  isOpen: boolean;
  triggerRef: RefObject<HTMLElement | null>;
  popoverRef: RefObject<HTMLElement | null>;
  onClose: () => void;
  align?: 'left' | 'right';
  gap?: number;
  margin?: number;
  fallbackWidth?: number;
  fallbackHeight?: number;
  fitHeight?: boolean;
  dismissOnOutOfView?: boolean;
  restoreFocusOnEscape?: boolean;
}

/**
 * Computes fixed viewport coordinates from the mounted popover's real dimensions,
 * keeping portals anchored to their trigger without pre-mount height fallbacks.
 */
export function useAnchoredPopover({
  isOpen,
  triggerRef,
  popoverRef,
  onClose,
  align = 'right',
  gap = 6,
  margin = 10,
  fallbackWidth = 208,
  fallbackHeight = 160,
  fitHeight = false,
  dismissOnOutOfView = false,
  restoreFocusOnEscape = true,
}: UseAnchoredPopoverOptions) {
  const [position, setPosition] = useState<PopoverPosition | null>(null);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    if (dismissOnOutOfView && (rect.bottom < 0 || rect.top > window.innerHeight)) {
      onClose();
      return;
    }

    const popover = popoverRef.current;
    const width = popover?.offsetWidth || fallbackWidth;
    const rawLeft = align === 'right' ? rect.right - width : rect.left;
    const left = Math.max(margin, Math.min(rawLeft, window.innerWidth - width - margin));
    const naturalHeight = fitHeight && popover
      ? popover.scrollHeight + popover.offsetHeight - popover.clientHeight
      : popover?.offsetHeight || fallbackHeight;
    const offset = margin + (fitHeight ? gap : 0);
    const spaceBelow = window.innerHeight - rect.bottom - offset;
    const spaceAbove = rect.top - offset;
    const openAbove = naturalHeight > spaceBelow &&
      (naturalHeight <= spaceAbove || (fitHeight && spaceAbove > spaceBelow));
    const maxHeight = fitHeight ? Math.max(0, openAbove ? spaceAbove : spaceBelow) : undefined;
    const height = Math.min(naturalHeight, maxHeight ?? naturalHeight);
    const rawTop = openAbove ? rect.top - height - gap : rect.bottom + gap;
    const top = Math.max(margin, Math.min(rawTop, window.innerHeight - height - margin));
    setPosition(prev => (prev && prev.top === top && prev.left === left && prev.maxHeight === maxHeight
      ? prev
      : { top, left, maxHeight }));
  }, [triggerRef, popoverRef, align, gap, margin, fallbackWidth, fallbackHeight, fitHeight, dismissOnOutOfView, onClose]);

  useLayoutEffect(() => {
    if (!isOpen) {
      setPosition(null);
      return;
    }
    updatePosition();
  }, [isOpen, updatePosition]);

  useEffect(() => {
    if (!isOpen) return;

    const handleOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        triggerRef.current && !triggerRef.current.contains(target) &&
        popoverRef.current && !popoverRef.current.contains(target)
      ) {
        onClose();
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
        if (restoreFocusOnEscape) {
          triggerRef.current?.focus({ preventScroll: true });
        }
      }
    };
    const handleScroll = (event: Event) => {
      if (!(event.target instanceof Node) || !popoverRef.current?.contains(event.target)) updatePosition();
    };

    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', handleScroll, true);

    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [isOpen, triggerRef, popoverRef, onClose, restoreFocusOnEscape, updatePosition]);

  return { position, updatePosition };
}

export function getRovingMenuItems(menuElement: HTMLElement) {
  return Array.from(menuElement.querySelectorAll<HTMLElement>(
    ':is([role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"]):not([disabled])',
  )).filter(item => item.getClientRects().length > 0);
}

/** Shared roving ArrowDown/ArrowUp/Home/End keyboard navigation for ARIA menus. */
export function handleRovingMenuKeyDown(
  event: Pick<KeyboardEvent, 'key' | 'preventDefault'>,
  menuElement: HTMLElement | null
): boolean {
  if (!menuElement) return false;
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp' && event.key !== 'Home' && event.key !== 'End') {
    return false;
  }
  const items = getRovingMenuItems(menuElement);
  if (items.length === 0) return false;
  event.preventDefault();
  const currentIndex = items.indexOf(document.activeElement as HTMLElement);
  let nextIndex = 0;
  if (event.key === 'ArrowDown') nextIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % items.length;
  else if (event.key === 'ArrowUp') nextIndex = currentIndex <= 0 ? items.length - 1 : currentIndex - 1;
  else if (event.key === 'End') nextIndex = items.length - 1;
  items[nextIndex]?.focus();
  return true;
}

/** Keep keyboard navigation in the trigger's part of the document for portaled menus. */
export function usePortaledMenuKeyboard(
  openMenu: boolean | string | null,
  triggerRef: RefObject<HTMLElement | null>,
  menuRef: RefObject<HTMLElement | null>,
  onClose: () => void,
) {
  useEffect(() => {
    if (!openMenu) return;
    const focusTimer = window.setTimeout(() => {
      const menu = menuRef.current;
      if (menu) getRovingMenuItems(menu)[0]?.focus({ preventScroll: true });
    }, 0);
    const onKeyDown = (event: KeyboardEvent) => {
      const menu = menuRef.current;
      const trigger = triggerRef.current;
      if (event.defaultPrevented || !menu ||
        (document.activeElement !== trigger && !menu.contains(document.activeElement))) return;

      if (event.key === 'Tab') {
        // Let the browser continue sequential navigation from the trigger in either direction.
        trigger?.focus({ preventScroll: true });
        onClose();
        return;
      }
      handleRovingMenuKeyDown(event, menu);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [openMenu, triggerRef, menuRef, onClose]);
}
