import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Exercise, Patient } from '@symma/shared-types';
import { renderWithIntl } from '@/test/render-with-intl';
import { ApiError } from '@/lib/errors';
import { RoutineEditor } from './routine-editor';

const mockCreateRoutine = vi.fn();
const mockPush = vi.fn();

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: mockPush, refresh: vi.fn() }) }));
vi.mock('next-auth/react', () => ({ signOut: vi.fn() }));
vi.mock('@/lib/api', () => ({
  createRoutine: (...args: unknown[]) => mockCreateRoutine(...args),
  updateRoutine: vi.fn(),
}));

const exercise = {
  id: 'ex-1',
  keyName: 'smile',
  name: 'Sonrisa',
  description: null,
  type: 'ISOTONIC',
  category: 'CORE',
  mobileModule: 'SMILE',
  assetAnimationUrl: null,
  assetTutorialVideoUrl: null,
  createdAt: '2026-01-01T00:00:00.000Z',
} as Exercise;

const patient = { id: 'patient-1', firstName: 'Ana', lastName: 'López' } as Patient;

function addExerciseAndSave() {
  fireEvent.click(screen.getByRole('button', { name: /Sonrisa/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
}

describe('RoutineEditor', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('creates the routine for the patient and returns to the routine list', async () => {
    mockCreateRoutine.mockResolvedValue({ id: 'routine-1' });
    renderWithIntl(<RoutineEditor patient={patient} exercises={[exercise]} />);

    addExerciseAndSave();

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/dashboard/patients/patient-1/routines'));
    expect(mockCreateRoutine.mock.calls[0][0]).toMatchObject({
      patientId: 'patient-1',
      items: [expect.objectContaining({ exerciseId: 'ex-1', engageThreshold: null, releaseThreshold: null })],
    });
  });

  it('shows the translated reason when the API rejects the routine', async () => {
    mockCreateRoutine.mockRejectedValue(new ApiError(400, 'El umbral de liberación debe ser menor'));
    renderWithIntl(<RoutineEditor patient={patient} exercises={[exercise]} />);

    addExerciseAndSave();

    expect(await screen.findByRole('alert')).toHaveTextContent('El umbral de liberación debe ser menor');
    expect(mockPush).not.toHaveBeenCalled();
  });
});
