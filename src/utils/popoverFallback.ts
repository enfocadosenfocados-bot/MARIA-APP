// Fallback positioning for [popover].gn-popover when CSS Anchor Positioning is unsupported
export function positionPopoverFallback(
  popoverEl: HTMLElement | null,
  triggerEl: HTMLElement | null
): void {
  if (!popoverEl || !triggerEl) return;
  if (typeof CSS !== 'undefined' && CSS.supports && CSS.supports('position-area', 'block-end')) {
    return;
  }
  const t = triggerEl.getBoundingClientRect();
  const m = popoverEl.getBoundingClientRect();
  const pw = m.width || 240;
  const ph = m.height || 180;
  const below = t.bottom + 8 + ph <= window.innerHeight;
  const top = below ? t.bottom + 6 : Math.max(8, t.top - ph - 6);
  const left = Math.max(8, Math.min(t.left, window.innerWidth - pw - 8));
  popoverEl.style.top = `${Math.round(top)}px`;
  popoverEl.style.left = `${Math.round(left)}px`;
}

export function safeTogglePopover(
  popoverId: string,
  triggerEl: HTMLElement | null
): void {
  const el = document.getElementById(popoverId) as (HTMLElement & {
    togglePopover?: () => boolean;
    hidePopover?: () => void;
    showPopover?: () => void;
  }) | null;
  if (!el) return;
  if (typeof el.togglePopover === 'function') {
    const isOpen = el.matches(':popover-open');
    if (isOpen) {
      el.hidePopover?.();
    } else {
      el.showPopover?.();
      requestAnimationFrame(() => positionPopoverFallback(el, triggerEl));
    }
  } else {
    const isOpen = el.classList.contains(':popover-open');
    if (isOpen) {
      el.classList.remove(':popover-open');
    } else {
      document.querySelectorAll('[popover].\\:popover-open').forEach((other) => {
        other.classList.remove(':popover-open');
      });
      el.classList.add(':popover-open');
      requestAnimationFrame(() => positionPopoverFallback(el, triggerEl));
    }
  }
}

export function safeHidePopover(popoverId: string): void {
  const el = document.getElementById(popoverId) as (HTMLElement & {
    hidePopover?: () => void;
  }) | null;
  if (!el) return;
  try {
    if (typeof el.hidePopover === 'function' && el.matches(':popover-open')) {
      el.hidePopover();
    } else {
      el.classList.remove(':popover-open');
    }
  } catch {
    el.classList.remove(':popover-open');
  }
}
