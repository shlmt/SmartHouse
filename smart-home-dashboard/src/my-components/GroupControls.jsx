import { Card, Divider, Grid, Icon, IconButton, Tooltip } from "@mui/material"
import SoftBox from "components/SoftBox"
import SoftButton from "components/SoftButton"
import SoftTypography from "components/SoftTypography"
import { Fragment, useState } from "react"
import { deviceIcon, pluralize, statusRanges } from "./deviceMeta"
import EditStatusDialog from "./EditStatusDialog"

// "Quick actions": control every device of a type at once (NotifyActuatorChangeAll).
// groups = devicesStore.actuatorTypes  ([{type, devices}])
const GroupControls = ({ groups, notifyChangeAll, wide = false }) => {
  const [editing, setEditing] = useState(null) // type being edited
  const allOff = () => groups.forEach(g => notifyChangeAll(g.type, false))
  const anyOn = groups.some(g => g.devices.some(d => d.isOn))
  // a group action only makes sense for types with several devices; single devices have their own card
  const multi = groups.filter(g => g.devices.length > 1)

  return (
    <Card sx={{ height: '100%' }}>
      <SoftBox display="flex" justifyContent="space-between" alignItems="center" pt={2} px={2}>
        <SoftBox lineHeight={1}>
          <SoftTypography variant="h6" fontWeight="medium">Quick actions</SoftTypography>
          <SoftTypography variant="caption" color="text">Control all devices of a type</SoftTypography>
        </SoftBox>
        <SoftButton size="small" variant="gradient" color="dark" disabled={!anyOn} onClick={allOff}>
          <Icon sx={{ mr: 0.5 }}>power_settings_new</Icon>all off
        </SoftButton>
      </SoftBox>
      <SoftBox p={2}>
        <Grid container columnSpacing={3}>
          {multi.map((g, i) => {
            const onCount = g.devices.filter(d => d.isOn).length
            return (
              <Grid item xs={12} md={wide ? 6 : 12} xl={wide ? 4 : 12} key={g.type}>
                <Fragment>
                  {i > 0 && !wide && <Divider sx={{ my: 1 }} />}
                  <SoftBox display="flex" alignItems="center" gap={1.5} py={wide ? 1 : 0}>
                    <SoftBox variant="gradient" bgColor={onCount ? "info" : "secondary"} color="white"
                      width="2.25rem" height="2.25rem" borderRadius="md" flexShrink={0}
                      display="flex" justifyContent="center" alignItems="center" shadow="sm">
                      <Icon fontSize="small">{deviceIcon(g.type)}</Icon>
                    </SoftBox>
                    <SoftBox flexGrow={1} minWidth={0} lineHeight={1.1}>
                      <SoftTypography variant="button" fontWeight="medium" textTransform="capitalize" display="block" noWrap>
                        {pluralize(g.type)}
                      </SoftTypography>
                      <SoftTypography variant="caption" color="text">
                        {onCount} of {g.devices.length} on
                      </SoftTypography>
                    </SoftBox>
                    {statusRanges[g.type] &&
                      <Tooltip title={`Settings for all ${pluralize(g.type)}`} placement="top">
                        <IconButton size="small" onClick={() => setEditing(g.type)} aria-label="group settings">
                          <Icon sx={{ color: ({ palette }) => palette.text.main }}>tune</Icon>
                        </IconButton>
                      </Tooltip>}
                    <SoftBox display="flex" gap={0.5} flexShrink={0}>
                      <SoftButton size="small" variant={onCount === g.devices.length ? "gradient" : "outlined"} color="success"
                        sx={{ minWidth: 0, px: 1.5 }} onClick={() => notifyChangeAll(g.type, true)}>on</SoftButton>
                      <SoftButton size="small" variant={onCount === 0 ? "gradient" : "outlined"} color="error"
                        sx={{ minWidth: 0, px: 1.5 }} onClick={() => notifyChangeAll(g.type, false)}>off</SoftButton>
                    </SoftBox>
                  </SoftBox>
                </Fragment>
              </Grid>
            )
          })}
        </Grid>
      </SoftBox>
      {editing &&
        <EditStatusDialog
          open={!!editing}
          setOpen={open => !open && setEditing(null)}
          initStatus={statusRanges[editing]}
          currentStatus={groups.find(g => g.type === editing)?.devices[0]?.status}
          handleApplyStatus={status => notifyChangeAll(editing, null, status)}
          title={`All ${pluralize(editing)}`}
          subtitle="Applies to every device of this type"
          icon={deviceIcon(editing)}
        />}
    </Card>
  )
}

export default GroupControls
