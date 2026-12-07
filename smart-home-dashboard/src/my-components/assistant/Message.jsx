import { Icon } from "@mui/material"
import { observer } from "mobx-react"
import SoftBox from "components/SoftBox"
import SoftButton from "components/SoftButton"
import SoftTypography from "components/SoftTypography"
import ActionCard from "./ActionCard"
import Markdown from "./Markdown"

const STEP = {
  ok: { icon: 'check', color: 'success' },
  error: { icon: 'error_outline', color: 'error' },
  denied: { icon: 'block', color: 'secondary' },
}

const enter = {
  '@keyframes assistantIn': { from: { opacity: 0, transform: 'translateY(6px)' }, to: { opacity: 1, transform: 'none' } },
  animation: 'assistantIn 220ms ease-out',
  '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
}

export const Steps = ({ steps }) => !steps?.length ? null : (
  <SoftBox display="flex" flexWrap="wrap" gap={0.5} mt={0.5}>
    {steps.map((s, i) => {
      const st = STEP[s.status] ?? STEP.ok
      return (
        <SoftBox key={i} display="inline-flex" alignItems="center" gap={0.5} px={1} py={0.25} borderRadius="pill" bgColor="grey-100" maxWidth="100%">
          <Icon color={st.color} sx={{ fontSize: '0.8rem !important' }}>{st.icon}</Icon>
          <SoftTypography variant="caption" color="text" textTransform="none" fontWeight="regular" noWrap sx={{ fontSize: '0.72rem' }}>
            {s.label}
          </SoftTypography>
        </SoftBox>
      )
    })}
  </SoftBox>
)

const Message = ({ message, onRetry, canRetry }) => {
  if (message.role === 'user') {
    return (
      <SoftBox display="flex" justifyContent="flex-end" sx={enter}>
        <SoftBox variant="gradient" bgColor="dark" color="white" px={1.75} py={1} maxWidth="85%"
          sx={{ borderRadius: '18px 18px 4px 18px', overflowWrap: 'anywhere' }}>
          <SoftTypography variant="button" fontWeight="regular" color="white" textTransform="none" dir="auto"
            sx={{ whiteSpace: 'pre-wrap', lineHeight: 1.5, display: 'block', textAlign: 'start' }}>
            {message.content}
          </SoftTypography>
        </SoftBox>
      </SoftBox>
    )
  }
  return (
    <SoftBox display="flex" gap={1} alignItems="flex-start" sx={enter}>
      <SoftBox variant="gradient" bgColor={message.error ? 'secondary' : 'info'} color="white" width="1.75rem" height="1.75rem"
        borderRadius="md" display="flex" alignItems="center" justifyContent="center" sx={{ flexShrink: 0, mt: '2px' }}>
        <Icon sx={{ fontSize: '1rem !important' }}>{message.error ? 'cloud_off' : 'auto_awesome'}</Icon>
      </SoftBox>
      <SoftBox flex={1} minWidth={0}>
        {message.error ? (
          <SoftBox display="flex" flexDirection="column" alignItems="flex-start" gap={0.5}>
            <SoftTypography variant="button" color="text" textTransform="none" fontWeight="regular" dir="auto" sx={{ lineHeight: 1.5, textAlign: 'start' }}>
              {message.content}
            </SoftTypography>
            {canRetry && (
              <SoftButton size="small" variant="outlined" color="info" onClick={onRetry}>
                <Icon sx={{ mr: 0.5 }}>refresh</Icon>Try again
              </SoftButton>
            )}
          </SoftBox>
        ) : (
          <>
            {message.content && <Markdown text={message.content} />}
            <Steps steps={message.steps} />
            {message.actions?.length > 0 && (
              <SoftBox display="flex" flexDirection="column" gap={1} mt={1}>
                {message.actions.map(card => <ActionCard key={card.id} card={card} />)}
              </SoftBox>
            )}
          </>
        )}
      </SoftBox>
    </SoftBox>
  )
}

export default observer(Message)
