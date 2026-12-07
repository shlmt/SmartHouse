import { Icon, IconButton, Popover, Slide, Switch, Tooltip, useMediaQuery } from "@mui/material"
import { inject, observer } from "mobx-react"
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { useNavigate } from "react-router"
import SoftBox from "components/SoftBox"
import SoftButton from "components/SoftButton"
import SoftInput from "components/SoftInput"
import SoftTypography from "components/SoftTypography"
import { MAX_INPUT } from "stores/assistant"
import Message from "./Message"
import Starters from "./Starters"

const PAGES = {
  devices: { label: 'Open devices', icon: 'dashboard', path: '/dashboard' },
  schedules: { label: 'Open schedules', icon: 'schedule', path: '/schedule' },
  scenarios: { label: 'Open scenarios', icon: 'bolt', path: '/scenario' },
}

const reduced = '@media (prefers-reduced-motion: reduce)'

const Typing = () => (
  <SoftBox display="flex" gap={1} alignItems="center" aria-label="The assistant is typing" role="status">
    <SoftBox variant="gradient" bgColor="info" color="white" width="1.75rem" height="1.75rem" borderRadius="md"
      display="flex" alignItems="center" justifyContent="center">
      <Icon sx={{ fontSize: '1rem !important' }}>auto_awesome</Icon>
    </SoftBox>
    <SoftBox display="flex" gap={0.5} px={1.5} py={1.25} bgColor="grey-100" borderRadius="pill"
      sx={{ '@keyframes assistantDot': { '0%,80%,100%': { opacity: 0.25 }, '40%': { opacity: 1 } },
        '& span': { width: 6, height: 6, borderRadius: '50%', bgcolor: 'text.main', animation: 'assistantDot 1.2s infinite' },
        '& span:nth-of-type(2)': { animationDelay: '0.2s' }, '& span:nth-of-type(3)': { animationDelay: '0.4s' },
        [reduced]: { '& span': { animation: 'none', opacity: 0.6 } } }}>
      <span /><span /><span />
    </SoftBox>
  </SoftBox>
)

const Settings = observer(({ assistantStore }) => {
  const [anchor, setAnchor] = useState(null)
  return (
    <>
      <IconButton size="small" aria-label="Assistant settings" aria-haspopup="true" onClick={e => setAnchor(e.currentTarget)}>
        <Icon sx={{ fontSize: '1.25rem !important' }}>tune</Icon>
      </IconButton>
      <Popover open={!!anchor} anchorEl={anchor} onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: { width: 300, maxWidth: 'calc(100vw - 32px)', p: 2, borderRadius: 3 } } }}>
        <SoftBox display="flex" alignItems="center" justifyContent="space-between" gap={1}>
          <SoftTypography variant="button" fontWeight="bold" color="dark" textTransform="none">Auto-approve simple changes</SoftTypography>
          <Switch checked={assistantStore.autoApproveLowRisk} onChange={e => assistantStore.setAutoApprove(e.target.checked)}
            inputProps={{ 'aria-label': 'Auto-approve simple changes' }} />
        </SoftBox>
        <SoftTypography variant="caption" color="text" textTransform="none" fontWeight="regular" display="block" mt={1}
          sx={{ fontSize: '0.8125rem', lineHeight: 1.5 }}>
          Simple on/off and level changes on ordinary devices run without asking; schedules, scenarios, bulk changes, deletions and
          sensitive devices such as doors, alarm, oven, fridge and cameras always ask.
        </SoftTypography>
      </Popover>
    </>
  )
})

