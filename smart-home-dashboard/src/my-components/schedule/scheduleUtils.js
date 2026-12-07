// Pure helpers for ScheduledTaskDTO:
// {id, name, startTime, recurrence: 'None'|'Daily'|'Weekly', recurrenceDay, target: 'DeviceId'|'DeviceType', deviceId, deviceType, isOn, status}
import { pluralize } from "my-components/deviceMeta"

// Times are the house's local (Israel) time, sent without a timezone suffix.

export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

const pad = n => String(n).padStart(2, '0')

export const toDateInput = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const toTimeInput = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`
export const sameDay = (a, b) => toDateInput(a) === toDateInput(b)

export const startOfWeek = d => {
  const s = new Date(d)
  s.setHours(0, 0, 0, 0)
  s.setDate(s.getDate() - s.getDay())
  return s
}
export const addDays = (d, n) => {
  const r = new Date(d)
  r.setDate(r.getDate() + n)
  return r
}

export const taskTime = task => toTimeInput(new Date(task.startTime))

export const occursOn = (task, day) => {
  switch (task.recurrence) {
    case 'Daily': return true
    case 'Weekly': return task.recurrenceDay === DAYS[day.getDay()]
    default: return sameDay(new Date(task.startTime), day)
  }
}

// Next time the task will run (>= from), or null if it's a one-off in the past.
export const nextOccurrence = (task, from = new Date()) => {
  const start = new Date(task.startTime)
  if (task.recurrence === 'None' || !task.recurrence)
    return start >= from ? start : null
  for (let i = 0; i <= 7; i++) {
    const day = addDays(from, i)
    if (!occursOn(task, day)) continue
    const at = new Date(day)
    at.setHours(start.getHours(), start.getMinutes(), 0, 0)
    if (at >= from) return at
  }
  return null
}

export const relativeDay = date => {
  const today = new Date()
  if (sameDay(date, today)) return 'Today'
  if (sameDay(date, addDays(today, 1))) return 'Tomorrow'
  return date.toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short' })
}

export const recurrenceLabel = task => {
  switch (task.recurrence) {
    case 'Daily': return 'Every day'
    case 'Weekly': return `Every ${task.recurrenceDay ?? ''}`
    default: return 'Once · ' + new Date(task.startTime).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })
  }
}

// Device the task targets (or the type name when targeting a whole type).
export const targetLabel = (task, actuators = []) => {
  if (task.target === 'DeviceType') return task.deviceType ? `all ${pluralize(task.deviceType)}` : 'a device type'
  const d = actuators.find(a => a.id === task.deviceId)
  return d ? `${d.name} · ${d.room}` : task.deviceId || 'a device'
}

export const targetType = (task, actuators = []) =>
  task.target === 'DeviceType' ? task.deviceType : actuators.find(a => a.id === task.deviceId)?.name

export const actionLabel = task => (task.isOn ? 'Turn on' : 'Turn off')

export const taskSummary = (task, actuators) => `${actionLabel(task)} ${targetLabel(task, actuators)}`

// Tasks sorted by next run, with that run attached.
export const upcoming = (tasks, from = new Date()) =>
  tasks
    .map(t => ({ task: t, at: nextOccurrence(t, from) }))
    .filter(x => x.at)
    .sort((a, b) => a.at - b.at)

// Server returns enum strings as stored; normalize casing so comparisons are simple.
const cap = s => (s ? s[0].toUpperCase() + s.slice(1).toLowerCase() : s)
export const normalizeTask = t => ({
  ...t,
  recurrence: cap(t.recurrence) ?? 'None',
  recurrenceDay: cap(t.recurrenceDay),
  target: t.target?.toLowerCase() === 'devicetype' ? 'DeviceType' : 'DeviceId',
})
