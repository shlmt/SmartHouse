import { Icon } from "@mui/material"
import { Link } from "react-router"
import SoftBox from "components/SoftBox"
import SoftTypography from "components/SoftTypography"

const GROUPS = [
  { key: 'ask', label: 'Ask about your home', icon: 'help_outline', color: 'info', needsHouse: false, items: [
    "What's on right now?", "Is anything left open or unlocked?", "What's the temperature in each room?"] },
  { key: 'control', label: 'Control devices', icon: 'toggle_on', color: 'success', needsHouse: true, items: [
    'Turn off all the lights', 'Set the living room AC to 24°', 'Close all the shutters'] },
  { key: 'schedule', label: 'Schedules', icon: 'schedule', color: 'warning', pro: true, items: [
    'Every day at 7:00 turn on the bedroom AC at 23°', 'Turn off all lights every night at 23:30'] },
  { key: 'scenario', label: 'Scenarios', icon: 'bolt', color: 'primary', pro: true, items: [
    'When I leave home, turn everything off', 'When it starts raining, close the shutters'] },
]

const Starter = ({ text, onPick, color }) => (
  <SoftBox component="button" type="button" onClick={() => onPick(text)} textAlign="start" bgColor="white" borderRadius="lg" px={1.5} py={1}
    sx={({ palette, functions: { rgba } }) => ({
      border: `1px solid ${rgba(palette.grey[500], 0.3)}`, cursor: 'pointer', font: 'inherit', width: '100%',
      transition: 'border-color .15s, box-shadow .15s, transform .15s',
      '&:hover, &:focus-visible': { borderColor: palette[color].main, boxShadow: `0 4px 12px ${rgba(palette.dark.main, 0.08)}`, outline: 'none' },
      '&:focus-visible': { boxShadow: `0 0 0 2px ${rgba(palette[color].main, 0.5)}` },
      '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
    })}>
    <SoftTypography variant="button" fontWeight="medium" color="dark" textTransform="none" dir="auto" sx={{ lineHeight: 1.4 }}>
      {text}
    </SoftTypography>
  </SoftBox>
)

const Starters = ({ name, isPro, houseOnline, onPick, onNavigate }) => (
  <SoftBox display="flex" flexDirection="column" gap={2} p={2}>
    <SoftBox>
      <SoftTypography variant="h5" fontWeight="bold" color="dark" textTransform="none" sx={{ wordBreak: 'break-word' }}>
        {name ? `Hi ${name}` : 'Hi there'}
      </SoftTypography>
      <SoftTypography variant="button" color="text" textTransform="none" fontWeight="regular" display="block" sx={{ lineHeight: 1.5 }}>
        Ask about your home or tell me what to change. I will always ask before changing anything.
      </SoftTypography>
      {!houseOnline && (
        <SoftBox display="flex" alignItems="center" gap={0.75} mt={1}>
          <Icon color="warning" sx={{ fontSize: '1rem !important' }}>cloud_off</Icon>
          <SoftTypography variant="caption" color="text" textTransform="none" fontWeight="regular" sx={{ fontSize: '0.8rem', lineHeight: 1.4 }}>
            Your house is offline, so device changes are unavailable for now.
          </SoftTypography>
        </SoftBox>
      )}
    </SoftBox>
    {GROUPS.filter(g => !g.pro || isPro).map(g => {
      const offline = g.needsHouse && !houseOnline
      if (offline) return null
      return (
        <SoftBox key={g.key} display="flex" flexDirection="column" gap={0.75}>
          <SoftBox display="flex" alignItems="center" gap={0.75}>
            <Icon color={g.color} sx={{ fontSize: '1rem !important' }}>{g.icon}</Icon>
            <SoftTypography variant="caption" fontWeight="bold" color="text" textTransform="uppercase" sx={{ letterSpacing: '0.05em' }}>
              {g.label}
            </SoftTypography>
          </SoftBox>
          {g.items.map(t => <Starter key={t} text={t} color={g.color} onPick={onPick} />)}
        </SoftBox>
      )
    })}
    {!isPro && (
      <SoftBox display="flex" gap={1} alignItems="flex-start" p={1.5} borderRadius="lg" bgColor="grey-100">
        <Icon color="warning" sx={{ fontSize: '1.1rem !important' }}>workspace_premium</Icon>
        <SoftTypography variant="caption" color="text" textTransform="none" fontWeight="regular" sx={{ fontSize: '0.8125rem', lineHeight: 1.5 }}>
          Schedules and scenarios need a Pro plan.{' '}
          <SoftTypography component={Link} to="/profile/upgrade" onClick={onNavigate} variant="caption" color="info" fontWeight="bold" textTransform="none" sx={{ fontSize: '0.8125rem' }}>
            See Pro
          </SoftTypography>
        </SoftTypography>
      </SoftBox>
    )}
  </SoftBox>
)

export default Starters
