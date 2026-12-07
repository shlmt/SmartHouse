import { Icon } from "@mui/material"
import { inject, observer } from "mobx-react"
import { useEffect, useState } from "react"
import SoftBox from "components/SoftBox"
import SoftButton from "components/SoftButton"
import SoftTypography from "components/SoftTypography"

const RISK = {
  low: { color: 'info', icon: 'info', label: 'Low risk' },
  medium: { color: 'warning', icon: 'warning', label: 'Medium risk' },
  high: { color: 'error', icon: 'report', label: 'High risk' },
}

const FINAL = {
  executed: { icon: 'check_circle', color: 'success', label: 'Done' },
  failed: { icon: 'error_outline', color: 'error', label: 'Failed' },
  dismissed: { icon: 'block', color: 'secondary', label: 'Dismissed' },
  expired: { icon: 'schedule', color: 'secondary', label: 'Expired' },
}

// A proposed change. Nothing runs until the user presses Approve.
const ActionCard = ({ card, assistantStore }) => {
  const [, tick] = useState(0)
  const state = assistantStore.cardState(card)
  const busy = !!assistantStore.busyActions[card.id]
  const risk = RISK[card.risk] ?? RISK.medium
  const pending = state === 'pending'

  // re-render when the card expires
  useEffect(() => {
    if (!pending) return
    const ms = new Date(card.expiresAt).getTime() - Date.now()
    if (!(ms > 0)) return
    const t = setTimeout(() => tick(n => n + 1), Math.min(ms + 200, 2147483647))
    return () => clearTimeout(t)
  }, [pending, card.expiresAt])

  const fin = FINAL[state]
  const accent = pending ? risk.color : fin.color

  return (
    <SoftBox bgColor="white" borderRadius="lg" role="group" aria-label={`Proposed change: ${card.title}`}
      sx={({ palette, functions: { rgba } }) => ({
        border: `1px solid ${rgba(palette.grey[500], 0.25)}`,
        borderLeft: `4px solid ${palette[accent]?.main ?? palette.secondary.main}`,
        opacity: pending || state === 'executed' || state === 'failed' ? 1 : 0.75,
        overflow: 'hidden',
      })}>
      <SoftBox p={1.5} pb={pending ? 1 : 1.5}>
        <SoftBox display="flex" alignItems="center" gap={0.75} mb={0.5}>
          <Icon color={accent} sx={{ fontSize: '1rem !important' }}>{pending ? risk.icon : fin.icon}</Icon>
          <SoftTypography variant="caption" fontWeight="bold" color={accent} textTransform="uppercase" sx={{ letterSpacing: '0.04em' }}>
            {pending ? `Needs your approval · ${risk.label}` : fin.label}
          </SoftTypography>
        </SoftBox>
        <SoftTypography variant="button" fontWeight="bold" color="dark" textTransform="none" display="block" dir="auto"
          sx={{ textAlign: 'start', lineHeight: 1.4 }}>
          {card.title}
        </SoftTypography>
        {card.lines?.length > 0 && (
          <SoftBox component="ul" m={0} mt={0.75} pl={2.25} dir="auto" sx={{ textAlign: 'start' }}>
            {card.lines.map((l, i) => (
              <SoftTypography key={i} component="li" variant="caption" color="text" textTransform="none" fontWeight="regular"
                sx={{ lineHeight: 1.5, fontSize: '0.8125rem', overflowWrap: 'anywhere' }}>
                {l}
              </SoftTypography>
            ))}
          </SoftBox>
        )}
        {pending && card.risk === 'high' && card.warning && (
          <SoftBox display="flex" gap={0.75} mt={1} alignItems="flex-start">
            <Icon color="error" sx={{ fontSize: '1rem !important', mt: '2px' }}>warning</Icon>
            <SoftTypography variant="caption" color="error" fontWeight="medium" textTransform="none" dir="auto" sx={{ lineHeight: 1.4, fontSize: '0.8125rem' }}>
              {card.warning}
            </SoftTypography>
          </SoftBox>
        )}
        {pending && card.risk !== 'high' && card.warning && (
          <SoftTypography variant="caption" color="text" textTransform="none" display="block" mt={0.75} dir="auto" sx={{ fontSize: '0.8125rem' }}>
            {card.warning}
          </SoftTypography>
        )}
        {(state === 'executed' || state === 'failed') && card.result && (
          <SoftTypography variant="caption" color={state === 'failed' ? 'error' : 'text'} textTransform="none" display="block" mt={0.75} dir="auto"
            sx={{ fontSize: '0.8125rem', lineHeight: 1.45, textAlign: 'start' }}>
            {card.result}
          </SoftTypography>
        )}
        {state === 'expired' && (
          <SoftTypography variant="caption" color="text" textTransform="none" display="block" mt={0.75} sx={{ fontSize: '0.8125rem' }}>
            This proposal timed out and was not applied. Ask again if you still want it.
          </SoftTypography>
        )}
      </SoftBox>
      {pending && (
        <SoftBox display="flex" gap={1} px={1.5} pb={1.5} pt={0.5} justifyContent="flex-end">
          <SoftButton size="small" variant="text" color="secondary" disabled={busy} onClick={() => assistantStore.reject(card.id)}>
            Dismiss
          </SoftButton>
          <SoftButton size="small" variant="gradient" color={card.risk === 'high' ? 'error' : card.risk === 'medium' ? 'warning' : 'info'}
            disabled={busy} onClick={() => assistantStore.confirm(card.id)}>
            <Icon sx={{ mr: 0.5 }}>{busy ? 'hourglass_empty' : 'check'}</Icon>
            {busy ? 'Applying…' : 'Approve'}
          </SoftButton>
        </SoftBox>
      )}
    </SoftBox>
  )
}

export default inject('assistantStore')(observer(ActionCard))
