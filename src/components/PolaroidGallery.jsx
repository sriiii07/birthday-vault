import { useState } from 'react'
import { createPortal } from 'react-dom'
import { motion } from 'framer-motion'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { Tape, useLayer } from './ui.jsx'

function Lightbox({ photos, index, setIndex, onClose }) {
  const ref = useLayer(onClose)
  const [startX, setStartX] = useState(null)
  const move = (d) => setIndex((index + d + photos.length) % photos.length)
  const photo = photos[index]
  return createPortal(
    <div
      ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Photo"
      className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-4 bg-ink/90 p-4 outline-none"
      onClick={(e) => e.target === e.currentTarget && onClose()}
      onKeyDown={(e) => { if (e.key === 'ArrowLeft') move(-1); if (e.key === 'ArrowRight') move(1) }}
      onTouchStart={(e) => setStartX(e.touches[0].clientX)}
      onTouchEnd={(e) => { const dx = e.changedTouches[0].clientX - startX; if (startX !== null && Math.abs(dx) > 50) move(dx > 0 ? -1 : 1) }}
    >
      <button className="icon-btn absolute right-3 top-3" onClick={onClose} aria-label="Close photo"><X /></button>
      <figure className="max-w-full rounded bg-white p-3 pb-2 shadow-lift">
        <img src={photo.image_url} alt={photo.caption || 'Birthday memory'} className="max-h-[68dvh] max-w-full object-contain" />
        {photo.caption && <figcaption className="max-w-md break-words pt-2 text-center font-hand text-3xl">{photo.caption}</figcaption>}
      </figure>
      {photos.length > 1 && (
        <div className="flex items-center gap-5 text-cream">
          <button className="icon-btn text-ink" onClick={() => move(-1)} aria-label="Previous photo"><ChevronLeft /></button>
          <span className="font-bold">{index + 1} / {photos.length}</span>
          <button className="icon-btn text-ink" onClick={() => move(1)} aria-label="Next photo"><ChevronRight /></button>
        </div>
      )}
    </div>,
    document.body,
  )
}

export default function PolaroidGallery({ photos }) {
  const [open, setOpen] = useState(null)
  if (!photos.length) return null
  return (
    <section aria-label="Photos" className="my-10">
      <h3 className="mb-5 text-center font-hand text-4xl font-bold">little memories</h3>
      <div className="flex flex-wrap items-start justify-center gap-6">
        {photos.map((p, i) => (
          <motion.button
            key={p.id} onClick={() => setOpen(i)}
            className="relative w-[78%] max-w-[240px] bg-white p-3 pb-2 shadow-paper hover:shadow-lift sm:w-56"
            initial={{ rotate: (i % 2 ? 2 : -2) }} whileHover={{ rotate: 0, y: -6 }}
            aria-label={`Enlarge photo${p.caption ? `: ${p.caption}` : ` ${i + 1}`}`}
          >
            <Tape className="-top-3 left-1/2 -translate-x-1/2" color={['bg-blush/70', 'bg-butter/70', 'bg-sage/70', 'bg-lavender/70'][i % 4]} />
            <img src={p.image_url} alt="" loading="lazy" className="aspect-square w-full object-cover" />
            <span className="block min-h-[2.5rem] break-words pt-2 font-hand text-2xl leading-tight">{p.caption}</span>
          </motion.button>
        ))}
      </div>
      {open !== null && <Lightbox photos={photos} index={open} setIndex={setOpen} onClose={() => setOpen(null)} />}
    </section>
  )
}
