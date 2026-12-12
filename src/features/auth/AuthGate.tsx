import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { Eye, EyeOff, Mail, Lock, User as UserIcon, Loader2, Sparkles, Upload, Rocket, CheckCircle2 } from 'lucide-react'
import { useTheme } from '@/app/useTheme'
import { useStore } from '@/data/store'
import { appUrl, supabase } from '@/data/sync/client'
import { chooseStart, initCloud, useCloud } from '@/data/sync/cloud'
import { LogoMark } from '@/components/layout/Logo'
import { Button, Field, Input } from '@/components/ui/primitives'
import { cn } from '@/lib/utils'
import { countRows } from '@/features/settings/dataTools'

let started = false

/** Pantallas de acceso. Sólo se usa cuando la app tiene Supabase configurado. */
export function AuthGate({ children }: { children: ReactNode }) {
  useTheme()
  useEffect(() => {
    if (!started) {
      started = true
      initCloud()
    }
  }, [])
  const { ready, session, phase, recovery } = useCloud()
  const hydrated = useStore((s) => s.hydrated)

  if (!ready || !hydrated) return <Splash text="Abriendo LIFE OS…" />
  if (recovery && session) return <Shell><NewPassword /></Shell>
  if (!session) return <Shell><SignIn /></Shell>
  if (phase === 'loading') return <Splash text="Cargando tus datos…" />
  if (phase === 'choose-start') return <Shell><ChooseStart /></Shell>
  return <>{children}</>
}

function Splash({ text }: { text: string }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-bg">
      <div className="flex flex-col items-center gap-4 text-muted">
        <LogoMark size={44} />
        <div className="flex items-center gap-2 text-[13.5px]"><Loader2 size={15} className="animate-spin" /> {text}</div>
      </div>
    </div>
  )
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="relative grid min-h-dvh place-items-center overflow-hidden bg-bg px-4 py-10">
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[480px] w-[720px] -translate-x-1/2 rounded-full bg-accent/15 blur-[120px]" />
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} className="relative w-full max-w-[400px]">
        <div className="mb-7 flex flex-col items-center text-center">
          <LogoMark size={48} />
          <h1 className="mt-4 font-display text-[24px] font-bold tracking-[0.02em]">LIFE OS</h1>
          <p className="mt-1 text-[13.5px] text-muted">Tu agenda, estudios, entrenos y hábitos en un solo lugar.</p>
        </div>
        <div className="card p-6 shadow-pop">{children}</div>
      </motion.div>
    </div>
  )
}

/** Traduce los errores de Supabase Auth más habituales. */
function authError(msg: string) {
  const m = msg.toLowerCase()
  if (m.includes('invalid login')) return 'Correo o contraseña incorrectos.'
  if (m.includes('email not confirmed')) return 'Aún no has confirmado tu correo. Revisa tu bandeja de entrada.'
  if (m.includes('already registered') || m.includes('already been registered')) return 'Ya existe una cuenta con ese correo. Inicia sesión.'
  if (m.includes('password should be') || m.includes('weak')) return 'La contraseña es demasiado débil: usa al menos 8 caracteres.'
  if (m.includes('rate limit') || m.includes('too many')) return 'Demasiados intentos. Espera un minuto y vuelve a probar.'
  if (m.includes('invalid email') || m.includes('unable to validate email')) return 'El correo no es válido.'
  if (m.includes('fetch') || m.includes('network')) return 'No hay conexión con el servidor.'
  return msg
}

function PasswordInput({ value, onChange, autoComplete, placeholder }: { value: string; onChange: (v: string) => void; autoComplete: string; placeholder?: string }) {
  const [show, setShow] = useState(false)
  return (
    <div className="relative">
      <Lock size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
      <Input type={show ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} placeholder={placeholder ?? '••••••••'} className="pl-9 pr-10" required minLength={autoComplete === 'new-password' ? 8 : undefined} />
      <button type="button" onClick={() => setShow((v) => !v)} className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-lg text-faint hover:text-fg" aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'}>
        {show ? <EyeOff size={15} /> : <Eye size={15} />}
      </button>
    </div>
  )
}

