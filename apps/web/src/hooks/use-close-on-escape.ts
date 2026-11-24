import { useEffect, useEffectEvent } from 'react';

export function useCloseOnEscape(close: () => void, enabled: boolean) {
  const onEscape = useEffectEvent(close);

  useEffect(() => {
    if (!enabled) return;

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) {
        onEscape();
      }
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [enabled]);
}
