// Roving-tabindex keyboard navigation fallback for role="toolbar" when focusgroup is unavailable
export function attachToolbarRovingTabindex(bar: HTMLElement | null): () => void {
  if (!bar) return () => {};
  if ('focusGroup' in HTMLElement.prototype) return () => {};

  const getItems = () =>
    Array.from(bar.querySelectorAll<HTMLButtonElement>('button[type="button"]'));

  const init = () => {
    const items = getItems();
    items.forEach((b, i) => {
      b.tabIndex = i === 0 ? 0 : -1;
    });
  };
  init();

  const onFocusIn = (e: FocusEvent) => {
    const target = e.target as HTMLButtonElement | null;
    const items = getItems();
    if (target && items.includes(target)) {
      items.forEach((b) => {
        b.tabIndex = b === target ? 0 : -1;
      });
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const items = getItems();
    const idx = items.indexOf(document.activeElement as HTMLButtonElement);
    if (idx === -1 || items.length === 0) return;

    const vertical = bar.getAttribute('aria-orientation') === 'vertical';
    const rtl = getComputedStyle(bar).direction === 'rtl';
    let nextIdx = -1;

    if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = items.length - 1;
    } else if (!vertical && e.key === 'ArrowRight') {
      nextIdx = (idx + (rtl ? -1 : 1) + items.length) % items.length;
    } else if (!vertical && e.key === 'ArrowLeft') {
      nextIdx = (idx + (rtl ? 1 : -1) + items.length) % items.length;
    } else if (vertical && e.key === 'ArrowDown') {
      nextIdx = (idx + 1) % items.length;
    } else if (vertical && e.key === 'ArrowUp') {
      nextIdx = (idx - 1 + items.length) % items.length;
    }

    if (nextIdx !== -1) {
      e.preventDefault();
      items[nextIdx]?.focus();
    }
  };

  bar.addEventListener('focusin', onFocusIn);
  bar.addEventListener('keydown', onKeyDown);
  return () => {
    bar.removeEventListener('focusin', onFocusIn);
    bar.removeEventListener('keydown', onKeyDown);
  };
}
