import { useCallback, useEffect, useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import { run, supabase } from '../lib/supabase.js'
import Calendar from '../components/Calendar.jsx'
import { EmptyDay, NamePicker } from '../components/DayModals.jsx'
import SecretGate from '../components/SecretGate.jsx'
import Letter from '../components/Letter.jsx'
import { EnvelopeLoader, ErrorNote } from '../components/ui.jsx'

export default function PublicVault() {
  const [birthdays, setBirthdays] = useState(null)
  const [stickers, setStickers] = useState([])
  const [error, setError] = useState('')
  const [view, setView] = useState(null) // {type: 'empty'|'pick'|'gate'|'letter', ...}
  const close = () => setView(null)

  const load = useCallback(async () => {
    setError('')
    try {
      const raw = await run(supabase.from('public_birthdays_calendar').select('*').order('name'))
      setBirthdays(
        (raw || []).map((b, i) => ({
          ...b,
          name: `Secret Vault #${i + 1}`,
        }))
      )
    } catch {
      setError('The calendar couldn’t load. Check your internet and try again.')
    }
    // stickers are decoration: the site works without them
    const { data } = await supabase.from('stickers').select('id,image_url,category')
    setStickers(data || [])
  }, [])

  useEffect(() => { load() }, [load])

  function pick({ month, day, list }) {
    if (!list.length) setView({ type: 'empty', date: { month, day } })
    else if (list.length === 1) setView({ type: 'gate', friend: list[0] })
    else setView({ type: 'pick', list })
  }

  return (
    <main className="mx-auto overflow-x-clip px-3 pb-16 pt-10 sm:pt-14">
      <header className="mb-8 text-center">
        <h1 className="font-hand text-5xl font-bold sm:text-6xl">The Birthday Vault</h1>
        <p className="mx-auto mt-2 max-w-xs text-sm font-semibold text-ink/75 sm:max-w-none sm:text-base">A little corner of the internet, saved just for your day.</p>
      </header>

      <ErrorNote onRetry={load}>{error}</ErrorNote>
      {birthdays ? <Calendar birthdays={birthdays} onPick={pick} /> : !error && <EnvelopeLoader />}

      <AnimatePresence>
        {view?.type === 'empty' && <EmptyDay key="empty" date={view.date} onClose={close} />}
        {view?.type === 'pick' && <NamePicker key="pick" list={view.list} onSelect={(friend) => setView({ type: 'gate', friend })} onClose={close} />}
        {view?.type === 'gate' && (
          <SecretGate key={view.friend.id} friend={view.friend} onClose={close}
            cats={stickers.filter((s) => s.category === 'error_cat')}
            onUnlock={(data) => setView({ type: 'letter', data })} />
        )}
      </AnimatePresence>
      {view?.type === 'letter' && <Letter data={view.data} decor={stickers.filter((s) => s.category === 'letter_decor')} onClose={close} />}
    </main>
  )
}
