import {
  addDays, addMinutes, differenceInMinutes, format, parse, startOfWeek, endOfWeek, isValid, startOfDay,
} from 'date-fns'
import { es } from 'date-fns/locale'
import type { DateStr, DateTimeStr } from '@/data/types'

export const DATE_FMT = 'yyyy-MM-dd'
export const DT_FMT = "yyyy-MM-dd'T'HH:mm"

export const toDateStr = (d: Date): DateStr => format(d, DATE_FMT)
export const toDTStr = (d: Date): DateTimeStr => format(d, DT_FMT)
export const todayStr = () => toDateStr(new Date())

/** Interpreta fechas locales (evita el problema de UTC de `new Date('yyyy-mm-dd')`). */
export function parseDate(s: string): Date {
  if (!s) return new Date(NaN)
  if (s.length === 10) return parse(s, DATE_FMT, new Date())
  if (s.length === 16) return parse(s, DT_FMT, new Date())
  return new Date(s)
}

export const isValidStr = (s?: string | null) => !!s && isValid(parseDate(s))

export function fmt(d: Date | string, pattern: string) {
  const date = typeof d === 'string' ? parseDate(d) : d
  if (!isValid(date)) return '—'
  return format(date, pattern, { locale: es })
}

export function fmtTime(d: Date | string, timeFormat: '24h' | '12h' = '24h') {
  return fmt(d, timeFormat === '24h' ? 'HH:mm' : 'h:mm a')
}

export const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export function weekRange(d: Date, weekStartsOn: 0 | 1) {
  return { start: startOfWeek(d, { weekStartsOn }), end: endOfWeek(d, { weekStartsOn }) }
}

export function weekDays(d: Date, weekStartsOn: 0 | 1) {
  const s = startOfWeek(d, { weekStartsOn })
  return Array.from({ length: 7 }, (_, i) => addDays(s, i))
}

export function minutesBetween(a: string, b: string) {
  return differenceInMinutes(parseDate(b), parseDate(a))
}

export function addMinutesStr(s: DateTimeStr, m: number) {
  return toDTStr(addMinutes(parseDate(s), m))
}

export function combine(date: DateStr, time: string): DateTimeStr {
  return `${date}T${time || '00:00'}`
}

export const datePart = (s: DateTimeStr) => s.slice(0, 10)
export const timePart = (s: DateTimeStr) => s.slice(11, 16)

export function daysUntil(s: string) {
  const target = startOfDay(parseDate(s))
  const today = startOfDay(new Date())
  return Math.round((target.getTime() - today.getTime()) / 86400000)
}

export function relativeDay(s: string): string {
  const d = daysUntil(s)
  if (d === 0) return 'Hoy'
  if (d === 1) return 'Mañana'
  if (d === -1) return 'Ayer'
  if (d > 1 && d < 7) return capitalize(fmt(s, 'EEEE'))
  if (d < 0) return `Hace ${-d} días`
  return fmt(s, "d 'de' MMM")
}

export function greeting(d = new Date()) {
  const h = d.getHours()
  if (h < 6) return 'Buenas noches'
  if (h < 13) return 'Buenos días'
  if (h < 21) return 'Buenas tardes'
  return 'Buenas noches'
}
