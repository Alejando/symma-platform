import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithIntl } from '@/test/render-with-intl';
import { SessionHistoryTable } from './SessionHistoryTable';

function historySession(id: string) {
  return { id, date: '2026-11-10T10:00:00.000Z', durationSeconds: 600, score: 80, isSynced: true, items: [] };
}

function renderPage(page: number) {
  return renderWithIntl(
    <SessionHistoryTable
      patientId="patient-1"
      routineId="routine-1"
      sessions={[historySession(`session-page-${page}`)]}
      page={page}
      total={45}
    />,
  );
}

describe('SessionHistoryTable', () => {
  it('links every page of the session history through the URL', () => {
    renderPage(2);

    expect(screen.getByText('Mostrando 21 a 40 de 45 resultados')).toBeInTheDocument();
    expect(screen.getByText('Página 2 de 3')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Siguiente' })).toHaveAttribute(
      'href',
      '/dashboard/patients/patient-1/routines/routine-1?page=3',
    );
    expect(screen.getByRole('link', { name: 'Anterior' })).toHaveAttribute(
      'href',
      '/dashboard/patients/patient-1/routines/routine-1?page=1',
    );
    expect(screen.getByTitle('Ver detalles')).toHaveAttribute(
      'href',
      '/dashboard/patients/patient-1/routines/routine-1/sessions/session-page-2',
    );
  });

  it('disables the controls that would leave the history', () => {
    renderPage(1);

    expect(screen.getByRole('button', { name: 'Anterior' })).toBeDisabled();
    expect(screen.getByRole('link', { name: 'Siguiente' })).toBeInTheDocument();
  });
});
