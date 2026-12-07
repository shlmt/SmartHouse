import { Collapse, Icon, IconButton, InputAdornment, ListSubheader, MenuItem, Switch } from "@mui/material"
import SoftBox from "components/SoftBox"
import SoftButton from "components/SoftButton"
import SoftInput from "components/SoftInput"
import SoftTypography from "components/SoftTypography"
import { deviceIcon, isSensor, pluralize, statusSpecFor } from "my-components/deviceMeta"
import { Label, SoftSelect } from "my-components/FormParts"
import Segmented from "my-components/Segmented"
import StatusFields from "my-components/StatusFields"
import { toTimeInput } from "my-components/schedule/scheduleUtils"
import { CONDITION_TYPES, MAX_ACTIONS, WEATHER_METRICS, defaultTrigger, emptyAction, targetSample, triggerFields, weatherMetric } from "./scenarioUtils"

// Pieces of ScenarioDialog: the "When", "Only if" and "Then" editors.
// Each gets its part of the scenario and an onChange with the new value.

const Hint = ({ children }) => (
  <SoftTypography variant="caption" color="secondary" display="flex" alignItems="center" gap={0.5} mt={0.75} textTransform="none">
    <Icon fontSize="inherit">info</Icon>{children}
  </SoftTypography>
)

const NumberInput = ({ value, onChange, unit, placeholder = "Value", min, max }) => (
  <SoftInput type="number" value={value ?? ''} placeholder={placeholder} onChange={e => onChange(e.target.value)}
    inputProps={{ min, max, step: 'any' }}
    endAdornment={unit && <InputAdornment position="end"><SoftTypography variant="caption" color="text" pr={1}>{unit}</SoftTypography></InputAdornment>} />
)

const MinutesFor = ({ value, onChange, label = "And stays that way for" }) => (
  <SoftBox mt={1.5}>
    <Label hint="0 = right away">{label}</Label>
    <NumberInput value={value ?? 0} min={0} max={1440} unit="min" onChange={v => onChange(Math.max(0, Number(v) || 0))} />
  </SoftBox>
)

const Row = ({ children }) => (
  <SoftBox display="flex" gap={1.5} mt={1.5} flexDirection={{ xs: 'column', sm: 'row' }} sx={{ '& > *': { flex: 1, minWidth: 0 } }}>
    {children}
  </SoftBox>
)

// device picker: one device (grouped by room) or a whole type
export const DevicePicker = ({ value, onChange, devices, includeSensors = false }) => {
  const byRoom = {}
  devices.forEach(d => (byRoom[d.room ?? 'other'] ??= []).push(d))
  const types = [...new Set(devices.map(d => d.name))]
  const anyLabel = includeSensors ? 'Any of a type' : 'All of a type'

  return <>
    <Segmented value={value.target} onChange={target => onChange({ target, deviceId: '', deviceType: '' })} options={[
      { value: 'DeviceId', label: 'One device', icon: 'radio_button_checked' },
      { value: 'DeviceType', label: anyLabel, icon: 'select_all' },
    ]} />
    <SoftBox mt={1.5}>
      {devices.length === 0
        ? <>
            <SoftInput placeholder={value.target === 'DeviceId' ? 'Device id' : 'Device type, e.g. light'}
              value={(value.target === 'DeviceId' ? value.deviceId : value.deviceType) ?? ''}
              onChange={e => onChange(value.target === 'DeviceId' ? { deviceId: e.target.value } : { deviceType: e.target.value })} />
            <Hint>The house isn't connected, so devices can't be listed.</Hint>
          </>
        : value.target === 'DeviceId'
          ? <SoftSelect value={value.deviceId} placeholder="Choose a device" onChange={deviceId => onChange({ deviceId })}
              renderLabel={id => { const d = devices.find(a => a.id === id); return d ? `${d.name} · ${d.room}` : id }}>
              {Object.entries(byRoom).flatMap(([room, list]) => [
                <ListSubheader key={'h-' + room} sx={{ textTransform: 'capitalize', fontWeight: 'bold', fontSize: '0.75rem' }}>{room}</ListSubheader>,
                ...list.map(d =>
                  <MenuItem key={d.id} value={d.id}>
                    <Icon fontSize="small" sx={{ mr: 1 }}>{deviceIcon(d.name)}</Icon>
                    <SoftTypography variant="button" fontWeight="regular" textTransform="capitalize">{d.name}</SoftTypography>
                  </MenuItem>),
              ])}
            </SoftSelect>
          : <SoftSelect value={value.deviceType} placeholder="Choose a device type" onChange={deviceType => onChange({ deviceType })}
              renderLabel={t => `${includeSensors ? 'any' : 'all'} ${includeSensors ? t : pluralize(t)}`}>
              {types.map(type =>
                <MenuItem key={type} value={type}>
                  <Icon fontSize="small" sx={{ mr: 1 }}>{deviceIcon(type)}</Icon>
                  <SoftTypography variant="button" fontWeight="regular" textTransform="capitalize">
                    {pluralize(type)} <SoftTypography component="span" variant="caption" color="secondary">
                      ({devices.filter(d => d.name === type).length})</SoftTypography>
                  </SoftTypography>
                </MenuItem>)}
            </SoftSelect>}
    </SoftBox>
  </>
}

