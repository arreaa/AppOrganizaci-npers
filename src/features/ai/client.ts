/**
 * Cliente de Life AI
 * ---------------------------------------------------------------
 * El navegador NUNCA habla directamente con Anthropic ni guarda su clave.
 * Envía la conversación y el contexto a un proxy propio (por defecto, la
 * Supabase Edge Function de supabase/functions/life-ai), que es quien
 * tiene la clave como secreto del servidor.
 */
export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

export interface AIConfig {
  endpoint: string
  /** Clave pública (anon) de Supabase u otro token de sesión. Nunca la clave de Anthropic. */
  publicKey?: string
  /** Token de sesión del usuario (Supabase Auth), si lo hay. */
  bearer?: string
}

export class LifeAIError extends Error {
  status?: number
  constructor(message: string, status?: number) {
    super(message)
    this.status = status
  }
}

/** Detecta claves privadas pegadas por error en el frontend. */
export function looksLikeSecret(v: string) {
  return /sk-ant-|sk-[a-z0-9]{20,}|service_role/i.test(v)
}

export function isValidEndpoint(v: string) {
  try {
    const u = new URL(v)
    return u.protocol === 'https:' || (u.protocol === 'http:' && /^(localhost|127\.0\.0\.1)$/.test(u.hostname))
  } catch {
    return false
  }
}

export async function askLifeAI(cfg: AIConfig, messages: ChatMessage[], context: unknown, signal?: AbortSignal): Promise<string> {
  if (!isValidEndpoint(cfg.endpoint)) throw new LifeAIError('La URL del servidor de IA no es válida.')
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (cfg.publicKey) {
    headers.Authorization = `Bearer ${cfg.publicKey}`
    headers.apikey = cfg.publicKey
  }
  if (cfg.bearer) headers.Authorization = `Bearer ${cfg.bearer}`
  let res: Response
  try {
    res = await fetch(cfg.endpoint, { method: 'POST', headers, body: JSON.stringify({ messages, context }), signal })
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e
    throw new LifeAIError('No se pudo conectar con el servidor de IA (red o CORS).')
  }
  let data: { reply?: string; error?: string } = {}
  try {
    data = await res.json()
  } catch {
    /* respuesta sin JSON */
  }
  if (!res.ok) throw new LifeAIError(data.error || `El servidor respondió con un error ${res.status}.`, res.status)
  if (typeof data.reply !== 'string') throw new LifeAIError('Respuesta del servidor sin el campo "reply".')
  return data.reply
}
