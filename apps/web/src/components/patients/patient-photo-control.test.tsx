import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithIntl } from '@/test/render-with-intl';
import { ApiError } from '@/lib/errors';
import { PatientPhotoControl } from './patient-photo-control';

const mockUpload = vi.fn();
const mockDelete = vi.fn();
const mockRefresh = vi.fn();

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: mockRefresh }) }));
vi.mock('next-auth/react', () => ({ signOut: vi.fn() }));
vi.mock('@/lib/api', () => ({
  uploadPatientPhoto: (...args: unknown[]) => mockUpload(...args),
  deletePatientPhoto: (...args: unknown[]) => mockDelete(...args),
}));

function chooseFile(file: File) {
  fireEvent.change(screen.getByLabelText(/Subir foto|Cambiar foto/, { selector: 'input' }), {
    target: { files: [file] },
  });
}

function imageOf(bytes: number, type = 'image/jpeg') {
  return new File([new Uint8Array(bytes)], 'face', { type });
}

function renderControl(photoUrl: string | null = null) {
  return renderWithIntl(<PatientPhotoControl patientId="patient-1" patientName="Ana López" photoUrl={photoUrl} />);
}

describe('PatientPhotoControl', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('confirm', () => true);
  });

  it('uploads a valid photo and shows it', async () => {
    mockUpload.mockResolvedValue({ photoUrl: 'https://storage.test/new.jpg' });
    renderControl();

    const photo = imageOf(1024);
    chooseFile(photo);

    expect(await screen.findByRole('img', { name: 'Foto de Ana López' })).toHaveAttribute(
      'src',
      'https://storage.test/new.jpg',
    );
    expect(mockUpload).toHaveBeenCalledWith('patient-1', photo);
    expect(mockRefresh).toHaveBeenCalled();
  });

  it('rejects a file type the API does not accept before uploading', () => {
    renderControl();

    chooseFile(imageOf(10, 'image/gif'));

    expect(screen.getByRole('alert')).toHaveTextContent('La foto debe ser JPG, PNG o WebP.');
    expect(mockUpload).not.toHaveBeenCalled();
  });

  it('rejects a photo above 2 MB before uploading', () => {
    renderControl();

    chooseFile(imageOf(2 * 1024 * 1024 + 1, 'image/png'));

    expect(screen.getByRole('alert')).toHaveTextContent('La foto no puede pesar más de 2 MB.');
    expect(mockUpload).not.toHaveBeenCalled();
  });

  it.each([
    [413, '', 'La foto no puede pesar más de 2 MB.'],
    [503, '', 'El almacenamiento de fotos no está disponible'],
    [400, 'El archivo no es una imagen válida', 'El archivo no es una imagen válida'],
  ])('explains a %i from the API', async (status, message, expected) => {
    mockUpload.mockRejectedValue(new ApiError(status, message));
    renderControl();

    chooseFile(imageOf(100));

    expect(await screen.findByRole('alert')).toHaveTextContent(expected);
  });

  it('removes the current photo and falls back to the initials', async () => {
    mockDelete.mockResolvedValue(undefined);
    renderControl('https://storage.test/current.jpg');

    fireEvent.click(screen.getByRole('button', { name: 'Quitar foto' }));

    await waitFor(() => expect(mockDelete).toHaveBeenCalledWith('patient-1'));
    expect(await screen.findByText('AL')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Quitar foto' })).not.toBeInTheDocument();
  });
});
