import { useMemo, useRef, useState, type ReactNode } from 'react'
import { Settings as SettingsIcon, User, Palette, CalendarDays, GraduationCap, Bell, Database, Sparkles, Upload, Trash2, Download, Copy, FileJson, RotateCcw, Moon, Sun, Monitor, ShieldCheck, AlertTriangle, Check, KeyRound, LogOut, RefreshCw, Cloud } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { toast } from 'sonner'
import { useStore } from '@/data/store'
import { useUI } from '@/app/ui'
import type { Settings } from '@/data/types'
import { ACCENTS } from '@/data/meta'
import { storageAvailable } from '@/data/persistence'
import { Avatar } from '@/components/layout/Avatar'
import { Button, Card, ColorPicker, Field, Input, PageHeader, Segmented, Select, Switch, Textarea } from '@/components/ui/primitives'
import { Modal, confirm } from '@/components/ui/overlay'
import { cn } from '@/lib/utils'
import { buildExport, copyText, countRows, imageToAvatar, parseImport, tryDownload } from './dataTools'
import { cloudEnabled, supabase } from '@/data/sync/client'
import { refreshFromCloud, signOut, useCloud } from '@/data/sync/cloud'
import { systemNotificationsSupported, systemPermission, showSystemNotification } from '@/features/notifications/engine'

const SECTIONS: { id: string; label: string; icon: LucideIcon }[] = [
  ...(cloudEnabled ? [{ id: 'cuenta', label: 'Cuenta', icon: KeyRound }] : []),
  { id: 'perfil', label: 'Perfil', icon: User },
  { id: 'apariencia', label: 'Apariencia', icon: Palette },
  { id: 'calendario', label: 'Calendario', icon: CalendarDays },
  { id: 'estudio', label: 'Estudio y finanzas', icon: GraduationCap },
  { id: 'notificaciones', label: 'Notificaciones', icon: Bell },
  { id: 'datos', label: 'Datos', icon: Database },
]

export function SettingsPage() {
  const sub = useUI((s) => s.sub)
  const setSub = useUI((s) => s.setSub)
  const active = SECTIONS.some((s) => s.id === sub) ? sub! : SECTIONS[0].id
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Configuración" description="Tu perfil, el aspecto de la app, preferencias y tus datos." icon={SettingsIcon} />
      <div className="flex flex-col gap-6 md:flex-row">
        <nav className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto px-4 md:mx-0 md:w-52 md:shrink-0 md:flex-col md:px-0">
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              onClick={() => setSub(s.id)}
              className={cn(
                'flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2 text-[13.5px] transition-colors',
                active === s.id ? 'bg-card text-fg shadow-soft ring-1 ring-line' : 'text-muted hover:bg-card/60 hover:text-fg',
              )}
            >
              <s.icon size={16} className={active === s.id ? 'text-accent' : ''} />
              {s.label}
            </button>
          ))}
        </nav>
        <div className="min-w-0 flex-1 space-y-5">
          {active === 'cuenta' && <AccountSection />}
          {active === 'perfil' && <ProfileSection />}
          {active === 'apariencia' && <AppearanceSection />}
          {active === 'calendario' && <CalendarSection />}
          {active === 'estudio' && <StudySection />}
          {active === 'notificaciones' && <NotificationsSection />}
          {active === 'datos' && <DataSection />}
        </div>
      </div>
    </div>
  )
}

function Section({ title, description, children, icon: Icon }: { title: string; description?: ReactNode; children: ReactNode; icon?: LucideIcon }) {
  return (
    <Card className="p-5 sm:p-6">
      <div className="mb-5 flex items-start gap-3">
        {Icon && <Icon size={18} className="mt-0.5 text-accent" />}
        <div>
          <h2 className="text-[15.5px] font-semibold">{title}</h2>
          {description && <p className="mt-0.5 text-[13px] text-muted">{description}</p>}
        </div>
      </div>
      <div className="space-y-5">{children}</div>
    </Card>
  )
}

