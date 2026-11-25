import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithIntl } from '@/test/render-with-intl';
import { AuthenticationError, NetworkError } from '@/lib/errors';
import type { SearchParamsRecord } from '@/lib/search-params';
import PatientsPage from './page';

const mockGetPatients = vi.fn();
const mockReplace = vi.fn();
const mockRedirect = vi.fn((href: string) => {
  throw new Error(`NEXT_REDIRECT ${href}`);
});
const mockSignOut = vi.fn();
let mockSearchParams = new URLSearchParams();

vi.mock('next/navigation', () => ({
  redirect: (href: string) => mockRedirect(href),
  useRouter: () => ({ refresh: vi.fn(), replace: mockReplace }),
  usePathname: () => '/dashboard/patients',
  useSearchParams: () => mockSearchParams,
}));

vi.mock('next-auth/react', () => ({
  signOut: (...args: unknown[]) => mockSignOut(...args),
}));

vi.mock('@/lib/server/api', () => ({
  getPatients: (...args: unknown[]) => mockGetPatients(...args),
}));

vi.mock('@/lib/api', () => ({
  createPatient: vi.fn(),
  updatePatient: vi.fn(),
  deletePatient: vi.fn(),
}));

function patient(index: number) {
  return {
    id: `patient-${index}`,
    therapistId: 'therapist-1',
    firstName: `Paciente${index}`,
    lastName: 'Prueba',
    email: `p${index}@example.com`,
    dateOfBirth: null,
    gender: null,
    phoneNumber: null,
    status: 'ACTIVE',
    diagnosis: null,
    initialParalysisDegree: null,
    clinicalNotes: null,
    emergencyContactName: null,
    emergencyContactPhone: null,
    photoUrl: index === 0 ? 'https://storage.test/patient-0.jpg' : null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

async function renderPage(query: SearchParamsRecord = {}) {
  mockSearchParams = new URLSearchParams(query as Record<string, string>);
  return renderWithIntl(await PatientsPage({ searchParams: Promise.resolve(query) }));
}

describe('PatientsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetPatients.mockImplementation(({ page }: { page: number }) =>
      Promise.resolve({
        data: page === 1 ? Array.from({ length: 20 }, (_, index) => patient(index)) : [patient(20)],
        total: 21,
        page,
        limit: 20,
      }),
    );
  });

  it('loads the page and search term requested in the URL on the server', async () => {
    await renderPage({ page: '2', search: 'Prueba' });

    expect(mockGetPatients).toHaveBeenCalledWith({ page: 2, limit: 20, search: 'Prueba' });
    expect(screen.getByText('Mostrando 21 a 21 de 21 resultados')).toBeInTheDocument();
    expect(screen.getAllByText('Paciente20 Prueba').length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: 'Anterior' })).toHaveAttribute(
      'href',
      '/dashboard/patients?search=Prueba&page=1',
    );
  });

  it('links to the next page keeping the search', async () => {
    await renderPage({ search: 'Prueba' });

    expect(screen.getByRole('link', { name: 'Siguiente' })).toHaveAttribute(
      'href',
      '/dashboard/patients?search=Prueba&page=2',
    );
  });

  it('shows the patient photo in the list and initials otherwise', async () => {
    await renderPage();

    expect(screen.getAllByRole('img', { name: 'Foto de Paciente0 Prueba' })[0]).toHaveAttribute(
      'src',
      'https://storage.test/patient-0.jpg',
    );
    expect(screen.getAllByText('PP').length).toBeGreaterThan(0);
  });

  it('sends a page beyond the end back to the last page', async () => {
    await expect(renderPage({ page: '9', search: 'x' })).rejects.toThrow('NEXT_REDIRECT');

    expect(mockRedirect).toHaveBeenCalledWith('/dashboard/patients?search=x&page=2');
  });

  it('puts the typed search into the URL', async () => {
    vi.useFakeTimers();
    try {
      await renderPage();
      fireEvent.change(screen.getByPlaceholderText('Buscar por nombre o correo...'), { target: { value: 'Ana' } });
      vi.advanceTimersByTime(400);
    } finally {
      vi.useRealTimers();
    }

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/dashboard/patients?search=Ana', { scroll: false }));
  });

  it.each([
    [1, /^1 paciente$/],
    [21, /^21 pacientes$/],
  ])('agrees the patient count noun with %i', async (total, expected) => {
    mockGetPatients.mockResolvedValue({ data: [patient(0)], total, page: 1, limit: 20 });

    await renderPage();

    expect(screen.getByText(String(total), { selector: 'strong' }).parentElement).toHaveTextContent(expected);
  });

  it('opens the new patient form when arriving from the dashboard quick action', async () => {
    await renderPage({ action: 'new' });

    expect(screen.getByText('Agregar nuevo paciente')).toBeInTheDocument();
  });

  it('shows the error instead of an empty list when loading fails', async () => {
    mockGetPatients.mockRejectedValue(new NetworkError(new TypeError('Failed to fetch')));

    await renderPage();

    expect(screen.getByRole('alert')).toHaveTextContent('No hay conexión a internet');
    expect(screen.queryByText('Aún no hay pacientes')).not.toBeInTheDocument();
  });

  it('signs out when the session expired', async () => {
    mockGetPatients.mockRejectedValue(new AuthenticationError());

    await renderPage();

    await waitFor(() => expect(mockSignOut).toHaveBeenCalledWith({ callbackUrl: '/login' }));
  });
});
