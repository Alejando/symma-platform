import { getAllExercises, getPatient } from '@/lib/server/api';
import { loadPageData } from '@/lib/server/page-data';
import { RoutineEditor } from '@/components/routines/routine-editor';
import { LoadFailure } from '@/components/ui/load-failure';

export default async function NewPatientRoutinePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await loadPageData(() => Promise.all([getAllExercises(), getPatient(id)]));

  if (result.status === 'failed') {
    return <LoadFailure error={result.error} />;
  }

  const [exercises, patient] = result.data;
  return <RoutineEditor patient={patient} exercises={exercises} />;
}