// ---------- When ----------

const SunFields = ({ t, set, environment }) => {
  const at = environment?.[t.event]
  const offset = Number(t.offset) || 0
  return <>
    <Segmented value={t.event} onChange={event => set({ event })} options={[
      { value: 'sunrise', label: 'Sunrise', icon: 'wb_sunny' },
      { value: 'sunset', label: 'Sunset', icon: 'wb_twilight' },
    ]} />
    <SoftBox mt={1.5}>
      <Label>Timing</Label>
      <Segmented wrap value={offset} onChange={o => set({ offset: o })} options={[-60, -30, 0, 30, 60].map(o => ({
        value: o, label: o === 0 ? 'Exactly' : `${Math.abs(o)} min ${o < 0 ? 'before' : 'after'}`,
      }))} />
    </SoftBox>
    <Hint>
      {at ? `Today's ${t.event} here is at ${toTimeInput(at)} — it moves a little every day.`
        : `Uses the real ${t.event} time at the house's location, which changes every day.`}
    </Hint>
  </>
}

const WeatherFields = ({ t, set, environment }) => {
  const m = weatherMetric(t.metric)
  const now = environment && (t.metric === 'rain' ? (environment.raining ? 'raining' : 'dry') : environment[t.metric])
  return <>
    <Segmented wrap value={t.metric} options={WEATHER_METRICS.map(x => ({ value: x.value, label: x.label, icon: x.icon }))}
      onChange={metric => set(metric === 'rain'
        ? { metric, op: 'starts', value: null }
        : { metric, op: t.op === 'below' ? 'below' : 'above', value: weatherMetric(metric).initial })} />
    {t.metric === 'rain'
      ? <SoftBox mt={1.5}>
          <Segmented value={t.op} onChange={op => set({ op })} options={[
            { value: 'starts', label: 'Starts raining', icon: 'umbrella' },
            { value: 'stops', label: 'Stops raining', icon: 'wb_cloudy' },
          ]} />
        </SoftBox>
      : <Row>
          <Segmented value={t.op} onChange={op => set({ op })} options={[
            { value: 'above', label: 'Rises above', icon: 'north_east' },
            { value: 'below', label: 'Drops below', icon: 'south_east' },
          ]} />
          <NumberInput value={t.value} unit={m.unit.trim()} onChange={value => set({ value })} />
        </Row>}
    {now != null && now !== '' &&
      <Hint>Right now: {typeof now === 'number' ? `${Math.round(now)}${m.unit}` : now}</Hint>}
  </>
}

const PresenceFields = ({ t, set, environment }) => <>
  <Segmented value={t.event} onChange={event => set({ event })} options={[
    { value: 'left', label: 'Everyone leaves', icon: 'logout' },
    { value: 'arrived', label: 'Someone comes home', icon: 'login' },
  ]} />
  {t.event === 'left' && <MinutesFor value={t.for} onChange={v => set({ for: v })} label="Nobody home for at least" />}
  {environment?.people != null &&
    <Hint>{environment.people ? `${environment.people} at home right now` : 'Nobody is home right now'}</Hint>}
</>

