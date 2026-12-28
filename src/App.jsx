import { Navigate, Route, Routes } from 'react-router-dom'
import PublicVault from './pages/PublicVault.jsx'
import Admin from './pages/Admin.jsx'
import { isConfigured } from './lib/supabase.js'

export default function App() {
  if (!isConfigured) {
    return (
      <main className="mx-auto max-w-md p-6 pt-24 text-center">
        <p className="font-hand text-4xl">The vault isn’t connected yet 💌</p>
        <p className="mt-3">Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code>, then restart or redeploy. The README shows how.</p>
      </main>
    )
  }
  return (
    <Routes>
      <Route path="/" element={<PublicVault />} />
      <Route path="/v/:slug" element={<PublicVault />} />
      <Route path="/demo" element={<PublicVault demo />} />
      <Route path="/admin" element={<Admin />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}