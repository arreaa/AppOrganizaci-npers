import { createClient, type SupabaseClient } from '@supabase/supabase-js'

/**
 * Cliente de Supabase. Sólo se crea si la app se compiló con
 * VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY (ambas PÚBLICAS).
 * Sin ellas, LIFE OS funciona en modo local (localStorage), como antes.
 */
const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.replace(/\/$/, '')
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const cloudEnabled = !!(url && anonKey)

export const supabase: SupabaseClient | null = cloudEnabled
  ? createClient(url!, anonKey!, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })
  : null

/** URL a la que vuelven los enlaces de confirmación y de recuperar contraseña. */
export const appUrl = () => window.location.origin + window.location.pathname
