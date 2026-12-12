// Supabase Edge Function: life-ai
// ---------------------------------------------------------------
// Proxy seguro entre LIFE OS y un modelo de IA. Usa el primero que encuentre:
//   · GEMINI_API_KEY     → Google Gemini (modelo en GEMINI_MODEL, por defecto gemini-3.8-flash)
//   · ANTHROPIC_API_KEY  → Claude (Anthropic)
// Las claves viven SÓLO aquí, como secretos del servidor (Edge Functions → Secrets).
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

  const geminiKey = Deno.env.get('GEMINI_API_KEY')
  const apiKey = Deno.env.get('ANTHROPIC_API_KEY')
  if (!geminiKey && !apiKey) return json({ error: 'Falta el secreto GEMINI_API_KEY (o ANTHROPIC_API_KEY) en el servidor' }, 500)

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
  if (geminiKey) return askGemini(geminiKey, msgs, context)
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

// ─────────── Google Gemini (API REST generateContent) ───────────
async function askGemini(key: string, msgs: InMsg[], context: string) {
  const model = Deno.env.get('GEMINI_MODEL') ?? 'gemini-3.8-flash'
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`
  let res: Response
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: `${SYSTEM}\n\nDatos actuales de LIFE OS (JSON):\n${context}` }] },
        contents: msgs.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
        generationConfig: { maxOutputTokens: 4096 },
      }),
    })
  } catch {
    return json({ error: 'No se pudo contactar con Gemini' }, 502)
  }
  // deno-lint-ignore no-explicit-any
  const data: any = await res.json().catch(() => ({}))
  if (!res.ok) {
    if (res.status === 429) return json({ error: 'Has superado el límite gratuito de Gemini; espera un poco.' }, 429)
    if (res.status === 400 || res.status === 403) return json({ error: `Gemini rechazó la petición: ${data?.error?.message ?? 'revisa la clave GEMINI_API_KEY'}` }, 502)
    if (res.status === 404) return json({ error: `El modelo "${model}" no existe; cambia el secreto GEMINI_MODEL.` }, 502)
    return json({ error: `Error de Gemini (${res.status})` }, 502)
  }
  if (data?.promptFeedback?.blockReason) return json({ reply: 'No puedo ayudar con esa petición. Prueba a reformularla.', refused: true })
  const cand = data?.candidates?.[0]
  // deno-lint-ignore no-explicit-any
  const reply = (cand?.content?.parts ?? []).filter((p: any) => typeof p.text === 'string' && !p.thought).map((p: any) => p.text).join('').trim()
  return json({ reply: reply || 'No he podido generar una respuesta.', model, truncated: cand?.finishReason === 'MAX_TOKENS' })
}
