import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Patient } from '@symma/shared-types';
import { renderWithIntl } from '@/test/render-with-intl';
import { PatientTable } from './patient-table';

const patientWithoutEmail: Patient = {
  id: 'patient-1',
  therapistId: 'therapist-1',
  firstName: 'Ana',
  lastName: 'Reyes',
  email: null,
  dateOfBirth: null,
  gender: null,
  phoneNumber: null,
  status: 'ACTIVE',
  diagnosis: null,
  initialParalysisDegree: null,
  clinicalNotes: null,
  emergencyContactName: null,
  emergencyContactPhone: null,
  photoUrl: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('PatientTable', () => {
  it('shows a placeholder for a patient without email', () => {
    const { container } = renderWithIntl(
      <PatientTable patients={[patientWithoutEmail]} onEdit={vi.fn()} onDelete={vi.fn()} />,
    );

    expect(screen.getAllByText('Sin correo')).toHaveLength(2);
    expect(container).not.toHaveTextContent('null');
  });
});
