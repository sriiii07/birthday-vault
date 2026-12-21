import { useEffect, useState } from 'react'
import { birthdayDate, formatBirthday, timeLeft } from '../utils/dateUtils.js'
import { Tape } from './ui.jsx'

export default function LockCard({ friend, onDone }) {
  const target = birthdayDate(friend, new Date().getFullYear()).getTime()
  const [left, setLeft] = useState(() => timeLeft(target))

  useEffect(() => {
    const id = setInterval(() => {
      const next = timeLeft(target)
      setLeft(next)
      if (Date.now() >= target) { clearInterval(id); onDone() }
    }, 1000)
    return () => clearInterval(id)
  }, [target, onDone])

  return (
    <div className="text-center">
      <Tape className="-top-3 left-8 -rotate-3" color="bg-blush/80" />
      <p className="mt-6 text-7xl" aria-hidden>✉️</p>
      <h2 className="mt-2 break-words font-hand text-4xl font-bold">{friend.name}’s letter is sealed</h2>
      <span className="badge mt-1">{formatBirthday(friend)}</span>
      <div role="timer" className="mt-5 grid grid-cols-4 gap-2">
        {[['Days', left.days, 'bg-blush'], ['Hours', left.hours, 'bg-butter'], ['Minutes', left.minutes, 'bg-sage'], ['Seconds', left.seconds, 'bg-lavender']].map(([label, value, bg]) => (
          <div key={label} className={`rounded-xl ${bg} py-3 shadow-sm`}>
            <div className="text-2xl font-bold tabular-nums">{String(value).padStart(2, '0')}</div>
            <div className="text-[11px] font-bold">{label}</div>
          </div>
        ))}
      </div>
      <p className="mt-5 font-hand text-2xl">No peeking yet! Come back when it’s your day.</p>
    </div>
  )
}
