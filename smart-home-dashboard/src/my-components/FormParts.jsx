import { Icon, InputBase, Select } from "@mui/material"
import SoftBox from "components/SoftBox"
import SoftTypography from "components/SoftTypography"

// Small form building blocks shared by the dialogs (schedule, scenarios).

export const Label = ({ children, hint }) => (
  <SoftBox display="flex" justifyContent="space-between" alignItems="baseline" mb={0.75}>
    <SoftTypography variant="caption" fontWeight="bold" color="text" textTransform="uppercase">{children}</SoftTypography>
    {hint && <SoftTypography variant="caption" color="secondary">{hint}</SoftTypography>}
  </SoftBox>
)

export const Section = ({ icon, title, children }) => (
  <SoftBox mb={2.5}>
    <SoftBox display="flex" alignItems="center" gap={1} mb={1.5}>
      <Icon fontSize="small" color="info">{icon}</Icon>
      <SoftTypography variant="h6" fontWeight="medium">{title}</SoftTypography>
    </SoftBox>
    {children}
  </SoftBox>
)

// Select styled as a Soft UI input (theme hides MUI's arrow, so we render our own).
// renderLabel(value) -> text shown for the selected value.
export const SoftSelect = ({ value, onChange, placeholder, children, renderLabel }) => (
  <Select
    fullWidth
    displayEmpty
    value={value ?? ''}
    onChange={e => onChange(e.target.value)}
    input={<InputBase />}
    renderValue={v => (
      <SoftBox display="flex" alignItems="center" justifyContent="space-between" width="100%">
        <SoftTypography variant="button" fontWeight="regular" color={v ? "dark" : "secondary"} textTransform="capitalize" noWrap>
          {v ? (renderLabel ? renderLabel(v) : v) : placeholder}
        </SoftTypography>
        <Icon fontSize="small" sx={{ color: ({ palette }) => palette.text.main }}>expand_more</Icon>
      </SoftBox>
    )}
    MenuProps={{ PaperProps: { sx: { maxHeight: 320 } } }}
  >
    {children}
  </Select>
)
