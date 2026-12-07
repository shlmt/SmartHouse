import { Card, Divider, Icon, Skeleton } from "@mui/material"
import SoftBadge from "components/SoftBadge"
import SoftBox from "components/SoftBox"
import SoftTypography from "components/SoftTypography"
import { toTimeInput } from "my-components/schedule/scheduleUtils"
import { Fragment } from "react"

const Row = ({ icon, label, value, color = "text" }) => (
  <SoftBox display="flex" alignItems="center" gap={1.5} py={0.75}>
    <SoftBox bgColor="grey-100" color={color} width="2rem" height="2rem" borderRadius="md" flexShrink={0}
      display="flex" justifyContent="center" alignItems="center">
      <Icon fontSize="small">{icon}</Icon>
    </SoftBox>
    <SoftTypography variant="button" color="text" fontWeight="regular" flexGrow={1} textTransform="none">{label}</SoftTypography>
    <SoftTypography variant="button" fontWeight="bold" color="dark" noWrap textTransform="none">{value}</SoftTypography>
  </SoftBox>
)

const round = (v, unit) => (v == null ? '—' : `${Math.round(v)}${unit}`)

// What the house's triggers currently see (sent live by the house). Lets the user understand why
// something did or didn't run.
const LiveConditions = ({ environment, houseConnected }) => {
  const e = environment
  return (
    <Card>
      <SoftBox display="flex" justifyContent="space-between" alignItems="center" pt={2} px={2}>
        <SoftBox lineHeight={1}>
          <SoftTypography variant="h6" fontWeight="medium">Live conditions</SoftTypography>
          <SoftTypography variant="caption" color="text" textTransform="none">What the triggers see right now</SoftTypography>
        </SoftBox>
        {e?.manual && <SoftBadge variant="contained" color="warning" size="xs" badgeContent="simulated" container />}
      </SoftBox>
      <SoftBox px={2} pb={1.5} pt={1}>
        {!houseConnected
          ? <SoftBox textAlign="center" py={2.5} color="secondary">
              <Icon sx={{ fontSize: '2.5rem !important' }}>wifi_off</Icon>
              <SoftTypography variant="button" color="text" display="block" textTransform="none">House is offline</SoftTypography>
              <SoftTypography variant="caption" color="secondary" display="block" textTransform="none">
                Scenarios run in the house, so they pause until it's back.
              </SoftTypography>
            </SoftBox>
          : !e
            ? [0, 1, 2, 3].map(i => <Skeleton key={i} height={40} />)
            : [
                <Row key="t" icon="thermostat" label="Outside" value={round(e.temp, '°C')} color="info" />,
                <Row key="r" icon={e.raining ? 'umbrella' : 'wb_sunny'} label="Rain" value={e.raining ? 'Raining' : 'Dry'}
                  color={e.raining ? 'info' : 'warning'} />,
                <Row key="w" icon="air" label="Wind" value={round(e.wind, ' km/h')} />,
                <Row key="h" icon="opacity" label="Humidity" value={round(e.humidity, '%')} />,
                <Row key="s" icon={e.night ? 'dark_mode' : 'light_mode'} label={e.night ? 'Night' : 'Daylight'}
                  value={e.sunrise && e.sunset ? `${toTimeInput(e.sunrise)} – ${toTimeInput(e.sunset)}` : '—'} color="warning" />,
                <Row key="p" icon={e.people ? 'group' : 'person_off'} label="At home"
                  value={e.people ? `${e.people} ${e.people > 1 ? 'people' : 'person'}` : 'Nobody'} color="primary" />,
              ].map((row, i) => <Fragment key={i}>{i > 0 && <Divider sx={{ my: 0 }} />}{row}</Fragment>)}
      </SoftBox>
    </Card>
  )
}

export default LiveConditions
