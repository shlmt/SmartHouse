import { Icon, IconButton, Slide } from "@mui/material"
import SoftBox from "components/SoftBox"
import SoftTypography from "components/SoftTypography"
import { inject, observer } from "mobx-react"
import { useEffect } from "react"
import useSound from "use-sound"

const soundUrl = 'warning.wav'

// Small, quiet toasts: white card, colored icon. Only sensor warnings play a sound.
const Toast = ({ alert, onClose }) => (
  <Slide direction="left" in mountOnEnter unmountOnExit>
    <SoftBox display="flex" alignItems="center" gap={1} bgColor="white" shadow="md" borderRadius="lg"
      pl={1.5} pr={0.5} py={0.75} mt={1} maxWidth="22rem" role="status"
      sx={({ palette }) => ({ borderLeft: `3px solid ${palette[alert.color ?? 'info']?.main ?? palette.info.main}` })}>
      {alert.icon && <Icon fontSize="small" color={alert.color ?? 'info'} sx={{ flexShrink: 0 }}>{alert.icon}</Icon>}
      <SoftTypography variant="button" fontWeight="regular" color="dark" textTransform="none" sx={{ flexGrow: 1, lineHeight: 1.3 }}>
        {alert.message}
      </SoftTypography>
      <IconButton size="small" onClick={onClose} aria-label="dismiss">
        <Icon sx={{ fontSize: '1rem !important', color: ({ palette }) => palette.text.main }}>close</Icon>
      </IconButton>
    </SoftBox>
  </Slide>
)

const AlertManager = ({ alertStore }) => {
  const [play, { stop }] = useSound(soundUrl)

  useEffect(() => {
    stop()
    if (alertStore.alerts.some(alert => alert.color === "warning")) play()
  }, [alertStore.alerts, alertStore.alerts.length]) // eslint-disable-line react-hooks/exhaustive-deps

  const handleDismiss = (alertId) => {
    stop()
    alertStore.removeAlert(alertId)
  }

  return (
    <SoftBox position="fixed" bottom={20} right={20} zIndex={10000} display="flex" flexDirection="column" alignItems="flex-end">
      {alertStore.alerts.map(alert => <Toast key={alert.id} alert={alert} onClose={() => handleDismiss(alert.id)} />)}
    </SoftBox>
  )
}

export default inject('alertStore')(observer(AlertManager))
