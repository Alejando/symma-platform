import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithIntl } from '@/test/render-with-intl';
import { RoutineStatsCards } from './RoutineStatsCards';

describe('RoutineStatsCards', () => {
  it('pluralizes the current streak', () => {
    const { rerender } = renderWithIntl(
      <RoutineStatsCards stats={{ totalSessions: 2, avgScore: 73, currentStreak: 1 }} averageSymmetry={null} />,
    );

    expect(screen.getByText('1 Día')).toBeInTheDocument();

    rerender(<RoutineStatsCards stats={{ totalSessions: 2, avgScore: 73, currentStreak: 3 }} averageSymmetry={null} />);

    expect(screen.getByText('3 Días')).toBeInTheDocument();
  });
});
