import { Card, Icon, IconButton, Switch, Tooltip } from "@mui/material"
import SoftBox from "components/SoftBox"
import SoftTypography from "components/SoftTypography"
import { useState } from "react"
import { deviceIcon, isSensor, statusSpecFor } from "./deviceMeta"
import EditStatusDialog from "./EditStatusDialog"

const summarize = (status) =>
  Object.entries(status ?? {}).slice(0, 2).map(([k, v]) => `${k} ${v}`).join(' · ')

// One device, Soft UI "controller card" style: dark gradient when on, white when off.
// Sensors are read-only: no switch, no settings — just whether they're monitoring.
const DeviceControllerCard = ({ device, notifyChange, showType = true }) => {
  const [openDialog, setOpenDialog] = useState(false)
  const readOnly = isSensor(device.name)
  const on = !!device.isOn
  const spec = statusSpecFor(device.name, device)
  const editable = !readOnly && spec && Object.keys(spec).length > 0
  const textColor = on ? "white" : "dark"

  const toggle = () => notifyChange?.({ ...device, isOn: !on }, 'actuator', 'update')
  const applyStatus = (status) => notifyChange?.({ ...device, status }, 'actuator', 'update')

  return (
    <>
      <Card sx={{ height: '100%', transition: 'transform 150ms ease', '&:hover': { transform: 'translateY(-2px)' } }}>
        <SoftBox bgColor={on ? "dark" : "white"} variant="gradient" height="100%" p={2}
          display="flex" flexDirection="column" justifyContent="space-between" gap={1.5}>
          <SoftBox display="flex" justifyContent="space-between" alignItems="center">
            <SoftTypography variant="button" fontWeight="bold" color={on ? "white" : "text"} opacity={on ? 1 : 0.7}>
              {readOnly ? "Sensor" : on ? "On" : "Off"}
            </SoftTypography>
            {readOnly
              ? <SoftBox display="flex" alignItems="center" gap={0.5} py={0.75}>
                  <SoftBox width={8} height={8} borderRadius="50%" bgColor={on ? "success" : "error"} />
                  <SoftTypography variant="caption" fontWeight="medium" color={on ? "white" : "text"}>
                    {on ? "Active" : "Offline"}
                  </SoftTypography>
                </SoftBox>
              : <Switch checked={on} onChange={toggle} inputProps={{ 'aria-label': `turn ${device.name} ${on ? 'off' : 'on'}` }} />}
          </SoftBox>

          <SoftBox color={on ? "white" : "secondary"} lineHeight={1}>
            <Icon sx={{ fontSize: '2.75rem !important' }}>{deviceIcon(device.name)}</Icon>
          </SoftBox>

          <SoftBox display="flex" alignItems="flex-end" justifyContent="space-between" gap={1}>
            <SoftBox lineHeight={1.2} minWidth={0}>
              <SoftTypography variant="h6" color={textColor} textTransform="capitalize" noWrap>
                {showType ? device.name : device.room}
              </SoftTypography>
              <SoftTypography variant="caption" color={on ? "white" : "text"} opacity={0.8} textTransform="capitalize" display="block" noWrap>
                {showType ? device.room : device.name}
              </SoftTypography>
              {device.status && Object.keys(device.status).length > 0 &&
                <SoftTypography variant="caption" color={on ? "white" : "secondary"} opacity={0.7} display="block" noWrap>
                  {summarize(device.status)}
                </SoftTypography>}
            </SoftBox>
            {editable &&
              <Tooltip title="Settings" placement="top">
                <IconButton size="small" onClick={() => setOpenDialog(true)} aria-label="device settings">
                  <Icon sx={{ color: ({ palette }) => on ? palette.white.main : palette.text.main }}>tune</Icon>
                </IconButton>
              </Tooltip>}
          </SoftBox>
        </SoftBox>
      </Card>
      {editable &&
        <EditStatusDialog
          open={openDialog}
          setOpen={setOpenDialog}
          initStatus={spec}
          currentStatus={device.status}
          handleApplyStatus={applyStatus}
          title={device.name}
          subtitle={device.room}
          icon={deviceIcon(device.name)}
        />}
    </>
  )
}

export default DeviceControllerCard
