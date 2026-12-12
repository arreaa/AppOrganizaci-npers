import { useEffect } from 'react'
import { useUI, type Route } from './ui'
import { useStore } from '@/data/store'

const G_MAP: Record<string, Route> = {
  d: 'dashboard', a: 'agenda', e: 'estudios', g: 'gym', h: 'habitos', o: 'objetivos', s: 'estadisticas', f: 'finanzas', i: 'life-ai', ',': 'ajustes',
}

function isTyping(e: KeyboardEvent) {
  const t = e.target as HTMLElement | null
  if (!t) return false
  return t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)
}

/** Atajos globales: ⌘K buscar · C crear · [ barra lateral · G + letra para navegar · ? ayuda */
export function useShortcuts(onHelp: () => void) {
  useEffect(() => {
    let gPressed = 0
    const onKey = (e: KeyboardEvent) => {
      const ui = useUI.getState()
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        ui.setPalette(!ui.paletteOpen)
        return
      }
      if (isTyping(e) || e.metaKey || e.ctrlKey || e.altKey) return
      if (ui.editor || ui.paletteOpen || ui.quickOpen) return
      const k = e.key.toLowerCase()
      if (gPressed && Date.now() - gPressed < 1200 && G_MAP[k]) {
        e.preventDefault()
        ui.navigate(G_MAP[k])
        gPressed = 0
        return
      }
      if (k === 'g') {
        gPressed = Date.now()
        return
      }
      if (k === 'c' || k === 'n') {
        e.preventDefault()
        ui.setQuick(true)
      } else if (k === '[') {
        const s = useStore.getState()
        s.setSettings({ sidebarCollapsed: !s.settings.sidebarCollapsed })
      } else if (k === '/') {
        e.preventDefault()
        ui.setPalette(true)
      } else if (e.key === '?') {
        onHelp()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onHelp])
}
