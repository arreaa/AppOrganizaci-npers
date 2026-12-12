import { useEffect, useMemo, useRef, useState } from 'react'
import { create } from 'zustand'
import { Sparkles, Send, PlugZap, ShieldCheck, Server, Eye, Trash2, Square, CircleDashed, CheckCircle2, KeyRound, Info } from 'lucide-react'
import { toast } from 'sonner'
import { useStore } from '@/data/store'
import { Badge, Button, Card, CardHeader, Field, Input, PageHeader, Switch, Textarea } from '@/components/ui/primitives'
import { Modal } from '@/components/ui/overlay'
import { cn } from '@/lib/utils'
import { askLifeAI, isValidEndpoint, LifeAIError, looksLikeSecret, type ChatMessage } from './client'
import { cloudEnabled, supabase } from '@/data/sync/client'
import { buildContext, CONTEXT_MODULES, type ContextModule } from './context'

/** Conversación en memoria (no se guarda en disco). */
const useChat = create<{ messages: ChatMessage[]; set: (m: ChatMessage[]) => void; modules: ContextModule[]; setModules: (m: ContextModule[]) => void }>((set) => ({
  messages: [],
  set: (messages) => set({ messages }),
  modules: CONTEXT_MODULES.map((m) => m.id),
  setModules: (modules) => set({ modules }),
}))

/** Con cuentas de Supabase, se usa por defecto la función life-ai del mismo proyecto. */
const DEFAULT_ENDPOINT = cloudEnabled ? `${(import.meta.env.VITE_SUPABASE_URL as string).replace(/\/$/, '')}/functions/v1/life-ai` : ''
function resolveConfig(ai: { endpoint: string; publicKey?: string }) {
  return ai.endpoint ? ai : { endpoint: DEFAULT_ENDPOINT, publicKey: import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined }
}

const SUGGESTIONS = [
  '¿Cómo organizo la semana para llegar a mis exámenes?',
  'Resume mi actividad de los últimos 7 días',
  'Propón un plan de estudio para mañana',
  '¿Qué hábitos me están costando más?',
]

export function LifeAIPage() {
  const ai = useStore((s) => s.settings.ai)
  const connected = isValidEndpoint(resolveConfig(ai).endpoint)
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Life AI"
        description="Un asistente que entiende tu agenda, estudios, entrenos y hábitos."
        icon={Sparkles}
        actions={connected ? <Badge color="#65C995"><CheckCircle2 size={12} /> Servidor configurado</Badge> : <Badge color="#E8A45B"><CircleDashed size={12} /> Sin conectar</Badge>}
      />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <ChatPanel connected={connected} />
        <div className="space-y-5">
          <ConnectionCard />
          <ContextCard />
          <HowItWorks />
        </div>
      </div>
    </div>
  )
}

