import { useEffect, useRef } from 'react';

export interface KeyboardShortcutHandlers {
  navigate: (to: string) => void;
  toggleLang: () => void;
  cycleTheme: () => void;
  openSearch: () => void;
  openShortcutsGuide: () => void;
  closeTopLayer: () => void;
  saveCurrentPage?: () => void;
}

const G_PREFIX_WINDOW_MS = 1500;

/**
 * 20+ desktop/laptop keyboard shortcuts (plan Phase 6).
 *
 * Safety rules baked in:
 *  - Every shortcut is ignored while the user types in an input, textarea,
 *    select or contentEditable element, so form typing is never disturbed.
 *  - Single-key shortcuts only fire without Ctrl/Alt/Meta modifiers.
 *  - Quiz keys (1-4, n, p, m, f) are re-dispatched as a CustomEvent so the mock
 *    test runner can react only while a quiz is actually open.
 */
export function useKeyboardShortcuts(handlers: KeyboardShortcutHandlers, enabled = true): void {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;
  const gPressedAtRef = useRef(0);

  useEffect(() => {
    if (!enabled) return;

    const isTypingTarget = (target: EventTarget | null): boolean => {
      const el = target as HTMLElement | null;
      if (!el) return false;
      const tag = el.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return true;
      return el.isContentEditable === true;
    };

    const onKeyDown = (event: KeyboardEvent) => {
      const h = handlersRef.current;
      const hasModifier = event.ctrlKey || event.metaKey || event.altKey;

      // Ctrl/Cmd + K → advanced search (allowed even while typing)
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        h.openSearch();
        return;
      }

      if (isTypingTarget(event.target)) return;

      // "/" → advanced search
      if (event.key === '/' && !hasModifier) {
        event.preventDefault();
        h.openSearch();
        return;
      }

      // "?" → shortcuts guide
      if (event.key === '?') {
        event.preventDefault();
        h.openShortcutsGuide();
        return;
      }

      // Esc → close the top-most layer
      if (event.key === 'Escape') {
        h.closeTopLayer();
        return;
      }

      // Shift + ArrowUp → jump to top
      if (event.shiftKey && event.key === 'ArrowUp' && !hasModifier) {
        event.preventDefault();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      // Alt + ArrowLeft / ArrowRight → browser back / forward
      if (event.altKey && !event.ctrlKey && !event.metaKey) {
        if (event.key === 'ArrowLeft') {
          event.preventDefault();
          window.history.back();
          return;
        }
        if (event.key === 'ArrowRight') {
          event.preventDefault();
          window.history.forward();
          return;
        }
      }

      if (hasModifier) {
        return;
      }

      // "g" then d/j/s/v/m/b navigation chords
      const now = Date.now();
      if (event.key.toLowerCase() === 'g') {
        gPressedAtRef.current = now;
        return;
      }
      if (now - gPressedAtRef.current < G_PREFIX_WINDOW_MS) {
        const chord = event.key.toLowerCase();
        const routes: Record<string, string> = {
          d: '/',
          j: '/jobs',
          s: '/current-affairs',
          v: '/videos',
          m: '/m/govt-schemes',
          b: '/saved',
        };
        if (routes[chord]) {
          event.preventDefault();
          gPressedAtRef.current = 0;
          h.navigate(routes[chord]);
          return;
        }
      }

      switch (event.key.toLowerCase()) {
        case 'l':
          event.preventDefault();
          h.toggleLang();
          return;
        case 't':
          event.preventDefault();
          h.cycleTheme();
          return;
        case 's':
          if (h.saveCurrentPage) {
            event.preventDefault();
            h.saveCurrentPage();
          }
          return;
        case 'j':
          window.scrollBy({ top: 320, behavior: 'smooth' });
          return;
        case 'k':
          window.scrollBy({ top: -320, behavior: 'smooth' });
          return;
        case '1':
        case '2':
        case '3':
        case '4':
        case 'n':
        case 'p':
        case 'm':
        case 'f':
          // Only meaningful inside an open quiz; the runner listens for this event.
          window.dispatchEvent(
            new CustomEvent('nexgen:quiz-shortcut', { detail: { key: event.key.toLowerCase() } })
          );
          return;
        default:
          return;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled]);
}
