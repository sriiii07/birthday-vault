import { useCallback, useRef, useState } from 'react'
import { motion, useAnimationControls } from 'framer-motion'
import { supabase } from '../lib/supabase.js'
import { formatBirthday, isLocked, tzOffsetMinutes } from '../utils/dateUtils.js'
import { ErrorNote, Modal, Tape } from './ui.jsx'
import LockCard from './LockCard.jsx'

const NOPES = ['Nice try, imposter!', 'The cat says no.', 'Are you sure you’re you?', 'Hmm, suspicious… try again!', 'That’s not it, detective.']
const random = (list) => list[Math.floor(Math.random() * list.length)]

export default function SecretGate({ friend, cats, demo = false, onUnlock, onClose }) {
  const [locked, setLocked] = useState(() => isLocked(friend))
  const [answer, setAnswer] = useState('')
  const [showHint, setShowHint] = useState(false)
  const [busy, setBusy] = useState(false)
  const [wrong, setWrong] = useState(null)
  const [error, setError] = useState('')
  const shake = useAnimationControls()
  const input = useRef(null)
  const alive = useRef(true)
  const unlockNow = useCallback(() => setLocked(false), [])
  const close = () => { alive.current = false; onClose() }

  async function submit(e) {
    e.preventDefault()
    if (!answer.trim() || busy) return

    if (demo) {
      if (answer.trim().toLowerCase() === 'coffee') {
        return onUnlock({
          unlocked: true,
          birthday: {
            id: friend.id,
            name: 'Fellow Detective',
            birth_month: friend.birth_month,
            birth_day: friend.birth_day,
            birth_year: friend.birth_year,
            letter_message: `Happy Birthday, Mystery Human! 🎉

If you're reading this, you successfully cracked the world's easiest riddle ("coffee").

I built The Birthday Vault so friend groups can lock real letters, Polaroid memories, and songs behind a countdown timer and a secret inside joke—no peeking before the day arrives, and no spoilers in DevTools.

Want to make one for your friends? Close this letter, hit "Create Your Own Vault," and lock your first envelope in under a minute. ☕💌`,
            song_type: 'none',
            song_url: null,
          },
          photos: [],
        })
      }
      setWrong({ text: random(NOPES.filter((n) => n !== wrong?.text)), image: null })
      shake.start({ x: [0, -14, 14, -10, 10, -5, 0], transition: { duration: 0.45 } })
      return input.current?.select()
    }

    setBusy(true)
    setError('')
    const { data, error: err } = await supabase.rpc('verify_birthday_answer', {
      p_birthday_id: friend.id, p_attempt: answer, p_tz_offset_minutes: tzOffsetMinutes(),
    })
    if (!alive.current) return
    setBusy(false)
    if (err) return setError('The vault couldn’t be reached. Check your internet and try again.')
    if (data.unlocked) return onUnlock(data)
    if (data.reason === 'future_locked') return setError('This letter is still sealed. Check that your device’s date and time are right.')
    if (data.reason === 'not_found') return setError('This letter isn’t available any more.')
    if (data.reason === 'rate_limited') return setError('Too many wrong guesses! Please wait 10 minutes and try again.')
    setWrong({ text: random(NOPES.filter((n) => n !== wrong?.text)), image: cats.length ? random(cats).image_url : null })
    shake.start({ x: [0, -14, 14, -10, 10, -5, 0], transition: { duration: 0.45 } })
    input.current?.select()
  }

  return (
    <Modal label={`Letter for ${friend.name}`} onClose={close}>
      {locked ? <LockCard friend={friend} onDone={unlockNow} /> : (
        <motion.div animate={shake}>
          <Tape className="-top-3 left-8 -rotate-3" />
          <div className="mt-4 text-center">
            <p className="text-6xl" aria-hidden>💌</p>
            <h2 className="mt-1 break-words font-hand text-4xl font-bold">For {friend.name}</h2>
            <span className="badge">{formatBirthday(friend)}</span>
          </div>
          <form onSubmit={submit} className="mt-5">
            <label htmlFor="answer" className="mb-2 block break-words text-center text-lg font-bold">{friend.secret_question}</label>
            <input id="answer" ref={input} className="field text-center" value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Your answer…" autoComplete="off" autoCapitalize="off" spellCheck="false" />
            {friend.hint && (
              <div className="mt-2 text-center text-sm">
                <button type="button" className="font-bold underline decoration-dashed underline-offset-4" onClick={() => setShowHint((s) => !s)} aria-expanded={showHint}>
                  {showHint ? 'Hide hint' : 'Need a hint?'}
                </button>
                {showHint && <p className="mt-1 break-words font-hand text-2xl">{friend.hint}</p>}
              </div>
            )}
            <button className="btn-primary mt-4 w-full" disabled={busy || !answer.trim()}>{busy ? 'Checking…' : 'Open My Letter'}</button>
          </form>
          <ErrorNote>{error}</ErrorNote>
          {wrong && (
            <div className="mt-4 text-center" role="status">
              {wrong.image
                ? <img src={wrong.image} alt="A very judgemental cat" className="mx-auto h-32 w-32 object-contain" />
                : <p className="text-7xl" aria-hidden>🙀</p>}
              <p className="font-hand text-3xl">{wrong.text}</p>
            </div>
          )}
        </motion.div>
      )}
    </Modal>
  )
}