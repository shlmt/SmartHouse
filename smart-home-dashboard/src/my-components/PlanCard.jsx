import { Card, Icon } from "@mui/material"
import SoftBox from "components/SoftBox"
import SoftButton from "components/SoftButton"
import SoftTypography from "components/SoftTypography"

export const PLANS = {
  free: {
    name: 'Free',
    features: [
      { text: 'Live control of every device', on: true },
      { text: 'Cameras & live alerts', on: true },
      { text: 'Weather for your home', on: true },
      { text: 'Scheduled tasks', on: false },
      { text: 'Scenarios & history', on: false },
    ],
  },
  pro: {
    name: 'Pro',
    features: [
      { text: 'Live control of every device', on: true },
      { text: 'Cameras & live alerts', on: true },
      { text: 'Weather for your home', on: true },
      { text: 'Scheduled tasks', on: true },
      { text: 'Scenarios & history', on: true },
    ],
  },
}

// Plan summary. dark = highlighted (current Pro plan / Pro column on the upgrade page).
const PlanCard = ({ plan, current = false, dark = false, action }) => {
  const p = PLANS[plan]
  const text = dark ? "white" : "dark"

  return (
    <Card sx={{ height: '100%' }}>
      <SoftBox bgColor={dark ? "dark" : "white"} variant="gradient" height="100%" p={3}
        display="flex" flexDirection="column">
        <SoftBox display="flex" justifyContent="space-between" alignItems="center" mb={2}>
          <SoftBox lineHeight={1}>
            <SoftTypography variant="caption" fontWeight="bold" textTransform="uppercase" color={dark ? "white" : "text"} opacity={0.7}>
              {current ? 'Your plan' : 'Plan'}
            </SoftTypography>
            <SoftTypography variant="h4" fontWeight="bold" color={text}>{p.name}</SoftTypography>
          </SoftBox>
          <SoftBox variant="gradient" bgColor={plan === 'pro' ? "primary" : "secondary"} color="white"
            width="3rem" height="3rem" borderRadius="md" display="flex" justifyContent="center" alignItems="center" shadow="md">
            <Icon>{plan === 'pro' ? 'workspace_premium' : 'home'}</Icon>
          </SoftBox>
        </SoftBox>

        <SoftBox component="ul" m={0} p={0} sx={{ listStyle: 'none' }} flexGrow={1}>
          {p.features.map(f =>
            <SoftBox component="li" key={f.text} display="flex" alignItems="center" gap={1} py={0.5} opacity={f.on ? 1 : 0.5}>
              <Icon fontSize="small" color={f.on ? "success" : "secondary"}>{f.on ? 'check_circle' : 'remove_circle_outline'}</Icon>
              <SoftTypography variant="button" fontWeight="regular" color={dark ? "white" : "text"}>{f.text}</SoftTypography>
            </SoftBox>)}
        </SoftBox>

        {action && <SoftBox mt={2}>{action}</SoftBox>}
      </SoftBox>
    </Card>
  )
}

// Masked credit card in the Soft UI "MasterCard" style.
export const PaymentCard = ({ card }) => (
  <SoftBox variant="gradient" bgColor="dark" borderRadius="xl" p={2.5} color="white" shadow="md"
    sx={{ position: 'relative', overflow: 'hidden' }}>
    <SoftBox position="absolute" top={-40} right={-40} width={140} height={140} borderRadius="50%"
      sx={{ background: 'rgba(255,255,255,.08)' }} />
    <SoftBox display="flex" justifyContent="space-between" alignItems="center">
      <Icon>wifi</Icon>
      <SoftTypography variant="caption" color="white" fontWeight="bold" opacity={0.8}>CARD ON FILE</SoftTypography>
    </SoftBox>
    <SoftTypography variant="h5" color="white" fontWeight="medium" my={2} sx={{ letterSpacing: '0.15em' }}>
      •••• •••• •••• {card.lastFourDigits}
    </SoftTypography>
    <SoftBox display="flex" gap={4}>
      <SoftBox lineHeight={1}>
        <SoftTypography variant="caption" color="white" opacity={0.7} display="block">Card holder</SoftTypography>
        <SoftTypography variant="button" color="white" fontWeight="medium" textTransform="capitalize">{card.holderName}</SoftTypography>
      </SoftBox>
      <SoftBox lineHeight={1}>
        <SoftTypography variant="caption" color="white" opacity={0.7} display="block">Expires</SoftTypography>
        <SoftTypography variant="button" color="white" fontWeight="medium">{card.expiryDate}</SoftTypography>
      </SoftBox>
    </SoftBox>
  </SoftBox>
)

export const UpgradeButton = ({ onClick, disabled }) => (
  <SoftButton variant="gradient" color="primary" fullWidth onClick={onClick} disabled={disabled}>
    <Icon sx={{ mr: 0.75 }}>workspace_premium</Icon>{disabled ? 'upgrade — coming soon' : 'upgrade to pro'}
  </SoftButton>
)

export default PlanCard
