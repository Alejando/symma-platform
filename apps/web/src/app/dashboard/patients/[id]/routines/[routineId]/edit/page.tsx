import { getTranslations } from 'next-intl/server';
import { getAllExercises, getPatient, getPatientRoutine } from '@/lib/server/api';
import { loadPageData } from '@/lib/server/page-data';
import { RoutineEditor } from '@/components/routines/routine-editor';
import { LoadFailure } from '@/components/ui/load-failure';

export default async function EditRoutinePage({
  params,
}: {
  params: Promise<{ id: string; routineId: string }>;
}) {
  const { id: patientId, routineId } = await params;
  const result = await loadPageData(() =>
    Promise.all([getAllExercises(), getPatient(patientId), getPatientRoutine(patientId, routineId)]),
  );

  if (result.status === 'failed') {
    return <LoadFailure error={result.error} />;
  }

  const [exercises, patient, routine] = result.data;
  const t = await getTranslations('common');
  const draftNotice = routine.status === 'DRAFT' ? t('routines.draftNotice') : null;

  return <RoutineEditor patient={patient} exercises={exercises} routine={routine} notice={draftNotice} />;
}
