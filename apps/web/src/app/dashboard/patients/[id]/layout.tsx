import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { Patient, PatientStatus } from '@symma/shared-types';
import { getPatient } from '@/lib/server/api';
import { loadPageData } from '@/lib/server/page-data';
import { ageInYears } from '@/lib/patient-age';
import { EditPatientButton } from '@/components/patients/edit-patient-button';
import { PatientPhotoControl } from '@/components/patients/patient-photo-control';
import { PatientTabs } from '@/components/patients/patient-tabs';
import { EnumLabel } from '@/components/ui/enum-label';
import { LoadFailure } from '@/components/ui/load-failure';

const PATIENT_STATUS_BADGE_STYLES: Record<PatientStatus, string> = {
  ACTIVE: 'bg-brand text-white',
  INACTIVE: 'bg-gray-200 text-gray-800',
  ARCHIVED: 'bg-red-100 text-red-800',
};

export default async function PatientLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const result = await loadPageData(() => getPatient(id));

  if (result.status === 'failed') {
    return <LoadFailure error={result.error} className="m-8" />;
  }

  return <PatientProfile patient={result.data}>{children}</PatientProfile>;
}

function PatientProfile({ patient, children }: { patient: Patient; children: React.ReactNode }) {
  const t = useTranslations('common');
  const id = patient.id;

  return (
    <div className="flex flex-col h-full bg-slate-50">
      {/* Profile Header */}
      <div className="bg-white border-b border-[#e7f3f2] px-4 md:px-8 py-4 md:py-6">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          {/* Patient Info */}
          <div className="flex items-center gap-4 md:gap-6">
            <PatientPhotoControl
              key={patient.id}
              patientId={patient.id}
              patientName={`${patient.firstName} ${patient.lastName}`}
              photoUrl={patient.photoUrl}
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 md:gap-3 mb-1 flex-wrap">
                <h1 className="text-xl md:text-2xl font-bold text-[#0d1b1a] truncate">
                  {patient.firstName} {patient.lastName}
                </h1>
                <span className={`text-xs font-medium px-2 py-0.5 rounded-full shrink-0 ${PATIENT_STATUS_BADGE_STYLES[patient.status]}`}>
                  <EnumLabel enumName="PatientStatus" value={patient.status} />
                </span>
              </div>
              <div className="flex items-center gap-3 md:gap-4 text-sm text-gray-500 flex-wrap">
                <div className="flex items-center gap-1">
                  <span className="material-symbols-outlined text-base md:text-lg">calendar_today</span>
                  <span>{patient.dateOfBirth ? t('patientLayout.yrs', { age: ageInYears(patient.dateOfBirth) }) : t('labels.notAvailable')}</span>
                </div>
                <div className="flex items-center gap-1">
                  <span className="material-symbols-outlined text-base md:text-lg">wc</span>
                  <span className="capitalize">{patient.gender ? <EnumLabel enumName="Gender" value={patient.gender} /> : '-'}</span>
                </div>
                {patient.diagnosis && (
                  <div className="hidden sm:flex items-center gap-1">
                    <span className="material-symbols-outlined text-base md:text-lg">medical_services</span>
                    <span>{patient.diagnosis}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-2 md:gap-3 shrink-0 justify-end">
            <EditPatientButton patient={patient} />
            <Link
              href={`/dashboard/patients/${id}/routines/new`}
              className="flex items-center justify-center gap-1 md:gap-2 px-3 md:px-4 py-2 text-sm font-medium text-white bg-brand rounded-lg hover:bg-brand-hover transition-colors shadow-sm"
            >
              <span className="material-symbols-outlined text-lg">add</span>
              <span className="inline">{t('patientLayout.assignRoutine')}</span>
            </Link>
          </div>
        </div>

        <PatientTabs
          tabs={[
            { name: t('patientLayout.overview'), href: `/dashboard/patients/${id}` },
            { name: t('nav.routines'), href: `/dashboard/patients/${id}/routines` },
          ]}
        />
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-auto p-4 md:p-8">
        {children}
      </div>

    </div>
  );
}
