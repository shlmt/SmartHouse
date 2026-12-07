// Pure helpers for scenarios (trigger-based automations).
// Scenario: { id, name, icon, templateKey, isEnabled, trigger, conditions[], actions[], lastTriggeredAt, runCount }
//   trigger    sun      { event: 'sunrise'|'sunset', offset (minutes) }
//              weather  { metric: 'temp'|'humidity'|'wind', op: 'above'|'below', value } | { metric: 'rain', op: 'starts'|'stops' }
//              presence { event: 'left'|'arrived' }
//              device   { target: 'DeviceId'|'DeviceType', deviceId, deviceType, field: 'isOn'|<status key>, op: 'is'|'above'|'below', value }
//              meter    { meterId, op: 'above'|'below', value }
//              any trigger may carry `for` (minutes it has to stay true)
//   conditions time { from, to } | sun { state: 'day'|'night' } | presence { state: 'home'|'away' } | weather { state: 'dry'|'raining' }
//   actions    { kind: 'device', target, deviceId, deviceType, isOn, status } | { kind: 'notify', message }
// The house client (smart_home_client.html) evaluates the same shape — change both together.
import { isSensor } from "my-components/deviceMeta"
import { relativeDay, taskSummary, toTimeInput } from "my-components/schedule/scheduleUtils"

export const NAME_MAX = 60 // DB column length
export const MAX_ACTIONS = 8

export const TRIGGER_TYPES = [
  { value: 'sun', label: 'Sun', icon: 'wb_twilight', color: 'warning' },
  { value: 'weather', label: 'Weather', icon: 'thermostat', color: 'info' },
  { value: 'presence', label: 'Presence', icon: 'group', color: 'primary' },
  { value: 'device', label: 'Device', icon: 'sensors', color: 'dark' },
  { value: 'meter', label: 'Meter', icon: 'speed', color: 'success' },
]

export const WEATHER_METRICS = [
  { value: 'temp', label: 'Temperature', icon: 'thermostat', unit: '°C', noun: 'outside temperature', initial: 30 },
  { value: 'rain', label: 'Rain', icon: 'water_drop' },
  { value: 'wind', label: 'Wind', icon: 'air', unit: ' km/h', noun: 'wind', initial: 40 },
  { value: 'humidity', label: 'Humidity', icon: 'opacity', unit: '%', noun: 'outside humidity', initial: 70 },
]

export const CONDITION_TYPES = [
  { value: 'time', label: 'Time of day', initial: { from: '22:00', to: '06:00' } },
  { value: 'sun', label: 'Daylight', initial: { state: 'night' },
    options: [{ value: 'night', label: 'After dark' }, { value: 'day', label: 'Daytime' }] },
  { value: 'presence', label: 'Presence', initial: { state: 'home' },
    options: [{ value: 'home', label: 'Someone home' }, { value: 'away', label: 'Nobody home' }] },
  { value: 'weather', label: 'Weather', initial: { state: 'dry' },
    options: [{ value: 'dry', label: 'Dry' }, { value: 'raining', label: 'Raining' }] },
]

const triggerType = type => TRIGGER_TYPES.find(t => t.value === type) ?? TRIGGER_TYPES[0]
export const weatherMetric = value => WEATHER_METRICS.find(m => m.value === value) ?? WEATHER_METRICS[0]
const capitalize = s => (s ? s[0].toUpperCase() + s.slice(1) : s)
export const isNumeric = v => v !== '' && v !== null && v !== undefined && !Number.isNaN(parseFloat(v))

export const scenarioIcon = s => s.icon ?? triggerType(s.trigger?.type).icon
export const scenarioColor = s => triggerType(s.trigger?.type).color

export const defaultTrigger = (type, meters = []) => {
  switch (type) {
    case 'weather': return { type, metric: 'temp', op: 'above', value: 30 }
    case 'presence': return { type, event: 'left', for: 0 }
    case 'device': return { type, target: 'DeviceId', deviceId: '', deviceType: '', field: 'isOn', op: 'is', value: 'true', for: 0 }
    case 'meter': return { type, meterId: meters[0]?.id ?? '', op: 'above', value: '', for: 0 }
    default: return { type: 'sun', event: 'sunset', offset: 0 }
  }
}

export const emptyAction = () => ({ kind: 'device', target: 'DeviceId', deviceId: '', deviceType: '', isOn: true, status: null })

// what a device trigger can watch (power + every status key), with how each is compared
export const triggerFields = sample => [
  { value: 'isOn', label: 'Power', kind: 'power' },
  ...Object.entries(sample?.status ?? {}).map(([key, v]) => ({
    value: key,
    label: key,
    kind: v === 'true' || v === 'false' ? 'boolean' : isNumeric(v) ? 'number' : 'text',
    current: v,
  })),
]

// the device (or the first device of the type) a trigger / action points at
export const targetSample = (t, actuators = []) =>
  t.target === 'DeviceType' ? actuators.find(a => a.name === t.deviceType) : actuators.find(a => a.id === t.deviceId)

