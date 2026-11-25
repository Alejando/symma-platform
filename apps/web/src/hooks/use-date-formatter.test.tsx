import { renderHook } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it } from 'vitest';
import { useDateFormatter } from './use-date-formatter';

function renderFormatterIn(timeZone: string) {
  return renderHook(() => useDateFormatter(), {
    wrapper: ({ children }) => (
      <NextIntlClientProvider locale="en" messages={{}} timeZone={timeZone}>
        {children}
      </NextIntlClientProvider>
    ),
  }).result.current;
}

describe('useDateFormatter', () => {
  it.each(['America/Mexico_City', 'Asia/Tokyo', 'UTC'])(
    'keeps a stored routine date on the chosen day in %s',
    (timeZone) => {
      const formatDate = renderFormatterIn(timeZone);

      expect(formatDate.calendarDate('2026-11-01T00:00:00.000Z')).toBe('Nov 1, 2026');
    },
  );

  it.each(['America/Mexico_City', 'Asia/Tokyo'])('keeps a birth date on its day in %s', (timeZone) => {
    const formatDate = renderFormatterIn(timeZone);

    expect(formatDate.calendarDate('1990-05-01')).toBe('May 1, 1990');
    expect(formatDate.mediumDate('1990-05-01')).toBe('May 1, 1990');
  });

  it('shows an evening session on its Mexico City day', () => {
    const formatDate = renderFormatterIn('America/Mexico_City');

    expect(formatDate.longDate('2026-11-23T02:30:00.000Z')).toBe('November 22, 2026');
    expect(formatDate.dayAndMonth('2026-11-23T02:30:00.000Z')).toBe('11/22');
  });

  it('shows an analytics calendar day as that day', () => {
    const formatDate = renderFormatterIn('America/Mexico_City');

    expect(formatDate.dayAndMonth('2026-11-23')).toBe('11/23');
  });
});