const DeviceTriggerFields = ({ t, set, devices }) => {
  const sample = targetSample(t, devices)
  const fields = triggerFields(sample)
  const field = fields.find(f => f.value === t.field) ?? fields[0]
  const sensor = isSensor(sample?.name)

  const pickField = value => {
    const f = fields.find(x => x.value === value)
    if (f.kind === 'power') return set({ field: value, op: 'is', value: 'true' })
    if (f.kind === 'boolean') return set({ field: value, op: 'is', value: 'true' })
    if (f.kind === 'number') return set({ field: value, op: 'above', value: f.current })
    set({ field: value, op: 'is', value: f.current ?? '' })
  }

  return <>
    <DevicePicker value={t} devices={devices} includeSensors
      onChange={patch => set({ ...patch, field: 'isOn', op: 'is', value: 'true' })} />
    {sample && <>
      <Row>
        <SoftBox>
          <Label>Watch</Label>
          <SoftSelect value={field.value} onChange={pickField} renderLabel={v => fields.find(f => f.value === v)?.label ?? v}>
            {fields.map(f => <MenuItem key={f.value} value={f.value}>
              <SoftTypography variant="button" fontWeight="regular" textTransform="capitalize">{f.label}</SoftTypography>
            </MenuItem>)}
          </SoftSelect>
        </SoftBox>
        <SoftBox>
          <Label>{field.kind === 'number' ? 'When it' : 'Becomes'}</Label>
          {field.kind === 'power' &&
            <Segmented value={t.value} onChange={value => set({ value })} options={[
              { value: 'true', label: 'On', color: 'success' }, { value: 'false', label: 'Off', color: 'error' },
            ]} />}
          {field.kind === 'boolean' &&
            <Segmented value={t.value} onChange={value => set({ value })} options={[
              { value: 'true', label: sensor ? 'Detected' : 'Yes' }, { value: 'false', label: sensor ? 'Clear' : 'No' },
            ]} />}
          {field.kind === 'number' &&
            <Segmented value={t.op} onChange={op => set({ op })} options={[
              { value: 'above', label: 'Above' }, { value: 'below', label: 'Below' }, { value: 'is', label: 'Equals' },
            ]} />}
          {field.kind === 'text' && <SoftInput value={t.value ?? ''} onChange={e => set({ value: e.target.value })} />}
        </SoftBox>
      </Row>
      {field.kind === 'number' &&
        <SoftBox mt={1.5}><NumberInput value={t.value} onChange={value => set({ value })} /></SoftBox>}
    </>}
    <MinutesFor value={t.for} onChange={v => set({ for: v })} />
  </>
}

const MeterFields = ({ t, set, meters }) => {
  const meter = meters.find(m => m.id === t.meterId)
  return <>
    {meters.length
      ? <SoftSelect value={t.meterId} placeholder="Choose a meter" onChange={meterId => set({ meterId })}
          renderLabel={id => meters.find(m => m.id === id)?.name ?? id}>
          {meters.map(m => <MenuItem key={m.id} value={m.id}>
            <SoftTypography variant="button" fontWeight="regular" textTransform="capitalize">{m.name}</SoftTypography>
          </MenuItem>)}
        </SoftSelect>
      : <SoftInput placeholder="Meter id, e.g. power" value={t.meterId ?? ''} onChange={e => set({ meterId: e.target.value })} />}
    <Row>
      <Segmented value={t.op} onChange={op => set({ op })} options={[
        { value: 'above', label: 'Rises above', icon: 'north_east' },
        { value: 'below', label: 'Drops below', icon: 'south_east' },
      ]} />
      <NumberInput value={t.value} unit={meter?.unit} onChange={value => set({ value })} />
    </Row>
    {meter && <Hint>Right now: {meter.value} {meter.unit}</Hint>}
    <MinutesFor value={t.for} onChange={v => set({ for: v })} />
  </>
}

export const TriggerEditor = ({ trigger, onChange, devices, meters, environment }) => {
  const set = patch => onChange({ ...trigger, ...patch })
  const props = { t: trigger, set, environment }
  return <>
    <Segmented wrap value={trigger.type} onChange={type => onChange(defaultTrigger(type, meters))} options={[
      { value: 'sun', label: 'Sun', icon: 'wb_twilight' },
      { value: 'weather', label: 'Weather', icon: 'thermostat' },
      { value: 'presence', label: 'Presence', icon: 'group' },
      { value: 'device', label: 'Device', icon: 'sensors' },
      { value: 'meter', label: 'Meter', icon: 'speed' },
    ]} />
    <SoftBox mt={1.5}>
      {trigger.type === 'sun' && <SunFields {...props} />}
      {trigger.type === 'weather' && <WeatherFields {...props} />}
      {trigger.type === 'presence' && <PresenceFields {...props} />}
      {trigger.type === 'device' && <DeviceTriggerFields {...props} devices={devices} />}
      {trigger.type === 'meter' && <MeterFields {...props} meters={meters} />}
    </SoftBox>
  </>
}

// ---------- Only if ----------

const RemovableBox = ({ title, onRemove, children }) => (
  <SoftBox p={1.5} borderRadius="lg" bgColor="grey-100" mb={1}>
    <SoftBox display="flex" justifyContent="space-between" alignItems="center" mb={1}>
      <SoftTypography variant="caption" fontWeight="bold" color="text" textTransform="uppercase">{title}</SoftTypography>
      <IconButton size="small" onClick={onRemove} aria-label={`remove ${title}`}>
        <Icon sx={{ fontSize: '1rem !important', color: ({ palette }) => palette.text.main }}>close</Icon>
      </IconButton>
    </SoftBox>
    {children}
  </SoftBox>
)

