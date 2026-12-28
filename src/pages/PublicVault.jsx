import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import { run, supabase } from '../lib/supabase.js'
import Calendar from '../components/Calendar.jsx'
import { EmptyDay, NamePicker } from '../components/DayModals.jsx'
import SecretGate from '../components/SecretGate.jsx'
import Letter from '../components/Letter.jsx'
import { EnvelopeLoader, ErrorNote } from '../components/ui.jsx'

const DEMO_YEAR = new Date().getFullYear()
const DEMO_BIRTHDAYS = [
  {
    id: 'demo-unlocked',
    name: 'Secret Vault #1',
    birth_month: 1,
    birth_day: 1,
    birth_year: DEMO_YEAR,
    secret_question: 'Type "coffee" to unlock this demo letter:',
    hint: 'Literally just the word coffee ☕',
    is_published: true,
    force_unlock: true,
  },
  {
    id: 'demo-locked',
    name: 'Secret Vault #2',
    birth_month: 12,
    birth_day: 31,
    birth_year: DEMO_YEAR + 1,
    secret_question: 'This one stays locked until next year!',
    hint: null,
    is_published: true,
    force_unlock: false,
  },
]

export default function PublicVault({ demo = false }) {
  const { slug } = useParams()
  const [vault, setVault] = useState(
    demo
      ? {
          title: 'Demo Birthday Vault',
          subtitle: 'Try tapping Jan 1 (unlocked) or Dec 31 next year (countdown)!',
        }
      : {
          title: 'The Birthday Vault',
          subtitle: 'A little corner of the internet, saved just for your day.',
        }
  )
  const [birthdays, setBirthdays] = useState(demo ? DEMO_BIRTHDAYS : null)
  const [stickers, setStickers] = useState([])
  const [error, setError] = useState('')
  const [view, setView] = useState(null)
  const close = () => setView(null)

  const load = useCallback(async () => {
    if (demo) return
    setError('')
    try {
      let query = supabase
        .from('public_birthdays_calendar')
        .select('*')
        .order('birth_month')
        .order('birth_day')

      let vaultId = null
      if (slug) {
        const { data: v, error: vErr } = await supabase
          .from('vaults')
          .select('id, title, subtitle')
          .eq('slug', slug)
          .single()
        if (vErr || !v) {
          setError('This vault link doesn’t exist.')
          setBirthdays([])
          return
        }
        vaultId = v.id
        setVault({ title: v.title, subtitle: v.subtitle })
        query = query.eq('vault_id', vaultId)
      }

      const raw = await run(query)
      setBirthdays(
        (raw || []).map((b, i) => ({
          ...b,
          name: `Secret Vault #${i + 1}`,
        }))
      )

      // stickers are decoration: the site works without them
      let stickerQuery = supabase.from('stickers').select('id,image_url,category')
      if (vaultId) stickerQuery = stickerQuery.eq('vault_id', vaultId)
      const { data } = await stickerQuery
      setStickers(data || [])
    } catch {
      setError('The calendar couldn’t load. Check your internet and try again.')
    }
  }, [slug, demo])

  useEffect(() => {
    load()
  }, [load])

  function pick({ month, day, list }) {
    if (!list.length) setView({ type: 'empty', date: { month, day } })
    else if (list.length === 1) setView({ type: 'gate', friend: list[0] })
    else setView({ type: 'pick', list })
  }

  return (
    <main className="mx-auto overflow-x-clip px-3 pb-16 pt-10 sm:pt-14">
      <header className="mb-8 text-center">
        <h1 className="font-hand text-5xl font-bold sm:text-6xl">{vault.title}</h1>
        <p className="mx-auto mt-2 max-w-xs text-sm font-semibold text-ink/75 sm:max-w-none sm:text-base">
          {vault.subtitle}
        </p>
      </header>

      <ErrorNote onRetry={load}>{error}</ErrorNote>
      {birthdays ? <Calendar birthdays={birthdays} onPick={pick} /> : !error && <EnvelopeLoader />}

      <AnimatePresence>
        {view?.type === 'empty' && <EmptyDay key="empty" date={view.date} onClose={close} />}
        {view?.type === 'pick' && (
          <NamePicker
            key="pick"
            list={view.list}
            onSelect={(friend) => setView({ type: 'gate', friend })}
            onClose={close}
          />
        )}
        {view?.type === 'gate' && (
          <SecretGate
            key={view.friend.id}
            friend={view.friend}
            demo={demo}
            onClose={close}
            cats={stickers.filter((s) => s.category === 'error_cat')}
            onUnlock={(data) => setView({ type: 'letter', data })}
          />
        )}
      </AnimatePresence>
      {view?.type === 'letter' && (
        <Letter
          data={view.data}
          decor={stickers.filter((s) => s.category === 'letter_decor')}
          onClose={close}
        />
      )}
    </main>
  )
}