// observer: it reads store.messages / sending / status directly
const Panel = observer(({ assistantStore: store, authStore, onClose, fullScreen, inputRef }) => {
  const navigate = useNavigate()
  const [text, setText] = useState('')
  const listRef = useRef(null)
  const stick = useRef(true)
  const { messages, sending, status } = store
  const user = authStore.user
  const isPro = (user?.creditCard && user?.role?.toLowerCase() === 'pro') || false
  const configured = status ? status.configured !== false : true
  const houseOnline = store.houseOnline
  const last = messages[messages.length - 1]
  const lastAssistant = [...messages].reverse().find(m => m.role === 'assistant')
  const showFollowUps = lastAssistant && lastAssistant === last && !last.error && !sending

  useEffect(() => { store.loadStatus() }, [store])

  const onScroll = () => {
    const el = listRef.current
    if (el) stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60
  }
  useLayoutEffect(() => {
    const el = listRef.current
    if (el && stick.current) el.scrollTop = el.scrollHeight
  }, [messages.length, sending, last?.actions?.length])

  const submit = useCallback((value) => {
    const v = (value ?? text).trim()
    if (!v || store.sending || !configured) return
    stick.current = true
    setText('')
    store.send(v)
  }, [text, store, configured])

  const go = (path) => { navigate(path); if (fullScreen) onClose() }
  const subtitle = !status ? 'Connecting…' : !configured ? 'Not configured'
    : houseOnline ? 'House online' : 'House offline'
  const dot = !status ? 'secondary' : !configured ? 'warning' : houseOnline ? 'success' : 'error'

  return (
    <SoftBox bgColor="white" display="flex" flexDirection="column" role="dialog" aria-label="Home assistant"
      sx={({ palette, functions: { rgba } }) => ({
        width: '100%', height: '100%', overflow: 'hidden',
        borderRadius: fullScreen ? 0 : '20px',
        boxShadow: fullScreen ? 'none' : `0 24px 60px ${rgba(palette.dark.main, 0.22)}, 0 2px 8px ${rgba(palette.dark.main, 0.08)}`,
        border: fullScreen ? 'none' : `1px solid ${rgba(palette.grey[500], 0.2)}`,
      })}>
      <SoftBox display="flex" alignItems="center" gap={1.25} px={2} py={1.5}
        sx={({ palette, functions: { rgba } }) => ({ borderBottom: `1px solid ${rgba(palette.grey[500], 0.2)}`, flexShrink: 0 })}>
        <SoftBox variant="gradient" bgColor="info" color="white" width="2.25rem" height="2.25rem" borderRadius="md" shadow="md"
          display="flex" alignItems="center" justifyContent="center" sx={{ flexShrink: 0 }}>
          <Icon fontSize="small">auto_awesome</Icon>
        </SoftBox>
        <SoftBox flex={1} minWidth={0} lineHeight={1.2}>
          <SoftTypography variant="h6" textTransform="none" noWrap>Home assistant</SoftTypography>
          <SoftBox display="flex" alignItems="center" gap={0.75}>
            <SoftBox component="span" width={7} height={7} borderRadius="50%" bgColor={dot} />
            <SoftTypography variant="caption" color="text" textTransform="none" fontWeight="regular" noWrap>{subtitle}</SoftTypography>
          </SoftBox>
        </SoftBox>
        <Tooltip title="Start a new chat">
          <span>
            <IconButton size="small" aria-label="Start a new chat" disabled={sending || !messages.length} onClick={() => { stick.current = true; store.newChat() }}>
              <Icon sx={{ fontSize: '1.25rem !important' }}>add_comment</Icon>
            </IconButton>
          </span>
        </Tooltip>
        <Settings assistantStore={store} />
        <IconButton size="small" aria-label="Close assistant" onClick={onClose}>
          <Icon sx={{ fontSize: '1.25rem !important' }}>{fullScreen ? 'close' : 'keyboard_arrow_down'}</Icon>
        </IconButton>
      </SoftBox>

      {!configured ? (
        <SoftBox flex={1} display="flex" flexDirection="column" alignItems="center" justifyContent="center" gap={1} p={3} textAlign="center">
          <Icon color="secondary" sx={{ fontSize: '2rem !important' }}>settings_suggest</Icon>
          <SoftTypography variant="button" color="text" textTransform="none" fontWeight="regular" sx={{ lineHeight: 1.5 }}>
            The assistant is not set up on this server yet, so chat is unavailable.
          </SoftTypography>
        </SoftBox>
      ) : (
        <SoftBox ref={listRef} onScroll={onScroll} flex={1} minHeight={0} aria-live="polite" aria-relevant="additions"
          sx={{ overflowY: 'auto', overflowX: 'hidden', overscrollBehavior: 'contain' }}>
          {!messages.length ? (
            <Starters name={user?.username} isPro={isPro} houseOnline={houseOnline} onPick={submit} onNavigate={() => fullScreen && onClose()} />
          ) : (
            <SoftBox display="flex" flexDirection="column" gap={2} p={2}>
              {messages.map((m, i) => (
                <Message key={m.id} message={m} canRetry={m.error && i === messages.length - 1 && !sending} onRetry={store.retry} />
              ))}
              {sending && <Typing />}
              {showFollowUps && (last.suggestions?.length > 0 || last.pages?.length > 0) && (
                <SoftBox display="flex" flexWrap="wrap" gap={0.75} pl={4.25}>
                  {last.suggestions?.map(s => (
                    <SoftButton key={s} size="small" variant="outlined" color="info" onClick={() => submit(s)}
                      sx={{ textTransform: 'none', textAlign: 'start', maxWidth: '100%', whiteSpace: 'normal', lineHeight: 1.3 }}>
                      <span dir="auto">{s}</span>
                    </SoftButton>
                  ))}
                  {last.pages?.filter(p => PAGES[p]).map(p => (
                    <SoftButton key={p} size="small" variant="text" color="dark" onClick={() => go(PAGES[p].path)} sx={{ textTransform: 'none' }}>
                      <Icon sx={{ mr: 0.5 }}>{PAGES[p].icon}</Icon>{PAGES[p].label}
                    </SoftButton>
                  ))}
                </SoftBox>
              )}
            </SoftBox>
          )}
        </SoftBox>
      )}

      <SoftBox px={2} pt={1.25} pb={1} sx={({ palette, functions: { rgba } }) => ({ borderTop: `1px solid ${rgba(palette.grey[500], 0.2)}`, flexShrink: 0 })}>
        <SoftBox display="flex" alignItems="flex-end" gap={1}>
          <SoftBox flex={1} minWidth={0}>
            <SoftInput multiline minRows={1} maxRows={5} placeholder="Message the assistant" value={text} disabled={sending || !configured}
              inputRef={inputRef} onChange={e => setText(e.target.value.slice(0, MAX_INPUT))}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit() } }}
              inputProps={{ dir: 'auto', 'aria-label': 'Message', maxLength: MAX_INPUT }} />
          </SoftBox>
          <IconButton aria-label="Send message" disabled={sending || !configured || !text.trim()} onClick={() => submit()}
            sx={({ palette }) => ({ bgcolor: palette.info.main, color: '#fff', width: 38, height: 38, flexShrink: 0,
              '&:hover': { bgcolor: palette.info.focus }, '&.Mui-disabled': { bgcolor: palette.grey[200], color: palette.grey[500] } })}>
            <Icon fontSize="small">arrow_upward</Icon>
          </IconButton>
        </SoftBox>
        <SoftBox display="flex" justifyContent="space-between" mt={0.75} gap={1}>
          <SoftTypography variant="caption" color="text" textTransform="none" fontWeight="regular" sx={{ fontSize: '0.7rem' }}>
            The assistant asks before changing anything.
          </SoftTypography>
          {text.length > MAX_INPUT - 200 && (
            <SoftTypography variant="caption" color={text.length >= MAX_INPUT ? 'error' : 'text'} textTransform="none" sx={{ fontSize: '0.7rem' }}>
              {text.length}/{MAX_INPUT}
            </SoftTypography>
          )}
        </SoftBox>
      </SoftBox>
    </SoftBox>
  )
})

