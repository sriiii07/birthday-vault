import { MONTHS, formatBirthday, isLocked } from '../utils/dateUtils.js'
import { Modal, Tape } from './ui.jsx'

export function EmptyDay({ date, onClose }) {
  return (
    <Modal label="No birthdays" onClose={onClose}>
      <Tape className="-top-3 left-8 -rotate-3" color="bg-sage/80" />
      <div className="py-6 text-center">
        <span className="badge">{date.day} {MONTHS[date.month - 1]}</span>
        <p className="mt-4 text-5xl" aria-hidden>🌼</p>
        <p className="mt-3 font-hand text-3xl">No birthdays today—just a regular pretty day.</p>
      </div>
    </Modal>
  )
}

export function NamePicker({ list, onSelect, onClose }) {
  return (
    <Modal label="Choose your name" onClose={onClose}>
      <h2 className="pr-10 font-hand text-4xl font-bold">Who are you?</h2>
      <p className="mb-4 text-sm">{list.length} lovely people share {formatBirthday(list[0])}.</p>
      <ul className="space-y-3">
        {list.map((b, i) => (
          <li key={b.id}>
            <button onClick={() => onSelect(b)} className={`card flex w-full items-center justify-between px-4 py-3 text-left transition hover:rotate-0 hover:shadow-lift ${i % 2 ? 'rotate-1' : '-rotate-1'}`}>
              <span className="min-w-0 break-words font-hand text-3xl">{b.name}</span>
              <span aria-hidden className="text-2xl">{isLocked(b) ? '🔒' : '💌'}</span>
            </button>
          </li>
        ))}
      </ul>
    </Modal>
  )
}
