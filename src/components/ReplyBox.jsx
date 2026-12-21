import { useState } from 'react'
import { motion } from 'framer-motion'
import { Send } from 'lucide-react'
import { supabase } from '../lib/supabase.js'
import { ErrorNote } from './ui.jsx'

export default function ReplyBox({ birthdayId, defaultName, preview }) {
  const [name, setName] = useState(defaultName.slice(0, 80))
  const [message, setMessage] = useState('')
  const [state, setState] = useState('idle')
  const [error, setError] = useState('')

  async function send(e) {
    e.preventDefault()
    if (!message.trim() || state === 'sending') return
    if (preview) return setError('This is only a preview, so nothing is sent.')
    setState('sending')
    setError('')
    const { error: err } = await supabase.from('replies').insert({
      birthday_id: birthdayId, sender_name: name.trim() || defaultName.slice(0, 80), message: message.trim(),
    })
    if (err) {
      setState('idle')
      return setError('Your note didn’t send. It’s still here, so please try again.')
    }
    setMessage('')
    setState('sent')
  }

  return (
    <section className="card mt-12 bg-butter/30 p-5">
      <h3 className="font-hand text-4xl font-bold">Write something back to me</h3>
      {state === 'sent' ? (
        <motion.div className="py-8 text-center" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} role="status">
          <motion.p className="text-6xl" aria-hidden initial={{ y: 30, rotate: -20 }} animate={{ y: 0, rotate: 0 }} transition={{ type: 'spring' }}>💌</motion.p>
          <p className="mt-3 font-hand text-3xl">Sealed &amp; sent privately. Only the vault keeper can read this.</p>
          <button className="btn mt-4" onClick={() => setState('idle')}>Write another note</button>
        </motion.div>
      ) : (
        <form onSubmit={send} className="mt-3 space-y-3">
          <div>
            <label className="label" htmlFor="sender">Your name / nickname (optional)</label>
            <input id="sender" className="field" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="note">Your message</label>
            <textarea id="note" className="field lined min-h-[200px]" value={message} maxLength={10000} onChange={(e) => setMessage(e.target.value)} placeholder="A memory, a feeling, a very long ramble… anything." />
          </div>
          <ErrorNote>{error}</ErrorNote>
          <button className="btn-primary w-full" disabled={!message.trim() || state === 'sending'}>
            <Send size={16} /> {state === 'sending' ? 'Sealing…' : 'Seal & Send Privately'}
          </button>
        </form>
      )}
    </section>
  )
}
