import { Card, Icon } from "@mui/material"
import SoftBox from "components/SoftBox"
import SoftTypography from "components/SoftTypography"
import { meterIcon } from "./deviceMeta"
import { glassSolid } from "./glass"

// meter = {id, name, value, unit?, max?}  (value arrives as a string). Compact, near-opaque widget.
const Meter = ({ meter, icon, caption }) => {
  const value = parseFloat(meter.value)
  const max = Number(meter.max)
  const pct = max > 0 && !isNaN(value) ? Math.min(100, Math.round(value / max * 100)) : null
  const color = pct == null ? "info" : pct >= 85 ? "error" : pct >= 60 ? "warning" : "success"

  return (
    <Card sx={theme => ({ ...glassSolid(theme), height: '100%' })}>
      <SoftBox px={2} py={1.5} display="flex" flexDirection="column" justifyContent="space-between" height="100%" gap={1}>
        <SoftBox display="flex" alignItems="center" gap={0.75} color={color}>
          <Icon sx={{ fontSize: '1rem !important' }}>{icon ?? meterIcon(meter.name)}</Icon>
          <SoftTypography variant="caption" color="text" fontWeight="bold" textTransform="uppercase" noWrap sx={{ letterSpacing: '0.06em' }}>
            {meter.name}
          </SoftTypography>
        </SoftBox>
        <SoftBox display="flex" alignItems="baseline" justifyContent="space-between" gap={1}>
          <SoftBox display="flex" alignItems="baseline" gap={0.5}>
            <SoftTypography variant="h5" fontWeight="regular" lineHeight={1}>{meter.value}</SoftTypography>
            {meter.unit && <SoftTypography variant="caption" color="text">{meter.unit}</SoftTypography>}
          </SoftBox>
          {pct == null && caption && <SoftTypography variant="caption" color="text" noWrap>{caption}</SoftTypography>}
        </SoftBox>
        {pct != null &&
          <SoftBox height="3px" borderRadius="sm" title={`${pct}% of ${max} ${meter.unit ?? ''}`}
            sx={({ palette }) => ({ backgroundColor: palette.grey[200] })}>
            <SoftBox height="100%" borderRadius="sm" variant="gradient" bgColor={color} width={`${pct}%`} />
          </SoftBox>}
      </SoftBox>
    </Card>
  )
}

export default Meter
