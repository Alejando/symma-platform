import Link from "next/link";
import { useTranslations } from "next-intl";
import { Eye } from "lucide-react";
import type { RoutineHistoryItem } from "@symma/shared-types";
import { usePercentFormatter } from "@/hooks/use-percent-formatter";
import { useDateFormatter } from "@/hooks/use-date-formatter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { SearchParamsRecord } from "@/lib/search-params";

export const SESSION_HISTORY_PAGE_SIZE = 20;

interface SessionHistoryTableProps {
  patientId: string;
  routineId: string;
  sessions: RoutineHistoryItem[];
  page: number;
  total: number;
  searchParams?: SearchParamsRecord;
}

export function SessionHistoryTable({ patientId, routineId, sessions, page, total, searchParams }: SessionHistoryTableProps) {
  const t = useTranslations('common');
  const formatPercent = usePercentFormatter();
  const formatDate = useDateFormatter();
  const routinePath = `/dashboard/patients/${patientId}/routines/${routineId}`;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('analytics.sessionHistory')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('analytics.date')}</TableHead>
              <TableHead>{t('routineDetail.duration')}</TableHead>
              <TableHead>{t('analytics.score')}</TableHead>
              <TableHead className="text-right">{t('labels.actions')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sessions.map((session) => (
              <TableRow key={session.id}>
                <TableCell>{formatDate.longDate(session.date)}</TableCell>
                <TableCell>{t('analytics.min', { minutes: Math.floor(session.durationSeconds / 60) })}</TableCell>
                <TableCell>{formatPercent(session.score)}</TableCell>
                <TableCell className="text-right">
                  <Button asChild size="icon" variant="ghost" title={t('analytics.viewDetails')}>
                    <Link href={`${routinePath}/sessions/${session.id}`}>
                      <Eye className="h-4 w-4" />
                    </Link>
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <Pagination
          page={page}
          limit={SESSION_HISTORY_PAGE_SIZE}
          total={total}
          pathname={routinePath}
          searchParams={searchParams}
        />
      </CardContent>
    </Card>
  );
}