export const ConditionsEditor = ({ conditions, onChange }) => {
  const used = conditions.map(c => c.type)
  const update = (i, patch) => onChange(conditions.map((c, j) => (j === i ? { ...c, ...patch } : c)))
  const available = CONDITION_TYPES.filter(c => !used.includes(c.value))

  return <>
    {conditions.map((c, i) => {
      const def = CONDITION_TYPES.find(x => x.value === c.type)
      return (
        <RemovableBox key={c.type} title={def?.label ?? c.type} onRemove={() => onChange(conditions.filter((_, j) => j !== i))}>
          {c.type === 'time'
            ? <SoftBox display="flex" gap={1.5} alignItems="center">
                <SoftInput type="time" value={c.from} onChange={e => update(i, { from: e.target.value })} />
                <SoftTypography variant="caption" color="text">to</SoftTypography>
                <SoftInput type="time" value={c.to} onChange={e => update(i, { to: e.target.value })} />
              </SoftBox>
            : <Segmented value={c.state} onChange={state => update(i, { state })} options={def.options} />}
        </RemovableBox>
      )
    })}
    {available.length > 0 &&
      <SoftBox display="flex" gap={1} flexWrap="wrap">
        {available.map(c =>
          <SoftButton key={c.value} size="small" variant="outlined" color="secondary"
            onClick={() => onChange([...conditions, { type: c.value, ...c.initial }])}>
            <Icon sx={{ mr: 0.5 }}>add</Icon>{c.label}
          </SoftButton>)}
      </SoftBox>}
  </>
}

// ---------- Then ----------

const DeviceAction = ({ a, set, actuators, types }) => {
  const sample = targetSample(a, actuators)
  const spec = statusSpecFor(a.target === 'DeviceType' ? a.deviceType : sample?.name, sample)
  const hasSettings = spec && Object.keys(spec).length > 0
  const useStatus = !!a.status

  return <>
    <DevicePicker value={a} devices={actuators} onChange={patch => set({ ...patch, status: null })} />
    <SoftBox mt={1.5}>
      <Segmented value={a.isOn} onChange={isOn => set({ isOn, status: isOn ? a.status : null })} options={[
        { value: true, label: 'Turn on', icon: 'toggle_on', color: 'success' },
        { value: false, label: 'Turn off', icon: 'toggle_off', color: 'error' },
      ]} />
    </SoftBox>
    {a.isOn && hasSettings &&
      <SoftBox mt={1}>
        <SoftBox display="flex" alignItems="center" justifyContent="space-between">
          <SoftTypography variant="button" color="text" textTransform="none">Also change settings</SoftTypography>
          <Switch checked={useStatus}
            onChange={e => set({ status: e.target.checked ? { ...(sample?.status ?? {}) } : null })} />
        </SoftBox>
        <Collapse in={useStatus} unmountOnExit>
          <SoftBox mt={1} p={1.5} borderRadius="lg" bgColor="white">
            <StatusFields spec={spec} value={a.status ?? {}} onChange={status => set({ status })} />
          </SoftBox>
        </Collapse>
      </SoftBox>}
  </>
}

export const ActionsEditor = ({ actions, onChange, actuators, types }) => {
  const update = (i, patch) => onChange(actions.map((a, j) => (j === i ? { ...a, ...patch } : a)))

  return <>
    {actions.map((a, i) =>
      <RemovableBox key={i} title={`Action ${i + 1}`} onRemove={() => onChange(actions.filter((_, j) => j !== i))}>
        <Segmented value={a.kind} options={[
          { value: 'device', label: 'Control a device', icon: 'devices' },
          { value: 'notify', label: 'Notify me', icon: 'notifications' },
        ]} onChange={kind => update(i, kind === 'notify' ? { kind, message: '' } : { ...emptyAction() })} />
        <SoftBox mt={1.5}>
          {a.kind === 'notify'
            ? <SoftInput placeholder="What should the alert say?" value={a.message ?? ''} inputProps={{ maxLength: 120 }}
                onChange={e => update(i, { message: e.target.value })} />
            : <DeviceAction a={a} set={patch => update(i, patch)} actuators={actuators} types={types} />}
        </SoftBox>
      </RemovableBox>)}
    {actions.length < MAX_ACTIONS &&
      <SoftButton size="small" variant="outlined" color="info" onClick={() => onChange([...actions, emptyAction()])}>
        <Icon sx={{ mr: 0.5 }}>add</Icon>add action
      </SoftButton>}
  </>
}
