import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { motion, useReducedMotion } from 'framer-motion'
import confetti from 'canvas-confetti'
import { X } from 'lucide-react'
import { formatBirthday } from '../utils/dateUtils.js'
import { Tape, useLayer } from './ui.jsx'
import PolaroidGallery from './PolaroidGallery.jsx'
import MusicPlayer from './MusicPlayer.jsx'
import ReplyBox from './ReplyBox.jsx'

const SPOTS = [
  'left-0 top-1 -rotate-12', 'right-0 top-16 rotate-12', '-left-1 top-1/3 rotate-6', '-right-1 top-1/2 -rotate-6',
  '-left-1 top-2/3 -rotate-12', '-right-1 bottom-24 rotate-12', 'left-2 -bottom-4 rotate-6', 'right-2 -bottom-4 -rotate-6',
]

function burst() {
  const base = { colors: ['#F4C2C2', '#FBE7A1', '#C5D8C1', '#D5C8E8', '#D98A6C'], zIndex: 100, disableForReducedMotion: true }
  confetti({ ...base, particleCount: 130, spread: 90, origin: { y: 0.65 } })
  confetti({ ...base, particleCount: 60, angle: 60, spread: 65, origin: { x: 0, y: 0.7 } })
  confetti({ ...base, particleCount: 60, angle: 120, spread: 65, origin: { x: 1, y: 0.7 } })
}

export default function Letter({ data, decor, onClose, preview = false }) {
  const { birthday: b, photos } = data
  const ref = useLayer(onClose)
  const still = useReducedMotion()

  useEffect(() => {
    const id = setTimeout(burst, 250)
    return () => clearTimeout(id)
  }, [])

  return createPortal(
    <motion.div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`Birthday letter for ${b.name}`}
      className="fixed inset-0 z-50 overflow-y-auto overflow-x-hidden bg-parchment outline-none" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <button className="icon-btn fixed right-3 top-3 z-30" onClick={onClose} aria-label="Close letter"><X /></button>
      {preview && <p className="fixed left-3 top-3 z-30 rounded-full bg-ink px-3 py-1 text-sm font-bold text-cream">Preview</p>}

      {!still && (
        <motion.div aria-hidden className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center text-[9rem]"
          initial={{ opacity: 1, scale: 0.6 }} animate={{ opacity: 0, scale: 2 }} transition={{ delay: 0.35, duration: 0.55 }}>
          <motion.span initial={{ rotate: -8 }} animate={{ rotate: 8 }}>💌</motion.span>
        </motion.div>
      )}

      <motion.article className="mx-auto max-w-2xl px-4 pb-16 pt-20" initial={{ opacity: 0, y: 80, scaleY: 0.85 }} animate={{ opacity: 1, y: 0, scaleY: 1 }} transition={{ delay: still ? 0 : 0.45, type: 'spring', damping: 20 }}>
        <div className="card px-5 py-8 sm:px-12">
          <Tape className="-top-3 left-1/2 -translate-x-1/2 -rotate-2" color="bg-blush/80" />
          {decor.slice(0, SPOTS.length).map((s, i) => (
            <img key={s.id} src={s.image_url} alt="" aria-hidden className={`pointer-events-none absolute z-10 h-12 w-12 -translate-y-1/2 object-contain sm:h-20 sm:w-20 ${SPOTS[i]} ${i % 2 ? 'sm:translate-x-1/2' : 'sm:-translate-x-1/2'}`} />
          ))}
          <header className="mb-6 text-center">
            <h2 className="break-words font-hand text-5xl font-bold">Happy Birthday, {b.name}!</h2>
            <span className="badge mt-2 bg-butter">🎂 {formatBirthday(b)}</span>
          </header>
          <div className="lined whitespace-pre-wrap break-words font-hand text-[1.65rem]">{b.letter_message}</div>
        </div>

        <MusicPlayer type={b.song_type} url={b.song_url} />
        <PolaroidGallery photos={photos} />
        <ReplyBox birthdayId={b.id} defaultName={b.name} preview={preview || b.id === 'demo-unlocked'} />
      </motion.article>
    </motion.div>,
    document.body,
  )
}
