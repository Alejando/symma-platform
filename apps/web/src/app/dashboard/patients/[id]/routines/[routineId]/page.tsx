import { redirect } from "next/navigation";
import { useTranslations } from "next-intl";
import type { RoutineHistoryItem, RoutineHistoryResponse, RoutineStatsResponse, Routine } from "@symma/shared-types";
import { RoutineStatsCards } from "@/components/analytics/RoutineStatsCards";
import { SESSION_HISTORY_PAGE_SIZE, SessionHistoryTable } from "@/components/analytics/SessionHistoryTable";
import { ProgressChart } from "@/components/analytics/ProgressChart";
import type { SessionChartPoint, ExerciseOption } from "@/components/analytics/ProgressChart";
import { ItemThresholdsSummary } from "@/components/routines/item-thresholds-summary";
import { RoutinePeriod } from "@/components/routines/routine-period";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EnumLabel } from "@/components/ui/enum-label";
import { LoadFailure } from "@/components/ui/load-failure";
import { lastPage } from "@/components/ui/pagination";
import { getAllRoutineHistory, getPatientRoutine, getRoutineHistory, getRoutineStats } from "@/lib/server/api";
import { loadPageData } from "@/lib/server/page-data";
import { getSessionColor } from "@/lib/session-colors";
import { hrefWithParams, pageParam, type SearchParamsRecord } from "@/lib/search-params";

interface RoutineAnalyticsPageProps {
  params: Promise<{ id: string; routineId: string }>;
  searchParams: Promise<SearchParamsRecord>;
}

export default async function RoutineAnalyticsPage({ params, searchParams }: RoutineAnalyticsPageProps) {
  const { id: patientId, routineId } = await params;
  const query = await searchParams;
  const page = pageParam(query.page);

  const result = await loadPageData(() =>
    Promise.all([
      getPatientRoutine(patientId, routineId),
      getRoutineStats(routineId),
      getAllRoutineHistory(routineId),
      getRoutineHistory(routineId, { page, limit: SESSION_HISTORY_PAGE_SIZE }),
    ]),
  );

  if (result.status === "failed") {
    return <LoadFailure error={result.error} className="m-8" />;
  }

  const [routine, stats, fullHistory, historyPage] = result.data;
  const lastHistoryPage = lastPage(historyPage.total, SESSION_HISTORY_PAGE_SIZE);
  if (page > lastHistoryPage) {
    redirect(hrefWithParams(`/dashboard/patients/${patientId}/routines/${routineId}`, query, { page: lastHistoryPage }));
  }

  return (
    <RoutineAnalytics
      patientId={patientId}
      routine={routine}
      stats={stats}
      fullHistory={fullHistory}
      historyPage={historyPage}
      page={page}
      searchParams={query}
    />
  );
}

function toChartSessions(history: RoutineHistoryItem[]): SessionChartPoint[] {
  return history.map((session, index) => ({
    id: session.id,
    date: session.date,
    score: session.score,
    durationSeconds: session.durationSeconds,
    color: getSessionColor(index),
    items: session.items,
  }));
}

function exercisesPracticed(history: RoutineHistoryItem[]): ExerciseOption[] {
  const namesById = new Map<string, string>();
  for (const session of history) {
    for (const item of session.items) {
      if (!namesById.has(item.exerciseId)) namesById.set(item.exerciseId, item.exerciseName);
    }
  }
  return Array.from(namesById, ([id, name]) => ({ id, name }));
}

interface RoutineAnalyticsProps {
  patientId: string;
  routine: Routine;
  stats: RoutineStatsResponse;
  fullHistory: RoutineHistoryItem[];
  historyPage: RoutineHistoryResponse;
  page: number;
  searchParams: SearchParamsRecord;
}

function RoutineAnalytics({ patientId, routine, stats, fullHistory, historyPage, page, searchParams }: RoutineAnalyticsProps) {
  const t = useTranslations('common');

  return (
    <div className="flex-1 space-y-4 p-8 pt-6">
      <div className="flex items-center justify-between space-y-2">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">{t('analytics.routineAnalytics')}</h2>
          <p className="text-muted-foreground">
            {t('analytics.detailedMetrics')}
          </p>
        </div>
        <div className="flex items-center space-x-2">
          <Badge variant="outline">
            <RoutinePeriod routine={routine} />
          </Badge>
          <Badge>
            <EnumLabel enumName="RoutineStatus" value={routine.status} />
          </Badge>
        </div>
      </div>

      <RoutineStatsCards stats={stats.summary} averageSymmetry={stats.averageSymmetry} />

      <div className="grid gap-4 md:grid-cols-7">
        <div className="col-span-4 md:col-span-5">
          <ProgressChart data={stats.chartData} sessions={toChartSessions(fullHistory)} exercises={exercisesPracticed(fullHistory)} />
        </div>
        <div className="col-span-4 md:col-span-2">
          <Card className="h-full">
            <CardHeader>
              <CardTitle>{t('analytics.prescribedExercises')}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {routine.items?.map((item) => (
                  <div key={item.id} className="flex items-center">
                    <div className="ml-4 space-y-1">
                      <p className="text-sm font-medium leading-none">{item.exercise?.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {t('analytics.setsByReps', { sets: item.sets, reps: item.repsPerSet })}
                      </p>
                      <ItemThresholdsSummary item={item} className="text-xs text-muted-foreground" />
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <SessionHistoryTable
        patientId={patientId}
        routineId={routine.id}
        sessions={historyPage.data}
        page={page}
        total={historyPage.total}
        searchParams={searchParams}
      />
    </div>
  );
}
