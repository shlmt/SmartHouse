// Ready-made scenarios. Each one is a complete scenario definition the user can add with one click
// and then edit like any other. They target device *types*, so they fit any house that has them.
//   requires: device types the house must have · meter: meter id it must have

const all = (deviceType, isOn, status = null) => ({ kind: 'device', target: 'DeviceType', deviceType, deviceId: null, isOn, status })
const notify = message => ({ kind: 'notify', message })
const when = (deviceType, field, op, value, wait = 0) =>
  ({ type: 'device', target: 'DeviceType', deviceType, deviceId: null, field, op, value: String(value), for: wait })

export const CATEGORIES = [
  { value: 'comfort', label: 'Comfort', color: 'info' },
  { value: 'lighting', label: 'Lighting', color: 'warning' },
  { value: 'presence', label: 'Away & home', color: 'primary' },
  { value: 'safety', label: 'Safety', color: 'error' },
  { value: 'energy', label: 'Energy', color: 'dark' },
  { value: 'garden', label: 'Garden', color: 'success' },
]

export const categoryColor = value => CATEGORIES.find(c => c.value === value)?.color ?? 'info'

const TEMPLATES = [
  // ---- comfort
  {
    key: 'heat-wave', category: 'comfort', icon: 'ac_unit', name: 'Cool down on hot days',
    description: 'Above 30°C outside and someone is home: AC on, cooling to 24°.',
    requires: ['air conditioner'],
    trigger: { type: 'weather', metric: 'temp', op: 'above', value: 30 },
    conditions: [{ type: 'presence', state: 'home' }],
    actions: [all('air conditioner', true, { mode: 'cool', tmp: '24' })],
  },
  {
    key: 'cold-snap', category: 'comfort', icon: 'local_fire_department', name: 'Warm up when it gets cold',
    description: 'Below 12°C outside and someone is home: AC on, heating to 23°.',
    requires: ['air conditioner'],
    trigger: { type: 'weather', metric: 'temp', op: 'below', value: 12 },
    conditions: [{ type: 'presence', state: 'home' }],
    actions: [all('air conditioner', true, { mode: 'warm', tmp: '23' })],
  },
  {
    key: 'rain-windows', category: 'comfort', icon: 'umbrella', name: 'Close windows when it rains',
    description: 'The moment rain starts, every smart window closes.',
    requires: ['smart window'],
    trigger: { type: 'weather', metric: 'rain', op: 'starts' },
    actions: [all('smart window', false)],
  },
  {
    key: 'storm-guard', category: 'comfort', icon: 'air', name: 'Storm guard',
    description: 'Wind above 40 km/h: the windows close.',
    requires: ['smart window'],
    trigger: { type: 'weather', metric: 'wind', op: 'above', value: 40 },
    actions: [all('smart window', false)],
  },
  {
    key: 'ac-seal', category: 'comfort', icon: 'window', name: 'Seal the room for the AC',
    description: 'When an air conditioner turns on, the windows close.',
    requires: ['air conditioner', 'smart window'],
    trigger: when('air conditioner', 'isOn', 'is', true),
    actions: [all('smart window', false)],
  },
  {
    key: 'air-out', category: 'comfort', icon: 'opacity', name: 'Air out a humid room',
    description: 'Indoor humidity above 65% on a dry day: windows open.',
    requires: ['temperature sensor', 'smart window'],
    trigger: when('temperature sensor', 'humidity', 'above', 65),
    conditions: [{ type: 'weather', state: 'dry' }],
    actions: [all('smart window', true)],
  },

  // ---- lighting
  {
    key: 'sunset-garden', category: 'lighting', icon: 'wb_twilight', name: 'Garden lights at sunset',
    description: 'Follows the real sunset, which moves a little every day.',
    requires: ['garden lights'],
    trigger: { type: 'sun', event: 'sunset', offset: 0 },
    actions: [all('garden lights', true)],
  },
  {
    key: 'sunrise-garden', category: 'lighting', icon: 'wb_sunny', name: 'Garden lights off at sunrise',
    description: 'No more lights burning through the morning.',
    requires: ['garden lights'],
    trigger: { type: 'sun', event: 'sunrise', offset: 0 },
    actions: [all('garden lights', false)],
  },
  {
    key: 'dusk-lights', category: 'lighting', icon: 'lightbulb', name: 'Lights on before dark',
    description: '30 minutes before sunset, if someone is home: soft warm light.',
    requires: ['light'],
    trigger: { type: 'sun', event: 'sunset', offset: -30 },
    conditions: [{ type: 'presence', state: 'home' }],
    actions: [all('light', true, { power: '60', tmp: '3000' })],
  },
  {
    key: 'light-my-way', category: 'lighting', icon: 'directions_walk', name: 'Light my way',
    description: 'Motion after dark turns the lights on.',
    requires: ['motion sensor', 'light'],
    trigger: when('motion sensor', 'motion', 'is', true),
    conditions: [{ type: 'sun', state: 'night' }],
    actions: [all('light', true)],
  },
  {
    key: 'movie-time', category: 'lighting', icon: 'movie', name: 'Movie time',
    description: 'TV turns on after dark: lights dim to 20%, warm.',
    requires: ['tv', 'light'],
    trigger: when('tv', 'isOn', 'is', true),
    conditions: [{ type: 'sun', state: 'night' }],
    actions: [all('light', true, { power: '20', tmp: '2700' })],
  },

  // ---- away & home
  {
    key: 'away-off', category: 'presence', icon: 'power_settings_new', name: 'Everything off when we leave',
    description: 'Nobody home for 5 minutes: lights, TV, music and AC go off.',
    requires: ['light'],
    trigger: { type: 'presence', event: 'left', for: 5 },
    actions: [all('light', false), all('tv', false), all('stereo', false), all('air conditioner', false)],
  },
  {
    key: 'lock-up', category: 'presence', icon: 'lock', name: 'Lock up behind us',
    description: 'Everyone left: alarm armed, doors and windows closed.',
    requires: ['alarm system'],
    trigger: { type: 'presence', event: 'left', for: 0 },
    actions: [all('alarm system', true, { armed: 'true' }), all('smart door', false), all('smart window', false)],
  },
  {
    key: 'welcome-home', category: 'presence', icon: 'home', name: 'Welcome home',
    description: 'First person back: the alarm disarms itself.',
    requires: ['alarm system'],
    trigger: { type: 'presence', event: 'arrived', for: 0 },
    actions: [all('alarm system', true, { armed: 'false' })],
  },
  {
    key: 'welcome-lights', category: 'presence', icon: 'emoji_objects', name: 'Never come home to the dark',
    description: 'Arriving after dark turns the lights on.',
    requires: ['light'],
    trigger: { type: 'presence', event: 'arrived', for: 0 },
    conditions: [{ type: 'sun', state: 'night' }],
    actions: [all('light', true)],
  },
  {
    key: 'clean-while-out', category: 'presence', icon: 'cleaning_services', name: 'Clean while we are out',
    description: 'Nobody home for 10 minutes: the robot vacuum starts.',
    requires: ['robot vacuum'],
    trigger: { type: 'presence', event: 'left', for: 10 },
    actions: [all('robot vacuum', true)],
  },
  {
    key: 'lived-in', category: 'presence', icon: 'nightlight', name: 'Lived-in look',
    description: 'Sunset while nobody is home: lights on, so the house looks occupied.',
    requires: ['light'],
    trigger: { type: 'sun', event: 'sunset', offset: 0 },
    conditions: [{ type: 'presence', state: 'away' }],
    actions: [all('light', true, { power: '50' })],
  },

  // ---- safety
  {
    key: 'smoke', category: 'safety', icon: 'local_fire_department', name: 'Smoke response',
    description: 'Smoke detected: oven and AC off, lights on, and you get an alert.',
    requires: ['smoke detector'],
    trigger: when('smoke detector', 'level', 'above', 50),
    actions: [all('oven', false), all('air conditioner', false), all('light', true), notify('Smoke detected – oven and AC were turned off')],
  },
  {
    key: 'leak', category: 'safety', icon: 'water_damage', name: 'Water leak',
    description: 'A leak sensor gets wet: sprinklers stop and you get an alert.',
    requires: ['water leak sensor'],
    trigger: when('water leak sensor', 'leak', 'is', true),
    actions: [all('sprinkler', false), notify('Water leak detected')],
  },
  {
    key: 'oven-left-on', category: 'safety', icon: 'microwave', name: 'Oven left on',
    description: 'Oven on for 90 minutes straight: it turns off and tells you.',
    requires: ['oven'],
    trigger: when('oven', 'isOn', 'is', true, 90),
    actions: [all('oven', false), notify('The oven was on for 90 minutes and was turned off')],
  },
  {
    key: 'fridge-warm', category: 'safety', icon: 'kitchen', name: 'Fridge too warm',
    description: 'Fridge above 8°C for 10 minutes — door left open? You get an alert.',
    requires: ['smart fridge'],
    trigger: when('smart fridge', 'tmp', 'above', 8, 10),
    actions: [notify('The fridge is too warm – check the door')],
  },
  {
    key: 'motion-away', category: 'safety', icon: 'visibility', name: 'Motion in an empty house',
    description: 'Movement while nobody is home: lights on and an alert.',
    requires: ['motion sensor'],
    trigger: when('motion sensor', 'motion', 'is', true),
    conditions: [{ type: 'presence', state: 'away' }],
    actions: [all('light', true), notify('Motion detected while nobody is home')],
  },

  // ---- energy
  {
    key: 'power-peak', category: 'energy', icon: 'bolt', name: 'Power peak saver',
    description: 'Power draw above 4 kW: the AC switches off and you get an alert.',
    requires: ['air conditioner'], meter: 'power',
    trigger: { type: 'meter', meterId: 'power', op: 'above', value: 4, for: 0 },
    actions: [all('air conditioner', false), notify('Power use is high – the AC was turned off')],
  },
  {
    key: 'empty-room-lights', category: 'energy', icon: 'lightbulb', name: 'Lights off in an empty room',
    description: 'No motion for 15 minutes: lights off.',
    requires: ['motion sensor', 'light'],
    trigger: when('motion sensor', 'motion', 'is', false, 15),
    actions: [all('light', false)],
  },
  {
    key: 'tv-idle', category: 'energy', icon: 'tv_off', name: 'Nobody is watching',
    description: 'No motion for 30 minutes: the TV turns off.',
    requires: ['motion sensor', 'tv'],
    trigger: when('motion sensor', 'motion', 'is', false, 30),
    actions: [all('tv', false)],
  },
  {
    key: 'window-ac', category: 'energy', icon: 'window', name: 'No cooling the street',
    description: 'A window opens: the AC turns off.',
    requires: ['smart window', 'air conditioner'],
    trigger: when('smart window', 'isOn', 'is', true),
    actions: [all('air conditioner', false)],
  },

  // ---- garden
  {
    key: 'morning-watering', category: 'garden', icon: 'grass', name: 'Morning watering',
    description: 'Sprinklers start at sunrise — only on dry days.',
    requires: ['sprinkler'],
    trigger: { type: 'sun', event: 'sunrise', offset: 0 },
    conditions: [{ type: 'weather', state: 'dry' }],
    actions: [all('sprinkler', true)],
  },
  {
    key: 'rain-delay', category: 'garden', icon: 'water_drop', name: 'Rain delay',
    description: 'It starts raining: the sprinklers stop.',
    requires: ['sprinkler'],
    trigger: { type: 'weather', metric: 'rain', op: 'starts' },
    actions: [all('sprinkler', false)],
  },
  {
    key: 'heat-watering', category: 'garden', icon: 'wb_sunny', name: 'Extra watering in a heat wave',
    description: 'Above 34°C outside: an extra round for the garden.',
    requires: ['sprinkler'],
    trigger: { type: 'weather', metric: 'temp', op: 'above', value: 34 },
    actions: [all('sprinkler', true)],
  },
]

// What the house is missing for a template (empty = it fits).
// deviceTypes empty = house offline, nothing to check against.
export const missingFor = (template, deviceTypes, meterIds) => deviceTypes.length === 0 ? [] : [
  ...template.requires.filter(type => !deviceTypes.includes(type)),
  ...(template.meter && !meterIds.includes(template.meter) ? [`${template.meter} meter`] : []),
]

// A new scenario from a template; actions for device types this house doesn't have are dropped.
export const scenarioFromTemplate = (template, deviceTypes) => ({
  name: template.name,
  icon: template.icon,
  templateKey: template.key,
  isEnabled: true,
  trigger: template.trigger,
  conditions: template.conditions ?? [],
  actions: template.actions.filter(a => a.kind === 'notify' || !deviceTypes.length || deviceTypes.includes(a.deviceType)),
})

export default TEMPLATES
