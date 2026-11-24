import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithIntl } from '@/test/render-with-intl';
import { PatientAvatar, patientInitials } from './patient-avatar';

describe('PatientAvatar', () => {
  it('shows the patient photo when there is one', () => {
    renderWithIntl(<PatientAvatar name="Ana López" photoUrl="https://storage.test/photo.jpg?sig=1" />);

    expect(screen.getByRole('img', { name: 'Foto de Ana López' })).toHaveAttribute(
      'src',
      'https://storage.test/photo.jpg?sig=1',
    );
  });

  it('falls back to the initials without a photo', () => {
    renderWithIntl(<PatientAvatar name="Ana López" photoUrl={null} />);

    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByText('AL')).toBeInTheDocument();
  });

  it('falls back to the initials when the signed link no longer loads', () => {
    renderWithIntl(<PatientAvatar name="Ana López" photoUrl="https://storage.test/expired.jpg" />);

    fireEvent.error(screen.getByRole('img', { name: 'Foto de Ana López' }));

    expect(screen.getByText('AL')).toBeInTheDocument();
  });
});

describe('patientInitials', () => {
  it('uses at most two initials', () => {
    expect(patientInitials('María José  Pérez')).toBe('MJ');
  });
});
