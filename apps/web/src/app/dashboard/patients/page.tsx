import Link from 'next/link';
import { redirect } from 'next/navigation';
import { useTranslations } from 'next-intl';
import type { PaginatedResponse, Patient } from '@symma/shared-types';
import { getPatients } from '@/lib/server/api';
import { loadPageData } from '@/lib/server/page-data';
import {
  CREATE_DIALOG_ACTION,
  firstParam,
  hrefWithParams,
  pageParam,
  type SearchParamsRecord,
} from '@/lib/search-params';
import { PatientDirectory } from '@/components/patients/patient-directory';
import { PatientSearchField } from '@/components/patients/patient-search-field';
import { LoadFailure } from '@/components/ui/load-failure';
import { Pagination, lastPage } from '@/components/ui/pagination';

const PAGE_SIZE = 20;
const PATIENTS_PATH = '/dashboard/patients';

export default async function PatientsPage({ searchParams }: { searchParams: Promise<SearchParamsRecord> }) {
  const query = await searchParams;
  const page = pageParam(query.page);
  const search = firstParam(query.search)?.trim() ?? '';

  const result = await loadPageData(() => getPatients({ page, limit: PAGE_SIZE, search: search || undefined }));

  if (result.status === 'loaded' && result.data.total > 0 && page > lastPage(result.data.total, PAGE_SIZE)) {
    redirect(hrefWithParams(PATIENTS_PATH, query, { page: lastPage(result.data.total, PAGE_SIZE) }));
  }

  return (
    <PatientsView
      query={query}
      page={page}
      search={search}
      patients={result.status === 'loaded' ? result.data : null}
      loadError={result.status === 'failed' ? result.error : null}
    />
  );
}

interface PatientsViewProps {
  query: SearchParamsRecord;
  page: number;
  search: string;
  patients: PaginatedResponse<Patient> | null;
  loadError: unknown;
}

function PatientsView({ query, page, search, patients, loadError }: PatientsViewProps) {
  const t = useTranslations('common');

  return (
    <div className="max-w-[1200px] mx-auto flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-[#0d1b1a] tracking-tight">
            {t('patients.title')}
          </h1>
          <p className="text-brand-muted mt-1 font-medium text-sm md:text-base">
            {t('patients.subtitle')}
          </p>
        </div>
        <Link
          href={hrefWithParams(PATIENTS_PATH, query, { action: CREATE_DIALOG_ACTION })}
          scroll={false}
          className="inline-flex items-center justify-center gap-2 h-9 px-4 rounded-md text-sm bg-brand hover:bg-brand-hover text-white font-semibold shadow-sm shrink-0"
        >
          <span className="material-symbols-outlined text-xl">person_add</span>
          <span>{t('buttons.addPatient')}</span>
        </Link>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <PatientSearchField initialSearch={search} />
        <div className="flex items-center gap-2 text-sm text-gray-500 bg-white px-4 py-2 rounded-lg border border-gray-200">
          <span className="material-symbols-outlined text-lg">group</span>
          <span>
            {t.rich('labels.patientCount', {
              count: patients?.total ?? 0,
              number: (chunks) => <strong className="text-gray-900">{chunks}</strong>,
              unit: (chunks) => chunks,
            })}
          </span>
        </div>
      </div>

      {loadError ? <LoadFailure error={loadError} /> : null}

      {patients && (
        <>
          <PatientDirectory patients={patients.data} />
          <Pagination page={page} limit={PAGE_SIZE} total={patients.total} pathname={PATIENTS_PATH} searchParams={query} />
        </>
      )}
    </div>
  );
}
