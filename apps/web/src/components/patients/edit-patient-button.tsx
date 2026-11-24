'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import type { Patient, UpdatePatientDto } from '@symma/shared-types';
import { updatePatient } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { PatientDialog } from './patient-dialog';

export function EditPatientButton({ patient }: { patient: Patient }) {
  const t = useTranslations('common');
  const [isOpen, setIsOpen] = useState(false);

  const save = async (data: UpdatePatientDto) => {
    await updatePatient(patient.id, data);
  };

  return (
    <>
      <Button variant="outline" onClick={() => setIsOpen(true)} className="text-sm font-medium text-gray-700">
        <span className="material-symbols-outlined text-lg">edit</span>
        <span className="inline">{t('buttons.edit')}</span>
      </Button>
      <PatientDialog isOpen={isOpen} onClose={() => setIsOpen(false)} patient={patient} onSubmit={save} />
    </>
  );
}
