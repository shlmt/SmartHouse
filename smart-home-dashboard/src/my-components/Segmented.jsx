import { Icon } from "@mui/material"
import SoftBox from "components/SoftBox"
import SoftButton from "components/SoftButton"

// Soft-UI styled single-choice selector.
// options: [{value, label, icon?, color?}]  (color = gradient used when selected, default "info")
const Segmented = ({ options, value, onChange, size = "small", fullWidth = true, wrap = false }) => (
  <SoftBox display="flex" gap={1} flexWrap={wrap ? "wrap" : "nowrap"} width={fullWidth ? "100%" : "auto"}>
    {options.map(o => {
      const selected = o.value === value
      return (
        <SoftButton
          key={o.value}
          size={size}
          variant={selected ? "gradient" : "outlined"}
          color={selected ? o.color ?? "info" : "secondary"}
          onClick={() => onChange(o.value)}
          sx={{ flex: fullWidth ? 1 : "none", minWidth: 0, whiteSpace: "nowrap", px: 1.5 }}
          aria-pressed={selected}
        >
          {o.icon && <Icon sx={{ mr: o.label ? 0.75 : 0 }}>{o.icon}</Icon>}
          {o.label}
        </SoftButton>
      )
    })}
  </SoftBox>
)

export default Segmented