function Row({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2.5">
      <div className="min-w-[180px] flex-1">
        <div className="text-[13.5px] font-medium">{label}</div>
        {hint && <div className="mt-0.5 text-[12.5px] text-muted">{hint}</div>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  )
}

const useSettings = () => {
  const settings = useStore((s) => s.settings)
  const setSettings = useStore((s) => s.setSettings)
  return { settings, set: (patch: Partial<Settings>) => setSettings(patch) }
}

/* ─────────── Cuenta (Supabase) ─────────── */
function AccountSection() {
  const { session, status, lastSyncedAt, lastError } = useCloud()
  const [pw, setPw] = useState('')
  const [saving, setSaving] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const statusText = { idle: 'Al día', saved: 'Todo guardado', syncing: 'Guardando…', error: 'Error al guardar (se reintentará)', offline: 'Sin conexión: se guardará al volver' }[status]
  const changePw = async () => {
    if (!supabase || pw.length < 8) return toast.error('La contraseña debe tener al menos 8 caracteres')
    setSaving(true)
    const { error } = await supabase.auth.updateUser({ password: pw })
    setSaving(false)
    if (error) toast.error('No se pudo cambiar', { description: error.message })
    else {
      setPw('')
      toast.success('Contraseña actualizada')
    }
  }
  return (
    <>
      <Section title="Cuenta" description="Tus datos se guardan en tu cuenta y se sincronizan entre dispositivos." icon={KeyRound}>
        <Row label="Correo">
          <span className="text-[13.5px] text-muted">{session?.user.email}</span>
        </Row>
        <Row label="Sincronización" hint={lastSyncedAt ? `Última: ${new Date(lastSyncedAt).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })}` : undefined}>
          <span className={cn('inline-flex items-center gap-1.5 text-[13px]', status === 'error' || status === 'offline' ? 'text-warning' : 'text-success')}>
            <Cloud size={15} /> {statusText}
          </span>
        </Row>
        {lastError && status === 'error' && <p className="text-[12.5px] text-warning">{lastError}</p>}
        <div className="flex flex-wrap gap-2">
          <Button
            icon={RefreshCw}
            loading={refreshing}
            onClick={async () => {
              setRefreshing(true)
              await refreshFromCloud()
              setRefreshing(false)
              toast.success('Datos actualizados desde la nube')
            }}
          >
            Traer cambios de otros dispositivos
          </Button>
          <Button
            variant="ghost"
            icon={LogOut}
            onClick={async () => {
              if (await confirm({ title: 'Cerrar sesión', description: 'Tus datos quedan guardados en tu cuenta. Este navegador dejará de mostrarlos.', confirmLabel: 'Cerrar sesión', tone: 'primary' })) await signOut()
            }}
          >
            Cerrar sesión
          </Button>
        </div>
      </Section>
      <Section title="Cambiar contraseña" icon={ShieldCheck}>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Nueva contraseña (mín. 8)" autoComplete="new-password" className="sm:max-w-xs" />
          <Button variant="primary" onClick={changePw} loading={saving} disabled={!pw}>Guardar</Button>
        </div>
      </Section>
    </>
  )
}

/* ─────────── Perfil ─────────── */
function ProfileSection() {
  const user = useStore((s) => s.db.user)
  const setUser = useStore((s) => s.setUser)
  const [name, setName] = useState(user.name)
  const fileRef = useRef<HTMLInputElement>(null)
  const onFile = async (f?: File) => {
    if (!f) return
    try {
      const url = await imageToAvatar(f)
      setUser({ avatar: url })
      toast.success('Foto de perfil actualizada')
    } catch (e) {
      toast.error((e as Error).message)
    }
  }
  const saveName = () => {
    const n = name.trim()
    if (!n) return setName(user.name)
    if (n !== user.name) {
      setUser({ name: n })
      toast.success('Nombre guardado')
    }
  }
  return (
    <Section title="Perfil" description={cloudEnabled ? 'Así te saluda LIFE OS. Se guarda en tu cuenta.' : 'Así te saluda LIFE OS. Se guarda sólo en este dispositivo.'} icon={User}>
      <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
        <Avatar name={user.name} src={user.avatar} size={84} />
        <div className="flex flex-wrap gap-2">
          <Button icon={Upload} onClick={() => fileRef.current?.click()}>Subir foto</Button>
          {user.avatar && <Button variant="ghost" icon={Trash2} onClick={() => setUser({ avatar: null })}>Quitar</Button>}
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = '' }} />
        </div>
      </div>
      <Field label="Nombre">
        <Input value={name} onChange={(e) => setName(e.target.value)} onBlur={saveName} onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()} maxLength={40} />
      </Field>
    </Section>
  )
}