function ChatPanel({ connected }: { connected: boolean }) {
  const db = useStore((s) => s.db)
  const settings = useStore((s) => s.settings)
  const { messages, set, modules } = useChat()
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const endRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, loading])

  const send = async (text: string) => {
    const content = text.trim()
    if (!content || loading || !connected) return
    const next: ChatMessage[] = [...messages, { role: 'user', content }]
    set(next)
    setInput('')
    setError(null)
    setLoading(true)
    const ctrl = new AbortController()
    abortRef.current = ctrl
    try {
      const cfg = resolveConfig(settings.ai)
      const token = cloudEnabled && !settings.ai.endpoint ? (await supabase?.auth.getSession())?.data.session?.access_token : undefined
      const reply = await askLifeAI(token ? { ...cfg, bearer: token } : cfg, next, buildContext(db, settings, modules), ctrl.signal)
      set([...next, { role: 'assistant', content: reply }])
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError(e instanceof LifeAIError ? e.message : 'Error inesperado al contactar con el servidor.')
    } finally {
      setLoading(false)
      abortRef.current = null
    }
  }

  return (
    <Card className="flex min-h-[520px] flex-col overflow-hidden lg:h-[calc(100vh-190px)]">
      <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
        <div className="flex items-center gap-2 text-[14px] font-medium">
          <Sparkles size={16} className="text-accent" /> Conversación
        </div>
        {messages.length > 0 && <Button size="xs" variant="ghost" icon={Trash2} onClick={() => { set([]); setError(null) }}>Nueva</Button>}
      </div>

      <div className="scrollbar-thin flex-1 overflow-y-auto px-4 py-5 sm:px-6">
        {messages.length === 0 ? (
          <div className="mx-auto flex max-w-md flex-col items-center pt-6 text-center">
            <div className="grid h-14 w-14 place-items-center rounded-2xl bg-accent/12 text-accent shadow-glow">
              <Sparkles size={26} />
            </div>
            <h3 className="mt-4 text-[17px] font-semibold">{connected ? '¿En qué te ayudo hoy?' : 'Life AI aún no está conectada'}</h3>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">
              {connected
                ? 'Responde con tus datos reales de LIFE OS. Puedes ver exactamente qué se envía en «Qué datos se comparten».'
                : 'La interfaz está lista, pero no hay ningún modelo conectado. No se simulan respuestas: configura tu servidor de IA en «Conexión» para activarla.'}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {SUGGESTIONS.map((s) => (
                <button key={s} disabled={!connected} onClick={() => send(s)} className="rounded-full border border-line bg-bg2 px-3 py-1.5 text-[12.5px] text-muted transition-colors enabled:hover:border-accent/40 enabled:hover:text-fg disabled:opacity-45">
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mx-auto flex max-w-2xl flex-col gap-4">
            {messages.map((m, i) => (
              <div key={i} className={cn('flex', m.role === 'user' ? 'justify-end' : 'justify-start')}>
                <div className={cn('max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-[14px] leading-relaxed', m.role === 'user' ? 'rounded-br-md bg-accent text-white' : 'rounded-bl-md border border-line bg-bg2 text-fg')}>
                  {m.content}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex items-center gap-2 text-[13px] text-muted">
                <span className="flex gap-1">
                  {[0, 1, 2].map((d) => <span key={d} className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" style={{ animationDelay: `${d * 150}ms` }} />)}
                </span>
                Pensando…
              </div>
            )}
          </div>
        )}
        {error && <div className="mx-auto mt-4 max-w-2xl rounded-xl border border-danger/30 bg-danger/10 px-4 py-2.5 text-[13px] text-danger">{error}</div>}
        <div ref={endRef} />
      </div>

      <form
        className="border-t border-line p-3 sm:p-4"
        onSubmit={(e) => {
          e.preventDefault()
          send(input)
        }}
      >
        <div className={cn('flex items-end gap-2 rounded-2xl border border-line bg-bg2 p-2 transition-colors focus-within:border-accent/50', !connected && 'opacity-60')}>
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                send(input)
              }
            }}
            disabled={!connected}
            rows={1}
            placeholder={connected ? 'Escribe un mensaje…  (Enter para enviar)' : 'Conecta un servidor de IA para escribir'}
            className="max-h-40 min-h-[38px] flex-1 resize-none bg-transparent px-2 py-2 text-[14px] outline-none placeholder:text-faint"
          />
          {loading ? (
            <Button size="icon" variant="secondary" icon={Square} aria-label="Detener" onClick={() => abortRef.current?.abort()} />
          ) : (
            <Button size="icon" variant="primary" type="submit" icon={Send} aria-label="Enviar" disabled={!connected || !input.trim()} />
          )}
        </div>
      </form>
    </Card>
  )
}

function ConnectionCard() {
  const ai = useStore((s) => s.settings.ai)
  const setSettings = useStore((s) => s.setSettings)
  const [endpoint, setEndpoint] = useState(ai.endpoint)
  const [key, setKey] = useState(ai.publicKey ?? '')
  const [err, setErr] = useState<string | null>(null)
  const save = () => {
    const ep = endpoint.trim()
    const k = key.trim()
    if (ep && !isValidEndpoint(ep)) return setErr('Usa una URL https:// (o http://localhost para pruebas).')
    if (looksLikeSecret(k) || looksLikeSecret(ep)) return setErr('Eso parece una clave privada. Nunca la pongas en el navegador: va como secreto en el servidor.')
    setErr(null)
    setSettings({ ai: { endpoint: ep, publicKey: k || undefined } })
    toast.success(ep ? 'Servidor de IA guardado' : 'Life AI desconectada')
  }
  return (
    <Card className="p-5">
      <CardHeader className="px-0 pt-0" title="Conexión" icon={PlugZap} subtitle="Tu propio servidor intermedio (proxy)" />
      <div className="mt-4 space-y-3.5">
        <Field label="URL del servidor" hint={DEFAULT_ENDPOINT ? 'Vacío = la función life-ai de tu proyecto de Supabase.' : 'p. ej. https://TU-PROYECTO.supabase.co/functions/v1/life-ai'}>
          <Input value={endpoint} onChange={(e) => setEndpoint(e.target.value)} placeholder="https://…" inputMode="url" />
        </Field>
        <Field label="Clave pública (opcional)" hint="La clave anon de Supabase. Nunca la clave de Anthropic.">
          <Input value={key} onChange={(e) => setKey(e.target.value)} placeholder="eyJhbGciOi…" type="password" autoComplete="off" />
        </Field>
        {err && <p className="text-[12.5px] text-danger">{err}</p>}
        <div className="flex gap-2">
          <Button variant="primary" size="sm" onClick={save}>Guardar</Button>
          {ai.endpoint && (
            <Button variant="ghost" size="sm" onClick={() => { setEndpoint(''); setKey(''); setSettings({ ai: { endpoint: '' } }); toast.success('Life AI desconectada') }}>
              Desconectar
            </Button>
          )}
        </div>
      </div>
    </Card>
  )
}

function ContextCard() {
  const db = useStore((s) => s.db)
  const settings = useStore((s) => s.settings)
  const { modules, setModules } = useChat()
  const [open, setOpen] = useState(false)
  const ctx = useMemo(() => (open ? JSON.stringify(buildContext(db, settings, modules), null, 2) : ''), [open, db, settings, modules])
  const toggle = (id: ContextModule, v: boolean) => setModules(v ? [...modules, id] : modules.filter((m) => m !== id))
  return (
    <Card className="p-5">
      <CardHeader className="px-0 pt-0" title="Qué datos se comparten" icon={ShieldCheck} subtitle="Sólo resúmenes, al enviar un mensaje" />
      <div className="mt-4 space-y-3">
        {CONTEXT_MODULES.map((m) => (
          <div key={m.id} className="flex items-center justify-between gap-3">
            <span className="text-[13px]">{m.label}</span>
            <Switch checked={modules.includes(m.id)} onChange={(v) => toggle(m.id, v)} label={m.label} />
          </div>
        ))}
        <Button size="sm" variant="ghost" icon={Eye} onClick={() => setOpen(true)} className="-ml-2">Ver el contexto exacto</Button>
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title="Contexto que se enviaría" description="Esto es literalmente lo que recibe el servidor junto a tu mensaje." size="lg">
        <Textarea readOnly value={ctx} className="h-[55vh] font-mono text-[11.5px]" />
      </Modal>
    </Card>
  )
}

function HowItWorks() {
  const steps = [
    { icon: KeyRound, text: 'Tu clave de Anthropic se guarda como secreto en el servidor (Supabase), nunca en el navegador.' },
    { icon: Server, text: 'La función supabase/functions/life-ai recibe tu mensaje y el resumen de datos, y llama a Claude.' },
    { icon: ShieldCheck, text: 'La app sólo guarda la URL del servidor y, como mucho, una clave pública.' },
  ]
  return (
    <Card className="p-5">
      <CardHeader className="px-0 pt-0" title="Qué falta para activarla" icon={Info} />
      <ol className="mt-4 space-y-3">
        {steps.map((s, i) => (
          <li key={i} className="flex gap-3 text-[12.5px] leading-relaxed text-muted">
            <s.icon size={15} className="mt-0.5 shrink-0 text-accent" />
            {s.text}
          </li>
        ))}
      </ol>
      <p className="mt-4 rounded-xl border border-line bg-bg2 p-3 text-[12px] leading-relaxed text-muted">
        Pasos: crear un proyecto en Supabase, <code className="text-fg">supabase secrets set ANTHROPIC_API_KEY=…</code>, <code className="text-fg">supabase functions deploy life-ai</code> y pegar aquí la URL. Detalle en el README.
      </p>
    </Card>
  )
}
