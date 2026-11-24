import { fireEvent, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useCloseOnEscape } from './use-close-on-escape';

describe('useCloseOnEscape', () => {
  it('closes on Escape while enabled', () => {
    const close = vi.fn();
    renderHook(() => useCloseOnEscape(close, true));

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(close).toHaveBeenCalledTimes(1);
  });

  it('ignores other keys', () => {
    const close = vi.fn();
    renderHook(() => useCloseOnEscape(close, true));

    fireEvent.keyDown(document, { key: 'Enter' });

    expect(close).not.toHaveBeenCalled();
  });

  it('stays open while disabled and closes again once enabled', () => {
    const close = vi.fn();
    const { rerender } = renderHook(({ enabled }) => useCloseOnEscape(close, enabled), {
      initialProps: { enabled: false },
    });

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(close).not.toHaveBeenCalled();

    rerender({ enabled: true });
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(close).toHaveBeenCalledTimes(1);
  });

  it('stops listening once unmounted', () => {
    const close = vi.fn();
    const { unmount } = renderHook(() => useCloseOnEscape(close, true));

    unmount();
    fireEvent.keyDown(document, { key: 'Escape' });

    expect(close).not.toHaveBeenCalled();
  });
});
