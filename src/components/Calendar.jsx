import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { MONTHS, WEEKDAYS, celebratedDay, daysInMonth } from '../utils/dateUtils.js'
import { Tape } from './ui.jsx'

const STAMPS = ['🎂', '💖', '⭐', '🎈', '🌷']
const TINTS = ['bg-blush', 'bg-butter', 'bg-sage', 'bg-lavender']

export default function Calendar({ birthdays, onPick }) {
  const today = new Date()
  const [[month, year, dir], setDate] = useState([today.getMonth() + 1, today.getFullYear(), 0])

  const go = (nextMonth, nextYear = year) => {
    let m = nextMonth
    let y = nextYear
    if (m > 12) {
      m = 1
      y += 1
    } else if (m < 1) {
      m = 12
      y -= 1
    }
    const direction = y > year || (y === year && m > month) ? 1 : -1
    setDate([m, y, direction])
  }

  const blanks = new Date(year, month - 1, 1).getDay()
  const days = Array.from({ length: daysInMonth(month, year) }, (_, i) => i + 1)
  const on = (day) =>
  birthdays.filter(
    (b) =>
      b.birth_month === month &&
      celebratedDay(b.birth_month, b.birth_day, year) === day &&
      (!b.birth_year || b.birth_year === year)
  )
  return (
    <section className="card mx-auto max-w-2xl p-3 sm:p-6" aria-label="Birthday calendar">
      <Tape className="-left-4 -top-2 -rotate-[24deg]" color="bg-lavender/80" />
      <Tape className="-right-4 -top-2 rotate-[24deg]" color="bg-sage/80" />

      <div className="mb-3 flex items-center justify-between gap-2">
        <button className="icon-btn" onClick={() => go(month - 1)} aria-label="Previous month"><ChevronLeft /></button>
        <label className="flex min-w-0 items-baseline gap-1 sm:gap-2">
          <span className="sr-only">Month</span>
          <select value={month} onChange={(e) => go(Number(e.target.value), year)} className="cursor-pointer rounded-lg bg-transparent text-center font-hand text-3xl font-bold sm:text-4xl">
            {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </select>
          <span className="font-hand text-xl text-ink/60 sm:text-2xl">{year}</span>
        </label>
        <button className="icon-btn" onClick={() => go(month + 1)} aria-label="Next month"><ChevronRight /></button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-xs font-bold text-ink/60 sm:gap-2">
        {WEEKDAYS.map((d) => <div key={d}>{d}</div>)}
      </div>

      <div className="overflow-hidden py-2">
        <AnimatePresence mode="wait" initial={false} custom={dir}>
          <motion.div
            key={`${year}-${month}`} custom={dir}
            variants={{ in: (d) => ({ x: d * 40, opacity: 0 }), show: { x: 0, opacity: 1 }, out: (d) => ({ x: d * -40, opacity: 0 }) }}
            initial="in" animate="show" exit="out" transition={{ duration: 0.18 }}
            className="grid grid-cols-7 gap-1 sm:gap-2"
          >
            {Array.from({ length: blanks }, (_, i) => <div key={`b${i}`} />)}
            {days.map((day) => {
              const list = on(day)
              const has = list.length > 0
              const isToday =
                day === today.getDate() &&
                month === today.getMonth() + 1 &&
                year === today.getFullYear()
              return (
                <button
                  key={day}
                  onClick={() => onPick({ month, day, list })}
                  aria-label={`${day} ${MONTHS[month - 1]}${has ? `, ${list.length} birthday${list.length > 1 ? 's' : ''}` : ''}${isToday ? ', today' : ''}`}
                  className={`relative flex aspect-square min-h-[42px] flex-col items-center justify-center rounded-xl border text-sm font-bold transition hover:-translate-y-1 hover:rotate-0 hover:shadow-lift sm:text-base
                    ${has ? `${TINTS[day % 4]} border-ink/20 shadow-paper ${day % 2 ? '-rotate-2' : 'rotate-2'}` : 'border-dashed border-ink/15 bg-white/60'}
                    ${isToday ? 'ring-2 ring-terracotta ring-offset-1' : ''}`}
                >
                  <span>{day}</span>
                  {has && <span aria-hidden className="text-base leading-none sm:text-xl">{STAMPS[day % STAMPS.length]}</span>}
                  {list.length > 1 && (
                    <span aria-hidden className="absolute -right-1 -top-2 whitespace-nowrap rounded-full border border-ink/20 bg-white px-1 text-[10px] leading-4 shadow-sm">{list.length} ✨</span>
                  )}
                </button>
              )
            })}
          </motion.div>
        </AnimatePresence>
      </div>
      <p className="text-center font-hand text-xl text-ink/70">tap any day ✿</p>
    </section>
  )
}
