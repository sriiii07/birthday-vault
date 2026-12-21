import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { motion } from 'framer-motion'
import { X } from 'lucide-react'

export function Tape({ className = '', color = 'bg-butter/80' }) {
  return <span aria-hidden className={`pointer-events-none absolute z-10 h-6 w-20 ${color} shadow-sm ${className}`} style={{ clipPath: 'polygon(4% 0,100% 6%,95% 100%,0 92%)' }} />
}

export function EnvelopeLoader({ label = 'Opening the vault…' }) {
  return (
    <div role="status" className="flex flex-col items-center gap-2 py-16">
      <motion.span className="text-6xl" animate={{ y: [0, -14, 0], rotate: [-4, 4, -4] }} transition={{ repeat: Infinity, duration: 1.1 }}>💌</motion.span>
      <span className="font-hand text-2xl">{label}</span>
    </div>
  )
}

export function ErrorNote({ children, onRetry }) {
  if (!children) return null
  return (
    <div role="alert" className="stitched my-3 bg-blush/40 p-3 text-sm font-semibold">
      {children}
      {onRetry && <button className="btn ml-3" onClick={onRetry}>Try again</button>}
    </div>
  )
}

// Only the top-most open layer reacts to the keyboard.
const stack = []
export function useLayer(onClose) {
  const ref = useRef(null)
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    const me = {}
    stack.push(me)
    const previous = document.activeElement
    document.body.style.overflow = 'hidden'
    if (!ref.current?.contains(document.activeElement)) ref.current?.focus()
    const onKey = (e) => {
      if (stack[stack.length - 1] !== me) return
      if (e.key === 'Escape') close.current()
      if (e.key === 'Tab' && ref.current) {
        const els = ref.current.querySelectorAll('button:not(:disabled),input:not([type=hidden]),textarea,select,a[href],iframe')
        if (!els.length) return
        const first = els[0]
        const last = els[els.length - 1]
        if (e.shiftKey && (document.activeElement === first || document.activeElement === ref.current)) { e.preventDefault(); last.focus() }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      stack.splice(stack.indexOf(me), 1)
      if (!stack.length) document.body.style.overflow = ''
      previous?.focus?.()
    }
  }, [])
  return ref
}

export function Modal({ label, onClose, children, wide = false }) {
  const ref = useLayer(onClose)
  return createPortal(
    <motion.div
      className="fixed inset-0 z-40 overflow-y-auto bg-ink/45 backdrop-blur-sm"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
    >
      <div className="flex min-h-full items-end justify-center p-3 sm:items-center sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <motion.div
          ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={label}
          className={`card w-full p-5 outline-none sm:p-7 ${wide ? 'max-w-2xl' : 'max-w-md'}`}
          initial={{ scale: 0.92, y: 24 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, y: 16 }}
        >
          <button className="icon-btn absolute right-3 top-3 z-20" onClick={onClose} aria-label="Close"><X size={18} /></button>
          {children}
        </motion.div>
      </div>
    </motion.div>,
    document.body,
  )
}