/* ─────────── Apariencia ─────────── */
function AppearanceSection() {
  const { settings, set } = useSettings()
  return (
    <Section title="Apariencia" description="Tema y color de acento. Los cambios se aplican al instante." icon={Palette}>
      <Row label="Tema" hint="Sistema sigue la preferencia de tu dispositivo.">
        <Segmented
          value={settings.theme}
          onChange={(theme) => set({ theme })}
          options={[
            { value: 'dark', label: 'Oscuro', icon: Moon },
            { value: 'light', label: 'Claro', icon: Sun },
            { value: 'system', label: 'Sistema', icon: Monitor },
          ]}
        />
      </Row>
      <Row label="Color de acento" hint="Botones, selección y elementos activos.">
        <ColorPicker value={settings.accent} onChange={(accent) => set({ accent })} colors={ACCENTS} />
      </Row>
      <Row label="Barra lateral compacta" hint="También con la tecla [">
        <Switch checked={settings.sidebarCollapsed} onChange={(sidebarCollapsed) => set({ sidebarCollapsed })} label="Barra lateral compacta" />
      </Row>
      <Row label="Widgets del dashboard" hint={`${settings.dashboard.hidden.length ? `${settings.dashboard.hidden.length} oculto(s)` : 'Todos visibles'} · se ordenan desde el propio dashboard.`}>
        <Button
          size="sm"
          variant="ghost"
          icon={RotateCcw}
          onClick={() => {
            set({ dashboard: { order: ['schedule', 'tasks', 'study', 'gym', 'overview', 'habits'], hidden: [], sizes: { schedule: 'md', tasks: 'sm', study: 'sm', gym: 'sm', overview: 'sm', habits: 'lg' } } })
            toast.success('Dashboard restablecido')
          }}
        >
          Restablecer
        </Button>
      </Row>
    </Section>
  )
}