const deviceWho = (t, actuators) => {
  if (t.target === 'DeviceType') return t.deviceType ? `any ${t.deviceType}` : 'a device'
  const d = actuators.find(a => a.id === t.deviceId)
  return d ? `${d.name} · ${d.room}` : t.deviceId || 'a device'
}

const describeDevice = (t, actuators) => {
  const who = deviceWho(t, actuators)
  const type = targetSample(t, actuators)?.name ?? t.deviceType ?? ''
  if (t.field === 'isOn') return `${who} turns ${t.value === 'true' ? 'on' : 'off'}`
  if (t.op === 'above') return `${who}: ${t.field} rises above ${t.value}`
  if (t.op === 'below') return `${who}: ${t.field} drops below ${t.value}`
  if (isSensor(type) && t.value === 'true') return `${who} detects ${t.field}`
  if (isSensor(type) && t.value === 'false') return `${who}: no ${t.field}`
  return `${who}: ${t.field} is ${t.value}`
}

// "At sunset", "Outside temperature rises above 30°C", "Everyone leaves home for 5 min", ...
export const describeTrigger = (t, { actuators = [], meters = [] } = {}) => {
  if (!t) return ''
  let text
  switch (t.type) {
    case 'sun': {
      const offset = Number(t.offset) || 0
      text = offset === 0 ? `at ${t.event}` : `${Math.abs(offset)} min ${offset < 0 ? 'before' : 'after'} ${t.event}`
      break
    }
    case 'weather': {
      const m = weatherMetric(t.metric)
      text = t.metric === 'rain'
        ? `it ${t.op === 'stops' ? 'stops' : 'starts'} raining`
        : `${m.noun} ${t.op === 'below' ? 'drops below' : 'rises above'} ${t.value}${m.unit}`
      break
    }
    case 'presence':
      text = t.event === 'arrived' ? 'someone comes home' : 'everyone leaves home'
      break
    case 'device':
      text = describeDevice(t, actuators)
      break
    case 'meter': {
      const m = meters.find(x => x.id === t.meterId)
      text = `${m?.name ?? t.meterId ?? 'meter'} ${t.op === 'below' ? 'drops below' : 'rises above'} ${t.value}${m?.unit ? ' ' + m.unit : ''}`
      break
    }
    default:
      text = 'unknown trigger'
  }
  const wait = Number(t.for) || 0
  return capitalize(text) + (wait > 0 && t.type !== 'sun' ? ` for ${wait} min` : '')
}

export const describeCondition = c => {
  switch (c.type) {
    case 'time': return `between ${c.from}–${c.to}`
    case 'sun': return c.state === 'night' ? 'after dark' : 'during the day'
    case 'presence': return c.state === 'home' ? "someone's home" : "nobody's home"
    case 'weather': return c.state === 'raining' ? "it's raining" : "it's dry"
    default: return ''
  }
}

const statusText = status => Object.entries(status ?? {}).map(([k, v]) => `${k} ${v}`).join(', ')

export const describeAction = (a, actuators = []) => {
  if (a.kind === 'notify') return 'Notify me'
  const settings = a.isOn && a.status && Object.keys(a.status).length ? ` (${statusText(a.status)})` : ''
  return taskSummary(a, actuators) + settings
}

// "Turn off all lights +2 more"
export const describeActions = (actions = [], actuators = []) => {
  if (!actions.length) return 'do nothing'
  const first = describeAction(actions[0], actuators)
  return actions.length > 1 ? `${first} +${actions.length - 1} more` : first
}

export const scenarioSummary = (s, ctx = {}) =>
  `${describeTrigger(s.trigger, ctx)} → ${describeActions(s.actions, ctx.actuators)}`

export const lastRunLabel = s => {
  if (!s?.lastTriggeredAt) return 'Never'
  const at = new Date(s.lastTriggeredAt)
  return `${relativeDay(at)} ${toTimeInput(at)}`
}

// null when the scenario can be saved, else what's missing
export const validateScenario = ({ trigger: t, conditions = [], actions = [] }) => {
  if (t.type === 'weather' && t.metric !== 'rain' && !isNumeric(t.value)) return 'Enter a value for the weather trigger'
  if (t.type === 'device') {
    if (t.target === 'DeviceType' ? !t.deviceType : !t.deviceId) return 'Choose which device triggers the scenario'
    if (t.value === '' || t.value === null || t.value === undefined) return 'Enter a value for the device trigger'
    if (t.op !== 'is' && !isNumeric(t.value)) return 'The device trigger needs a number'
  }
  if (t.type === 'meter') {
    if (!t.meterId) return 'Choose a meter'
    if (!isNumeric(t.value)) return 'Enter a value for the meter'
  }
  if (conditions.some(c => c.type === 'time' && (!c.from || !c.to))) return 'Pick both times for the time condition'
  if (!actions.length) return 'Add at least one action'
  for (const a of actions) {
    if (a.kind === 'notify') { if (!a.message?.trim()) return 'Write the notification message' }
    else if (a.target === 'DeviceType' ? !a.deviceType : !a.deviceId) return 'Choose a device for every action'
  }
  return null
}
