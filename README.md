# LIFE OS

Sistema personal para organizar agenda, estudios, gimnasio, hábitos, objetivos y finanzas.
React 19 + TypeScript + Vite + Tailwind. Modo oscuro por defecto, responsive y 100 % funcional sin servidor (datos en `localStorage`).

## Arrancar en local

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # compila y comprueba tipos → dist/
npm run preview    # sirve dist/
```

Requiere Node 20 o superior.

## Qué incluye

| Módulo | Funciones |
|---|---|
| Dashboard | Saludo, frase motivadora, resumen del día, creación rápida, 6 widgets reordenables (arrastrar), ocultables y redimensionables |
| Agenda | Vistas día / semana / mes / próximos; crear, editar, mover (arrastrar), redimensionar, duplicar y borrar; series recurrentes con excepciones; recordatorios; filtros por categoría. Estudio, exámenes, entrenos y tareas aparecen solos (una única fuente de verdad) |
| Estudios | Asignaturas, tareas (filtros y orden), exámenes con cuenta atrás y nivel de preparación, planificador con Pomodoro configurable, estadísticas |
| Gym Manager | Biblioteca de rutinas, constructor por días, 58 ejercicios + personalizados, series (reps, peso, tipo, descanso, notas), modo entrenamiento a pantalla completa con temporizador, historial, progreso y récords |
| Hábitos | Frecuencias, recordatorio, calendario de cumplimiento, rachas que respetan los días de descanso |
| Objetivos | Categoría, fechas, estado, progreso manual o por pasos (tareas) |
| Estadísticas | Periodos semana/mes/90 días/personalizado, comparación con el periodo anterior, sólo datos reales |
| Finanzas | Ingresos y gastos, categorías, resumen mensual, balance, gráfico por categoría y tendencia |
| Configuración | Perfil y foto, tema oscuro/claro/sistema, acento, semana, formato 12/24 h, jornada, Pomodoro, moneda, avisos, exportar/importar JSON, borrar ejemplos o todo |
| Notificaciones | Avisos generados de tus datos reales (exámenes, tareas, entrenos, eventos, hábitos, objetivos) con panel y, si das permiso, notificaciones del navegador |
| Life AI | Chat preparado y desactivado hasta conectar un servidor propio; ves exactamente qué datos se envían |

Atajos: `⌘K` o `/` buscar · `C` crear · `[` barra lateral · `G` + letra para navegar · `?` ayuda.

## Arquitectura

```
src/
  app/            shell, rutas (#hash), atajos, tema
  components/     primitivas de UI (botones, modales, menús…) y layout
  data/
    types.ts      las 18 entidades
    store.ts      store único (zustand) con persistencia
    persistence.ts adaptador localStorage (con respaldo en memoria)
    calendar.ts   agrega eventos + estudio + exámenes + entrenos + tareas
    selectors.ts  métricas derivadas
    sync/supabase.ts adaptador REST para Supabase (preparado, no activo)
  features/       un directorio por módulo
supabase/
  migrations/0001_life_os_schema.sql   tablas + RLS
  functions/life-ai/index.ts           proxy seguro hacia Claude
```

Los datos de ejemplo llevan `demo: true` y se eliminan desde Configuración → Datos sin tocar lo que hayas creado tú.

## Supabase (pendiente de activar)

La app ya funciona sin Supabase. Para sincronizar entre dispositivos:

1. Crea un proyecto en [supabase.com](https://supabase.com) e instala la CLI.
2. `supabase link --project-ref TU-PROYECTO` y `supabase db push` (aplica `supabase/migrations`). Cada tabla tiene RLS: sólo ves tus filas.
3. Copia `.env.example` a `.env.local` y rellena `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` (clave **pública**).
4. Falta por construir: pantalla de login (Supabase Auth) y conectar `createSupabaseAdapter()` al store (`pullAll` al entrar, `pushAll` para migrar lo local, `upsert`/`remove` en cada cambio).

## Life AI

Con Gemini: crea una clave en [Google AI Studio](https://aistudio.google.com/apikey), guárdala en Supabase → Edge Functions → Secrets como `GEMINI_API_KEY` (opcional `GEMINI_MODEL`, por defecto `gemini-3.8-flash`) y despliega la función `life-ai`. Si existe `GEMINI_API_KEY` se usa Gemini; si no, Claude con `ANTHROPIC_API_KEY`.

### Con Claude (alternativa)

No hay ninguna IA simulada: el chat está desactivado hasta que configures un servidor real.
La clave de Anthropic nunca va al navegador; vive como secreto en una Edge Function.

1. Consigue una clave en [platform.claude.com](https://platform.claude.com).
2. `supabase secrets set ANTHROPIC_API_KEY=...`
3. Opcional: `supabase secrets set LIFE_AI_ALLOWED_ORIGIN=https://tu-dominio` para limitar CORS.
4. `supabase functions deploy life-ai`
5. En LIFE OS → Life AI → Conexión, pega `https://TU-PROYECTO.supabase.co/functions/v1/life-ai` y tu clave anon.

La función usa el modelo `claude-opus-5-5` con razonamiento adaptativo y reintento automático en otro modelo si la petición se rechaza. Recibe sólo el resumen que ves en «Qué datos se comparten».

## Notificaciones

- Hoy: los avisos se calculan cada minuto **mientras la app está abierta** y aparecen en la campana; si concedes permiso, también como notificación del navegador. Nunca se marca un aviso como enviado al sistema si no se mostró de verdad.
- Para recibirlos con la app cerrada faltaría: un service worker con Web Push (claves VAPID), guardar la suscripción en Supabase y una función programada (`pg_cron` o Scheduled Functions) que envíe los avisos de la tabla `notifications` a su hora.
