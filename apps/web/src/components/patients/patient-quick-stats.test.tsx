import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithIntl } from '@/test/render-with-intl';
import { ApiError } from '@/lib/errors';
import { PatientQuickStats } from './patient-quick-stats';

vi.mock('next-auth/react', () => ({
  signOut: vi.fn(),
}));

describe('PatientQuickStats', () => {
  it('shows the adherence, session count and last session reported by the API', () => {
    renderWithIntl(
      <PatientQuickStats
        result={{ stats: { adherencePercent: 64, sessionsCompleted: 9, lastSessionAt: '2026-11-15T10:00:00.000Z' } }}
      />,
    );

    expect(screen.getByText('64%')).toBeInTheDocument();
    expect(screen.getByText('9')).toBeInTheDocument();
    expect(screen.getByText('15 nov 2026')).toBeInTheDocument();
  });

  it('says there is no data instead of inventing values', () => {
    renderWithIntl(
      <PatientQuickStats result={{ stats: { adherencePercent: null, sessionsCompleted: 0, lastSessionAt: null } }} />,
    );

    expect(screen.getByText('Sin rutina activa')).toBeInTheDocument();
    expect(screen.getByText('0')).toBeInTheDocument();
    expect(screen.getByText('Aún no hay sesiones')).toBeInTheDocument();
    expect(screen.queryByText('85%')).not.toBeInTheDocument();
  });

  it('shows the error when the stats cannot be loaded', () => {
    renderWithIntl(<PatientQuickStats result={{ error: new ApiError(404, 'Paciente no encontrado') }} />);

    expect(screen.getByRole('alert')).toHaveTextContent('Paciente no encontrado');
  });
});
