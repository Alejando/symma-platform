import { useTranslations } from 'next-intl';
import type { RoutineItem } from '@symma/shared-types';
import { usePercentFormatter } from '@/hooks/use-percent-formatter';

type ThresholdsOf = Pick<RoutineItem, 'engageThreshold' | 'releaseThreshold'>;

export function ItemThresholdsSummary({ item, className }: { item: ThresholdsOf; className?: string }) {
  const t = useTranslations('common');
  const formatPercent = usePercentFormatter();

  if (item.engageThreshold == null && item.releaseThreshold == null) {
    return null;
  }

  const describe = (fraction: number | null | undefined) => {
    if (fraction == null) return t('routines.defaultThreshold');
    const percent = Math.round(fraction * 1000) / 10;
    return formatPercent(percent, Number.isInteger(percent) ? 0 : 1);
  };

  return (
    <p className={className}>
      {t('routines.thresholdsSummary', {
        engage: describe(item.engageThreshold),
        release: describe(item.releaseThreshold),
      })}
    </p>
  );
}
