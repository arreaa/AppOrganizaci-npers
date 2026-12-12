import { addDays, subDays, startOfWeek, format } from 'date-fns'
import type {
  DB, CalendarEvent, Subject, Task, Exam, StudySession, WorkoutRoutine, WorkoutDay, RoutineExercise,
  ExerciseSet, WorkoutSession, WorkoutSetLog, Habit, HabitLog, Goal, Transaction, Exercise,
} from './types'
import { buildExerciseLibrary } from './exerciseLibrary'
import { toDateStr, toDTStr } from '@/lib/dates'

/** PRNG determinista para que la demo sea estable. */
function rng(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function emptyDB(name = 'Nuria'): DB {
  const now = new Date().toISOString()
  return {
    user: { id: 'user_local', name, avatar: null, createdAt: now, updatedAt: now },
    events: [], subjects: [], tasks: [], exams: [], studySessions: [],
    exercises: buildExerciseLibrary(now),
    routines: [], workoutDays: [], routineExercises: [], exerciseSets: [],
    workoutSessions: [], workoutSetLogs: [], habits: [], habitLogs: [], goals: [], transactions: [],
    notifications: [],
  }
}

export function buildDemoData(base: DB): DB {
  const r = rng(42)
  const now = new Date()
  const iso = now.toISOString()
  const meta = { createdAt: iso, updatedAt: iso, demo: true as const }
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const dt = (d: Date, hh: number, mm = 0) => {
    const x = new Date(d)
    x.setHours(hh, mm, 0, 0)
    return toDTStr(x)
  }
  const monday = startOfWeek(today, { weekStartsOn: 1 })

  /* Asignaturas */
  const subjects: Subject[] = [
    { id: 'sub_math', name: 'Matemáticas', color: '#69A8FF', teacher: 'Prof. Ortega', description: 'Cálculo diferencial e integral.', goal: 'Sacar más de un 8 en el final', ...meta },
    { id: 'sub_phys', name: 'Física', color: '#8B7CFF', teacher: 'Prof. Ramos', description: 'Mecánica y termodinámica.', goal: 'Dominar los problemas de dinámica', ...meta },
    { id: 'sub_hist', name: 'Historia', color: '#E8A45B', teacher: '', description: 'Historia contemporánea.', goal: 'Llevar los temas al día', ...meta },
    { id: 'sub_eng', name: 'Inglés', color: '#65C995', teacher: 'Ms. Carter', description: 'Preparación del B2.', goal: 'Aprobar el B2 en junio', ...meta },
  ]

  /* Objetivos */
  const goals: Goal[] = [
    { id: 'goal_b2', title: 'Certificado B2 de inglés', description: 'Preparar las cuatro destrezas y presentarme al examen oficial.', category: 'academic', startDate: toDateStr(subDays(today, 30)), targetDate: toDateStr(addDays(today, 150)), status: 'in_progress', progressMode: 'tasks', manualProgress: 0, ...meta },
    { id: 'goal_squat', title: 'Sentadilla con 80 kg', description: 'Progresar de forma constante y con buena técnica.', category: 'sport', startDate: toDateStr(subDays(today, 45)), targetDate: toDateStr(addDays(today, 90)), status: 'in_progress', progressMode: 'manual', manualProgress: 62, ...meta },
    { id: 'goal_read', title: 'Leer 12 libros este año', description: 'Un libro al mes, sin presión.', category: 'personal', startDate: toDateStr(new Date(today.getFullYear(), 0, 1)), targetDate: toDateStr(new Date(today.getFullYear(), 11, 31)), status: 'in_progress', progressMode: 'manual', manualProgress: 75, ...meta },
  ]

  /* Tareas */
  const t = (p: Partial<Task> & Pick<Task, 'id' | 'title'>): Task => ({
    description: '', subjectId: null, goalId: null, dueDate: null, dueTime: null, priority: 'medium', status: 'todo',
    estimatedMinutes: 30, spentMinutes: 0, completedAt: null, ...meta, ...p,
  })
  const tasks: Task[] = [
    t({ id: 'task_1', title: 'Hoja de ejercicios de integrales', subjectId: 'sub_math', dueDate: toDateStr(addDays(today, 1)), priority: 'high', estimatedMinutes: 90, spentMinutes: 30, status: 'in_progress' }),
    t({ id: 'task_2', title: 'Informe de laboratorio: péndulo', subjectId: 'sub_phys', dueDate: toDateStr(addDays(today, 3)), priority: 'medium', estimatedMinutes: 120 }),
    t({ id: 'task_3', title: 'Resumen tema 5: Revolución industrial', subjectId: 'sub_hist', dueDate: toDateStr(addDays(today, 6)), priority: 'low', estimatedMinutes: 60 }),
    t({ id: 'task_4', title: 'Writing: opinion essay', subjectId: 'sub_eng', goalId: 'goal_b2', dueDate: toDateStr(today), priority: 'urgent', estimatedMinutes: 45 }),
    t({ id: 'task_5', title: 'Repasar derivadas', subjectId: 'sub_math', dueDate: toDateStr(subDays(today, 1)), priority: 'medium', status: 'done', completedAt: subDays(now, 1).toISOString(), estimatedMinutes: 60, spentMinutes: 55 }),
    t({ id: 'task_6', title: 'Pedir cita en el dentista', dueDate: toDateStr(addDays(today, 2)), priority: 'medium', estimatedMinutes: 10 }),
    t({ id: 'task_7', title: 'Listening practice (2 audios)', subjectId: 'sub_eng', goalId: 'goal_b2', status: 'done', completedAt: subDays(now, 3).toISOString(), estimatedMinutes: 40, spentMinutes: 40 }),
    t({ id: 'task_8', title: 'Hacer un simulacro completo del B2', subjectId: 'sub_eng', goalId: 'goal_b2', dueDate: toDateStr(addDays(today, 20)), priority: 'high', estimatedMinutes: 180 }),
    t({ id: 'task_9', title: 'Apuntarme al examen oficial', goalId: 'goal_b2', dueDate: toDateStr(addDays(today, 10)), priority: 'medium', estimatedMinutes: 15 }),
  ]

  /* Exámenes */
  const exams: Exam[] = [
    { id: 'exam_math', subjectId: 'sub_math', title: 'Parcial de Cálculo', date: dt(addDays(today, 5), 9), durationMinutes: 120, syllabus: 'Temas 1-4: límites, derivadas, integrales definidas.', preparation: 55, notes: 'Llevar calculadora.', location: 'Aula 2.04', grade: null, ...meta },
    { id: 'exam_phys', subjectId: 'sub_phys', title: 'Examen de Mecánica', date: dt(addDays(today, 12), 11), durationMinutes: 90, syllabus: 'Cinemática, dinámica y trabajo-energía.', preparation: 30, notes: '', location: 'Aula Magna', grade: null, ...meta },
    { id: 'exam_eng', subjectId: 'sub_eng', title: 'Speaking mock test', date: dt(addDays(today, 19), 16), durationMinutes: 20, syllabus: 'Part 1-4 del speaking.', preparation: 40, notes: '', grade: null, ...meta },
  ]

  /* Sesiones de estudio: pasadas (completadas) y futuras (planificadas) */
  const studySessions: StudySession[] = []
  const subIds = subjects.map((s) => s.id)
  for (let i = 20; i >= 1; i--) {
    const day = subDays(today, i)
    if (r() < 0.35) continue
    const n = r() < 0.4 ? 2 : 1
    for (let k = 0; k < n; k++) {
      const dur = [45, 60, 75, 90][Math.floor(r() * 4)]
      studySessions.push({
        id: `ss_p_${i}_${k}`, subjectId: subIds[Math.floor(r() * subIds.length)], start: dt(day, k === 0 ? 16 : 19),
        durationMinutes: dur, actualMinutes: Math.round(dur * (0.75 + r() * 0.3)), objective: 'Repaso y ejercicios',
        status: 'completed', notes: '', pomodoros: Math.round(dur / 25), ...meta,
      })
    }
  }
  studySessions.push(
    { id: 'ss_f_1', subjectId: 'sub_math', start: dt(today, 17), durationMinutes: 90, actualMinutes: 0, objective: 'Integrales por partes', status: 'planned', notes: '', pomodoros: 0, ...meta },
    { id: 'ss_f_2', subjectId: 'sub_phys', start: dt(addDays(today, 1), 16), durationMinutes: 60, actualMinutes: 0, objective: 'Problemas de dinámica', status: 'planned', notes: '', pomodoros: 0, ...meta },
    { id: 'ss_f_3', subjectId: 'sub_eng', start: dt(addDays(today, 2), 18, 30), durationMinutes: 45, actualMinutes: 0, objective: 'Reading part 3', status: 'planned', notes: '', pomodoros: 0, ...meta },
  )

  /* Eventos */
  const ev = (p: Partial<CalendarEvent> & Pick<CalendarEvent, 'id' | 'title' | 'start' | 'end' | 'category'>): CalendarEvent => ({
    description: '', allDay: false, color: null, location: '', reminderMinutes: 15, recurrence: null, exdates: [], notes: '', status: 'scheduled', ...meta, ...p,
  })
  const events: CalendarEvent[] = [
    ev({ id: 'ev_class_math', title: 'Clase de Cálculo', start: dt(monday, 9), end: dt(monday, 10, 30), category: 'study', location: 'Aula 2.04', recurrence: { freq: 'weekly', interval: 1, byWeekday: [1, 3] } }),
    ev({ id: 'ev_class_eng', title: 'Academia de inglés', start: dt(addDays(monday, 1), 19), end: dt(addDays(monday, 1), 20, 30), category: 'study', recurrence: { freq: 'weekly', interval: 1, byWeekday: [2, 4] } }),
    ev({ id: 'ev_work', title: 'Turno en la cafetería', start: dt(addDays(monday, 5), 10), end: dt(addDays(monday, 5), 14), category: 'work', recurrence: { freq: 'weekly', interval: 1, byWeekday: [6] } }),
    ev({ id: 'ev_read', title: 'Lectura antes de dormir', start: dt(subDays(today, 14), 22, 30), end: dt(subDays(today, 14), 23), category: 'rest', reminderMinutes: null, recurrence: { freq: 'daily', interval: 1 } }),
    ev({ id: 'ev_dinner', title: 'Cena con Laura y Marcos', start: dt(addDays(today, 2), 21), end: dt(addDays(today, 2), 23), category: 'personal', location: 'Centro', reminderMinutes: 60 }),
    ev({ id: 'ev_walk', title: 'Paseo y desconexión', start: dt(today, 13, 30), end: dt(today, 14, 15), category: 'personal', reminderMinutes: null }),
    ev({ id: 'ev_tutoria', title: 'Tutoría de Física', start: dt(addDays(today, 4), 12), end: dt(addDays(today, 4), 12, 30), category: 'study', location: 'Despacho 3.11' }),
    ev({ id: 'ev_past_cine', title: 'Cine', start: dt(subDays(today, 3), 20), end: dt(subDays(today, 3), 22, 15), category: 'personal', status: 'done', reminderMinutes: null }),
  ]

  /* Rutinas */
  const routines: WorkoutRoutine[] = [
    { id: 'rt_ppl', name: 'Push / Pull / Legs', description: 'División clásica empuje, tracción y pierna.', goal: 'Hipertrofia y fuerza general', frequencyPerWeek: 3, isActive: true, ...meta },
    { id: 'rt_ul', name: 'Torso / Pierna', description: 'Dos días de torso y dos de pierna por semana.', goal: 'Fuerza', frequencyPerWeek: 4, isActive: false, ...meta },
    { id: 'rt_fb', name: 'Full Body express', description: 'Sesión completa de 45 minutos para semanas con poco tiempo.', goal: 'Mantenimiento', frequencyPerWeek: 2, isActive: false, ...meta },
  ]
  const workoutDays: WorkoutDay[] = []
  const routineExercises: RoutineExercise[] = []
  const exerciseSets: ExerciseSet[] = []
  const addDay = (routineId: string, id: string, name: string, focus: string, order: number, list: [string, number[], number, number][]) => {
    workoutDays.push({ id, routineId, name, focus, order, ...meta })
    list.forEach(([exId, reps, weight, rest], i) => {
      const reId = `${id}_re${i}`
      routineExercises.push({ id: reId, dayId: id, exerciseId: `ex_${exId}`, order: i, restSeconds: rest, notes: '', ...meta })
      reps.forEach((rp, j) => exerciseSets.push({ id: `${reId}_s${j}`, routineExerciseId: reId, order: j, targetReps: rp, targetWeight: weight, kind: 'normal', ...meta }))
    })
  }
  addDay('rt_ppl', 'wd_push', 'Día 1 — Push', 'Pecho, hombro y tríceps', 0, [
    ['bench_press', [10, 10, 8], 40, 120], ['incline_db_press', [12, 10, 10], 14, 90], ['ohp', [10, 8, 8], 25, 120],
    ['lateral_raise', [15, 15, 12], 6, 60], ['triceps_pushdown', [12, 12, 12], 20, 60],
  ])
  addDay('rt_ppl', 'wd_pull', 'Día 2 — Pull', 'Espalda y bíceps', 1, [
    ['pull_up', [8, 6, 6], 0, 120], ['barbell_row', [10, 10, 8], 35, 120], ['lat_pulldown', [12, 10, 10], 40, 90], ['db_curl', [12, 12, 10], 8, 60],
  ])
  addDay('rt_ppl', 'wd_legs', 'Día 3 — Legs', 'Pierna completa', 2, [
    ['squat', [10, 8, 8, 6], 50, 150], ['leg_press', [12, 12, 10], 100, 120], ['leg_curl', [12, 12, 12], 30, 75], ['leg_extension', [15, 12, 12], 35, 75], ['standing_calf', [15, 15, 15], 40, 60],
  ])
  addDay('rt_ul', 'wd_upper', 'Torso A', 'Torso pesado', 0, [
    ['bench_press', [6, 6, 6], 45, 150], ['barbell_row', [8, 8, 8], 40, 120], ['db_shoulder_press', [10, 10], 12, 90], ['chin_up', [8, 8], 0, 90],
  ])
  addDay('rt_ul', 'wd_lower', 'Pierna A', 'Pierna pesada', 1, [
    ['squat', [6, 6, 6], 55, 180], ['rdl', [8, 8, 8], 50, 120], ['bulgarian_split', [10, 10], 10, 90], ['seated_calf', [15, 15], 30, 60],
  ])
  addDay('rt_fb', 'wd_fb', 'Sesión única', 'Cuerpo completo', 0, [
    ['goblet_squat', [12, 12, 12], 16, 90], ['push_up', [12, 12, 10], 0, 60], ['db_row', [12, 12, 12], 16, 60], ['hip_thrust', [12, 12], 40, 90], ['plank', [45, 45], 0, 45],
  ])

  /* Historial de entrenamientos (completados) con progresión real */
  const workoutSessions: WorkoutSession[] = []
  const workoutSetLogs: WorkoutSetLog[] = []
  const pplDays = ['wd_push', 'wd_pull', 'wd_legs']
  const pastDates: Date[] = []
  for (let i = 27; i >= 1; i--) {
    const d = subDays(today, i)
    const dow = d.getDay()
    if (dow === 1 || dow === 3 || dow === 5) pastDates.push(d)
  }
  pastDates.forEach((d, idx) => {
    const dayId = pplDays[idx % 3]
    const day = workoutDays.find((w) => w.id === dayId)!
    const sid = `ws_h_${idx}`
    const startedAt = new Date(d)
    startedAt.setHours(18, 5 + Math.floor(r() * 15), 0, 0)
    const dur = 55 * 60 + Math.floor(r() * 25 * 60)
    const endedAt = new Date(startedAt.getTime() + dur * 1000)
    workoutSessions.push({
      id: sid, routineId: 'rt_ppl', dayId, title: day.name, scheduledStart: dt(d, 18), plannedMinutes: 75,
      startedAt: startedAt.toISOString(), endedAt: endedAt.toISOString(), durationSeconds: dur, status: 'completed', notes: '', ...meta,
    })
    const progress = Math.floor(idx / 3) // semana de progresión
    routineExercises.filter((re) => re.dayId === dayId).forEach((re) => {
      exerciseSets.filter((s) => s.routineExerciseId === re.id).forEach((s) => {
        const w = s.targetWeight ? Math.max(0, s.targetWeight - 5 + progress * 2.5) : 0
        const reps = Math.max(1, s.targetReps - (r() < 0.25 ? 1 : 0) + (progress > 1 && r() < 0.3 ? 1 : 0))
        workoutSetLogs.push({
          id: `${sid}_${s.id}`, sessionId: sid, exerciseId: re.exerciseId, routineExerciseId: re.id, exerciseOrder: re.order, setOrder: s.order,
          targetReps: s.targetReps, targetWeight: s.targetWeight, reps, weight: w, completed: true,
          completedAt: endedAt.toISOString(), notes: '', ...meta,
        })
      })
    })
  })
  // Próximos entrenamientos programados (aparecen en la agenda)
  const nextDays: Date[] = []
  for (let i = 0; nextDays.length < 4 && i < 14; i++) {
    const d = addDays(today, i)
    if ([1, 3, 5].includes(d.getDay()) || i === 0) nextDays.push(d)
  }
  nextDays.forEach((d, i) => {
    const dayId = pplDays[(pastDates.length + i) % 3]
    const day = workoutDays.find((w) => w.id === dayId)!
    workoutSessions.push({
      id: `ws_f_${i}`, routineId: 'rt_ppl', dayId, title: day.name, scheduledStart: dt(d, 18, 30), plannedMinutes: 75,
      startedAt: null, endedAt: null, durationSeconds: 0, status: 'scheduled', notes: '', ...meta,
    })
  })

  /* Hábitos */
  const habits: Habit[] = [
    { id: 'hb_read', name: 'Leer 20 minutos', icon: 'BookOpen', color: '#D98BD0', frequency: { type: 'daily' }, reminderTime: '22:00', archived: false, order: 0, ...meta },
    { id: 'hb_study', name: 'Estudiar', icon: 'GraduationCap', color: '#69A8FF', frequency: { type: 'weekdays', days: [1, 2, 3, 4, 5] }, reminderTime: '16:00', archived: false, order: 1, ...meta },
    { id: 'hb_train', name: 'Entrenar', icon: 'Dumbbell', color: '#65C995', frequency: { type: 'times_per_week', count: 3 }, reminderTime: null, archived: false, order: 2, ...meta },
    { id: 'hb_room', name: 'Ordenar la habitación', icon: 'Sparkles', color: '#E8A45B', frequency: { type: 'weekdays', days: [0, 3] }, reminderTime: null, archived: false, order: 3, ...meta },
    { id: 'hb_project', name: 'Proyecto personal', icon: 'Lightbulb', color: '#8B7CFF', frequency: { type: 'times_per_week', count: 2 }, reminderTime: null, archived: false, order: 4, ...meta },
    { id: 'hb_sleep', name: 'Dormir antes de las 0:00', icon: 'Moon', color: '#3FC2BC', frequency: { type: 'daily' }, reminderTime: '23:30', archived: false, order: 5, ...meta },
  ]
  const habitLogs: HabitLog[] = []
  for (let i = 45; i >= 1; i--) {
    const d = subDays(today, i)
    const ds = toDateStr(d)
    const dow = d.getDay()
    for (const h of habits) {
      let due = true
      if (h.frequency.type === 'weekdays') due = h.frequency.days.includes(dow)
      if (h.frequency.type === 'times_per_week') due = r() < h.frequency.count / 7 + 0.05
      if (h.id === 'hb_train') due = [1, 3, 5].includes(dow)
      if (!due) continue
      const x = r()
      if (x < 0.74) habitLogs.push({ id: `hl_${h.id}_${ds}`, habitId: h.id, date: ds, status: 'done', ...meta })
      else if (x < 0.82) habitLogs.push({ id: `hl_${h.id}_${ds}`, habitId: h.id, date: ds, status: 'rest', ...meta })
    }
  }
  habitLogs.push({ id: `hl_hb_read_${toDateStr(today)}`, habitId: 'hb_read', date: toDateStr(today), status: 'done', ...meta })

  /* Finanzas */
  const transactions: Transaction[] = []
  const ym = (offset: number, day: number) => {
    const d = new Date(today.getFullYear(), today.getMonth() - offset, Math.min(day, 28))
    return format(d, 'yyyy-MM-dd')
  }
  for (const off of [2, 1, 0]) {
    transactions.push(
      { id: `tx_beca_${off}`, type: 'income', amount: 450, category: 'Beca', date: ym(off, 1), description: 'Beca mensual', ...meta },
      { id: `tx_work_${off}`, type: 'income', amount: 320, category: 'Nómina', date: ym(off, 5), description: 'Cafetería (fines de semana)', ...meta },
      { id: `tx_rent_${off}`, type: 'expense', amount: 280, category: 'Vivienda', date: ym(off, 2), description: 'Habitación', ...meta },
      { id: `tx_gym_${off}`, type: 'expense', amount: 32.9, category: 'Gimnasio', date: ym(off, 3), description: 'Cuota del gimnasio', ...meta },
      { id: `tx_spot_${off}`, type: 'expense', amount: 6.99, category: 'Suscripciones', date: ym(off, 8), description: 'Música', ...meta },
    )
    const groceries = off === 0 ? Math.min(3, Math.ceil(today.getDate() / 9)) : 4
    for (let k = 0; k < groceries; k++) {
      transactions.push({ id: `tx_food_${off}_${k}`, type: 'expense', amount: Math.round((35 + r() * 30) * 100) / 100, category: 'Comida', date: ym(off, 4 + k * 7), description: 'Supermercado', ...meta })
    }
    transactions.push(
      { id: `tx_fun_${off}`, type: 'expense', amount: Math.round((20 + r() * 40) * 100) / 100, category: 'Ocio', date: ym(off, 12), description: 'Salida con amigos', ...meta },
      { id: `tx_tr_${off}`, type: 'expense', amount: 20, category: 'Transporte', date: ym(off, 1), description: 'Abono transporte', ...meta },
      { id: `tx_books_${off}`, type: 'expense', amount: Math.round((10 + r() * 25) * 100) / 100, category: 'Estudios', date: ym(off, 10), description: 'Material', ...meta },
    )
  }
  // No incluir movimientos futuros
  const todayS = toDateStr(today)
  const txs = transactions.filter((x) => x.date <= todayS)

  const exercises: Exercise[] = base.exercises
  return {
    ...base,
    exercises,
    subjects: [...base.subjects, ...subjects],
    goals: [...base.goals, ...goals],
    tasks: [...base.tasks, ...tasks],
    exams: [...base.exams, ...exams],
    studySessions: [...base.studySessions, ...studySessions],
    events: [...base.events, ...events],
    routines: [...base.routines, ...routines],
    workoutDays: [...base.workoutDays, ...workoutDays],
    routineExercises: [...base.routineExercises, ...routineExercises],
    exerciseSets: [...base.exerciseSets, ...exerciseSets],
    workoutSessions: [...base.workoutSessions, ...workoutSessions],
    workoutSetLogs: [...base.workoutSetLogs, ...workoutSetLogs],
    habits: [...base.habits, ...habits],
    habitLogs: [...base.habitLogs, ...habitLogs],
    transactions: [...base.transactions, ...txs],
  }
}
