'use client';

import { useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import type { CreatePatientDto, Patient, UpdatePatientDto } from '@symma/shared-types';
import { createPatient, deletePatient, updatePatient } from '@/lib/api';
import { useApiErrorHandler } from '@/hooks/use-api-error-handler';
import { useCloseOnEscape } from '@/hooks/use-close-on-escape';
import { CREATE_DIALOG_ACTION } from '@/lib/search-params';
import { Button } from '@/components/ui/button';
import { ErrorAlert } from '@/components/ui/error-alert';
import { PatientDialog } from './patient-dialog';
import { PatientTable } from './patient-table';

export function PatientDirectory({ patients }: { patients: Patient[] }) {
  const t = useTranslations('common');
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const handleApiError = useApiErrorHandler();
  const [editing, setEditing] = useState<Patient | null>(null);
  const [archiving, setArchiving] = useState<Patient | null>(null);
  const [archiveError, setArchiveError] = useState<string | null>(null);
  const [archiveInFlight, setArchiveInFlight] = useState(false);
  useCloseOnEscape(() => setArchiving(null), !!archiving && !archiveInFlight);
  const creating = searchParams.get('action') === CREATE_DIALOG_ACTION;

  const closeDialog = () => {
    setEditing(null);
    if (creating) {
      const params = new URLSearchParams(searchParams.toString());
      params.delete('action');
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    }
  };

  const save = async (data: CreatePatientDto | UpdatePatientDto) => {
    if (editing) {
      await updatePatient(editing.id, data);
    } else {
      await createPatient(data as CreatePatientDto);
    }
  };

  const startArchive = (patient: Patient) => {
    setArchiveError(null);
    setArchiving(patient);
  };

  const confirmArchive = async () => {
    if (!archiving) return;
    setArchiveInFlight(true);
    try {
      await deletePatient(archiving.id);
      setArchiving(null);
      router.refresh();
    } catch (error) {
      setArchiveError(handleApiError(error));
    } finally {
      setArchiveInFlight(false);
    }
  };

  return (
    <>
      <PatientTable patients={patients} onEdit={setEditing} onDelete={startArchive} />

      <PatientDialog isOpen={creating || !!editing} onClose={closeDialog} patient={editing} onSubmit={save} />

      {archiving && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50" onClick={() => setArchiving(null)} />
          <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-md m-4 p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="h-12 w-12 rounded-full bg-red-100 flex items-center justify-center">
                <span className="material-symbols-outlined text-red-600 text-2xl">warning</span>
              </div>
              <div>
                <h3 className="font-bold text-lg text-gray-900">{t('patients.archiveTitle')}</h3>
                <p className="text-sm text-gray-500">{t('patients.archiveDescription')}</p>
              </div>
            </div>
            <p className="text-gray-600 mb-6">
              {t('patients.archiveConfirm', { name: `${archiving.firstName} ${archiving.lastName}` })}
            </p>
            <ErrorAlert message={archiveError} className="mb-4" />
            <div className="flex justify-end gap-3">
              <Button variant="ghost" onClick={() => setArchiving(null)} className="text-sm font-medium text-gray-700">
                {t('buttons.cancel')}
              </Button>
              <Button variant="destructive" onClick={confirmArchive} disabled={archiveInFlight} className="text-sm font-bold">
                {t('buttons.archivePatient')}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
