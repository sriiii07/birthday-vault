import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY
export const isConfigured = Boolean(url && key)
export const supabase = isConfigured ? createClient(url, key) : null

/** Returns data, or throws the Supabase error so callers can use try/catch. */
export async function run(query) {
  const { data, error } = await query
  if (error) throw error
  return data
}