/* ─────────── Calendario ─────────── */
const hours = Array.from({ length: 25 }, (_, h) => h)
function CalendarSection() {
  const { settings, set } = useSettings()
  return (
    <Section title="Calendario" description="Cómo se muestra tu agenda." icon={CalendarDays}>
      <Row label="La semana empieza en">
        <Segmented value={String(settings.weekStartsOn) as '0' | '1'} onChange={(v) => set({ weekStartsOn: Number(v) as 0 | 1 })} options={[{ value: '1', label: 'Lunes' }, { value: '0', label: 'Domingo' }]} />
      </Row>
      <Row label="Formato de hora">
        <Segmented value={settings.timeFormat} onChange={(timeFormat) => set({ timeFormat })} options={[{ value: '24h', label: '24 h' }, { value: '12h', label: '12 h' }]} />
      </Row>
      <Row label="Vista por defecto">
        <Select value={settings.calendarView} onChange={(e) => set({ calendarView: e.target.value as Settings['calendarView'] })} className="w-40">
          <option value="day">Día</option>
          <option value="week">Semana</option>
          <option value="month">Mes</option>
          <option value="agenda">Próximos</option>
        </Select>
      </Row>
      <Row label="Tu jornada" hint="Las horas fuera de este rango se sombrean y la vista se abre en la hora de inicio.">
        <div className="flex items-center gap-2">
          <Select value={settings.dayStartHour} onChange={(e) => set({ dayStartHour: Math.min(Number(e.target.value), settings.dayEndHour - 1) })} className="w-24" aria-label="Hora de inicio">
            {hours.slice(0, 24).map((h) => <option key={h} value={h}>{String(h).padStart(2, '0')}:00</option>)}
          </Select>
          <span className="text-muted">—</span>
          <Select value={settings.dayEndHour} onChange={(e) => set({ dayEndHour: Math.max(Number(e.target.value), settings.dayStartHour + 1) })} className="w-24" aria-label="Hora de fin">
            {hours.slice(1).map((h) => <option key={h} value={h}>{String(h).padStart(2, '0')}:00</option>)}
          </Select>
        </div>
      </Row>
      <Row label="Duración por defecto de un evento">
        <Select value={settings.defaultEventMinutes} onChange={(e) => set({ defaultEventMinutes: Number(e.target.value) })} className="w-32">
          {[15, 30, 45, 60, 90, 120].map((m) => <option key={m} value={m}>{m < 60 ? `${m} min` : `${m / 60} h`}</option>)}
        </Select>
      </Row>
    </Section>
  )
}

