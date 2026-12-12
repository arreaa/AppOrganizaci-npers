import type { Exercise, MuscleGroup, ExerciseType, Equipment } from './types'

type Def = [string, MuscleGroup, MuscleGroup[], ExerciseType, Equipment, string]

/** Biblioteca base de ejercicios (editable). Ids estables para poder actualizarla sin romper rutinas. */
const DEFS: Record<string, Def> = {
  bench_press: ['Press banca', 'chest', ['triceps', 'shoulders'], 'compound', 'barbell', 'Tumbado en banco plano, baja la barra al pecho controlando y empuja hasta extender los brazos.'],
  incline_press: ['Press inclinado', 'chest', ['shoulders', 'triceps'], 'compound', 'barbell', 'Banco a 30-45°. Enfatiza la porción clavicular del pecho.'],
  db_bench: ['Press con mancuernas', 'chest', ['triceps', 'shoulders'], 'compound', 'dumbbell', 'Mayor rango de movimiento que con barra; controla la bajada.'],
  incline_db_press: ['Press inclinado con mancuernas', 'chest', ['shoulders', 'triceps'], 'compound', 'dumbbell', 'Banco inclinado, mancuernas a la altura del pecho superior.'],
  chest_fly: ['Aperturas con mancuernas', 'chest', ['shoulders'], 'isolation', 'dumbbell', 'Codos ligeramente flexionados, abre en arco y cierra apretando el pecho.'],
  cable_crossover: ['Cruce de poleas', 'chest', ['shoulders'], 'isolation', 'cable', 'Poleas altas, cruza las manos delante del cuerpo.'],
  pec_deck: ['Contractora (pec deck)', 'chest', [], 'isolation', 'machine', 'Mantén la espalda pegada al respaldo.'],
  push_up: ['Flexiones', 'chest', ['triceps', 'shoulders', 'abs'], 'bodyweight', 'bodyweight', 'Cuerpo en línea recta, baja el pecho hasta casi tocar el suelo.'],
  dips: ['Fondos en paralelas', 'chest', ['triceps', 'shoulders'], 'bodyweight', 'bodyweight', 'Inclina el torso adelante para enfatizar pecho.'],

  pull_up: ['Dominadas', 'back', ['biceps'], 'bodyweight', 'bodyweight', 'Agarre prono, sube hasta que la barbilla supere la barra.'],
  chin_up: ['Dominadas supinas', 'back', ['biceps'], 'bodyweight', 'bodyweight', 'Agarre supino, mayor implicación del bíceps.'],
  lat_pulldown: ['Jalón al pecho', 'back', ['biceps'], 'compound', 'cable', 'Lleva la barra a la parte alta del pecho con el torso ligeramente inclinado.'],
  barbell_row: ['Remo con barra', 'back', ['biceps', 'hamstrings'], 'compound', 'barbell', 'Torso inclinado, lleva la barra al abdomen.'],
  db_row: ['Remo con mancuerna', 'back', ['biceps'], 'compound', 'dumbbell', 'Apoyo en banco, tira del codo hacia la cadera.'],
  seated_row: ['Remo en polea baja', 'back', ['biceps'], 'compound', 'cable', 'Pecho alto, junta escápulas al final del recorrido.'],
  tbar_row: ['Remo en T', 'back', ['biceps'], 'compound', 'machine', 'Mantén la espalda neutra durante todo el movimiento.'],
  deadlift: ['Peso muerto', 'back', ['hamstrings', 'glutes', 'quads'], 'compound', 'barbell', 'Barra pegada a las piernas, empuja el suelo y extiende cadera.'],
  face_pull: ['Face pull', 'shoulders', ['back'], 'isolation', 'cable', 'Polea alta con cuerda, tira hacia la cara separando las manos.'],
  straight_arm_pulldown: ['Pullover en polea', 'back', [], 'isolation', 'cable', 'Brazos casi rectos, lleva la barra hacia los muslos.'],

  ohp: ['Press militar', 'shoulders', ['triceps'], 'compound', 'barbell', 'De pie, empuja la barra por encima de la cabeza sin arquear la zona lumbar.'],
  db_shoulder_press: ['Press de hombro con mancuernas', 'shoulders', ['triceps'], 'compound', 'dumbbell', 'Sentado, empuja las mancuernas hacia arriba.'],
  lateral_raise: ['Elevaciones laterales', 'shoulders', [], 'isolation', 'dumbbell', 'Eleva los brazos hasta la altura de los hombros con codos ligeramente flexionados.'],
  front_raise: ['Elevaciones frontales', 'shoulders', [], 'isolation', 'dumbbell', 'Eleva al frente hasta la altura de los ojos.'],
  rear_delt_fly: ['Pájaros (deltoide posterior)', 'shoulders', ['back'], 'isolation', 'dumbbell', 'Torso inclinado, abre los brazos hacia los lados.'],
  cable_lateral: ['Elevación lateral en polea', 'shoulders', [], 'isolation', 'cable', 'Tensión constante durante todo el recorrido.'],

  barbell_curl: ['Curl de bíceps con barra', 'biceps', [], 'isolation', 'barbell', 'Codos pegados al cuerpo, sin balanceo.'],
  db_curl: ['Curl de bíceps', 'biceps', [], 'isolation', 'dumbbell', 'Supina la muñeca al subir.'],
  hammer_curl: ['Curl martillo', 'biceps', [], 'isolation', 'dumbbell', 'Agarre neutro; trabaja braquial y braquiorradial.'],
  preacher_curl: ['Curl predicador', 'biceps', [], 'isolation', 'machine', 'Apoya los brazos en el banco Scott.'],
  cable_curl: ['Curl en polea', 'biceps', [], 'isolation', 'cable', 'Tensión constante, controla la bajada.'],

  triceps_pushdown: ['Extensión de tríceps en polea', 'triceps', [], 'isolation', 'cable', 'Codos fijos, extiende completamente.'],
  overhead_ext: ['Extensión de tríceps sobre la cabeza', 'triceps', [], 'isolation', 'dumbbell', 'Mancuerna detrás de la cabeza, extiende hacia arriba.'],
  skull_crusher: ['Press francés', 'triceps', [], 'isolation', 'barbell', 'Tumbado, baja la barra hacia la frente flexionando codos.'],
  close_grip_bench: ['Press banca agarre cerrado', 'triceps', ['chest'], 'compound', 'barbell', 'Manos a la anchura de los hombros.'],
  bench_dips: ['Fondos en banco', 'triceps', ['chest'], 'bodyweight', 'bodyweight', 'Manos en el banco detrás del cuerpo.'],

  squat: ['Sentadilla', 'quads', ['glutes', 'hamstrings'], 'compound', 'barbell', 'Barra sobre trapecios, baja hasta romper el paralelo manteniendo el torso firme.'],
  front_squat: ['Sentadilla frontal', 'quads', ['glutes', 'abs'], 'compound', 'barbell', 'Barra en la parte delantera de los hombros, torso más vertical.'],
  leg_press: ['Prensa', 'quads', ['glutes'], 'compound', 'machine', 'Pies a la anchura de caderas, no bloquees las rodillas.'],
  leg_extension: ['Extensión de cuádriceps', 'quads', [], 'isolation', 'machine', 'Extiende hasta arriba y controla la bajada.'],
  bulgarian_split: ['Sentadilla búlgara', 'quads', ['glutes'], 'compound', 'dumbbell', 'Pie trasero elevado en un banco.'],
  lunges: ['Zancadas', 'quads', ['glutes', 'hamstrings'], 'compound', 'dumbbell', 'Paso largo, rodilla trasera cerca del suelo.'],
  hack_squat: ['Sentadilla hack', 'quads', ['glutes'], 'compound', 'machine', 'Espalda apoyada en el respaldo.'],
  goblet_squat: ['Sentadilla goblet', 'quads', ['glutes'], 'compound', 'kettlebell', 'Sujeta el peso pegado al pecho.'],

  rdl: ['Peso muerto rumano', 'hamstrings', ['glutes', 'back'], 'compound', 'barbell', 'Rodillas semiflexionadas, lleva la cadera atrás.'],
  leg_curl: ['Curl femoral', 'hamstrings', [], 'isolation', 'machine', 'Tumbado o sentado, flexiona las rodillas.'],
  good_morning: ['Buenos días', 'hamstrings', ['glutes', 'back'], 'compound', 'barbell', 'Bisagra de cadera con la barra en la espalda.'],
  nordic_curl: ['Curl nórdico', 'hamstrings', [], 'bodyweight', 'bodyweight', 'Excéntrico controlado desde rodillas.'],

  hip_thrust: ['Hip thrust', 'glutes', ['hamstrings'], 'compound', 'barbell', 'Espalda alta en banco, extiende la cadera apretando glúteos.'],
  glute_bridge: ['Puente de glúteo', 'glutes', ['hamstrings'], 'bodyweight', 'bodyweight', 'Desde el suelo, eleva la cadera.'],
  cable_kickback: ['Patada de glúteo en polea', 'glutes', [], 'isolation', 'cable', 'Extiende la cadera hacia atrás sin arquear la espalda.'],
  hip_abduction: ['Abducción de cadera', 'glutes', [], 'isolation', 'machine', 'Abre las piernas contra la resistencia.'],

  standing_calf: ['Elevación de gemelos de pie', 'calves', [], 'isolation', 'machine', 'Rango completo, pausa arriba.'],
  seated_calf: ['Elevación de gemelos sentado', 'calves', [], 'isolation', 'machine', 'Enfatiza el sóleo.'],

  plank: ['Plancha', 'abs', [], 'bodyweight', 'bodyweight', 'Mantén el cuerpo alineado. Se registra en segundos como repeticiones.'],
  crunch: ['Crunch abdominal', 'abs', [], 'isolation', 'bodyweight', 'Flexiona el tronco sin tirar del cuello.'],
  hanging_leg_raise: ['Elevación de piernas colgado', 'abs', [], 'bodyweight', 'bodyweight', 'Desde la barra, eleva las piernas sin balanceo.'],
  cable_crunch: ['Crunch en polea', 'abs', [], 'isolation', 'cable', 'De rodillas, flexiona el tronco hacia el suelo.'],
  russian_twist: ['Giros rusos', 'abs', [], 'bodyweight', 'bodyweight', 'Sentado, rota el tronco a ambos lados.'],
  ab_wheel: ['Rueda abdominal', 'abs', ['shoulders'], 'bodyweight', 'other', 'Rueda hacia delante manteniendo el core firme.'],
}

export function buildExerciseLibrary(now: string): Exercise[] {
  return Object.entries(DEFS).map(([key, [name, muscleGroup, secondaryMuscles, type, equipment, description]]) => ({
    id: `ex_${key}`,
    name,
    muscleGroup,
    secondaryMuscles,
    type,
    equipment,
    description,
    notes: '',
    custom: false,
    createdAt: now,
    updatedAt: now,
  }))
}
