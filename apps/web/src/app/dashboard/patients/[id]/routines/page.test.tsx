import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Routine } from '@symma/shared-types';
import { renderWithIntl } from '@/test/render-with-intl';
import { ApiError } from '@/lib/errors';
import PatientRoutinesPage from './page';

const mockGetPatientRoutines = vi.fn();
const mockActivateRoutine = vi.fn();
const mockCloneRoutine = vi.fn();
const mockPush = vi.fn();
const mockRefresh = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush, refresh: mockRefresh }),
}));

vi.mock('next-auth/react', () => ({
  signOut: vi.fn(),
}));

vi.mock('@/lib/server/api', () => ({
  getPatientRoutines: (...args: unknown[]) => mockGetPatientRoutines(...args),
}));

vi.mock('@/lib/api', () => ({
  activateRoutine: (...args: unknown[]) => mockActivateRoutine(...args),
  cloneRoutine: (...args: unknown[]) => mockCloneRoutine(...args),
  deleteRoutine: vi.fn(),
}));

function routine(overrides: Partial<Routine>): Routine {
  return {
    id: 'routine',
    patientId: 'patient-1',
    name: 'Routine',
    startDate: '2026-11-01T00:00:00.000Z',
    endDate: null,
    status: 'ACTIVE',
    therapistNotes: null,
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
    items: [],
    ...overrides,
  };
}

const activeRoutine = routine({ id: 'active-1', name: 'Rutina de noviembre', status: 'ACTIVE' });
const draftRoutine = routine({ id: 'draft-1', name: 'Rutina de noviembre (copia)', status: 'DRAFT' });

async function renderPage() {
  return renderWithIntl(await PatientRoutinesPage({ params: Promise.resolve({ id: 'patient-1' }) }));
}

describe('PatientRoutinesPage drafts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetPatientRoutines.mockResolvedValue([activeRoutine, draftRoutine]);
  });

  it('shows a cloned routine as a draft, apart from the active one', async () => {
    await renderPage();

    const draftsSection = (await screen.findByRole('heading', { name: 'Borradores' })).closest('section')!;
    expect(within(draftsSection).getByText('Rutina de noviembre (copia)')).toBeInTheDocument();
    expect(within(draftsSection).getByText('Borrador')).toBeInTheDocument();
    expect(within(draftsSection).getByText('El paciente no recibe esta rutina hasta que la actives.')).toBeInTheDocument();
  });

  it('warns that activating archives the current active routine before activating', async () => {
    mockActivateRoutine.mockResolvedValue({ ...draftRoutine, status: 'ACTIVE' });
    await renderPage();

    fireEvent.click(await screen.findByRole('button', { name: /Activar/ }));

    const dialog = screen.getByRole('dialog');
    expect(
      within(dialog).getByText(/La rutina activa «Rutina de noviembre» se archivará/),
    ).toBeInTheDocument();
    expect(mockActivateRoutine).not.toHaveBeenCalled();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Activar y archivar la actual' }));

    await waitFor(() => expect(mockActivateRoutine).toHaveBeenCalledWith('draft-1'));
    await waitFor(() => expect(mockRefresh).toHaveBeenCalled());
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('keeps the dialog open and shows the API reason when activation is rejected', async () => {
    mockActivateRoutine.mockRejectedValue(new ApiError(409, 'La rutina ya no es un borrador'));
    await renderPage();

    fireEvent.click(await screen.findByRole('button', { name: /Activar/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Activar y archivar la actual' }));

    expect(await screen.findByText('La rutina ya no es un borrador')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('opens the editor of the clone after cloning the active routine', async () => {
    mockCloneRoutine.mockResolvedValue({ ...draftRoutine, id: 'clone-1' });
    await renderPage();

    fireEvent.click(screen.getByRole('button', { name: /Clonar/ }));

    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith('/dashboard/patients/patient-1/routines/clone-1/edit'),
    );
  });

  it('shows the API error when the routines cannot be loaded', async () => {
    mockGetPatientRoutines.mockRejectedValue(new ApiError(403, ''));

    await renderPage();

    expect(screen.getByRole('alert')).toHaveTextContent('No tienes permiso');
  });
});

describe('PatientRoutinesPage history', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  async function renderHistory(routines: Routine[]) {
    mockGetPatientRoutines.mockResolvedValue(routines);
    await renderPage();
    return (await screen.findByRole('heading', { name: 'Historial de rutinas' })).closest('section')!;
  }

  it('shows an archived routine from its start to its end, never until the present', async () => {
    const history = await renderHistory([
      activeRoutine,
      routine({ id: 'archived-1', name: 'Rutina de octubre', status: 'ARCHIVED', startDate: '2026-10-01T00:00:00.000Z', endDate: '2026-10-31T00:00:00.000Z' }),
    ]);

    expect(within(history).getAllByText('1 oct 2026 – 31 oct 2026').length).toBeGreaterThan(0);
    expect(within(history).queryByText(/Presente/)).not.toBeInTheDocument();
  });

  it('keeps an active routine ending today in Mexico City active on the evening of its last day', async () => {
    vi.useFakeTimers({ now: new Date('2026-11-23T02:30:00Z'), toFake: ['Date'] });
    mockGetPatientRoutines.mockResolvedValue([routine({ id: 'ending-1', name: 'Termina hoy', endDate: '2026-11-22T00:00:00.000Z' })]);

    await renderPage();

    const activeSection = screen.getByRole('heading', { name: 'Rutina activa' }).closest('section')!;
    expect(within(activeSection).getByText('Termina hoy')).toBeInTheDocument();
  });
});

