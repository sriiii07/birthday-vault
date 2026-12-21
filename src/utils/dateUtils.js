export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export const isLeapYear = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0
export const daysInMonth = (month, year) => new Date(year, month, 0).getDate()
/** Longest the month can ever be (February = 29). */
export const maxDay = (month) => daysInMonth(month, 2024)

/** The day a birthday is celebrated in a given year (29 Feb -> 28 Feb when needed). */
export const celebratedDay = (month, day, year) => (month === 2 && day === 29 && !isLeapYear(year) ? 28 : day)

export const birthdayDate = (b, year = b.birth_year || new Date().getFullYear()) =>
  new Date(year, b.birth_month - 1, celebratedDay(b.birth_month, b.birth_day, year))

export function isLocked(b, now = new Date()) {
  if (b.force_unlock) return false
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const targetYear = b.birth_year || now.getFullYear()
  return birthdayDate(b, targetYear) > today
}

export function timeLeft(target, now = Date.now()) {
  const s = Math.max(0, Math.floor((target - now) / 1000))
  return { total: s, days: Math.floor(s / 86400), hours: Math.floor((s % 86400) / 3600), minutes: Math.floor((s % 3600) / 60), seconds: s % 60 }
}

export const formatBirthday = (b) =>
  `${b.birth_day} ${MONTHS[b.birth_month - 1]}${b.birth_year ? ` ${b.birth_year}` : ''}`
export const tzOffsetMinutes = () => -new Date().getTimezoneOffset()
