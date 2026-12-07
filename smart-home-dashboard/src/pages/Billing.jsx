import { Card, Grid, Icon } from "@mui/material"
import SoftBox from "components/SoftBox"
import SoftTypography from "components/SoftTypography"
import { inject, observer } from "mobx-react"
import PlanCard, { PaymentCard } from "my-components/PlanCard"

// Billing = the user's Pro subscription only: plan, card it's charged to, and its payments.
const Billing = ({ authStore }) => {
  const user = authStore.user
  // No payments are stored on the server yet; fill this once a payments endpoint exists.
  const payments = []

  return (
    <SoftBox py={3}>
      <Grid container spacing={3}>
        <Grid item xs={12} md={6} lg={5}>
          <PlanCard plan="pro" current dark action={user?.creditCard && <PaymentCard card={user.creditCard} />} />
        </Grid>

        <Grid item xs={12} md={6} lg={7}>
          <Card sx={{ height: '100%' }}>
            <SoftBox p={3}>
              <SoftTypography variant="h6" fontWeight="medium">Pro subscription payments</SoftTypography>
              <SoftTypography variant="caption" color="text">Charges for your Pro plan</SoftTypography>
            </SoftBox>
            <SoftBox px={3} pb={3}>
              {payments.length === 0
                ? <SoftBox display="flex" flexDirection="column" alignItems="center" py={4} color="text">
                    <Icon fontSize="large">receipt_long</Icon>
                    <SoftTypography variant="button" color="text" mt={1}>No payments yet</SoftTypography>
                  </SoftBox>
                : payments.map(p =>
                    <SoftBox key={p.id} display="flex" justifyContent="space-between" py={1}>
                      <SoftTypography variant="button" fontWeight="medium">{new Date(p.date).toLocaleDateString('en-GB')}</SoftTypography>
                      <SoftTypography variant="button" fontWeight="bold">{p.amount}</SoftTypography>
                    </SoftBox>)}
            </SoftBox>
          </Card>
        </Grid>
      </Grid>
    </SoftBox>
  )
}

export default inject('authStore')(observer(Billing))
