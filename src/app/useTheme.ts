import { useEffect } from 'react'
import { useStore } from '@/data/store'
import { hexToRgbChannels } from '@/lib/utils'

/** Aplica tema (oscuro/claro/sistema) y color de acento como variables CSS. */
export function useTheme() {
  const theme = useStore((s) => s.settings.theme)
  const accent = useStore((s) => s.settings.accent)
  useEffect(() => {
    const root = document.documentElement
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
      root.classList.toggle('dark', dark)
      root.classList.toggle('light', !dark)
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#101114' : '#F4F4F7')
    }
    apply()
    if (theme === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)')
      mq.addEventListener('change', apply)
      return () => mq.removeEventListener('change', apply)
    }
  }, [theme])
  useEffect(() => {
    document.documentElement.style.setProperty('--accent', hexToRgbChannels(accent || '#8B7CFF'))
  }, [accent])
}
