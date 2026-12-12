import type { StateStorage } from 'zustand/middleware'

/**
 * Capa de persistencia
 * ---------------------------------------------------------------
 * Hoy: localStorage (con respaldo en memoria si el navegador lo bloquea).
 * Mañana: Supabase. El store sólo conoce esta interfaz `StateStorage`,
 * así que migrar consiste en cambiar el adaptador (ver src/data/sync/supabase.ts).
 */
const memory = new Map<string, string>()

function probe(): boolean {
  try {
    const k = '__lifeos_probe__'
    window.localStorage.setItem(k, '1')
    window.localStorage.removeItem(k)
    return true
  } catch {
    return false
  }
}

export const storageAvailable = typeof window !== 'undefined' && probe()

export const localAdapter: StateStorage = {
  getItem: (name) => {
    try {
      return storageAvailable ? window.localStorage.getItem(name) : memory.get(name) ?? null
    } catch {
      return memory.get(name) ?? null
    }
  },
  setItem: (name, value) => {
    memory.set(name, value)
    try {
      if (storageAvailable) window.localStorage.setItem(name, value)
    } catch (e) {
      console.warn('[LIFE OS] No se pudo guardar en localStorage', e)
      window.dispatchEvent(new CustomEvent('lifeos:storage-error'))
    }
  },
  removeItem: (name) => {
    memory.delete(name)
    try {
      if (storageAvailable) window.localStorage.removeItem(name)
    } catch {
      /* noop */
    }
  },
}
