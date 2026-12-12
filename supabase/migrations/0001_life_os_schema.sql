-- LIFE OS · esquema PostgreSQL para Supabase
-- ---------------------------------------------------------------
-- Una tabla por entidad de src/data/types.ts (camelCase -> snake_case).
-- Cada fila pertenece a un usuario (user_id) y RLS impide ver datos ajenos.
-- Los ids son text (los genera la app) y la clave primaria es (user_id, id):
-- así dos cuentas pueden tener el mismo id sin chocar (p. ej. la biblioteca de ejercicios).
-- Aplicar con:  supabase db push   (o pegar en el SQL editor de Supabase)

create extension if not exists "pgcrypto";

-- Perfil y preferencias -------------------------------------------------------
create table if not exists profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '',
  avatar text,
  settings jsonb not null default '{}'::jsonb,   -- Settings completo
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Agenda ---------------------------------------------------------------------
create table if not exists events (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  primary key (user_id, id),
  title text not null,
  description text not null default '',
  start timestamp not null,            -- hora local "de pared", sin zona
  "end" timestamp not null,
  all_day boolean not null default false,
  category text not null check (category in ('study','gym','personal','work','rest','other')),
  color text,
  location text,
  reminder_minutes int,
  recurrence jsonb,                    -- {freq, interval, byWeekday?, until?, count?}
  exdates date[] not null default '{}',
  notes text not null default '',
  status text not null default 'scheduled' check (status in ('scheduled','done','cancelled')),
  demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Estudios -------------------------------------------------------------------
create table if not exists subjects (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  primary key (user_id, id),
  name text not null,
  color text not null,
  teacher text,
  description text not null default '',
  goal text not null default '',
  demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists goals (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  primary key (user_id, id),
  title text not null,
  description text not null default '',
  category text not null,
  start_date date not null,
  target_date date,
  status text not null check (status in ('not_started','in_progress','paused','completed')),
  progress_mode text not null default 'tasks' check (progress_mode in ('tasks','manual')),
  manual_progress int not null default 0 check (manual_progress between 0 and 100),
  demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists tasks (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  primary key (user_id, id),
  title text not null,
  description text not null default '',
  subject_id text,
  foreign key (user_id, subject_id) references subjects(user_id, id) on delete set null (subject_id),
  goal_id text,
  foreign key (user_id, goal_id) references goals(user_id, id) on delete set null (goal_id),
  due_date date,
  due_time time,
  priority text not null,
  status text not null check (status in ('todo','in_progress','done')),
  estimated_minutes int not null default 0,
  spent_minutes int not null default 0,
  completed_at timestamptz,
  demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists exams (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  primary key (user_id, id),
  subject_id text not null,
  foreign key (user_id, subject_id) references subjects(user_id, id) on delete cascade,
  title text not null,
  date timestamp not null,
  duration_minutes int not null default 60,
  syllabus text not null default '',
  preparation int not null default 0 check (preparation between 0 and 100),
  notes text not null default '',
  location text,
  grade numeric,
  demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists study_sessions (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  primary key (user_id, id),
  subject_id text,
  foreign key (user_id, subject_id) references subjects(user_id, id) on delete set null (subject_id),
  start timestamp not null,
  duration_minutes int not null,         -- planificado
  actual_minutes int not null default 0, -- estudiado de verdad
  objective text not null default '',
  status text not null,
  notes text not null default '',
  pomodoros int not null default 0,
  demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Gimnasio -------------------------------------------------------------------
create table if not exists exercises (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  primary key (user_id, id),
  name text not null,
  muscle_group text not null,
  secondary_muscles text[] not null default '{}',
  type text not null,
  equipment text not null,
  description text not null default '',
  notes text not null default '',
  custom boolean not null default false,
  archived boolean not null default false,
  demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists routines (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  primary key (user_id, id),
  name text not null,
  description text not null default '',
  goal text not null default '',
  frequency_per_week int not null default 3,
  is_active boolean not null default false,
  demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists workout_days (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  primary key (user_id, id),
  routine_id text not null,
  foreign key (user_id, routine_id) references routines(user_id, id) on delete cascade,
  name text not null,
  focus text not null default '',
  "order" int not null default 0,
  demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists routine_exercises (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  primary key (user_id, id),
  day_id text not null,
  foreign key (user_id, day_id) references workout_days(user_id, id) on delete cascade,
  exercise_id text not null,
  foreign key (user_id, exercise_id) references exercises(user_id, id) on delete cascade,
  "order" int not null default 0,
  rest_seconds int not null default 90,
  notes text not null default '',
  demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists exercise_sets (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  primary key (user_id, id),
  routine_exercise_id text not null,
  foreign key (user_id, routine_exercise_id) references routine_exercises(user_id, id) on delete cascade,
  "order" int not null default 0,
  target_reps int not null default 10,
  target_weight numeric not null default 0,
  kind text not null default 'normal' check (kind in ('warmup','normal','drop','failure')),
  demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists workout_sessions (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  primary key (user_id, id),
  routine_id text,
  foreign key (user_id, routine_id) references routines(user_id, id) on delete set null (routine_id),
  day_id text,
  foreign key (user_id, day_id) references workout_days(user_id, id) on delete set null (day_id),
  title text not null,
  scheduled_start timestamp,
  planned_minutes int not null default 60,
  started_at timestamptz,
  ended_at timestamptz,
  duration_seconds int not null default 0,
  status text not null check (status in ('scheduled','in_progress','completed','cancelled')),
  notes text not null default '',
  demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists workout_set_logs (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  primary key (user_id, id),
  session_id text not null,
  foreign key (user_id, session_id) references workout_sessions(user_id, id) on delete cascade,
  exercise_id text not null,
  foreign key (user_id, exercise_id) references exercises(user_id, id) on delete cascade,
  routine_exercise_id text,
  foreign key (user_id, routine_exercise_id) references routine_exercises(user_id, id) on delete set null (routine_exercise_id),
  exercise_order int not null default 0,
  set_order int not null default 0,
  target_reps int,
  target_weight numeric,
  reps int not null default 0,
  weight numeric not null default 0,
  completed boolean not null default false,
  completed_at timestamptz,
  notes text not null default '',
  demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Hábitos --------------------------------------------------------------------
create table if not exists habits (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  primary key (user_id, id),
  name text not null,
  icon text not null,
  color text not null,
  frequency jsonb not null,            -- {type:'daily'} | {type:'weekdays',days:[]} | {type:'times_per_week',count}
  reminder_time time,
  archived boolean not null default false,
  "order" int not null default 0,
  demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists habit_logs (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  primary key (user_id, id),
  habit_id text not null,
  foreign key (user_id, habit_id) references habits(user_id, id) on delete cascade,
  date date not null,
  status text not null check (status in ('done','rest')),
  demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, habit_id, date)
);

-- Finanzas -------------------------------------------------------------------
create table if not exists transactions (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  primary key (user_id, id),
  type text not null check (type in ('income','expense')),
  amount numeric(12,2) not null check (amount >= 0),
  category text not null,
  date date not null,
  description text not null default '',
  demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Avisos ---------------------------------------------------------------------
create table if not exists notifications (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  primary key (user_id, id),
  kind text not null,
  title text not null,
  body text not null default '',
  source_id text not null,
  dedupe_key text not null,
  trigger_at timestamptz not null,
  read_at timestamptz,
  delivered_to_system boolean not null default false,
  demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);

-- Índices habituales ---------------------------------------------------------
create index if not exists events_user_start on events (user_id, start);
create index if not exists tasks_user_due on tasks (user_id, due_date);
create index if not exists exams_user_date on exams (user_id, date);
create index if not exists study_user_start on study_sessions (user_id, start);
create index if not exists ws_user_start on workout_sessions (user_id, started_at);
create index if not exists wsl_session on workout_set_logs (session_id);
create index if not exists hl_user_date on habit_logs (user_id, date);
create index if not exists tx_user_date on transactions (user_id, date);

-- RLS + updated_at automático en todas las tablas -----------------------------
create or replace function set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

do $$
declare t text;
begin
  foreach t in array array['profiles','events','subjects','goals','tasks','exams','study_sessions','exercises','routines',
    'workout_days','routine_exercises','exercise_sets','workout_sessions','workout_set_logs','habits','habit_logs',
    'transactions','notifications']
  loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "own rows" on %I', t);
    execute format('create policy "own rows" on %I for all using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    execute format('drop trigger if exists touch_updated_at on %I', t);
    execute format('create trigger touch_updated_at before update on %I for each row execute function set_updated_at()', t);
  end loop;
end $$;
