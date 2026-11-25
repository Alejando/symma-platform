'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import type { Routine } from '@symma/shared-types';
import { activateRoutine, cloneRoutine, deleteRoutine } from '@/lib/api';
import { useApiErrorHandler } from '@/hooks/use-api-error-handler';
import { Button } from '@/components/ui/button';
import { ErrorAlert } from '@/components/ui/error-alert';
import { ActivateRoutineDialog } from './activate-routine-dialog';

function useRoutineMutation() {
  const router = useRouter();
  const handleApiError = useApiErrorHandler();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (mutation: () => Promise<void>): Promise<boolean> => {
    setPending(true);
    setError(null);
    try {
      await mutation();
      return true;
    } catch (mutationError) {
      setError(handleApiError(mutationError));
      return false;
    } finally {
      setPending(false);
    }
  };

  return { router, pending, error, run };
}

function editHref(routine: Routine): string {
  return `/dashboard/patients/${routine.patientId}/routines/${routine.id}/edit`;
}

function DeleteRoutineButton({
  routine,
  pending,
  onDelete,
  className,
}: {
  routine: Routine;
  pending: boolean;
  onDelete: () => void;
  className?: string;
}) {
  const t = useTranslations('common');

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={() => {
        if (confirm(t('routineDetail.confirmDeleteRoutine', { name: routine.name }))) onDelete();
      }}
      disabled={pending}
      className={`text-sm font-medium text-red-600 hover:text-red-700 hover:bg-red-50 ${className ?? ''}`}
    >
      <span className="material-symbols-outlined text-[18px]">delete</span>
      <span className="hidden sm:inline">{t('buttons.delete')}</span>
    </Button>
  );
}

export function ActiveRoutineActions({ routine }: { routine: Routine }) {
  const t = useTranslations('common');
  const { router, pending, error, run } = useRoutineMutation();

  const cloneAndEdit = () =>
    run(async () => {
      const cloned = await cloneRoutine(routine.id);
      router.push(editHref(cloned));
    });

  const remove = () => run(() => deleteRoutine(routine.id)).then((done) => done && router.refresh());

  return (
    <div className="border-t border-[#e7f3f2] pt-3 md:pt-4 mt-3 md:mt-4 space-y-3">
      <ErrorAlert message={error} />
      <div className="flex flex-wrap items-center gap-2 md:gap-3">
        <Link
          href={editHref(routine)}
          className="inline-flex items-center gap-1 px-2 md:px-3 py-1.5 text-sm font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
        >
          <span className="material-symbols-outlined text-[18px]">edit</span>
          <span className="hidden sm:inline">{t('buttons.edit')}</span>
        </Link>
        <Button
          variant="ghost"
          size="sm"
          onClick={cloneAndEdit}
          disabled={pending}
          className="text-sm font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100"
        >
          <span className="material-symbols-outlined text-[18px]">content_copy</span>
          <span className="hidden sm:inline">{t('routineDetail.clone')}</span>
        </Button>
        <DeleteRoutineButton routine={routine} pending={pending} onDelete={remove} className="ml-auto" />
      </div>
    </div>
  );
}

export function DraftRoutineActions({ draft, currentActive }: { draft: Routine; currentActive: Routine | null }) {
  const t = useTranslations('common');
  const { router, pending, error, run } = useRoutineMutation();
  const [confirmingActivation, setConfirmingActivation] = useState(false);
  const [activating, setActivating] = useState(false);
  const [activationError, setActivationError] = useState<string | null>(null);
  const handleApiError = useApiErrorHandler();

  const remove = () => run(() => deleteRoutine(draft.id)).then((done) => done && router.refresh());

  const openActivation = () => {
    setActivationError(null);
    setConfirmingActivation(true);
  };

  const confirmActivation = async () => {
    setActivating(true);
    setActivationError(null);
    try {
      await activateRoutine(draft.id);
      setConfirmingActivation(false);
      router.refresh();
    } catch (activateError) {
      setActivationError(handleApiError(activateError));
    } finally {
      setActivating(false);
    }
  };

  return (
    <div className="flex flex-col items-end gap-2 shrink-0">
      <div className="flex flex-wrap items-center gap-2">
        <Link
          href={editHref(draft)}
          className="inline-flex items-center gap-1 px-3 py-1.5 text-sm font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
        >
          <span className="material-symbols-outlined text-[18px]">edit</span>
          {t('buttons.edit')}
        </Link>
        <Button
          size="sm"
          onClick={openActivation}
          disabled={pending || activating}
          className="bg-brand hover:bg-brand-hover text-white text-sm font-semibold"
        >
          <span className="material-symbols-outlined text-[18px]">play_circle</span>
          {t('routineDetail.activate')}
        </Button>
        <DeleteRoutineButton routine={draft} pending={pending} onDelete={remove} />
      </div>
      <ErrorAlert message={error} />

      {confirmingActivation && (
        <ActivateRoutineDialog
          draft={draft}
          currentActive={currentActive}
          pending={activating}
          error={activationError}
          onConfirm={confirmActivation}
          onCancel={() => setConfirmingActivation(false)}
        />
      )}
    </div>
  );
}
