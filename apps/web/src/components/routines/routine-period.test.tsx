import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Routine } from '@symma/shared-types';
import { renderWithIntl } from '@/test/render-with-intl';
import { RoutinePeriod } from './routine-period';

function renderPeriod(routine: Pick<Routine, 'status' | 'startDate' | 'endDate'>) {
  return renderWithIntl(
    <p data-testid="period">
      <RoutinePeriod routine={routine} />
    </p>,
  );
}

const startDate = '2026-11-01T00:00:00.000Z';

describe('RoutinePeriod', () => {
  it('shows an active routine as running until the present', () => {
    renderPeriod({ status: 'ACTIVE', startDate, endDate: null });

    expect(screen.getByTestId('period')).toHaveTextContent('1 nov 2026 – Presente');
  });

  it('shows the end date of an archived routine, never the present', () => {
    renderPeriod({ status: 'ARCHIVED', startDate, endDate: '2026-11-22T00:00:00.000Z' });

    expect(screen.getByTestId('period')).toHaveTextContent('1 nov 2026 – 22 nov 2026');
  });

  it('shows only the start of an archived routine that has no end date', () => {
    renderPeriod({ status: 'ARCHIVED', startDate, endDate: null });

    expect(screen.getByTestId('period')).toHaveTextContent(/^1 nov 2026$/);
  });

  it('shows only the start of a draft', () => {
    renderPeriod({ status: 'DRAFT', startDate, endDate: null });

    expect(screen.getByTestId('period')).toHaveTextContent(/^1 nov 2026$/);
  });

  it('shows the planned end of an active routine', () => {
    renderPeriod({ status: 'ACTIVE', startDate, endDate: '2026-12-31T00:00:00.000Z' });

    expect(screen.getByTestId('period')).toHaveTextContent('1 nov 2026 – 31 dic 2026');
  });
});
