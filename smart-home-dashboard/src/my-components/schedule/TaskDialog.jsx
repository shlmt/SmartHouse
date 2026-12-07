import { Collapse, Dialog, DialogActions, DialogContent, DialogTitle, Divider, Icon, InputBase, ListSubheader, MenuItem, Select, Switch } from "@mui/material"
import SoftBox from "components/SoftBox"
import SoftButton from "components/SoftButton"
import SoftInput from "components/SoftInput"
import SoftTypography from "components/SoftTypography"
import { deviceIcon, pluralize, statusSpecFor } from "my-components/deviceMeta"
import Segmented from "my-components/Segmented"
import StatusFields from "my-components/StatusFields"
import { useEffect, useMemo, useState } from "react"
import { DAYS, recurrenceLabel, taskSummary, toDateInput, toTimeInput } from "./scheduleUtils"

const NAME_MAX = 45 // DB column length

const Label = ({ children, hint }) => (
  <SoftBox display="flex" justifyContent="space-between" alignItems="baseline" mb={0.75}>
    <SoftTypography variant="caption" fontWeight="bold" color="text" textTransform="uppercase">{children}</SoftTypography>
    {hint && <SoftTypography variant="caption" color="secondary">{hint}</SoftTypography>}
  </SoftBox>
)

const Section = ({ icon, title, children }) => (
  <SoftBox mb={2.5}>
    <SoftBox display="flex" alignItems="center" gap={1} mb={1.5}>
      <Icon fontSize="small" color="info">{icon}</Icon>
      <SoftTypography variant="h6" fontWeight="medium">{title}</SoftTypography>
    </SoftBox>
    {children}
  </SoftBox>
)

// Select styled as a Soft UI input (theme hides MUI's arrow, so we render our own).
const SoftSelect = ({ value, onChange, placeholder, children, renderLabel }) => (
  <Select
    fullWidth
    displayEmpty
    value={value ?? ''}
    onChange={e => onChange(e.target.value)}
    input={<InputBase />}
    renderValue={v => (
      <SoftBox display="flex" alignItems="center" justifyContent="space-between" width="100%">
        <SoftTypography variant="button" fontWeight="regular" color={v ? "dark" : "secondary"} textTransform="capitalize" noWrap>
          {v ? renderLabel(v) : placeholder}
        </SoftTypography>
        <Icon fontSize="small" sx={{ color: ({ palette }) => palette.text.main }}>expand_more</Icon>
      </SoftBox>
    )}
    MenuProps={{ PaperProps: { sx: { maxHeight: 320 } } }}
  >
    {children}
  </Select>
)

const emptyForm = (day) => {
  const at = day ? new Date(day) : new Date()
  if (day) at.setHours(8, 0, 0, 0)
  else { at.setMinutes(0, 0, 0); at.setHours(at.getHours() + 1) }
  return {
    id: null, name: '', recurrence: 'None', date: toDateInput(at), time: toTimeInput(at),
    recurrenceDay: DAYS[at.getDay()], target: 'DeviceId', deviceId: '', deviceType: '',
    isOn: true, useStatus: false, status: {},
  }
}

const fromTask = (t) => {
  const at = new Date(t.startTime)
  return {
    id: t.id, name: t.name ?? '', recurrence: t.recurrence, date: toDateInput(at), time: toTimeInput(at),
    recurrenceDay: t.recurrenceDay ?? DAYS[at.getDay()], target: t.target,
    deviceId: t.deviceId ?? '', deviceType: t.deviceType ?? '', isOn: t.isOn,
    useStatus: !!(t.status && Object.keys(t.status).length), status: t.status ?? {},
  }
}

const toDTO = (f) => {
  // Daily/Weekly only use the time of day; keep today's date so the server stores a valid DateTime.
  const date = f.recurrence === 'None' ? f.date : toDateInput(new Date())
  return {
    id: f.id ?? '0',
    name: f.name,
    startTime: `${date}T${f.time}:00`,
    recurrence: f.recurrence,
    recurrenceDay: f.recurrence === 'Weekly' ? f.recurrenceDay : null,
    target: f.target,
    deviceId: f.target === 'DeviceId' ? f.deviceId : null,
    deviceType: f.target === 'DeviceType' ? f.deviceType : null,
    isOn: f.isOn,
    status: f.isOn && f.useStatus && Object.keys(f.status).length ? f.status : null,
  }
}

const validate = (f) => {
  if (!f.time) return 'Pick a time'
  if (f.recurrence === 'None') {
    if (!f.date) return 'Pick a date'
    if (new Date(`${f.date}T${f.time}`) <= new Date()) return 'This time has already passed'
  }
  if (f.recurrence === 'Weekly' && !f.recurrenceDay) return 'Pick a day of the week'
  if (f.target === 'DeviceId' && !f.deviceId) return 'Choose a device'
  if (f.target === 'DeviceType' && !f.deviceType) return 'Choose a device type'
  return null
}

