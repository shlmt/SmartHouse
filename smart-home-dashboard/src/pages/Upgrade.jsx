import { Grid, Icon } from "@mui/material"
import SoftBox from "components/SoftBox"
import SoftTypography from "components/SoftTypography"
import PlanCard, { UpgradeButton } from "my-components/PlanCard"

// Shown when a Free user opens a Pro page. The upgrade endpoint doesn't exist yet (see TODOS), so the button is disabled.
const Upgrade = () => (
  <SoftBox py={3}>
    <SoftBox textAlign="center" maxWidth="36rem" mx="auto" mb={4}>
      <SoftBox variant="gradient" bgColor="primary" color="white" width="4rem" height="4rem" borderRadius="lg"
        display="inline-flex" justifyContent="center" alignItems="center" shadow="md" mb={2}>
        <Icon fontSize="large">lock</Icon>
      </SoftBox>
      <SoftTypography variant="h3" fontWeight="bold">This is a Pro feature</SoftTypography>
      <SoftTypography variant="body2" color="text">
        Scheduling, scenarios and history are part of the Pro plan.
      </SoftTypography>
    </SoftBox>
    <Grid container spacing={3} justifyContent="center">
      <Grid item xs={12} sm={6} lg={4}><PlanCard plan="free" current /></Grid>
      <Grid item xs={12} sm={6} lg={4}><PlanCard plan="pro" dark action={<UpgradeButton disabled />} /></Grid>
    </Grid>
  </SoftBox>
)

export default Upgrade
