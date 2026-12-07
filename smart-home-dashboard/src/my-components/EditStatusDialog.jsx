import { Dialog, DialogActions, DialogContent, DialogTitle, Icon } from "@mui/material"
import SoftBox from "components/SoftBox"
import SoftButton from "components/SoftButton"
import SoftTypography from "components/SoftTypography"
import { useEffect, useState } from "react"
import StatusFields from "./StatusFields"

// Edit a device's status (or a whole device type's, when currentStatus is empty).
// initStatus = known ranges for the type (deviceMeta.statusRanges); falls back to the current status keys.
const EditStatusDialog = ({ open, setOpen, handleApplyStatus, initStatus, currentStatus, title = "Settings", subtitle, icon = "tune" }) => {
  const [status, setStatus] = useState(currentStatus ?? {})

  useEffect(() => {
    if (open) setStatus(currentStatus ?? {})
  }, [open, currentStatus])

  const spec = initStatus ?? currentStatus
  const close = () => setOpen(false)

  return (
    <Dialog
      open={open}
      onClose={close}
      fullWidth
      maxWidth="xs"
      PaperProps={{
        component: 'form',
        onSubmit: (event) => {
          event.preventDefault()
          handleApplyStatus(status)
          close()
        },
      }}
    >
      <DialogTitle>
        <SoftBox display="flex" alignItems="center" gap={1.5}>
          <SoftBox variant="gradient" bgColor="info" color="white" width="2.5rem" height="2.5rem" borderRadius="md"
            display="flex" justifyContent="center" alignItems="center" shadow="md">
            <Icon fontSize="small">{icon}</Icon>
          </SoftBox>
          <SoftBox lineHeight={1}>
            <SoftTypography variant="h6" textTransform="capitalize">{title}</SoftTypography>
            {subtitle && <SoftTypography variant="caption" color="text" textTransform="capitalize">{subtitle}</SoftTypography>}
          </SoftBox>
        </SoftBox>
      </DialogTitle>
      <DialogContent>
        <SoftBox pt={1}>
          {spec && Object.keys(spec).length
            ? <StatusFields spec={spec} value={status} onChange={setStatus} />
            : <SoftTypography variant="button" color="text">This device has no adjustable settings.</SoftTypography>}
        </SoftBox>
      </DialogContent>
      <DialogActions>
        <SoftButton variant="text" color="secondary" onClick={close}>Cancel</SoftButton>
        <SoftButton variant="gradient" color="info" type="submit">Apply</SoftButton>
      </DialogActions>
    </Dialog>
  )
}

export default EditStatusDialog
