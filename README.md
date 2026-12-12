<div align="center">

<img src="https://img.shields.io/badge/LIFE%20OS-8B7CFF?style=for-the-badge&logoColor=white" alt="LIFE OS" height="40" />

# LIFE OS

**Tu agenda, estudios, entrenos, hábitos, objetivos y finanzas en un solo lugar.**

[**Abrir la app →**](https://arreaa.github.io/AppOrganizaci-npers/)

![React](https://img.shields.io/badge/React_19-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind-0F172A?style=flat-square&logo=tailwindcss&logoColor=38BDF8)
![Supabase](https://img.shields.io/badge/Supabase-1C1C1C?style=flat-square&logo=supabase&logoColor=3ECF8E)
![Gemini](https://img.shields.io/badge/Gemini-1A73E8?style=flat-square&logo=googlegemini&logoColor=white)

</div>

---

## ✨ Qué es

LIFE OS es un sistema personal para organizar el día a día: una app web, en modo oscuro, que funciona en el ordenador y en el móvil. Cada persona tiene su propia cuenta y sus datos se sincronizan entre dispositivos.

## 🧭 Módulos

| | Módulo | Qué puedes hacer |
|:-:|---|---|
| 🏠 | **Dashboard** | Saludo y frase del día, resumen, creación rápida y 6 widgets que puedes reordenar, ocultar y cambiar de tamaño |
| 📅 | **Agenda** | Vistas de día, semana, mes y próximos. Arrastra para mover o alargar, eventos que se repiten, recordatorios y filtros. Las clases, exámenes y entrenos aparecen solos |
| 🎓 | **Estudios** | Asignaturas, tareas con filtros, exámenes con cuenta atrás y nivel de preparación, planificador y Pomodoro |
| 🏋️ | **Gym Manager** | Rutinas por días, 58 ejercicios más los tuyos, series con peso y descanso, modo entrenamiento con temporizador, historial y récords |
| 🔁 | **Hábitos** | Frecuencias, recordatorios y calendario de cumplimiento. Los días de descanso no rompen la racha |
| 🎯 | **Objetivos** | Fechas, estado, pasos y progreso automático o manual |
| 📊 | **Estadísticas** | Semana, mes o rango libre, comparado con el periodo anterior, siempre con datos reales |
| 💶 | **Finanzas** | Ingresos y gastos, categorías, balance mensual y gráficos |
| 🤖 | **Life AI** | Asistente que conoce tu agenda y tu progreso (con Gemini o Claude) |
| ⚙️ | **Configuración** | Perfil y foto, tema claro u oscuro, color, formato de hora, avisos, exportar o importar datos y cuenta |

> ⌨️ **Atajos:** `⌘K` o `/` buscar · `C` crear · `[` barra lateral · `G` + letra para navegar · `?` ayuda

## 🔐 Cuentas y privacidad

- El inicio de sesión lo gestiona **Supabase Auth**. Las contraseñas se guardan cifradas y nadie puede leerlas.
- Cada tabla tiene **Row Level Security**, así que cada cuenta solo puede ver y modificar sus propios datos.
- Las claves de la IA viven como **secretos del servidor** y nunca llegan al navegador.
- En el repositorio solo están las claves **públicas** de Supabase (`.env.production`), que pueden estar a la vista sin riesgo.

## 🚀 Publicación

Cada `push` a `main` compila la app y la publica en la rama `gh-pages`, mediante el flujo `.github/workflows/deploy.yml`. GitHub Pages sirve la web desde esa rama.

## 🤖 Activar Life AI

1. Crea una clave en [Google AI Studio](https://aistudio.google.com/apikey).
2. En Supabase, ve a **Edge Functions → Secrets** y añade `GEMINI_API_KEY`. Opcionalmente, añade `GEMINI_MODEL`; si no, se usa `gemini-3.8-flash`.
3. En **Edge Functions → Deploy a new function**, crea la función con el nombre `life-ai` y pega el código de [`supabase/functions/life-ai/index.ts`](supabase/functions/life-ai/index.ts).

> Si prefieres Claude, guarda `ANTHROPIC_API_KEY` en lugar de la clave de Gemini.

## 🛠️ Desarrollo en local

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # comprueba tipos y compila en dist/
```

Requiere Node 20 o superior. Si no hay variables de Supabase, la app funciona en **modo local**: sin cuentas y con los datos guardados en el navegador.

### Base de datos

El esquema completo, con 18 tablas, índices y RLS, está en [`supabase/migrations/0001_life_os_schema.sql`](supabase/migrations/0001_life_os_schema.sql). Se aplica pegándolo en el **SQL Editor** de Supabase o con `supabase db push`.

## 📁 Estructura

```
src/
├── app/            Shell, rutas, atajos y tema
├── components/     UI base (botones, modales, menús) y layout
├── data/
│   ├── types.ts    Las 18 entidades
│   ├── store.ts    Estado global con persistencia
│   ├── calendar.ts Agenda unificada (eventos, estudio, exámenes, entrenos y tareas)
│   └── sync/       Cliente de Supabase y sincronización
└── features/       Un directorio por módulo (auth, gym, study, ai…)
supabase/
├── migrations/     Esquema SQL
└── functions/      Función life-ai (proxy seguro hacia la IA)
```

## 🔔 Avisos

Los avisos se calculan a partir de tus datos (exámenes, tareas, entrenos, eventos, hábitos y objetivos) y aparecen en la campana. Si das permiso, también llegan como notificación del navegador mientras la app está abierta.

Para recibirlos con la app cerrada faltaría añadir Web Push y una función programada en Supabase.

---

<div align="center">
<sub>Hecho con 💜 para organizar la vida sin agobios.</sub>
</div>
