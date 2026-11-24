import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { hrefWithParams, type SearchParamsRecord } from '@/lib/search-params';

interface PaginationProps {
  page: number;
  limit: number;
  total: number;
  pathname: string;
  searchParams?: SearchParamsRecord;
  pageParamName?: string;
}

export function lastPage(total: number, limit: number): number {
  return Math.max(1, Math.ceil(total / limit));
}

export function Pagination({ page, limit, total, pathname, searchParams = {}, pageParamName = 'page' }: PaginationProps) {
  const t = useTranslations('common.pagination');
  const totalPages = lastPage(total, limit);

  if (total === 0) return null;

  const start = (page - 1) * limit + 1;
  const end = Math.min(page * limit, total);
  const hrefForPage = (target: number) => hrefWithParams(pathname, searchParams, { [pageParamName]: target });

  return (
    <nav className="flex flex-col sm:flex-row items-center justify-between gap-3 text-sm text-gray-700">
      <p>{t('showing', { start, end, total })}</p>
      <div className="flex items-center gap-2">
        <PageLink href={page > 1 ? hrefForPage(page - 1) : null} label={t('previous')} />
        <span>{t('page', { current: page, total: totalPages })}</span>
        <PageLink href={page < totalPages ? hrefForPage(page + 1) : null} label={t('next')} />
      </div>
    </nav>
  );
}

function PageLink({ href, label }: { href: string | null; label: string }) {
  if (!href) {
    return (
      <Button variant="outline" size="sm" disabled>
        {label}
      </Button>
    );
  }

  return (
    <Button variant="outline" size="sm" asChild>
      <Link href={href} scroll={false}>
        {label}
      </Link>
    </Button>
  );
}
