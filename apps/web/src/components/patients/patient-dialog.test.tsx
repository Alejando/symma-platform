import { act, fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/errors';
import { renderWithIntl } from '@/test/render-with-intl';
import { PatientDialog } from './patient-dialog';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

vi.mock('next-auth/react', () => ({
  signOut: vi.fn(),
}));

function fillRequiredFields() {
  fireEvent.change(screen.getByLabelText(/^Nombre \*/), { target: { value: 'Ana' } });
  fireEvent.change(screen.getByLabelText(/^Apellido/), { target: { value: 'López' } });
  fireEvent.change(screen.getByLabelText(/^Correo electrónico/), { target: { value: 'ana@example.com' } });
  fireEvent.change(screen.getByLabelText(/^Fecha de nacimiento/), { target: { value: '1990-05-01' } });
}

describe('PatientDialog', () => {
  it('keeps the form open with its data and shows the error when saving fails', async () => {
    const onClose = vi.fn();
    const onSubmit = vi.fn().mockRejectedValue(new ApiError(409, 'El correo ya está registrado'));

    renderWithIntl(<PatientDialog isOpen onClose={onClose} onSubmit={onSubmit} />);
    fillRequiredFields();
    fireEvent.click(screen.getByRole('button', { name: 'Agregar paciente' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('El correo ya está registrado');
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/^Nombre \*/)).toHaveValue('Ana');
  });

  it('reports a malformed email with the translated message instead of the browser validation bubble', async () => {
    const onSubmit = vi.fn();

    renderWithIntl(<PatientDialog isOpen onClose={vi.fn()} onSubmit={onSubmit} />);
    fillRequiredFields();
    fireEvent.change(screen.getByLabelText(/^Correo electrónico/), { target: { value: 'not-an-email' } });
    fireEvent.click(screen.getByRole('button', { name: 'Agregar paciente' }));

    expect(await screen.findByText('Formato de correo inválido')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('shows a taken email under the email field and keeps the form open', async () => {
    const onClose = vi.fn();
    const message = 'Este correo electrónico ya está registrado para otro paciente';
    const onSubmit = vi.fn().mockRejectedValue(new ApiError(409, message, 'PATIENT_EMAIL_IN_USE'));

    renderWithIntl(<PatientDialog isOpen onClose={onClose} onSubmit={onSubmit} />);
    fillRequiredFields();
    fireEvent.click(screen.getByRole('button', { name: 'Agregar paciente' }));

    const emailInput = screen.getByLabelText(/^Correo electrónico/);
    expect(await screen.findByText(message)).toBe(emailInput.parentElement?.querySelector('p'));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect(emailInput).toHaveValue('ana@example.com');
    expect(screen.getByLabelText(/^Nombre \*/)).toHaveValue('Ana');
  });

  it('closes on Escape', () => {
    const onClose = vi.fn();

    renderWithIntl(<PatientDialog isOpen onClose={onClose} onSubmit={vi.fn()} />);
    fireEvent.keyDown(document, { key: 'Escape' });

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('ignores Escape while the save is in flight', async () => {
    const onClose = vi.fn();
    let finishSave: () => void = () => {};
    const onSubmit = vi.fn(() => new Promise<void>((resolve) => { finishSave = resolve; }));

    renderWithIntl(<PatientDialog isOpen onClose={onClose} onSubmit={onSubmit} />);
    fillRequiredFields();
    fireEvent.click(screen.getByRole('button', { name: 'Agregar paciente' }));
    await screen.findByRole('button', { name: 'Guardando...' });
    fireEvent.keyDown(document, { key: 'Escape' });

    expect(onClose).not.toHaveBeenCalled();
    await act(async () => finishSave());
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
