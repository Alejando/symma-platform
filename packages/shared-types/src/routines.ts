// Routine contracts — CRUD operations and routine items

import type { RoutineStatus } from './enums';
import type { PatientResponse } from './patients';
import type { ExerciseResponse } from './exercises';

export interface RoutineItemRequest {
  exerciseId: string;
  sets: number;                  // int, >= 1
  repsPerSet: number;            // int, >= 1
  targetHoldSeconds: number;     // int, >= 0
  restBetweenSets?: number;      // int, >= 0, default 10
  difficultyLevel?: number;      // float, default 1.0
  strictMode?: boolean;          // default false
  allowSkip?: boolean;           // default true
  engageThreshold?: number | null;  // 0.5–1.0, fraction of the calibrated target; null = app default (1.0)
  releaseThreshold?: number | null; // 0.1–0.95, must be < engageThreshold; null = app default (0.75)
}

export interface CreateRoutineRequest {
  patientId: string;
  name: string;
  startDate: string;             // ISO 8601
  endDate?: string;              // ISO 8601
  therapistNotes?: string;
  items: RoutineItemRequest[];
}

export interface UpdateRoutineRequest {
  name?: string;
  startDate?: string;
  endDate?: string;
  therapistNotes?: string;
  items?: RoutineItemRequest[];
}

export interface RoutineItemResponse {
  id: string;
  routineId: string;
  exerciseId: string;
  orderIndex: number;            // int
  sets: number;                  // int
  repsPerSet: number;            // int
  targetHoldSeconds: number;     // int
  difficultyLevel: number;       // float
  restBetweenSets: number;       // int
  strictMode: boolean;
  allowSkip: boolean;
  engageThreshold: number | null;
  releaseThreshold: number | null;
  exercise?: ExerciseResponse;
}

export interface RoutineResponse {
  id: string;
  patientId: string;
  name: string;
  startDate: string;             // ISO 8601, calendar day at UTC midnight
  endDate: string | null;        // set when ARCHIVED (day of archiving unless planned); cleared on reactivation
  status: RoutineStatus;
  therapistNotes: string | null;
  createdAt: string;
  updatedAt: string;
  patient?: PatientResponse;
  items?: RoutineItemResponse[];
  sessionsCount?: number;        // int, computed
}

/** POST /routines/:id/activate — the activated routine; the patient's previous ACTIVE routine is archived. */
export type ActivateRoutineResponse = RoutineResponse;
