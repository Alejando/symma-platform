'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { CreateRoutineDto, Exercise, Patient, Routine, UpdateRoutineDto } from '@symma/shared-types';
import { createRoutine, updateRoutine } from '@/lib/api';
import { useApiErrorHandler } from '@/hooks/use-api-error-handler';
import { ErrorAlert } from '@/components/ui/error-alert';
import { ExerciseCatalog } from './exercise-catalog';
import { RoutineBuilder, newBuilderItem, toBuilderItem, type BuilderItem } from './routine-builder';

interface RoutineEditorProps {
  patient: Patient;
  exercises: Exercise[];
  routine?: Routine;
  notice?: string | null;
}

function initialItems(routine?: Routine): BuilderItem[] {
  return (routine?.items ?? [])
    .filter((item): item is typeof item & { exercise: Exercise } => !!item.exercise)
    .map(toBuilderItem);
}

export function RoutineEditor({ patient, exercises, routine, notice }: RoutineEditorProps) {
  const router = useRouter();
  const handleApiError = useApiErrorHandler();
  const [items, setItems] = useState<BuilderItem[]>(() => initialItems(routine));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isEditing = !!routine;
  const isLocked = (routine?.sessionsCount ?? 0) > 0;
  const routinesHref = `/dashboard/patients/${patient.id}/routines`;

  const addExercise = (exercise: Exercise) => {
    if (isLocked) return;
    setItems((previous) => [...previous, newBuilderItem(exercise)]);
  };

  const save = async (data: CreateRoutineDto | UpdateRoutineDto) => {
    setSaving(true);
    setError(null);
    try {
      if (routine) {
        await updateRoutine(routine.id, data as UpdateRoutineDto);
      } else {
        await createRoutine({ ...(data as CreateRoutineDto), patientId: patient.id });
      }
      router.push(routinesHref);
      router.refresh();
    } catch (saveError) {
      setError(handleApiError(saveError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <ErrorAlert message={error} />
      {notice && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">{notice}</p>
      )}
      <div className="flex bg-white h-[calc(100vh-180px)] md:h-[calc(100vh-140px)] border border-[#e7f3f2] rounded-xl overflow-hidden relative">
        {!isLocked && <ExerciseCatalog exercises={exercises} onAddExercise={addExercise} />}

        <div className="flex-1 min-w-0 w-full">
          <RoutineBuilder
            patients={[patient]}
            preSelectedPatientId={patient.id}
            items={items}
            onItemsChange={setItems}
            onSubmit={save}
            loading={saving}
            onCancel={() => router.push(routinesHref)}
            mode={isEditing ? 'edit' : 'create'}
            initialData={routine}
            isLocked={isLocked}
          />
        </div>
      </div>
    </div>
  );
}
