import type { DB, Settings, TableName } from '@/data/types'
import { emptyDB } from '@/data/seed'
import { DEFAULT_SETTINGS } from '@/data/defaults'

export interface LifeOSExport {
  app: 'life-os'
  version: 1
  exportedAt: string
  db: DB
  settings: Settings
}

export function buildExport(db: DB, settings: Settings): LifeOSExport {
  return { app: 'life-os', version: 1, exportedAt: new Date().toISOString(), db, settings }
}

/** Valida un JSON exportado y devuelve los datos normalizados, o un error legible. */
export function parseImport(text: string): { ok: true; data: { db: DB; settings: Settings }; counts: Record<string, number> } | { ok: false; error: string } {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, error: 'El archivo no es un JSON válido.' }
  }
  if (!raw || typeof raw !== 'object') return { ok: false, error: 'Formato no reconocido.' }
  const obj = raw as Partial<LifeOSExport>
  if (obj.app !== 'life-os' || !obj.db || typeof obj.db !== 'object') return { ok: false, error: 'No parece una copia de LIFE OS (falta "app": "life-os" o "db").' }
  const base = emptyDB()
  const db = { ...base } as DB
  const counts: Record<string, number> = {}
  for (const key of Object.keys(base) as (keyof DB)[]) {
    const v = (obj.db as Partial<DB>)[key]
    if (key === 'user') {
      if (v && typeof v === 'object' && typeof (v as DB['user']).name === 'string') db.user = v as DB['user']
      continue
    }
    if (v === undefined) continue
    if (!Array.isArray(v)) return { ok: false, error: `La tabla "${key}" no es una lista.` }
    if (v.some((r) => !r || typeof r !== 'object' || typeof (r as { id?: unknown }).id !== 'string')) return { ok: false, error: `Hay filas sin id en "${key}".` }
    ;(db as unknown as Record<TableName, unknown[]>)[key as TableName] = v
    counts[key] = v.length
  }
  const s = (obj.settings ?? {}) as Partial<Settings>
  const settings: Settings = {
    ...DEFAULT_SETTINGS,
    ...s,
    notifications: { ...DEFAULT_SETTINGS.notifications, ...(s.notifications ?? {}) },
    pomodoro: { ...DEFAULT_SETTINGS.pomodoro, ...(s.pomodoro ?? {}) },
    dashboard: { ...DEFAULT_SETTINGS.dashboard, ...(s.dashboard ?? {}) },
    ai: { ...DEFAULT_SETTINGS.ai, ...(s.ai ?? {}) },
  }
  return { ok: true, data: { db, settings }, counts }
}

/** Intenta descargar un archivo. Devuelve false si el navegador/entorno lo bloquea. */
export function tryDownload(filename: string, text: string): boolean {
  try {
    const blob = new Blob([text], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
    return true
  } catch {
    return false
  }
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    try {
      const ta = document.createElement('textarea')
      ta.value = text
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      const ok = document.execCommand('copy')
      ta.remove()
      return ok
    } catch {
      return false
    }
  }
}

/** Reduce una imagen a un cuadrado de `size` px y la devuelve como data URL. */
export function imageToAvatar(file: File, size = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) return reject(new Error('El archivo no es una imagen.'))
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('No se pudo leer la imagen.'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('Imagen no válida.'))
      img.onload = () => {
        const c = document.createElement('canvas')
        c.width = c.height = size
        const ctx = c.getContext('2d')!
        const m = Math.min(img.width, img.height)
        ctx.drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, size, size)
        resolve(c.toDataURL('image/jpeg', 0.86))
      }
      img.src = reader.result as string
    }
    reader.readAsDataURL(file)
  })
}

export function countRows(db: DB, onlyDemo = false) {
  let n = 0
  for (const [k, v] of Object.entries(db)) {
    if (k === 'user' || !Array.isArray(v)) continue
    n += onlyDemo ? v.filter((r: { demo?: boolean }) => r.demo).length : v.length
  }
  return n
}