const AssistantWidget =({ assistantStore: store, authStore }) => {
  const fullScreen = useMediaQuery(theme => theme.breakpoints.down('sm'))
  const launcherRef = useRef(null)
  const inputRef = useRef(null)
  const wasOpen = useRef(false)
  const { open } = store

  useEffect(() => { store.loadStatus() }, [store])

  // focus: composer on open, launcher on close
  useEffect(() => {
    if (open) {
      const t = setTimeout(() => inputRef.current?.focus(), 120)
      wasOpen.current = true
      return () => clearTimeout(t)
    }
    if (wasOpen.current) { wasOpen.current = false; launcherRef.current?.focus() }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e) => { if (e.key === 'Escape' && !document.querySelector('.MuiPopover-root')) store.setOpen(false) }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, store])

  const close = () => store.setOpen(false)
  const hideLauncher = open && fullScreen

  return (
    <>
      {!hideLauncher && (
        <SoftBox component="button" ref={launcherRef} type="button" onClick={() => store.setOpen(!open)}
          aria-label={open ? 'Close home assistant' : 'Open home assistant'} aria-expanded={open}
          variant="gradient" bgColor="info" color="white" shadow="lg"
          sx={({ palette, functions: { rgba } }) => ({
            position: 'fixed', right: 20, bottom: 20, zIndex: 1250, width: 56, height: 56, borderRadius: '50%', border: 0, cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'transform .2s',
            '&:hover': { transform: 'scale(1.06)' },
            '&:focus-visible': { outline: 'none', boxShadow: `0 0 0 3px ${rgba(palette.info.main, 0.45)}` },
            [reduced]: { transition: 'none', '&:hover': { transform: 'none' } },
          })}>
          <Icon sx={{ transition: 'transform .25s', transform: open ? 'rotate(90deg)' : 'none', [reduced]: { transition: 'none' } }}>
            {open ? 'close' : 'auto_awesome'}
          </Icon>
          {store.unread && !open && (
            <SoftBox component="span" bgColor="error" aria-label="New reply" role="img"
              sx={{ position: 'absolute', top: 2, right: 2, width: 12, height: 12, borderRadius: '50%', border: '2px solid #fff' }} />
          )}
        </SoftBox>
      )}
      <Slide direction="up" in={open} mountOnEnter unmountOnExit timeout={{ enter: 220, exit: 160 }}>
        <SoftBox sx={{
          position: 'fixed', zIndex: 1250,
          ...(fullScreen
            ? { inset: 0 }
            : { right: 20, bottom: 88, width: 400, maxWidth: 'calc(100vw - 40px)', height: 'min(620px, calc(100vh - 108px))' }),
          [reduced]: { transition: 'none !important' },
        }}>
          <Panel assistantStore={store} authStore={authStore} onClose={close} fullScreen={fullScreen} inputRef={inputRef} />
        </SoftBox>
      </Slide>
    </>
  )
}

export default inject('assistantStore', 'authStore')(observer(AssistantWidget))
