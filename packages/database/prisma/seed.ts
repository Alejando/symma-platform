import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { createHmac } from 'crypto';

const prisma = new PrismaClient();

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

const APP_TIME_ZONE = process.env.APP_TIME_ZONE || 'America/Mexico_City';

function daysAgo(days: number): Date {
  return new Date(Date.now() - days * MILLISECONDS_PER_DAY);
}

/** Date-only columns hold the calendar day at UTC midnight; "today" is the clinic's day. */
function calendarDaysAgo(days: number): Date {
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: APP_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  return new Date(Date.parse(`${today}T00:00:00.000Z`) - days * MILLISECONDS_PER_DAY);
}

function endingDaysAgo<T extends { date: string }>(
  sessions: T[],
  lastSessionDaysAgo: number,
): (Omit<T, 'date'> & { date: Date })[] {
  const lastRecordedDate = new Date(sessions[sessions.length - 1].date).getTime();
  const shift = daysAgo(lastSessionDaysAgo).getTime() - lastRecordedDate;
  return sessions.map((session) => ({
    ...session,
    date: new Date(new Date(session.date).getTime() + shift),
  }));
}

async function main(): Promise<void> {
  console.log('🌱 Seeding database...');

  // ─── 1. CLEANUP ───────────────────────────────────────────────────────────
  await prisma.sessionItem.deleteMany({});
  await prisma.session.deleteMany({});
  await prisma.routineItem.deleteMany({});
  await prisma.routine.deleteMany({});
  await prisma.patient.deleteMany({});
  await prisma.therapist.deleteMany({});
  await prisma.exercise.deleteMany({});
  await prisma.clinic.deleteMany({});
  console.log('🧹 Old data deleted');

  // ─── 2. CLINIC ────────────────────────────────────────────────────────────
  const clinic = await prisma.clinic.create({
    data: {
      id: '00000000-0000-0000-0000-000000000001',
      name: 'Clínica de Rehabilitación Facial Symma',
    },
  });
  console.log(`✅ Clinic: ${clinic.name}`);

  // ─── 3. THERAPISTS ────────────────────────────────────────────────────────
  const adminHash = await bcrypt.hash('Admin123!', 10);
  const therapistHash = await bcrypt.hash('Therapist123!', 10);

  const admin = await prisma.therapist.create({
    data: {
      clinicId: clinic.id,
      email: 'admin@symma.com',
      passwordHash: adminHash,
      firstName: 'Alejandra',
      lastName: 'Morales',
      role: 'ADMIN',
      isActive: true,
    },
  });

  const therapist = await prisma.therapist.create({
    data: {
      clinicId: clinic.id,
      email: 'dra.garcia@symma.com',
      passwordHash: therapistHash,
      firstName: 'Sofía',
      lastName: 'García',
      role: 'THERAPIST',
      isActive: true,
    },
  });
  console.log(`✅ Therapists: ${admin.email}, ${therapist.email}`);

  // ─── 4. EXERCISES ─────────────────────────────────────────────────────────
  const exSmile = await prisma.exercise.create({
    data: {
      keyName: 'smile_hold',
      name: 'Sonrisa Sostenida',
      description: 'Sonríe ampliamente mostrando los dientes y mantén la posición 3 segundos.',
      type: 'ISOMETRIC',
      category: 'CORE',
      mobileModule: 'SMILE_TEETH',
    },
  });

  await prisma.exercise.create({
    data: {
      keyName: 'smile_closed',
      name: 'Sonrisa con Labios Cerrados',
      description: 'Sonríe con los labios juntos, sin mostrar los dientes, y mantén la posición 3 segundos.',
      type: 'ISOMETRIC',
      category: 'CORE',
      mobileModule: 'SMILE',
    },
  });

  const exBrows = await prisma.exercise.create({
    data: {
      keyName: 'brow_raise',
      name: 'Elevación de Cejas',
      description: 'Levanta ambas cejas lo más alto posible y mantén 3 segundos.',
      type: 'ISOMETRIC',
      category: 'CORE',
      mobileModule: 'BROWS',
    },
  });

  const exJaw = await prisma.exercise.create({
    data: {
      keyName: 'jaw_open',
      name: 'Apertura Mandibular',
      description: 'Abre la boca lentamente al máximo y regresa a posición neutral.',
      type: 'ISOTONIC',
      category: 'COOLDOWN',
      mobileModule: 'JAW',
    },
  });

  const exKiss = await prisma.exercise.create({
    data: {
      keyName: 'lip_pucker',
      name: 'Fruncir Labios',
      description: 'Frunce los labios como para dar un beso y mantén 3 segundos.',
      type: 'ISOMETRIC',
      category: 'CORE',
      mobileModule: 'KISS',
    },
  });

  const exEyes = await prisma.exercise.create({
    data: {
      keyName: 'eye_close_force',
      name: 'Cierre Ocular Forzado',
      description: 'Cierra ambos ojos con fuerza máxima y mantenlos cerrados.',
      type: 'ISOMETRIC',
      category: 'WARMUP',
      mobileModule: 'EYES',
    },
  });

  const exEyesInverse = await prisma.exercise.create({
    data: {
      keyName: 'eye_open_wide',
      name: 'Apertura Ocular Amplia',
      description: 'Abre los ojos lo más amplio posible, elevando cejas simultáneamente.',
      type: 'ISOTONIC',
      category: 'WARMUP',
      mobileModule: 'EYES_INVERSE',
    },
  });
  console.log('✅ Exercises: 7');

  // ─── 5. PATIENTS + ROUTINES + SESSIONS ────────────────────────────────────

  // --- Patient 1: Parálisis de Bell – recuperación avanzada, 14 sesiones con progreso
  const patient1 = await prisma.patient.create({
    data: {
      therapistId: therapist.id,
      firstName: 'Carlos',
      lastName: 'Mendoza',
      dateOfBirth: new Date('1978-04-12'),
      gender: 'MALE',
      phoneNumber: '55 1234 5678',
      email: 'carlos.mendoza@email.com',
      status: 'ACTIVE',
      diagnosis: 'Parálisis de Bell',
      initialParalysisDegree: 5,
      clinicalNotes: 'Paciente con parálisis de Bell grado V. Inicio de tratamiento 3 meses post-inicio. Buena respuesta al tratamiento.',
      emergencyContactName: 'María Mendoza',
      emergencyContactPhone: '55 8765 4321',
    },
  });

  const routine1 = await prisma.routine.create({
    data: {
      patientId: patient1.id,
      name: 'Protocolo Fase 2 – Recuperación Activa',
      startDate: calendarDaysAgo(32),
      status: 'ACTIVE',
      therapistNotes: 'Aumentar dificultad cada 2 semanas según tolerancia.',
      items: {
        create: [
          { exerciseId: exEyes.id,  orderIndex: 0, sets: 2, repsPerSet: 8,  targetHoldSeconds: 2, restBetweenSets: 30, difficultyLevel: 1.2, strictMode: false, allowSkip: true },
          { exerciseId: exBrows.id, orderIndex: 1, sets: 3, repsPerSet: 10, targetHoldSeconds: 3, restBetweenSets: 30, difficultyLevel: 1.0, strictMode: false, allowSkip: true, engageThreshold: 0.9, releaseThreshold: 0.7 },
          { exerciseId: exSmile.id, orderIndex: 2, sets: 3, repsPerSet: 10, targetHoldSeconds: 3, restBetweenSets: 30, difficultyLevel: 1.0, strictMode: true,  allowSkip: false, engageThreshold: 0.95, releaseThreshold: 0.8 },
          { exerciseId: exKiss.id,  orderIndex: 3, sets: 2, repsPerSet: 8,  targetHoldSeconds: 3, restBetweenSets: 30, difficultyLevel: 0.8, strictMode: false, allowSkip: true },
          { exerciseId: exJaw.id,   orderIndex: 4, sets: 1, repsPerSet: 5,  targetHoldSeconds: 5, restBetweenSets: 60, difficultyLevel: 0.5, strictMode: false, allowSkip: true },
        ],
      },
    },
  });

  const sessions1: { date: string; score: number; dur: number }[] = [
    { date: '2026-01-16', score: 42, dur: 900 },
    { date: '2026-01-18', score: 45, dur: 930 },
    { date: '2026-01-20', score: 48, dur: 960 },
    { date: '2026-01-22', score: 51, dur: 990 },
    { date: '2026-01-25', score: 55, dur: 1020 },
    { date: '2026-01-27', score: 57, dur: 1050 },
    { date: '2026-01-29', score: 60, dur: 1080 },
    { date: '2026-02-01', score: 63, dur: 1110 },
    { date: '2026-02-03', score: 66, dur: 1140 },
    { date: '2026-02-05', score: 68, dur: 1170 },
    { date: '2026-02-08', score: 71, dur: 1200 },
    { date: '2026-02-10', score: 73, dur: 1230 },
    { date: '2026-02-12', score: 76, dur: 1260 },
    { date: '2026-02-15', score: 79, dur: 1290 },
  ];

  for (const s of endingDaysAgo(sessions1, 1)) {
    const acc = s.score;
    await prisma.session.create({
      data: {
        routineId: routine1.id,
        date: s.date,
        durationSeconds: s.dur,
        score: acc,
        isSynced: true,
        items: {
          create: [
            { exerciseId: exEyes.id,  repsCompleted: 8,  averageAccuracy: Math.max(0, acc - 5) },
            { exerciseId: exBrows.id, repsCompleted: 10, averageAccuracy: acc },
            { exerciseId: exSmile.id, repsCompleted: 10, averageAccuracy: Math.min(100, acc + 2) },
            { exerciseId: exKiss.id,  repsCompleted: 8,  averageAccuracy: Math.max(0, acc - 3) },
            { exerciseId: exJaw.id,   repsCompleted: 5,  averageAccuracy: Math.min(100, acc + 5) },
          ],
        },
      },
    });
  }

  await prisma.routine.create({
    data: {
      patientId: patient1.id,
      name: 'Protocolo Fase 3 – Fortalecimiento',
      startDate: calendarDaysAgo(0),
      status: 'DRAFT',
      therapistNotes: 'Activar cuando la precisión promedio supere 80%.',
      items: {
        create: [
          { exerciseId: exEyesInverse.id, orderIndex: 0, sets: 2, repsPerSet: 10, targetHoldSeconds: 0, restBetweenSets: 20, difficultyLevel: 1.2, strictMode: false, allowSkip: true },
          { exerciseId: exBrows.id,       orderIndex: 1, sets: 3, repsPerSet: 12, targetHoldSeconds: 4, restBetweenSets: 30, difficultyLevel: 1.4, strictMode: true,  allowSkip: false },
          { exerciseId: exSmile.id,       orderIndex: 2, sets: 3, repsPerSet: 12, targetHoldSeconds: 5, restBetweenSets: 30, difficultyLevel: 1.5, strictMode: true,  allowSkip: false },
          { exerciseId: exKiss.id,        orderIndex: 3, sets: 3, repsPerSet: 10, targetHoldSeconds: 4, restBetweenSets: 30, difficultyLevel: 1.2, strictMode: false, allowSkip: true },
          { exerciseId: exJaw.id,         orderIndex: 4, sets: 1, repsPerSet: 6,  targetHoldSeconds: 5, restBetweenSets: 60, difficultyLevel: 0.8, strictMode: false, allowSkip: true },
        ],
      },
    },
  });

  // --- Patient 2: Síndrome de Ramsay Hunt – baja adherencia, pocas sesiones
  const patient2 = await prisma.patient.create({
    data: {
      therapistId: therapist.id,
      firstName: 'Laura',
      lastName: 'Vázquez',
      dateOfBirth: new Date('1965-09-23'),
      gender: 'FEMALE',
      phoneNumber: '55 2345 6789',
      email: 'laura.vazquez@email.com',
      status: 'ACTIVE',
      diagnosis: 'Síndrome de Ramsay Hunt',
      initialParalysisDegree: 6,
      clinicalNotes: 'Parálisis grado VI. Herpes zóster ótico confirmado. Inicio tardío (6 semanas post-inicio).',
      emergencyContactName: 'Roberto Vázquez',
      emergencyContactPhone: '55 9876 5432',
    },
  });

  const routine2 = await prisma.routine.create({
    data: {
      patientId: patient2.id,
      name: 'Protocolo Inicial – Fase 1',
      startDate: calendarDaysAgo(24),
      status: 'ACTIVE',
      therapistNotes: 'Ejercicios suaves únicamente. No forzar movimientos.',
      items: {
        create: [
          { exerciseId: exEyes.id,  orderIndex: 0, sets: 1, repsPerSet: 5, targetHoldSeconds: 2, restBetweenSets: 60, difficultyLevel: 0.5, strictMode: false, allowSkip: true },
          { exerciseId: exBrows.id, orderIndex: 1, sets: 1, repsPerSet: 5, targetHoldSeconds: 2, restBetweenSets: 60, difficultyLevel: 0.5, strictMode: false, allowSkip: true },
          { exerciseId: exSmile.id, orderIndex: 2, sets: 1, repsPerSet: 5, targetHoldSeconds: 2, restBetweenSets: 60, difficultyLevel: 0.5, strictMode: false, allowSkip: true },
        ],
      },
    },
  });

  const sessions2: { date: string; score: number; dur: number }[] = [
    { date: '2026-02-03', score: 18, dur: 600 },
    { date: '2026-02-10', score: 22, dur: 620 },
    { date: '2026-02-20', score: 25, dur: 640 },
  ];

  for (const s of endingDaysAgo(sessions2, 5)) {
    const acc = s.score;
    await prisma.session.create({
      data: {
        routineId: routine2.id,
        date: s.date,
        durationSeconds: s.dur,
        score: acc,
        isSynced: true,
        items: {
          create: [
            { exerciseId: exEyes.id,  repsCompleted: 5, averageAccuracy: Math.max(0, acc - 2) },
            { exerciseId: exBrows.id, repsCompleted: 4, averageAccuracy: acc },
            { exerciseId: exSmile.id, repsCompleted: 3, averageAccuracy: Math.min(100, acc + 3) },
          ],
        },
      },
    });
  }

  // --- Patient 3: Parálisis post-quirúrgica – alta adherencia, progreso excelente (18 sesiones)
  const patient3 = await prisma.patient.create({
    data: {
      therapistId: therapist.id,
      firstName: 'Ana',
      lastName: 'Reyes',
      dateOfBirth: new Date('1990-02-14'),
      gender: 'FEMALE',
      phoneNumber: '55 3456 7890',
      email: 'ana.reyes@email.com',
      status: 'ACTIVE',
      diagnosis: 'Parálisis Facial Post-Quirúrgica',
      initialParalysisDegree: 4,
      clinicalNotes: 'Parálisis grado IV. Resección de neurinoma del acústico. Excelente motivación y adherencia.',
      emergencyContactName: 'Jorge Reyes',
      emergencyContactPhone: '55 1111 2222',
    },
  });

  const routine3 = await prisma.routine.create({
    data: {
      patientId: patient3.id,
      name: 'Protocolo Post-Quirúrgico Intensivo',
      startDate: calendarDaysAgo(42),
      status: 'ACTIVE',
      therapistNotes: 'Paciente con alta adherencia. Protocolo intensivo autorizado.',
      items: {
        create: [
          { exerciseId: exEyesInverse.id, orderIndex: 0, sets: 3, repsPerSet: 12, targetHoldSeconds: 3, restBetweenSets: 20, difficultyLevel: 1.5, strictMode: true,  allowSkip: false },
          { exerciseId: exEyes.id,        orderIndex: 1, sets: 3, repsPerSet: 12, targetHoldSeconds: 3, restBetweenSets: 20, difficultyLevel: 1.5, strictMode: true,  allowSkip: false },
          { exerciseId: exBrows.id,       orderIndex: 2, sets: 3, repsPerSet: 12, targetHoldSeconds: 3, restBetweenSets: 20, difficultyLevel: 1.5, strictMode: false, allowSkip: false },
          { exerciseId: exSmile.id,       orderIndex: 3, sets: 3, repsPerSet: 12, targetHoldSeconds: 3, restBetweenSets: 20, difficultyLevel: 1.5, strictMode: true,  allowSkip: false },
          { exerciseId: exKiss.id,        orderIndex: 4, sets: 3, repsPerSet: 10, targetHoldSeconds: 3, restBetweenSets: 20, difficultyLevel: 1.2, strictMode: false, allowSkip: true },
          { exerciseId: exJaw.id,         orderIndex: 5, sets: 2, repsPerSet: 8,  targetHoldSeconds: 5, restBetweenSets: 30, difficultyLevel: 1.0, strictMode: false, allowSkip: true },
        ],
      },
    },
  });

  const sessions3: { date: string; score: number; dur: number }[] = [
    { date: '2025-12-02', score: 35, dur: 1200 },
    { date: '2025-12-04', score: 40, dur: 1220 },
    { date: '2025-12-06', score: 44, dur: 1240 },
    { date: '2025-12-08', score: 48, dur: 1260 },
    { date: '2025-12-10', score: 53, dur: 1280 },
    { date: '2025-12-12', score: 57, dur: 1300 },
    { date: '2025-12-14', score: 61, dur: 1320 },
    { date: '2025-12-16', score: 64, dur: 1340 },
    { date: '2025-12-18', score: 67, dur: 1360 },
    { date: '2025-12-20', score: 70, dur: 1380 },
    { date: '2025-12-22', score: 72, dur: 1400 },
    { date: '2025-12-25', score: 75, dur: 1420 },
    { date: '2025-12-27', score: 77, dur: 1440 },
    { date: '2025-12-29', score: 79, dur: 1460 },
    { date: '2026-01-02', score: 81, dur: 1480 },
    { date: '2026-01-05', score: 83, dur: 1500 },
    { date: '2026-01-08', score: 85, dur: 1520 },
    { date: '2026-01-11', score: 87, dur: 1540 },
  ];

  for (const s of endingDaysAgo(sessions3, 0.2)) {
    const acc = s.score;
    await prisma.session.create({
      data: {
        routineId: routine3.id,
        date: s.date,
        durationSeconds: s.dur,
        score: acc,
        isSynced: true,
        items: {
          create: [
            { exerciseId: exEyesInverse.id, repsCompleted: 12, averageAccuracy: Math.max(0, acc - 4) },
            { exerciseId: exEyes.id,        repsCompleted: 12, averageAccuracy: Math.max(0, acc - 2) },
            { exerciseId: exBrows.id,       repsCompleted: 12, averageAccuracy: acc },
            { exerciseId: exSmile.id,       repsCompleted: 12, averageAccuracy: Math.min(100, acc + 2) },
            { exerciseId: exKiss.id,        repsCompleted: 10, averageAccuracy: acc },
            { exerciseId: exJaw.id,         repsCompleted: 8,  averageAccuracy: Math.min(100, acc + 4) },
          ],
        },
      },
    });
  }

  // --- Patient 4: Baja adherencia – aparece en dashboard de riesgo
  const patient4 = await prisma.patient.create({
    data: {
      therapistId: therapist.id,
      firstName: 'Miguel',
      lastName: 'Herrera',
      dateOfBirth: new Date('1955-11-30'),
      gender: 'MALE',
      phoneNumber: '55 4567 8901',
      email: 'miguel.herrera@email.com',
      status: 'ACTIVE',
      diagnosis: 'Parálisis de Bell',
      initialParalysisDegree: 3,
      clinicalNotes: 'Parálisis grado III. Baja adherencia al tratamiento. Seguimiento necesario.',
      emergencyContactName: 'Carmen Herrera',
      emergencyContactPhone: '55 3333 4444',
    },
  });

  const routine4 = await prisma.routine.create({
    data: {
      patientId: patient4.id,
      name: 'Protocolo Básico',
      startDate: calendarDaysAgo(14),
      status: 'ACTIVE',
      items: {
        create: [
          { exerciseId: exSmile.id, orderIndex: 0, sets: 2, repsPerSet: 8, targetHoldSeconds: 3, restBetweenSets: 30, difficultyLevel: 0.8, strictMode: false, allowSkip: true },
          { exerciseId: exBrows.id, orderIndex: 1, sets: 2, repsPerSet: 8, targetHoldSeconds: 3, restBetweenSets: 30, difficultyLevel: 0.8, strictMode: false, allowSkip: true },
        ],
      },
    },
  });

  await prisma.session.create({
    data: {
      routineId: routine4.id,
      date: daysAgo(12),
      durationSeconds: 480,
      score: 35,
      isSynced: true,
      items: {
        create: [
          { exerciseId: exSmile.id, repsCompleted: 6, averageAccuracy: 33 },
          { exerciseId: exBrows.id, repsCompleted: 5, averageAccuracy: 37 },
        ],
      },
    },
  });

  await prisma.session.create({
    data: {
      routineId: routine4.id,
      date: daysAgo(9),
      durationSeconds: 510,
      score: 38,
      isSynced: true,
      items: {
        create: [
          { exerciseId: exSmile.id, repsCompleted: 7, averageAccuracy: 36 },
          { exerciseId: exBrows.id, repsCompleted: 6, averageAccuracy: 40 },
        ],
      },
    },
  });

  // --- Patient 5: Paciente demo para app móvil (código de acceso: 123456)
  const pinHmacSecret = process.env.PIN_HMAC_SECRET;
  if (!pinHmacSecret) {
    throw new Error('PIN_HMAC_SECRET must match the API to seed the demo access code');
  }
  const accessCodeHash = createHmac('sha256', pinHmacSecret).update('123456').digest('hex');
  const demoPatient = await prisma.patient.create({
    include: { routines: true },
    data: {
      therapistId: therapist.id,
      firstName: 'Demo',
      lastName: 'Paciente',
      dateOfBirth: new Date('1985-06-15'),
      gender: 'OTHER',
      phoneNumber: '55 5678 9012',
      email: 'demo@symma.com',
      status: 'ACTIVE',
      diagnosis: 'Parálisis de Bell',
      initialParalysisDegree: 4,
      clinicalNotes: 'Parálisis grado IV. Realiza la rutina desde la app móvil con buena constancia.',
      emergencyContactName: 'Lucía Paciente',
      emergencyContactPhone: '55 5555 6666',
      accessCodeHash,
      routines: {
        create: {
          name: 'Rutina Demo – Todos los Módulos',
          startDate: calendarDaysAgo(10),
          status: 'ACTIVE',
          items: {
            create: [
              { exerciseId: exEyes.id,        orderIndex: 0, sets: 2, repsPerSet: 5,  targetHoldSeconds: 3, restBetweenSets: 15, difficultyLevel: 1.0, strictMode: false, allowSkip: true },
              { exerciseId: exEyesInverse.id, orderIndex: 1, sets: 2, repsPerSet: 5,  targetHoldSeconds: 3, restBetweenSets: 15, difficultyLevel: 1.0, strictMode: false, allowSkip: true },
              { exerciseId: exBrows.id,       orderIndex: 2, sets: 3, repsPerSet: 10, targetHoldSeconds: 3, restBetweenSets: 30, difficultyLevel: 1.0, strictMode: false, allowSkip: true },
              { exerciseId: exSmile.id,       orderIndex: 3, sets: 3, repsPerSet: 10, targetHoldSeconds: 3, restBetweenSets: 30, difficultyLevel: 1.0, strictMode: false, allowSkip: true },
              { exerciseId: exKiss.id,        orderIndex: 4, sets: 2, repsPerSet: 8,  targetHoldSeconds: 3, restBetweenSets: 15, difficultyLevel: 1.0, strictMode: false, allowSkip: true },
              { exerciseId: exJaw.id,         orderIndex: 5, sets: 1, repsPerSet: 5,  targetHoldSeconds: 5, restBetweenSets: 60, difficultyLevel: 0.5, strictMode: false, allowSkip: true },
            ],
          },
        },
      },
    },
  });

  const demoSessions = [
    { daysAgo: 8, score: 52, dur: 840 },
    { daysAgo: 6, score: 56, dur: 870 },
    { daysAgo: 4, score: 61, dur: 900 },
    { daysAgo: 2, score: 64, dur: 915 },
    { daysAgo: 1, score: 68, dur: 930 },
  ];

  for (const s of demoSessions) {
    const acc = s.score;
    await prisma.session.create({
      data: {
        routineId: demoPatient.routines[0].id,
        date: daysAgo(s.daysAgo),
        durationSeconds: s.dur,
        score: acc,
        isSynced: true,
        items: {
          create: [
            { exerciseId: exEyes.id,        repsCompleted: 10, averageAccuracy: Math.max(0, acc - 4) },
            { exerciseId: exEyesInverse.id, repsCompleted: 10, averageAccuracy: Math.max(0, acc - 6) },
            { exerciseId: exBrows.id,       repsCompleted: 30, averageAccuracy: acc },
            { exerciseId: exSmile.id,       repsCompleted: 30, averageAccuracy: Math.min(100, acc + 3) },
            { exerciseId: exKiss.id,        repsCompleted: 16, averageAccuracy: Math.max(0, acc - 2) },
            { exerciseId: exJaw.id,         repsCompleted: 5,  averageAccuracy: Math.min(100, acc + 5) },
          ],
        },
      },
    });
  }

  console.log('✅ Patients + Routines + Sessions created');
  console.log('');
  console.log('─────────────────────────────────────────────────────');
  console.log('📋 Seed Summary');
  console.log('─────────────────────────────────────────────────────');
  console.log('🏥 Clinic:      Clínica de Rehabilitación Facial Symma');
  console.log('');
  console.log('👤 Admin:       admin@symma.com        / Admin123!');
  console.log('👤 Specialist:  dra.garcia@symma.com   / Therapist123!');
  console.log('');
  console.log('📱 Mobile demo: demo@symma.com         / Code: 123456');
  console.log('');
  console.log('🏋️  Exercises (6): SMILE, BROWS, JAW, KISS, EYES, EYES_INVERSE');
  console.log('');
  console.log('🧑‍🦽 Patients (5):');
  console.log('   Carlos Mendoza  – Bell grado V,        14 sesiones, progreso bueno');
  console.log('   Laura Vázquez   – Ramsay Hunt grado VI, 3 sesiones, 5 días inactiva');
  console.log('   Ana Reyes       – Post-quirúrgica IV,  18 sesiones, progreso excelente');
  console.log('   Miguel Herrera  – Bell grado III,       2 sesiones, 9 días inactivo');
  console.log('   Demo Paciente   – App móvil, todos los módulos, 5 sesiones');
  console.log('─────────────────────────────────────────────────────');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