// Create / edit a scheduled task.
// task: existing task to edit, or null; day: pre-selected date for a new task (from the calendar).
const TaskDialog = ({ open, task, day, onClose, onSave, onDelete, saving, actuators, types }) => {
  const [form, setForm] = useState(emptyForm())
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (!open) return
    setForm(task ? fromTask(task) : emptyForm(day))
    setTouched(false)
  }, [open, task, day])

  const set = (patch) => setForm(f => ({ ...f, ...patch }))
  const dto = toDTO(form)
  const error = validate(form)
  const summary = taskSummary(dto, actuators)

  const byRoom = useMemo(() => {
    const rooms = {}
    actuators.forEach(a => (rooms[a.room ?? 'other'] ??= []).push(a))
    return Object.entries(rooms)
  }, [actuators])

  const selectedDevice = actuators.find(a => a.id === form.deviceId)
  const statusSpec = form.target === 'DeviceId'
    ? statusSpecFor(selectedDevice?.name, selectedDevice)
    : statusSpecFor(form.deviceType, types.find(t => t.type === form.deviceType)?.devices[0])
  const hasSettings = statusSpec && Object.keys(statusSpec).length > 0
  const noDevices = actuators.length === 0

  const submit = async (e) => {
    e.preventDefault()
    setTouched(true)
    if (error) return
    const name = (form.name.trim() || summary).slice(0, NAME_MAX)
    if (await onSave({ ...dto, name })) onClose()
  }

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" PaperProps={{ component: 'form', onSubmit: submit }}>
      <DialogTitle>
        <SoftBox display="flex" alignItems="center" gap={1.5}>
          <SoftBox variant="gradient" bgColor="info" color="white" width="2.5rem" height="2.5rem" borderRadius="md"
            display="flex" justifyContent="center" alignItems="center" shadow="md">
            <Icon fontSize="small">{task ? 'edit_calendar' : 'more_time'}</Icon>
          </SoftBox>
          <SoftBox lineHeight={1}>
            <SoftTypography variant="h5">{task ? 'Edit task' : 'New scheduled task'}</SoftTypography>
            <SoftTypography variant="caption" color="text">Runs automatically, even when the dashboard is closed</SoftTypography>
          </SoftBox>
        </SoftBox>
      </DialogTitle>

      <DialogContent>
        <SoftBox pt={1}>
          <SoftBox mb={2.5}>
            <Label hint={`${form.name.length}/${NAME_MAX}`}>Name</Label>
            <SoftInput placeholder={summary} value={form.name} onChange={e => set({ name: e.target.value })}
              inputProps={{ maxLength: NAME_MAX }} />
          </SoftBox>

          <Section icon="schedule" title="When">
            <Segmented value={form.recurrence} onChange={recurrence => set({ recurrence })} options={[
              { value: 'None', label: 'Once', icon: 'event' },
              { value: 'Daily', label: 'Every day', icon: 'today' },
              { value: 'Weekly', label: 'Weekly', icon: 'date_range' },
            ]} />
            <Collapse in={form.recurrence === 'Weekly'} unmountOnExit>
              <SoftBox mt={1.5}>
                <Label>On</Label>
                <Segmented wrap fullWidth value={form.recurrenceDay} onChange={recurrenceDay => set({ recurrenceDay })}
                  options={DAYS.map(d => ({ value: d, label: d.slice(0, 3) }))} />
              </SoftBox>
            </Collapse>
            <SoftBox display="flex" gap={2} mt={1.5} flexDirection={{ xs: 'column', sm: 'row' }}>
              {form.recurrence === 'None' &&
                <SoftBox flex={1}>
                  <Label>Date</Label>
                  <SoftInput type="date" value={form.date} inputProps={{ min: toDateInput(new Date()) }}
                    onChange={e => set({ date: e.target.value })} />
                </SoftBox>}
              <SoftBox flex={1}>
                <Label>Time</Label>
                <SoftInput type="time" value={form.time} onChange={e => set({ time: e.target.value })} />
              </SoftBox>
            </SoftBox>
          </Section>

          <Divider />

          <Section icon="devices" title="Which device">
            <Segmented value={form.target} onChange={target => set({ target, useStatus: false, status: {} })} options={[
              { value: 'DeviceId', label: 'One device', icon: 'radio_button_checked' },
              { value: 'DeviceType', label: 'All of a type', icon: 'select_all' },
            ]} />
            <SoftBox mt={1.5}>
              {noDevices
                ? <>
                    <SoftInput
                      placeholder={form.target === 'DeviceId' ? 'Device id' : 'Device type, e.g. light'}
                      value={form.target === 'DeviceId' ? form.deviceId : form.deviceType}
                      onChange={e => set(form.target === 'DeviceId' ? { deviceId: e.target.value } : { deviceType: e.target.value })}
                    />
                    <SoftTypography variant="caption" color="warning" display="flex" alignItems="center" gap={0.5} mt={0.5}>
                      <Icon fontSize="inherit">info</Icon> House isn't connected, so devices can't be listed. Open the house client to pick from a list.
                    </SoftTypography>
                  </>
                : form.target === 'DeviceId'
                  ? <SoftSelect value={form.deviceId} placeholder="Choose a device"
                      onChange={deviceId => set({ deviceId, useStatus: false, status: {} })}
                      renderLabel={id => {
                        const d = actuators.find(a => a.id === id)
                        return d ? `${d.name} · ${d.room}` : id
                      }}>
                      {byRoom.flatMap(([room, devices]) => [
                        <ListSubheader key={'h-' + room} sx={{ textTransform: 'capitalize', fontWeight: 'bold', fontSize: '0.75rem' }}>{room}</ListSubheader>,
                        ...devices.map(d =>
                          <MenuItem key={d.id} value={d.id}>
                            <Icon fontSize="small" sx={{ mr: 1 }}>{deviceIcon(d.name)}</Icon>
                            <SoftTypography variant="button" fontWeight="regular" textTransform="capitalize">{d.name}</SoftTypography>
                          </MenuItem>),
                      ])}
                    </SoftSelect>
                  : <SoftSelect value={form.deviceType} placeholder="Choose a device type"
                      onChange={deviceType => set({ deviceType, useStatus: false, status: {} })}
                      renderLabel={t => `all ${pluralize(t)}`}>
                      {types.map(({ type, devices }) =>
                        <MenuItem key={type} value={type}>
                          <Icon fontSize="small" sx={{ mr: 1 }}>{deviceIcon(type)}</Icon>
                          <SoftTypography variant="button" fontWeight="regular" textTransform="capitalize">
                            {pluralize(type)} <SoftTypography component="span" variant="caption" color="secondary">({devices.length})</SoftTypography>
                          </SoftTypography>
                        </MenuItem>)}
                    </SoftSelect>}
            </SoftBox>
          </Section>

          <Divider />

          <Section icon="bolt" title="Action">
            <Segmented value={form.isOn} onChange={isOn => set({ isOn })} options={[
              { value: true, label: 'Turn on', icon: 'toggle_on', color: 'success' },
              { value: false, label: 'Turn off', icon: 'toggle_off', color: 'error' },
            ]} />
            {form.isOn && hasSettings &&
              <SoftBox mt={1.5}>
                <SoftBox display="flex" alignItems="center" justifyContent="space-between">
                  <SoftTypography variant="button" color="text">Also change settings</SoftTypography>
                  <Switch checked={form.useStatus} onChange={e => set({
                    useStatus: e.target.checked,
                    status: e.target.checked && !Object.keys(form.status).length ? { ...(selectedDevice?.status ?? {}) } : form.status,
                  })} />
                </SoftBox>
                <Collapse in={form.useStatus} unmountOnExit>
                  <SoftBox mt={1} p={2} borderRadius="lg" bgColor="grey-100">
                    <StatusFields spec={statusSpec} value={form.status} onChange={status => set({ status })} />
                  </SoftBox>
                </Collapse>
              </SoftBox>}
          </Section>

          {/* live summary */}
          <SoftBox display="flex" alignItems="center" gap={1.5} p={1.5} borderRadius="lg" bgColor="grey-100">
            <Icon color={dto.isOn ? "success" : "error"}>{dto.isOn ? 'toggle_on' : 'toggle_off'}</Icon>
            <SoftBox lineHeight={1.2}>
              <SoftTypography variant="button" fontWeight="bold" display="block">{summary}</SoftTypography>
              <SoftTypography variant="caption" color="text">{recurrenceLabel(dto)} at {form.time || '--:--'}</SoftTypography>
            </SoftBox>
          </SoftBox>
          {touched && error &&
            <SoftTypography variant="caption" color="error" display="flex" alignItems="center" gap={0.5} mt={1}>
              <Icon fontSize="inherit">error_outline</Icon>{error}
            </SoftTypography>}
        </SoftBox>
      </DialogContent>

      <DialogActions sx={{ justifyContent: 'space-between', px: 3, pb: 2 }}>
        <SoftBox>
          {task && <SoftButton variant="text" color="error" onClick={() => onDelete(task)}>
            <Icon sx={{ mr: 0.5 }}>delete</Icon>delete
          </SoftButton>}
        </SoftBox>
        <SoftBox display="flex" gap={1}>
          <SoftButton variant="text" color="secondary" onClick={onClose}>cancel</SoftButton>
          <SoftButton variant="gradient" color="info" type="submit" disabled={saving}>
            {saving ? 'saving…' : task ? 'save changes' : 'schedule'}
          </SoftButton>
        </SoftBox>
      </DialogActions>
    </Dialog>
  )
}

export default TaskDialog
