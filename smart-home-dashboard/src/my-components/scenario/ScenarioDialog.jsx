import { Dialog, DialogActions, DialogContent, DialogTitle, Divider, Icon } from "@mui/material"
import SoftBox from "components/SoftBox"
import SoftButton from "components/SoftButton"
import SoftInput from "components/SoftInput"
import SoftTypography from "components/SoftTypography"
import { Label, Section } from "my-components/FormParts"
import { useEffect, useState } from "react"
import { ActionsEditor, ConditionsEditor, TriggerEditor } from "./ScenarioEditors"
import { NAME_MAX, defaultTrigger, describeActions, describeCondition, describeTrigger, emptyAction, validateScenario } from "./scenarioUtils"

const emptyForm = () => ({
  id: null, name: '', icon: null, templateKey: null, isEnabled: true,
  trigger: defaultTrigger('sun'), conditions: [], actions: [emptyAction()],
})

const fromScenario = s => ({
  ...emptyForm(),
  ...s,
  conditions: s.conditions ?? [],
  actions: s.actions?.length ? s.actions : [emptyAction()],
})

// Create / edit a scenario: When (trigger) · Only if (conditions, optional) · Then (actions).
// scenario: existing scenario or a template-based draft (no id) or null for a blank one.
// devices: everything a trigger can watch (incl. sensors); actuators: what actions can control.
const ScenarioDialog = ({ open, scenario, onClose, onSave, onDelete, saving, devices, actuators, types, meters, environment }) => {
  const [form, setForm] = useState(emptyForm())
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (!open) return
    setForm(scenario ? fromScenario(scenario) : emptyForm())
    setTouched(false)
  }, [open, scenario])

  const set = patch => setForm(f => ({ ...f, ...patch }))
  const ctx = { actuators: devices, meters }
  const error = validateScenario(form)
  const when = describeTrigger(form.trigger, ctx)
  const onlyIf = form.conditions.map(describeCondition).join(' and ')
  const then = describeActions(form.actions, actuators)
  const isEdit = !!form.id

  const submit = async e => {
    e.preventDefault()
    setTouched(true)
    if (error) return
    const name = (form.name.trim() || when).slice(0, NAME_MAX)
    if (await onSave({ ...form, name })) onClose()
  }

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" scroll="paper"
      PaperProps={{ component: 'form', onSubmit: submit }}>
      <DialogTitle>
        <SoftBox display="flex" alignItems="center" gap={1.5}>
          <SoftBox variant="gradient" bgColor="info" color="white" width="2.5rem" height="2.5rem" borderRadius="md"
            display="flex" justifyContent="center" alignItems="center" shadow="md" flexShrink={0}>
            <Icon fontSize="small">{form.icon ?? (isEdit ? 'edit' : 'bolt')}</Icon>
          </SoftBox>
          <SoftBox lineHeight={1}>
            <SoftTypography variant="h5">{isEdit ? 'Edit scenario' : 'New scenario'}</SoftTypography>
            <SoftTypography variant="caption" color="text" textTransform="none">
              When something happens, the house reacts by itself
            </SoftTypography>
          </SoftBox>
        </SoftBox>
      </DialogTitle>

      <DialogContent dividers>
        <SoftBox mb={2.5}>
          <Label hint={`${form.name.length}/${NAME_MAX}`}>Name</Label>
          <SoftInput placeholder={when} value={form.name} inputProps={{ maxLength: NAME_MAX }}
            onChange={e => set({ name: e.target.value })} />
        </SoftBox>

        <Section icon="flash_on" title="When">
          <TriggerEditor trigger={form.trigger} onChange={trigger => set({ trigger })}
            devices={devices} meters={meters} environment={environment} />
        </Section>

        <Divider />

        <Section icon="filter_alt" title="Only if">
          <SoftTypography variant="caption" color="secondary" display="block" mb={1} mt={-1} textTransform="none">
            Optional — the scenario is skipped unless all of these are true.
          </SoftTypography>
          <ConditionsEditor conditions={form.conditions} onChange={conditions => set({ conditions })} />
        </Section>

        <Divider />

        <Section icon="play_circle" title="Then">
          <ActionsEditor actions={form.actions} onChange={actions => set({ actions })} actuators={actuators} types={types} />
        </Section>

        {/* live summary */}
        <SoftBox display="flex" alignItems="flex-start" gap={1.5} p={1.5} borderRadius="lg" bgColor="grey-100">
          <Icon color="info" sx={{ mt: 0.25 }}>bolt</Icon>
          <SoftBox lineHeight={1.3}>
            <SoftTypography variant="button" fontWeight="bold" display="block" textTransform="none">{when}</SoftTypography>
            {onlyIf && <SoftTypography variant="caption" color="text" display="block" textTransform="none">only if {onlyIf}</SoftTypography>}
            <SoftTypography variant="caption" color="text" display="block" textTransform="none">→ {then}</SoftTypography>
          </SoftBox>
        </SoftBox>
        {touched && error &&
          <SoftTypography variant="caption" color="error" display="flex" alignItems="center" gap={0.5} mt={1}>
            <Icon fontSize="inherit">error_outline</Icon>{error}
          </SoftTypography>}
      </DialogContent>

      <DialogActions sx={{ justifyContent: 'space-between', px: 3, py: 1.5 }}>
        <SoftBox>
          {isEdit && <SoftButton variant="text" color="error" onClick={() => onDelete(scenario)}>
            <Icon sx={{ mr: 0.5 }}>delete</Icon>remove
          </SoftButton>}
        </SoftBox>
        <SoftBox display="flex" gap={1}>
          <SoftButton variant="text" color="secondary" onClick={onClose}>cancel</SoftButton>
          <SoftButton variant="gradient" color="info" type="submit" disabled={saving}>
            {saving ? 'saving…' : isEdit ? 'save changes' : 'add scenario'}
          </SoftButton>
        </SoftBox>
      </DialogActions>
    </Dialog>
  )
}

export default ScenarioDialog
