import { Icon, IconButton, Slide } from "@mui/material"
import SoftBox from "components/SoftBox"
import SoftTypography from "components/SoftTypography"
import { inject, observer } from "mobx-react"
import { useEffect } from "react"
import useSound from "use-sound"

const soundUrl = 'warning.wav'

// Soft UI notification: white card, gradient icon box on the left. Only sensor warnings play a sound.
const Toast = ({ alert, onClose }) => (
  <Slide direction="left" in mountOnEnter unmountOnExit>
    <SoftBox display="flex" alignItems="center" gap={1.5} bgColor="white" shadow="lg" borderRadius="xl"
      pl={1.5} pr={0.5} py={1.5} mt={1} role="status"
      sx={{ width: '22rem', maxWidth: 'calc(100vw - 40px)' }}>
      <SoftBox variant="gradient" bgColor={alert.color ?? 'info'} color="white" display="flex" alignItems="center"
        justifyContent="center" width="2.5rem" height="2.5rem" borderRadius="md" shadow="md" sx={{ flexShrink: 0 }}>
        <Icon fontSize="small">{alert.icon ?? 'notifications'}</Icon>
      </SoftBox>
      <SoftTypography variant="button" fontWeight="medium" color="dark" textTransform="none" sx={{ flexGrow: 1, lineHeight: 1.4 }}>
        {alert.message}
      </SoftTypography>
      <IconButton size="small" onClick={onClose} aria-label="dismiss">
        <Icon sx={{ fontSize: '1rem !important', color: ({ palette }) => palette.text.main }}>close</Icon>
      </IconButton>
    </SoftBox>
  </Slide>
)

const AlertManager = ({ alertStore, assistantStore, authStore }) => {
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
    // Logged in: lift the stack above the assistant launcher; beside the panel while it is open (top on small screens).
    <SoftBox position="fixed" zIndex={10000} display="flex" flexDirection="column" alignItems="flex-end"
      sx={!authStore.isLoggedIn ? { bottom: 20, right: 20 }
        : assistantStore.open ? { top: { xs: 12, sm: 12, md: 'auto' }, bottom: { xs: 'auto', sm: 'auto', md: 20 }, right: { xs: 12, md: 440 } }
        : { bottom: 88, right: 20 }}>
      {alertStore.alerts.map(alert => <Toast key={alert.id} alert={alert} onClose={() => handleDismiss(alert.id)} />)}
    </SoftBox>
  )
}

export default inject('alertStore', 'assistantStore', 'authStore')(observer(AlertManager))
