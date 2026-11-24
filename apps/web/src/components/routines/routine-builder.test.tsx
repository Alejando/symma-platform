import { useState } from 'react';
import { fireEvent, screen } from '@testing-library/react';
import { RoutineBuilder, toBuilderItem, type BuilderItem } from './routine-builder';
import type { ExerciseResponse, Patient, Routine } from '@symma/shared-types';
import { vi, describe, it, expect, afterEach } from 'vitest';
import { renderWithIntl } from '@/test/render-with-intl';

const mockExercise: ExerciseResponse = {
  id: 'ex-1',
  keyName: 'EX001',
  name: 'Test Exercise',
  description: 'Desc',
  type: 'ISOMETRIC',
  category: 'CORE',
  mobileModule: 'SMILE',
  assetAnimationUrl: 'http://test.com',
  assetTutorialVideoUrl: 'http://test.com',
  createdAt: new Date().toISOString(),
};

const mockPatient: Patient = {
  id: 'p-1',
  therapistId: 't-1',
  firstName: 'John',
  lastName: 'Doe',
  email: 'john@example.com',
  dateOfBirth: new Date().toISOString(),
  gender: 'MALE',
  phoneNumber: null,
  status: 'ACTIVE',
  diagnosis: null,
  initialParalysisDegree: null,
  clinicalNotes: null,
  emergencyContactName: null,
  emergencyContactPhone: null,
  photoUrl: null,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

describe('RoutineBuilder', () => {
  it('renders correctly with initial props', () => {
    const setItems = vi.fn();
    const handleSubmit = vi.fn();

    renderWithIntl(
        <RoutineBuilder
          patients={[mockPatient]}
          items={[]}
          onItemsChange={setItems}
          onSubmit={handleSubmit}
          loading={false}
        />
    );

    expect(screen.getByText('Seleccionar paciente')).toBeInTheDocument();
    expect(screen.getByText('Agrega ejercicios del catálogo de la izquierda')).toBeInTheDocument();
  });

  it('displays routine items with new fields', () => {
    const setItems = vi.fn();
    const handleSubmit = vi.fn();
    const items = [{
      id: 'item-1',
      exercise: mockExercise,
      sets: 3,
      repsPerSet: 10,
      targetHoldSeconds: 5,
      restBetweenSets: 60,
      difficultyLevel: 1.0,
      strictMode: false,
      allowSkip: true,
      engagePercent: '',
      releasePercent: '',
    }];


    renderWithIntl(
        <RoutineBuilder
          patients={[mockPatient]}
          preSelectedPatientId="p-1"
          items={items}
          onItemsChange={setItems}
          onSubmit={handleSubmit}
          loading={false}
        />
    );

    expect(screen.getByText('Test Exercise')).toBeInTheDocument();
    expect(screen.getByDisplayValue('3')).toBeInTheDocument(); // sets
    expect(screen.getByDisplayValue('10')).toBeInTheDocument(); // reps

  });

  it('warns that saving a new routine replaces the active one instead of calling it a draft', () => {
    renderWithIntl(
      <RoutineBuilder patients={[mockPatient]} items={[]} onItemsChange={vi.fn()} onSubmit={vi.fn()} loading={false} />,
    );

    expect(
      screen.getByText('Al guardarla, el paciente la recibe de inmediato y su rutina activa actual pasa al historial.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Borrador')).not.toBeInTheDocument();
  });

  it('does not show the replacement warning while editing', () => {
    renderWithIntl(
      <RoutineBuilder
        patients={[mockPatient]}
        items={[]}
        onItemsChange={vi.fn()}
        onSubmit={vi.fn()}
        loading={false}
        mode="edit"
      />,
    );

    expect(screen.queryByText(/su rutina activa actual pasa al historial/)).not.toBeInTheDocument();
  });

  describe('dates', () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    function renderDates(initialData?: Routine) {
      const { container } = renderWithIntl(
        <RoutineBuilder
          patients={[mockPatient]}
          items={[]}
          onItemsChange={vi.fn()}
          onSubmit={vi.fn()}
          mode={initialData ? 'edit' : 'create'}
          initialData={initialData}
        />,
      );
      const [startDate, endDate] = Array.from(container.querySelectorAll<HTMLInputElement>('input[type="date"]'));
      return { startDate, endDate };
    }

    it('starts a new routine today in Mexico City, not on the UTC day, on an evening', () => {
      vi.useFakeTimers({ now: new Date('2026-11-23T02:30:00Z'), toFake: ['Date'] });

      expect(renderDates().startDate).toHaveValue('2026-11-22');
    });

    it('keeps the stored start and end days when editing', () => {
      const { startDate, endDate } = renderDates({
        id: 'r-1',
        patientId: 'p-1',
        name: 'Rutina',
        startDate: '2026-11-22T00:00:00.000Z',
        endDate: '2026-12-31T00:00:00.000Z',
        status: 'ACTIVE',
        therapistNotes: null,
        createdAt: '2026-11-22T00:00:00.000Z',
        updatedAt: '2026-11-22T00:00:00.000Z',
        items: [],
      });

      expect(startDate).toHaveValue('2026-11-22');
      expect(endDate).toHaveValue('2026-12-31');
    });
  });

  describe('advanced thresholds', () => {
    function builderItem(overrides: Partial<BuilderItem> = {}): BuilderItem {
      return {
        id: 'item-1',
        exercise: mockExercise,
        sets: 3,
        repsPerSet: 10,
        targetHoldSeconds: 5,
        restBetweenSets: 60,
        difficultyLevel: 1,
        strictMode: false,
        allowSkip: true,
        engagePercent: '',
        releasePercent: '',
        ...overrides,
      };
    }

    function renderBuilder(item: BuilderItem, onSubmit = vi.fn(), onItemsChange = vi.fn()) {
      renderWithIntl(
        <RoutineBuilder
          patients={[mockPatient]}
          preSelectedPatientId="p-1"
          items={[item]}
          onItemsChange={onItemsChange}
          onSubmit={onSubmit}
        />,
      );
      return { onSubmit, onItemsChange };
    }

    it('shows the defaults as placeholders and sends null when left empty', () => {
      const { onSubmit } = renderBuilder(builderItem());

      expect(screen.getByLabelText('Umbral de activación (%)')).toHaveAttribute('placeholder', '100');
      expect(screen.getByLabelText('Umbral de liberación (%)')).toHaveAttribute('placeholder', '75');
      fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));

      expect(onSubmit.mock.calls[0][0].items[0]).toMatchObject({ engageThreshold: null, releaseThreshold: null });
    });

    it('sends the percentages as fractions of the calibrated target', () => {
      const { onSubmit } = renderBuilder(builderItem({ engagePercent: '90', releasePercent: '60' }));

      fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));

      expect(onSubmit.mock.calls[0][0].items[0]).toMatchObject({ engageThreshold: 0.9, releaseThreshold: 0.6 });
    });

    it('blocks saving and explains an invalid threshold', () => {
      const { onSubmit } = renderBuilder(builderItem({ engagePercent: '80', releasePercent: '85' }));

      fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));

      expect(onSubmit).not.toHaveBeenCalled();
      expect(screen.getByRole('alert')).toHaveTextContent('Corrige los umbrales marcados antes de guardar.');
      expect(screen.getByText('El umbral de liberación debe ser menor que el de activación')).toBeInTheDocument();
    });

    it('rejects an engage threshold above what the patient can reach', () => {
      const { onSubmit } = renderBuilder(builderItem({ engagePercent: '110' }));

      fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));

      expect(onSubmit).not.toHaveBeenCalled();
      expect(screen.getByText('El umbral de activación debe estar entre 50 % y 100 %')).toBeInTheDocument();
    });

    it('reports typed thresholds as raw percentages', () => {
      const { onItemsChange } = renderBuilder(builderItem());

      fireEvent.change(screen.getByLabelText('Umbral de activación (%)'), { target: { value: '95' } });

      expect(onItemsChange).toHaveBeenCalledWith([expect.objectContaining({ engagePercent: '95' })]);
    });

    it('keeps the advanced section open while a threshold is cleared', () => {
      function StatefulBuilder() {
        const [items, setItems] = useState([builderItem({ engagePercent: '95' })]);
        return (
          <RoutineBuilder patients={[mockPatient]} preSelectedPatientId="p-1" items={items} onItemsChange={setItems} onSubmit={vi.fn()} />
        );
      }
      renderWithIntl(<StatefulBuilder />);
      const engage = screen.getByLabelText('Umbral de activación (%)');

      fireEvent.change(engage, { target: { value: '' } });

      expect(engage.closest('details')).toHaveAttribute('open');
    });

    it('resends the stored thresholds when editing so they are not cleared', () => {
      const stored = toBuilderItem({
        id: 'item-9',
        routineId: 'r-1',
        exerciseId: mockExercise.id,
        orderIndex: 0,
        sets: 2,
        repsPerSet: 8,
        targetHoldSeconds: 3,
        difficultyLevel: 1,
        restBetweenSets: 10,
        strictMode: false,
        allowSkip: true,
        engageThreshold: 0.85,
        releaseThreshold: 0.5,
        exercise: mockExercise,
      });
      const onSubmit = vi.fn();
      renderWithIntl(
        <RoutineBuilder
          patients={[mockPatient]}
          preSelectedPatientId="p-1"
          items={[stored]}
          onItemsChange={vi.fn()}
          onSubmit={onSubmit}
          mode="edit"
        />,
      );

      expect(screen.getByLabelText('Umbral de activación (%)')).toHaveValue(85);
      fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));

      expect(onSubmit.mock.calls[0][0].items[0]).toMatchObject({ engageThreshold: 0.85, releaseThreshold: 0.5 });
    });
  });
});