/* ─────────── Estudio y finanzas ─────────── */
function StudySection() {
  const { settings, set } = useSettings()
  const p = settings.pomodoro
  const setP = (patch: Partial<Settings['pomodoro']>) => set({ pomodoro: { ...p, ...patch } })
  const num = (v: string, min: number, max: number) => Math.max(min, Math.min(max, Math.round(Number(v) || min)))
  return (
    <>
      <Section title="Estudio" description="Objetivo semanal y temporizador Pomodoro." icon={GraduationCap}>
        <Row label="Objetivo semanal de estudio" hint="Se usa en el dashboard y en Estadísticas.">
          <div className="flex items-center gap-2">
            <Input type="number" min={1} max={80} value={settings.studyWeeklyGoalHours} onChange={(e) => set({ studyWeeklyGoalHours: num(e.target.value, 1, 80) })} className="w-20 text-right tabular" />
            <span className="text-sm text-muted">horas</span>
          </div>
        </Row>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Field label="Foco (min)"><Input type="number" min={5} max={120} value={p.focus} onChange={(e) => setP({ focus: num(e.target.value, 5, 120) })} /></Field>
          <Field label="Descanso corto"><Input type="number" min={1} max={30} value={p.short} onChange={(e) => setP({ short: num(e.target.value, 1, 30) })} /></Field>
          <Field label="Descanso largo"><Input type="number" min={5} max={60} value={p.long} onChange={(e) => setP({ long: num(e.target.value, 5, 60) })} /></Field>
          <Field label="Ciclos hasta largo"><Input type="number" min={2} max={8} value={p.cyclesBeforeLong} onChange={(e) => setP({ cyclesBeforeLong: num(e.target.value, 2, 8) })} /></Field>
        </div>
        <Row label="Empezar descansos automáticamente">
          <Switch checked={p.autoStartBreaks} onChange={(autoStartBreaks) => setP({ autoStartBreaks })} label="Empezar descansos automáticamente" />
        </Row>
      </Section>
      <Section title="Finanzas" icon={Database}>
        <Row label="Moneda">
          <Select value={settings.currency} onChange={(e) => set({ currency: e.target.value })} className="w-40">
            {['EUR', 'USD', 'GBP', 'MXN', 'ARS', 'COP', 'CLP', 'CHF'].map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
        </Row>
      </Section>
    </>
  )
}

/* ─────────── Notificaciones ─────────── */
function NotificationsSection() {
  const { settings, set } = useSettings()
  const n = settings.notifications
  const setN = (patch: Partial<Settings['notifications']>) => set({ notifications: { ...n, ...patch } })
  const [perm, setPerm] = useState(systemPermission())
  const ask = async () => {
    if (!systemNotificationsSupported()) return
    try {
      const r = await Notification.requestPermission()
      setPerm(r)
      if (r === 'granted') {
        setN({ system: true })
        toast.success('Permiso concedido')
      } else toast.error(r === 'denied' ? 'El navegador ha bloqueado las notificaciones' : 'No se concedió el permiso')
    } catch {
      toast.error('Este entorno no permite pedir el permiso')
    }
  }
  const test = () => {
    const ok = showSystemNotification({ title: 'LIFE OS', body: 'Notificación de prueba del sistema.', dedupeKey: 'test' })
    if (ok) toast.success('Notificación de prueba enviada al sistema')
    else toast.error('El navegador no ha mostrado la notificación')
  }
  const items: { key: keyof Settings['notifications']; label: string; hint: string }[] = [
    { key: 'exams', label: 'Exámenes', hint: `${n.examDaysBefore} días antes y el mismo día` },
    { key: 'tasks', label: 'Tareas', hint: 'El día que vencen (o 1 h antes si tienen hora)' },
    { key: 'workouts', label: 'Entrenamientos programados', hint: '30 min antes' },
    { key: 'events', label: 'Eventos con recordatorio', hint: 'Según el aviso elegido en cada evento' },
    { key: 'habits', label: 'Hábitos con hora', hint: 'A su hora si aún no lo has registrado' },
    { key: 'goals', label: 'Objetivos', hint: '7 días y 1 día antes de la fecha objetivo' },
  ]
  return (
    <>
      <Section title="Avisos dentro de la app" description="Se generan a partir de tus datos reales y aparecen en la campana." icon={Bell}>
        <Row label="Activar avisos">
          <Switch checked={n.enabled} onChange={(enabled) => setN({ enabled })} label="Activar avisos" />
        </Row>
        <div className={cn('space-y-4 border-t border-line pt-5', !n.enabled && 'pointer-events-none opacity-40')}>
          {items.map((it) => (
            <Row key={it.key} label={it.label} hint={it.hint}>
              <Switch checked={!!n[it.key]} onChange={(v) => setN({ [it.key]: v } as Partial<Settings['notifications']>)} label={it.label} />
            </Row>
          ))}
          <Row label="Antelación de exámenes">
            <Select value={n.examDaysBefore} onChange={(e) => setN({ examDaysBefore: Number(e.target.value) })} className="w-32">
              {[1, 2, 3, 5, 7, 14].map((d) => <option key={d} value={d}>{d} {d === 1 ? 'día' : 'días'}</option>)}
            </Select>
          </Row>
        </div>
      </Section>
      <Section title="Notificaciones del sistema" description="Usa las notificaciones del navegador. Sólo funcionan mientras LIFE OS está abierto en una pestaña." icon={Monitor}>
        <Row
          label="Permiso del navegador"
          hint={
            perm === 'unsupported' ? 'Este navegador no admite notificaciones.' : perm === 'granted' ? 'Concedido.' : perm === 'denied' ? 'Bloqueado: cámbialo en los ajustes del sitio de tu navegador.' : 'Aún no se ha pedido.'
          }
        >
          {perm === 'granted' ? (
            <span className="inline-flex items-center gap-1.5 text-[13px] text-success"><Check size={15} /> Concedido</span>
          ) : (
            <Button size="sm" onClick={ask} disabled={perm === 'unsupported' || perm === 'denied'}>Pedir permiso</Button>
          )}
        </Row>
        <Row label="Enviar avisos al sistema" hint="Además de la campana, muestra una notificación del sistema.">
          <Switch checked={n.system && perm === 'granted'} disabled={perm !== 'granted'} onChange={(system) => setN({ system })} label="Enviar avisos al sistema" />
        </Row>
        {perm === 'granted' && (
          <Row label="Probar">
            <Button size="sm" variant="ghost" onClick={test}>Enviar prueba</Button>
          </Row>
        )}
        <div className="rounded-xl border border-line bg-bg2 p-3.5 text-[12.5px] leading-relaxed text-muted">
          <strong className="font-medium text-fg">Qué falta para avisos con la app cerrada:</strong> un service worker con Web Push y un servidor que envíe los avisos a su hora (por ejemplo, una función programada de Supabase). La estructura de datos ya está preparada; está explicado en el README.
        </div>
      </Section>
    </>
  )
}

/* ─────────── Datos ─────────── */
function DataSection() {
  const db = useStore((s) => s.db)
  const settings = useStore((s) => s.settings)
  const { clearDemo, loadDemo, resetAll, replaceDB, setSettings } = useStore.getState()
  const demoCount = useMemo(() => countRows(db, true), [db])
  const total = useMemo(() => countRows(db), [db])
  const [jsonOpen, setJsonOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const json = useMemo(() => (jsonOpen ? JSON.stringify(buildExport(db, settings), null, 2) : ''), [jsonOpen, db, settings])
  const filename = `life-os-${new Date().toISOString().slice(0, 10)}.json`

  const download = () => {
    const text = JSON.stringify(buildExport(db, settings), null, 2)
    if (tryDownload(filename, text)) toast.success('Descarga iniciada', { description: 'Si no aparece, usa «Ver y copiar JSON»: algunos entornos bloquean las descargas.' })
    else {
      toast.error('Este entorno ha bloqueado la descarga')
      setJsonOpen(true)
    }
  }

  return (
    <>
      <Section title="Tus datos" description={cloudEnabled ? 'Se guardan en tu cuenta (Supabase) y se sincronizan entre tus dispositivos. Sólo tú puedes verlos.' : storageAvailable ? 'Se guardan en este navegador (localStorage). Nada sale de tu dispositivo.' : 'Este entorno bloquea el almacenamiento local: los cambios se perderán al recargar. Exporta tus datos.'} icon={ShieldCheck}>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <MiniStat label="Registros" value={total} />
          <MiniStat label="De ejemplo" value={demoCount} />
          <MiniStat label="Asignaturas" value={db.subjects.length} />
          <MiniStat label="Entrenos" value={db.workoutSessions.filter((w) => w.status === 'completed').length} />
        </div>
      </Section>

      <Section title="Exportar e importar" description="Copia de seguridad completa en JSON: datos y preferencias." icon={FileJson}>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" icon={Download} onClick={download}>Descargar copia</Button>
          <Button icon={Copy} onClick={() => setJsonOpen(true)}>Ver y copiar JSON</Button>
          <Button icon={Upload} onClick={() => setImportOpen(true)}>Importar copia</Button>
        </div>
      </Section>

      <Section title="Datos de ejemplo" description="La app incluye datos de ejemplo para que veas cómo funciona. Tus propios registros no se tocan." icon={Sparkles}>
        <div className="flex flex-wrap gap-2">
          <Button
            icon={Trash2}
            disabled={!demoCount}
            onClick={async () => {
              if (await confirm({ title: 'Eliminar datos de ejemplo', description: `Se borrarán ${demoCount} registros de ejemplo. Lo que hayas creado tú se mantiene.`, confirmLabel: 'Eliminar ejemplos', tone: 'danger' })) {
                clearDemo()
                toast.success('Datos de ejemplo eliminados')
              }
            }}
          >
            Eliminar ejemplos {demoCount > 0 && <span className="text-muted tabular">({demoCount})</span>}
          </Button>
          <Button
            variant="ghost"
            icon={RotateCcw}
            onClick={async () => {
              if (await confirm({ title: 'Cargar datos de ejemplo', description: 'Se añadirán (o renovarán) los registros de ejemplo con fechas de esta semana. Tus datos no se tocan.', confirmLabel: 'Cargar', tone: 'primary' })) {
                loadDemo()
                toast.success('Datos de ejemplo cargados')
              }
            }}
          >
            {demoCount ? 'Renovar ejemplos' : 'Cargar ejemplos'}
          </Button>
        </div>
      </Section>

      <Card className="border-danger/30 p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <AlertTriangle size={18} className="mt-0.5 text-danger" />
          <div className="flex-1">
            <h2 className="text-[15.5px] font-semibold">Borrar todo</h2>
            <p className="mt-0.5 text-[13px] text-muted">Elimina todos los registros y restablece las preferencias{cloudEnabled ? ', también en tu cuenta en la nube' : ''}. No se puede deshacer; exporta antes una copia si la quieres conservar.</p>
            <Button
              variant="danger"
              className="mt-4"
              icon={Trash2}
              onClick={async () => {
                if (await confirm({ title: '¿Borrar todos tus datos?', description: `Se eliminarán ${total} registros y tus preferencias. Esta acción no se puede deshacer.`, confirmLabel: 'Borrar todo', tone: 'danger' })) {
                  resetAll()
                  toast.success('Todos los datos se han borrado')
                }
              }}
            >
              Borrar todos los datos
            </Button>
          </div>
        </div>
      </Card>

      <Modal open={jsonOpen} onClose={() => setJsonOpen(false)} title="Copia de seguridad (JSON)" description="Copia este texto y guárdalo en un archivo .json." size="lg" footer={<><Button variant="ghost" onClick={() => setJsonOpen(false)}>Cerrar</Button><Button variant="primary" icon={Copy} onClick={async () => ((await copyText(json)) ? toast.success('Copiado al portapapeles') : toast.error('No se pudo copiar; selecciona el texto manualmente'))}>Copiar</Button></>}>
        <Textarea readOnly value={json} className="h-[50vh] font-mono text-[11.5px]" onFocus={(e) => e.currentTarget.select()} />
      </Modal>

      <ImportModal open={importOpen} onClose={() => setImportOpen(false)} onImport={(d) => { replaceDB(d.db); setSettings(d.settings) }} />
    </>
  )
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-line bg-bg2 px-3.5 py-3">
      <div className="text-[11.5px] text-muted">{label}</div>
      <div className="mt-0.5 text-xl font-semibold tabular">{value}</div>
    </div>
  )
}

function ImportModal({ open, onClose, onImport }: { open: boolean; onClose: () => void; onImport: (d: { db: import('@/data/types').DB; settings: Settings }) => void }) {
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const run = async () => {
    const r = parseImport(text)
    if (!r.ok) return setError(r.error)
    const n = Object.values(r.counts).reduce((a, b) => a + b, 0)
    if (await confirm({ title: 'Reemplazar tus datos', description: `Se sustituirán tus datos actuales por la copia (${n} registros). Esta acción no se puede deshacer.`, confirmLabel: 'Importar', tone: 'danger' })) {
      onImport(r.data)
      toast.success('Copia importada', { description: `${n} registros` })
      setText('')
      setError(null)
      onClose()
    }
  }
  return (
    <Modal open={open} onClose={onClose} title="Importar copia" description="Elige un archivo .json exportado desde LIFE OS o pega su contenido." size="lg" footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button variant="primary" onClick={run} disabled={!text.trim()}>Importar</Button></>}>
      <div className="space-y-3">
        <Button icon={Upload} onClick={() => fileRef.current?.click()}>Elegir archivo</Button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={async (e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (f) {
              setText(await f.text())
              setError(null)
            }
          }}
        />
        <Textarea value={text} onChange={(e) => { setText(e.target.value); setError(null) }} placeholder='{"app": "life-os", ...}' className="h-56 font-mono text-[11.5px]" />
        {error && <p className="text-[13px] text-danger">{error}</p>}
      </div>
    </Modal>
  )
}