function SignIn() {
  const [mode, setMode] = useState<'login' | 'signup' | 'reset'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!supabase) return
    setError(null)
    setInfo(null)
    setLoading(true)
    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (error) throw error
      } else if (mode === 'signup') {
        if (password.length < 8) throw new Error('La contraseña debe tener al menos 8 caracteres.')
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: { data: { name: name.trim() }, emailRedirectTo: appUrl() } })
        if (error) throw error
        if (data.user && data.user.identities?.length === 0) throw new Error('already registered')
        if (!data.session) {
          setInfo(`Te hemos enviado un correo a ${email.trim()}. Ábrelo y pulsa el enlace para confirmar la cuenta; después inicia sesión aquí.`)
          setMode('login')
        }
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: appUrl() })
        if (error) throw error
        setInfo('Si existe una cuenta con ese correo, te llegará un enlace para elegir una contraseña nueva.')
      }
    } catch (err) {
      setError(authError((err as Error).message))
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {mode !== 'reset' ? (
        <div className="grid grid-cols-2 gap-1 rounded-xl border border-line bg-bg2 p-1">
          {(['login', 'signup'] as const).map((m) => (
            <button key={m} type="button" onClick={() => { setMode(m); setError(null) }} className={cn('h-8 rounded-lg text-[13px] font-medium transition-colors', mode === m ? 'bg-card text-fg shadow-soft' : 'text-muted hover:text-fg')}>
              {m === 'login' ? 'Iniciar sesión' : 'Crear cuenta'}
            </button>
          ))}
        </div>
      ) : (
        <div>
          <h2 className="text-[16px] font-semibold">Recuperar contraseña</h2>
          <p className="mt-1 text-[13px] text-muted">Te enviaremos un enlace para elegir una nueva.</p>
        </div>
      )}

      {mode === 'signup' && (
        <Field label="Nombre">
          <div className="relative">
            <UserIcon size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="¿Cómo te llamas?" autoComplete="given-name" className="pl-9" required maxLength={40} />
          </div>
        </Field>
      )}
      <Field label="Correo electrónico">
        <div className="relative">
          <Mail size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="tu@correo.com" autoComplete="email" className="pl-9" required />
        </div>
      </Field>
      {mode !== 'reset' && (
        <Field label="Contraseña" hint={mode === 'signup' ? 'Mínimo 8 caracteres. Se guarda cifrada; nadie puede leerla.' : undefined}>
          <PasswordInput value={password} onChange={setPassword} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} />
        </Field>
      )}

      {error && <p className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-[12.5px] text-danger">{error}</p>}
      {info && <p className="flex gap-2 rounded-xl border border-success/30 bg-success/10 px-3 py-2 text-[12.5px] text-success"><CheckCircle2 size={15} className="mt-0.5 shrink-0" />{info}</p>}

      <Button type="submit" variant="primary" size="lg" className="w-full" loading={loading}>
        {mode === 'login' ? 'Entrar' : mode === 'signup' ? 'Crear cuenta' : 'Enviar enlace'}
      </Button>

      <div className="text-center text-[12.5px]">
        {mode === 'login' && <button type="button" onClick={() => { setMode('reset'); setError(null); setInfo(null) }} className="text-muted hover:text-fg">¿Has olvidado tu contraseña?</button>}
        {mode === 'reset' && <button type="button" onClick={() => { setMode('login'); setError(null); setInfo(null) }} className="text-muted hover:text-fg">Volver a iniciar sesión</button>}
      </div>
    </form>
  )
}

function NewPassword() {
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!supabase) return
    setLoading(true)
    setError(null)
    const { error } = await supabase.auth.updateUser({ password })
    setLoading(false)
    if (error) return setError(authError(error.message))
    useCloud.setState({ recovery: false })
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <h2 className="text-[16px] font-semibold">Elige una contraseña nueva</h2>
        <p className="mt-1 text-[13px] text-muted">Mínimo 8 caracteres.</p>
      </div>
      <PasswordInput value={password} onChange={setPassword} autoComplete="new-password" />
      {error && <p className="text-[12.5px] text-danger">{error}</p>}
      <Button type="submit" variant="primary" size="lg" className="w-full" loading={loading}>Guardar contraseña</Button>
    </form>
  )
}

function ChooseStart() {
  const session = useCloud((s) => s.session)
  const lastError = useCloud((s) => s.lastError)
  const db = useStore((s) => s.db)
  const ownLocal = countRows(db) - countRows(db, true) - db.exercises.filter((e) => !e.custom).length
  const [name, setName] = useState<string>((session?.user.user_metadata?.name as string) || session?.user.email?.split('@')[0] || '')
  const options = [
    ...(ownLocal > 0 ? [{ id: 'local' as const, icon: Upload, title: 'Subir los datos de este navegador', text: `${ownLocal} registros que ya tienes aquí pasan a tu cuenta.` }] : []),
    { id: 'demo' as const, icon: Sparkles, title: 'Empezar con datos de ejemplo', text: 'Para ver cómo funciona todo. Se borran con un clic en Configuración → Datos.' },
    { id: 'empty' as const, icon: Rocket, title: 'Empezar desde cero', text: 'Cuenta vacía, con la biblioteca de 58 ejercicios.' },
  ]
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-[16px] font-semibold">¡Te damos la bienvenida!</h2>
        <p className="mt-1 text-[13px] text-muted">Es la primera vez que entras. ¿Cómo quieres empezar?</p>
      </div>
      <Field label="Tu nombre">
        <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
      </Field>
      <div className="space-y-2">
        {options.map((o) => (
          <button key={o.id} onClick={() => chooseStart(o.id, name.trim())} className="flex w-full items-start gap-3 rounded-xl border border-line bg-bg2 p-3.5 text-left transition-colors hover:border-accent/50 hover:bg-elevated">
            <o.icon size={18} className="mt-0.5 shrink-0 text-accent" />
            <span>
              <span className="block text-[13.5px] font-medium">{o.title}</span>
              <span className="mt-0.5 block text-[12.5px] text-muted">{o.text}</span>
            </span>
          </button>
        ))}
      </div>
      {lastError && <p className="text-[12.5px] text-danger">No se pudo guardar en la nube: {lastError}</p>}
    </div>
  )
}
