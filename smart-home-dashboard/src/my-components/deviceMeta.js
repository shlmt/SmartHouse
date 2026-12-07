// Presentation metadata for the flat device model ({id, name, room, isOn, status}).
// `name` is the device type, so everything here is keyed by it.

const deviceIcons = {
  'light': 'lightbulb',
  'air conditioner': 'ac_unit',
  'camera': 'videocam',
  'smart door': 'door_front',
  'smart window': 'window',
  'robot vacuum': 'cleaning_services',
  'smart fridge': 'kitchen',
  'oven': 'microwave',
  'tv': 'tv',
  'stereo': 'speaker',
  'smoke detector': 'sensors',
  'alarm system': 'security',
  'garden lights': 'deck',
  'sprinkler': 'water_drop',
  'motion sensor': 'directions_walk',
  'water leak sensor': 'water_damage',
  'temperature sensor': 'thermostat',
}

const meterIcons = {
  power: 'bolt',
  electricity: 'bolt',
  water: 'water_drop',
  gas: 'local_fire_department',
}

// Known value ranges for status editing: [min, max] numeric -> slider, [a, b] text -> segmented, ['true','false'] -> switch.
export const statusRanges = {
  'light': { tmp: ['1000', '7000'], power: ['0', '100'] },
  'air conditioner': { mode: ['cool', 'warm'], tmp: ['12', '38'], fun: ['0', '5'], isTurbo: ['true', 'false'] },
}

// Sensors only report; the user can't switch them off from the dashboard or schedule them.
const sensorTypes = ['smoke detector']
export const isSensor = (name = '') => {
  const n = name.toLowerCase()
  return sensorTypes.includes(n) || n.includes('sensor') || n.includes('detector')
}

// Devices that get the music player widget.
const musicTypes = ['stereo', 'speaker', 'music player']
export const isMusic = (name = '') => musicTypes.includes(name.toLowerCase())

export const deviceIcon = (name = '') => deviceIcons[name.toLowerCase()] ?? 'devices_other'
export const meterIcon = (name = '') => meterIcons[name.toLowerCase()] ?? 'speed'

// "air conditioner" -> "air conditioners" (for group labels)
export const pluralize = (name = '') => name.endsWith('s') ? name : name + 's'

// Spec for StatusFields: known ranges for the type, else the device's own current status.
export const statusSpecFor = (type, sample) => statusRanges[type] ?? sample?.status ?? null
