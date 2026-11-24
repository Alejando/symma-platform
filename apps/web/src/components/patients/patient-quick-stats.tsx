import { useTranslations } from 'next-intl';
import type { PatientStatsResponse } from '@symma/shared-types';
import { usePercentFormatter } from '@/hooks/use-percent-formatter';
import { useDateFormatter } from '@/hooks/use-date-formatter';
import { LoadFailure } from '@/components/ui/load-failure';

interface StatTileProps {
  icon: string;
  label: string;
  value: string | number | null;
  emptyText: string;
}

function StatTile({ icon, label, value, emptyText }: StatTileProps) {
  return (
    <div className="bg-brand/5 p-4 rounded-lg text-center">
      <span className="material-symbols-outlined text-brand text-2xl mb-1">{icon}</span>
      {value === null ? (
        <p className="text-sm font-medium text-gray-600 py-1">{emptyText}</p>
      ) : (
        <p className="text-2xl font-bold text-[#0d1b1a]">{value}</p>
      )}
      <p className="text-xs text-gray-500 font-medium uppercase">{label}</p>
    </div>
  );
}

export type PatientStatsResult = { stats: PatientStatsResponse } | { error: unknown };

export function PatientQuickStats({ result }: { result: PatientStatsResult }) {
  const t = useTranslations('common');
  const formatPercent = usePercentFormatter();
  const formatDate = useDateFormatter();
  const stats = 'stats' in result ? result.stats : null;

  return (
    <div className="bg-white border border-[#e7f3f2] rounded-xl p-4 md:p-6 shadow-sm">
      <h3 className="text-base md:text-lg font-semibold text-[#0d1b1a] mb-3 md:mb-4">
        {t('patientDetail.quickStats')}
      </h3>
      {'error' in result && <LoadFailure error={result.error} />}
      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatTile
            icon="check_circle"
            label={t('patientDetail.adherence')}
            value={stats.adherencePercent === null ? null : formatPercent(stats.adherencePercent)}
            emptyText={t('patientDetail.noActiveRoutine')}
          />
          <StatTile
            icon="fitness_center"
            label={t('patientDetail.sessionsCompleted')}
            value={stats.sessionsCompleted}
            emptyText={t('patientDetail.noSessionsYet')}
          />
          <StatTile
            icon="event"
            label={t('patientDetail.lastSession')}
            value={stats.lastSessionAt === null ? null : formatDate.mediumDate(stats.lastSessionAt)}
            emptyText={t('patientDetail.noSessionsYet')}
          />
        </div>
      )}
    </div>
  );
}
