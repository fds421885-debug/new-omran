/**
 * Helper to smoothly scroll to any element and pulse it 2 times with the Complex Theme colors.
 * After 2 pulses (~2.8s), the pulse cleanly stops.
 */
export function triggerComplexThemePulse(elementOrId: string | HTMLElement | null | undefined): void {
  if (!elementOrId) return;

  const runPulse = () => {
    let el: HTMLElement | null = null;
    if (typeof elementOrId === 'string') {
      try {
        el = document.getElementById(elementOrId) ||
             document.getElementById(`item-${elementOrId}`) ||
             document.getElementById(`student-item-${elementOrId}`) ||
             document.getElementById(`halaqah-item-${elementOrId}`) ||
             document.getElementById(`library-item-${elementOrId}`) ||
             document.getElementById(`cert-item-${elementOrId}`) ||
             document.getElementById(`violation-item-${elementOrId}`) ||
             document.getElementById(`teacher-att-item-${elementOrId}`) ||
             document.getElementById(`account-item-${elementOrId}`);

        if (!el && typeof CSS !== 'undefined' && CSS.escape) {
          el = document.querySelector(`[data-item-id="${CSS.escape(elementOrId)}"]`) as HTMLElement;
        }
        if (!el && (elementOrId.startsWith('#') || elementOrId.startsWith('.'))) {
          el = document.querySelector(elementOrId) as HTMLElement;
        }
      } catch {
        el = null;
      }
    } else {
      el = elementOrId;
    }

    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.remove('omran-highlight-pulse', 'complex-theme-pulse-3');
      // Force reflow
      void el.offsetWidth;
      el.classList.add('omran-highlight-pulse');

      // Stop pulsing cleanly after 2 iterations (1.4s * 2 = 2.8s)
      setTimeout(() => {
        el?.classList.remove('omran-highlight-pulse', 'complex-theme-pulse-3');
      }, 2950);
    }
  };

  // Run with slight delay for render stability after tab switch
  setTimeout(runPulse, 140);
  setTimeout(runPulse, 420);
}

/**
 * Global dispatch for highlighting an item across components
 */
export function dispatchHighlightItem(id: string, type?: string): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('omran-highlight-item', {
        detail: { id, type, timestamp: Date.now() },
      })
    );
    triggerComplexThemePulse(id);
  }
}
