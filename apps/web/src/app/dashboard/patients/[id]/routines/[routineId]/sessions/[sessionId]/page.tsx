import Link from "next/link";
import { Fragment } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { SessionDetailResponse } from "@symma/shared-types";
import { getPatientRoutineSession } from "@/lib/server/api";
import { loadPageData } from "@/lib/server/page-data";
import { AuthenticationError, describeApiError } from "@/lib/errors";
import { usePercentFormatter } from "@/hooks/use-percent-formatter";
import { useDateFormatter } from "@/hooks/use-date-formatter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { RetryButton } from "@/components/ui/retry-button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SessionExpired } from "@/components/auth/session-expired";
import { BestAttemptGallery } from "@/components/sessions/best-attempt-gallery";
import { RepSeriesChart } from "@/components/sessions/rep-series-chart";
import { SessionCalibrationCard } from "@/components/sessions/session-calibration-card";

interface SessionDetailPageProps {
  params: Promise<{ id: string; routineId: string; sessionId: string }>;
}

export default async function SessionDetailPage({ params }: SessionDetailPageProps) {
  const { id: patientId, routineId, sessionId } = await params;
  const result = await loadPageData(() => getPatientRoutineSession(patientId, routineId, sessionId));

  if (result.status === "failed") {
    return result.error instanceof AuthenticationError ? <SessionExpired /> : <SessionLoadFailure error={result.error} />;
  }

  return <SessionDetail patientId={patientId} routineId={routineId} sessionDetail={result.data} />;
}

function scoreBadgeClass(score: number): string {
  if (score >= 70) {
    return "bg-emerald-100 text-emerald-700";
  }

  if (score >= 50) {
    return "bg-amber-100 text-amber-700";
  }

  return "bg-rose-100 text-rose-700";
}

function extractRepSeries(seriesData: unknown): number[] {
  if (!seriesData || typeof seriesData !== "object") {
    return [];
  }

  const candidate = (seriesData as { reps?: unknown }).reps;

  if (!Array.isArray(candidate)) {
    return [];
  }

  return candidate.filter((value): value is number => typeof value === "number");
}

function SessionLoadFailure({ error }: { error: unknown }) {
  const t = useTranslations('common');
  const tErrors = useTranslations('errors');

  return (
    <div className="flex-1 space-y-4 p-8 pt-6">
      <Card>
        <CardHeader>
          <CardTitle>{t('sessionDetail.unableToLoad')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p role="alert" className="text-sm text-muted-foreground">{describeApiError(error, (key) => tErrors(key))}</p>
          <RetryButton label={t('sessionDetail.retry')} />
        </CardContent>
      </Card>
    </div>
  );
}

function SessionNavigationLink({ href, children }: { href: string | null; children: React.ReactNode }) {
  if (!href) {
    return (
      <Button disabled variant="outline">
        {children}
      </Button>
    );
  }

  return (
    <Button asChild variant="outline">
      <Link href={href}>{children}</Link>
    </Button>
  );
}

interface SessionDetailProps {
  patientId: string;
  routineId: string;
  sessionDetail: SessionDetailResponse;
}

function SessionDetail({ patientId, routineId, sessionDetail }: SessionDetailProps) {
  const t = useTranslations('common');
  const formatPercent = usePercentFormatter();
  const format = useFormatter();
  const formatDate = useDateFormatter();
  const formatDecimal = (value: number) =>
    format.number(value, { minimumFractionDigits: 1, maximumFractionDigits: 1 });

  const previousHref = sessionDetail.navigation.previousSessionId
    ? `/dashboard/patients/${patientId}/routines/${routineId}/sessions/${sessionDetail.navigation.previousSessionId}`
    : null;
  const nextHref = sessionDetail.navigation.nextSessionId
    ? `/dashboard/patients/${patientId}/routines/${routineId}/sessions/${sessionDetail.navigation.nextSessionId}`
    : null;

  return (
    <div className="flex-1 space-y-4 p-8 pt-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">{t('sessionDetail.title')}</h2>
          <p className="text-muted-foreground">{t('sessionDetail.description')}</p>
        </div>
        <Button asChild variant="outline">
          <Link href={`/dashboard/patients/${patientId}/routines/${routineId}`}>{t('sessionDetail.backToAnalytics')}</Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t('sessionDetail.sessionMetadata')}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3 text-sm">
          <Badge variant="outline">{formatDate.longDate(sessionDetail.date)}</Badge>
          <Badge variant="outline">{t('analytics.min', { minutes: Math.floor(sessionDetail.durationSeconds / 60) })}</Badge>
          <Badge className={scoreBadgeClass(sessionDetail.score)}>{formatPercent(sessionDetail.score)}</Badge>
          <Badge variant="outline">{sessionDetail.isSynced ? t('sessionDetail.synced') : t('sessionDetail.pendingSync')}</Badge>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('sessionDetail.exerciseBreakdown')}</CardTitle>
        </CardHeader>
        <CardContent>
          {sessionDetail.items.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('sessionDetail.noExerciseData')}</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('sessionDetail.exercise')}</TableHead>
                  <TableHead>{t('labels.reps')}</TableHead>
                  <TableHead>{t('sessionDetail.accuracy')}</TableHead>
                  <TableHead>{t('sessionDetail.symmetry')}</TableHead>
                  <TableHead>{t('sessionDetail.averageHold')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sessionDetail.items.map((item) => {
                  const repSeries = extractRepSeries(item.seriesData);

                  return (
                    <Fragment key={item.id}>
                      <TableRow>
                        <TableCell>{item.exerciseName}</TableCell>
                        <TableCell>{item.repsCompleted}</TableCell>
                        <TableCell>
                          {item.averageAccuracy === null ? t('labels.notAvailable') : formatPercent(item.averageAccuracy, 1)}
                        </TableCell>
                        <TableCell>
                          {item.symmetryScore === null ? t('labels.notAvailable') : formatPercent(item.symmetryScore, 1)}
                        </TableCell>
                        <TableCell>
                          {item.averageHoldSeconds === null
                            ? t('labels.notAvailable')
                            : t('sessionDetail.holdSeconds', { value: formatDecimal(item.averageHoldSeconds) })}
                        </TableCell>
                      </TableRow>
                      {repSeries.length > 0 ? (
                        <TableRow>
                          <TableCell colSpan={5}>
                            <details>
                              <summary className="cursor-pointer text-xs text-muted-foreground">
                                {t('sessionDetail.viewRepSeries')}
                              </summary>
                              <RepSeriesChart series={repSeries} />
                            </details>
                          </TableCell>
                        </TableRow>
                      ) : null}
                    </Fragment>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {sessionDetail.items.length > 0 && <BestAttemptGallery items={sessionDetail.items} />}

      <SessionCalibrationCard calibration={sessionDetail.calibration} />

      <div className="flex items-center justify-between">
        <SessionNavigationLink href={previousHref}>
          <ChevronLeft className="mr-2 h-4 w-4" />
          {t('sessionDetail.previousSession')}
        </SessionNavigationLink>
        <SessionNavigationLink href={nextHref}>
          {t('sessionDetail.nextSession')}
          <ChevronRight className="ml-2 h-4 w-4" />
        </SessionNavigationLink>
      </div>
    </div>
  );
}
