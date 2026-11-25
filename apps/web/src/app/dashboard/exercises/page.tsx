import Link from 'next/link';
import { redirect } from 'next/navigation';
import { useTranslations } from 'next-intl';
import type { Exercise, PaginatedResponse } from '@symma/shared-types';
import { auth } from '@/auth';
import { getExercises } from '@/lib/server/api';
import { loadPageData } from '@/lib/server/page-data';
import { CREATE_DIALOG_ACTION, hrefWithParams, pageParam, type SearchParamsRecord } from '@/lib/search-params';
import { LoadFailure } from '@/components/ui/load-failure';
import { Pagination, lastPage } from '@/components/ui/pagination';
import { ExerciseLibrary } from './components/exercise-library';

const PAGE_SIZE = 20;
const EXERCISES_PATH = '/dashboard/exercises';

export default async function ExercisesPage({ searchParams }: { searchParams: Promise<SearchParamsRecord> }) {
  const query = await searchParams;
  const page = pageParam(query.page);
  const [session, result] = await Promise.all([auth(), loadPageData(() => getExercises({ page, limit: PAGE_SIZE }))]);

  if (result.status === 'loaded' && result.data.total > 0 && page > lastPage(result.data.total, PAGE_SIZE)) {
    redirect(hrefWithParams(EXERCISES_PATH, query, { page: lastPage(result.data.total, PAGE_SIZE) }));
  }

  return (
    <ExercisesView
      query={query}
      page={page}
      canEditCatalog={session?.user?.role === 'ADMIN'}
      exercises={result.status === 'loaded' ? result.data : null}
      loadError={result.status === 'failed' ? result.error : null}
    />
  );
}

interface ExercisesViewProps {
  query: SearchParamsRecord;
  page: number;
  canEditCatalog: boolean;
  exercises: PaginatedResponse<Exercise> | null;
  loadError: unknown;
}

function ExercisesView({ query, page, canEditCatalog, exercises, loadError }: ExercisesViewProps) {
  const t = useTranslations('common');

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-[#0d1b1a]">{t('exercises.title')}</h1>
          <p className="text-gray-500 mt-1">{t('exercises.subtitle')}</p>
        </div>
        {canEditCatalog && (
          <Link
            href={hrefWithParams(EXERCISES_PATH, query, { action: CREATE_DIALOG_ACTION })}
            scroll={false}
            className="inline-flex items-center justify-center gap-2 h-9 px-4 rounded-md text-sm bg-brand text-white hover:bg-brand-hover font-medium shadow-sm"
          >
            <span className="material-symbols-outlined text-[20px]">add</span>
            {t('buttons.addExercise')}
          </Link>
        )}
      </div>

      {!canEditCatalog && (
        <p className="mb-6 rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-700">
          {t('exercises.readOnlyNotice')}
        </p>
      )}

      {loadError ? <LoadFailure error={loadError} className="mb-6" /> : null}

      {exercises && (
        <>
          <ExerciseLibrary exercises={exercises.data} canEditCatalog={canEditCatalog} />
          <div className="mt-6">
            <Pagination page={page} limit={PAGE_SIZE} total={exercises.total} pathname={EXERCISES_PATH} searchParams={query} />
          </div>
        </>
      )}
    </div>
  );
}
