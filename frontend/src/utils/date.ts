const MS_PER_DAY = 1000 * 60 * 60 * 24

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10)
}

export function formatDate(iso: string | null): string {
  if (!iso) return 'No due date'
  const d = new Date(`${iso}T00:00:00`)
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

export function isToday(iso: string | null): boolean {
  return iso !== null && iso === todayISO()
}

/** True if `iso` falls within the next `days` days (inclusive), today included. */
export function isWithinDays(iso: string | null, days: number): boolean {
  if (!iso) return false
  const diff = (new Date(iso).getTime() - new Date(todayISO()).getTime()) / MS_PER_DAY
  return diff >= 0 && diff <= days
}
