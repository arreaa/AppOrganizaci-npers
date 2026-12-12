// Supabase Edge Function: life-ai
// ---------------------------------------------------------------
// Proxy seguro entre LIFE OS y la API de Claude (Anthropic).
// La clave ANTHROPIC_API_KEY vive SÓLO aquí, como secreto del servidor:
//   supabase secrets set ANTHROPIC_API_KEY=...
// El navegador nunca la ve. El frontend envía { messages, context } y
// recibe { reply }.
//
// Despliegue:  supabase functions deploy life-ai
// (verify_jwt activo por defecto: sólo usuarios con sesión de Supabase,
//  o la clave pública anon mientras no haya login.)
import Anthropic from 'npm:@anthropic-ai/sdk@^1.20.0'

const MODEL = 'claude-opus-5-5'
const MAX_TURNS = 30
const MAX_CHARS = 8000
const ALLOWED_ORIGIN = Deno.env.get('LIFE_AI_ALLOWED_ORIGIN') ?? '*'

const cors = {
  'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const SYSTEM = `Eres Life AI, el asistente personal integrado en LIFE OS, una app de organización personal (agenda, estudios, gimnasio, hábitos, objetivos y finanzas).
Responde siempre en español, de forma clara, cercana y breve (máximo unos 200 palabras salvo que te pidan un plan detallado).
Recibirás un resumen JSON con los datos reales de la persona. Úsalo como única fuente sobre su vida: no inventes eventos, cifras ni progresos que no aparezcan ahí. Si falta un dato, dilo.
Tu tono es motivador y no punitivo: los días de descanso cuentan, y el progreso se plantea como seguimiento, no como obligación.
No tienes herramientas para modificar sus datos: si propones cambios (p. ej. un plan de estudio), descríbelos para que la persona los cree en la app.`

type InMsg = { role: 'user' | 'assistant'; content: string }

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'Método no permitido' }, 405)

  const apiKey = Deno.env.get('ANTHROPIC_API_KEY')
  if (!apiKey) return json({ error: 'Falta el secreto ANTHROPIC_API_KEY en el servidor' }, 500)

  let body: { messages?: InMsg[]; context?: unknown }
  try {
    body = await req.json()
  } catch {
    return json({ error: 'JSON no válido' }, 400)
  }
  const msgs = (body.messages ?? [])
    .filter((m) => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .slice(-MAX_TURNS)
    .map((m) => ({ role: m.role, content: m.content.slice(0, MAX_CHARS) }))
  if (!msgs.length || msgs[msgs.length - 1].role !== 'user') return json({ error: 'El último mensaje debe ser de la persona usuaria' }, 400)
  while (msgs.length && msgs[0].role !== 'user') msgs.shift()

  const context = JSON.stringify(body.context ?? {}).slice(0, 60_000)
  const client = new Anthropic({ apiKey })

  try {
    const stream = client.beta.messages.stream({
      model: MODEL,
      max_tokens: 16000,
      // Si los filtros de seguridad rechazan la petición, la API la reintenta en otro modelo.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      thinking: { type: 'adaptive' },
      output_config: { effort: 'medium' },
      system: [
        { type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral' } },
        { type: 'text', text: `Datos actuales de LIFE OS (JSON):\n${context}` },
      ],
      messages: msgs,
    })
    const message = await stream.finalMessage()
    if (message.stop_reason === 'refusal') return json({ reply: 'No puedo ayudar con esa petición. Prueba a reformularla.', refused: true })
    const reply = message.content
      .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text')
      .map((b) => b.text)
      .join('\n')
      .trim()
    return json({ reply: reply || 'No he podido generar una respuesta.', model: message.model, truncated: message.stop_reason === 'max_tokens' })
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) return json({ error: 'Demasiadas peticiones; espera un momento.' }, 429)
    if (err instanceof Anthropic.AuthenticationError) return json({ error: 'La clave de Anthropic del servidor no es válida.' }, 502)
    if (err instanceof Anthropic.APIError) return json({ error: `Error de la API (${err.status ?? 'sin estado'})` }, 502)
    return json({ error: 'No se pudo contactar con la API' }, 502)
  }
})
