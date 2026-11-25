import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/render-with-intl";
import RoutineAnalyticsPage from "./page";

const mockGetPatientRoutine = vi.fn();
const mockGetRoutineStats = vi.fn();
const mockGetRoutineHistory = vi.fn();
const mockGetAllRoutineHistory = vi.fn();

const mockRedirect = vi.fn((href: string) => {
  throw new Error(`NEXT_REDIRECT ${href}`);
});

vi.mock("next/navigation", () => ({
  redirect: (href: string) => mockRedirect(href),
}));

vi.mock("@/lib/server/api", () => ({
  getPatientRoutine: (...args: unknown[]) => mockGetPatientRoutine(...args),
  getRoutineStats: (...args: unknown[]) => mockGetRoutineStats(...args),
  getRoutineHistory: (...args: unknown[]) => mockGetRoutineHistory(...args),
  getAllRoutineHistory: (...args: unknown[]) => mockGetAllRoutineHistory(...args),
}));

vi.mock("@/components/analytics/RoutineStatsCards", () => ({
  RoutineStatsCards: () => <div>stats</div>,
}));

vi.mock("@/components/analytics/ProgressChart", () => ({
  ProgressChart: () => <div>chart</div>,
}));

async function renderPage(query: Record<string, string> = {}) {
  return renderWithIntl(
    await RoutineAnalyticsPage({
      params: Promise.resolve({ id: "patient-1", routineId: "routine-1" }),
      searchParams: Promise.resolve(query),
    }),
  );
}

describe("RoutineAnalyticsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mockGetPatientRoutine.mockResolvedValue({
      id: "routine-1",
      patientId: "patient-1",
      name: "Rutina facial",
      startDate: "2026-02-01T00:00:00.000Z",
      endDate: "2026-03-15T00:00:00.000Z",
      status: "ARCHIVED",
      therapistNotes: null,
      createdAt: "2026-02-01T00:00:00.000Z",
      updatedAt: "2026-02-01T00:00:00.000Z",
      items: [
        {
          id: "item-1",
          routineId: "routine-1",
          exerciseId: "exercise-1",
          orderIndex: 0,
          sets: 3,
          repsPerSet: 8,
          targetHoldSeconds: 5,
          difficultyLevel: 1,
          restBetweenSets: 10,
          strictMode: false,
          allowSkip: true,
          engageThreshold: 0.9,
          releaseThreshold: null,
          exercise: { id: "exercise-1", name: "Elevación de cejas" },
        },
      ],
    });

    mockGetRoutineStats.mockResolvedValue({
      summary: {
        totalSessions: 1,
        avgScore: 80,
        avgDurationSeconds: 600,
      },
      chartData: [],
    });

    mockGetRoutineHistory.mockResolvedValue({
      data: [
        {
          id: "session-123",
          date: "2026-02-22T10:00:00.000Z",
          durationSeconds: 900,
          score: 85,
          isSynced: true,
          items: [],
        },
      ],
      total: 1,
      page: 1,
      limit: 20,
    });
    mockGetAllRoutineHistory.mockResolvedValue([]);
  });

  it("builds absolute session detail links including patient and routine ids", async () => {
    await renderPage();

    expect(screen.getByTitle("Ver detalles")).toHaveAttribute(
      "href",
      "/dashboard/patients/patient-1/routines/routine-1/sessions/session-123",
    );
  });

  it("shows the prescribed exercises, date range and status of the routine instead of fixed values", async () => {
    await renderPage();

    expect(screen.getByText("Elevación de cejas")).toBeInTheDocument();
    expect(screen.getByText("3 series × 8 repeticiones")).toBeInTheDocument();
    expect(screen.getByText("Archivada")).toBeInTheDocument();
    expect(screen.getByText("1 feb 2026 – 15 mar 2026")).toBeInTheDocument();
    expect(screen.queryByText(/Presente/)).not.toBeInTheDocument();
    expect(screen.queryByText("Smile Stretch")).not.toBeInTheDocument();
    expect(screen.queryByText("Jan 01 - Jan 30")).not.toBeInTheDocument();
  });

  it("shows the custom thresholds of a prescribed exercise read-only", async () => {
    await renderPage();

    expect(screen.getByText("Activación 90% · Liberación predeterminado")).toBeInTheDocument();
  });

  it("loads the session history page requested in the URL", async () => {
    await renderPage({ page: "1" });

    expect(mockGetRoutineHistory).toHaveBeenCalledWith("routine-1", { page: 1, limit: 20 });
  });

  it("sends a history page beyond the end back to the last page", async () => {
    await expect(renderPage({ page: "4" })).rejects.toThrow("NEXT_REDIRECT");

    expect(mockRedirect).toHaveBeenCalledWith("/dashboard/patients/patient-1/routines/routine-1?page=1");
  });
});
