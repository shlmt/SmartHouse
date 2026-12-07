import { Card, Icon, IconButton, Switch, Tooltip } from "@mui/material"
import SoftBox from "components/SoftBox"
import SoftTypography from "components/SoftTypography"
import { observer } from "mobx-react"
import { useEffect } from "react"
import music from "stores/music"

const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

const RoundButton = ({ icon, label, onClick, disabled, big }) => (
  <Tooltip title={label} placement="top" describeChild>
    <span>
      <IconButton onClick={onClick} disabled={disabled} aria-label={label}
        sx={({ functions: { rgba }, palette }) => ({
          color: palette.white.main,
          width: big ? '2.75rem' : '2.25rem', height: big ? '2.75rem' : '2.25rem',
          border: `1px solid ${rgba(palette.white.main, 0.6)}`,
          backgroundColor: rgba(palette.white.main, big ? 0.15 : 0),
          backdropFilter: 'blur(6px)',
          '&:hover': { backgroundColor: rgba(palette.white.main, 0.25) },
          '&.Mui-disabled': { color: rgba(palette.white.main, 0.4), borderColor: rgba(palette.white.main, 0.25) },
        })}>
        <Icon>{icon}</Icon>
      </IconButton>
    </span>
  </Tooltip>
)

// Music device widget ("now playing"). Power is the real device (stereo isOn);
// the track list and transport are display-only for now — see stores/music.js.
const MusicPlayerCard = ({ device, notifyChange }) => {
  const on = !!device?.isOn
  const track = music.current
  const active = on && !!track
  const pct = track ? (music.position / track.duration) * 100 : 0

  // turned off elsewhere (house, schedule) -> stop playing
  useEffect(() => { if (!on) music.pause() }, [on])

  const setPower = (isOn) => {
    if (!isOn) music.pause()
    notifyChange?.({ ...device, isOn }, 'actuator', 'update')
  }

  return (
    <Card sx={{ overflow: 'hidden', height: '100%' }}>
      <SoftBox px={2.5} py={2} color="white" position="relative" height="100%" display="flex" flexDirection="column" justifyContent="space-between"
        sx={({ palette: { gradients } }) => ({
          // abstract "album art" backdrop
          background: `radial-gradient(circle at 15% 20%, ${gradients.primary.state}cc 0%, transparent 45%),
                       radial-gradient(circle at 85% 30%, ${gradients.info.main}aa 0%, transparent 50%),
                       radial-gradient(circle at 60% 100%, ${gradients.warning.main}88 0%, transparent 45%),
                       linear-gradient(135deg, ${gradients.dark.main}, ${gradients.dark.state})`,
          filter: active ? 'none' : 'grayscale(0.6)',
          transition: 'filter 300ms ease',
        })}>
        <SoftBox display="flex" justifyContent="space-between" alignItems="center">
          <SoftBox display="flex" alignItems="center" gap={0.75}>
            <Icon fontSize="small">{music.playing && on ? 'graphic_eq' : 'speaker'}</Icon>
            <SoftTypography variant="caption" color="white" fontWeight="bold" textTransform="uppercase" sx={{ letterSpacing: '0.08em' }}>
              {device.name} · {device.room}
            </SoftTypography>
          </SoftBox>
          <Switch checked={on} onChange={e => setPower(e.target.checked)} inputProps={{ 'aria-label': 'music power' }} />
        </SoftBox>

        <SoftBox mt={0.5}>
          <SoftTypography variant="h6" color="white" fontWeight="bold" noWrap sx={{ '&::first-letter': { textTransform: 'uppercase' } }}>
            {on ? track?.title ?? 'No music' : `${device.name} is off`}
          </SoftTypography>
          <SoftTypography variant="button" color="white" fontWeight="regular" opacity={0.8} noWrap display="block" textTransform="none">
            {on ? track?.artist : 'Turn it on to play music'}
          </SoftTypography>
        </SoftBox>

        {/* progress */}
        <SoftBox mt={1.5} opacity={active ? 1 : 0.4}>
          <SoftBox height="4px" borderRadius="sm" sx={{ backgroundColor: 'rgba(255,255,255,.25)' }}>
            <SoftBox height="100%" borderRadius="sm" bgColor="white" width={`${pct}%`} sx={{ transition: 'width 1s linear' }} />
          </SoftBox>
          <SoftBox display="flex" justifyContent="space-between" mt={0.5}>
            <SoftTypography variant="caption" color="white" opacity={0.8}>{fmt(music.position)}</SoftTypography>
            <SoftTypography variant="caption" color="white" opacity={0.8}>{track ? fmt(track.duration) : '0:00'}</SoftTypography>
          </SoftBox>
        </SoftBox>

        {/* transport */}
        <SoftBox display="flex" alignItems="center" justifyContent="space-between" mt={1}>
          <SoftBox display="flex" alignItems="center" gap={1.5}>
            <RoundButton icon="skip_previous" label="Previous" onClick={() => music.prev()} disabled={!active} />
            <RoundButton big icon={music.playing ? 'pause' : 'play_arrow'} label={music.playing ? 'Pause' : 'Play'}
              onClick={() => music.toggle()} disabled={!active} />
            <RoundButton icon="skip_next" label="Next" onClick={() => music.next()} disabled={!active} />
          </SoftBox>
          {device.status?.volume != null &&
            <SoftBox display="flex" alignItems="center" gap={0.5} opacity={0.85}>
              <Icon fontSize="small">volume_up</Icon>
              <SoftTypography variant="caption" color="white" fontWeight="bold">{device.status.volume}</SoftTypography>
            </SoftBox>}
        </SoftBox>
      </SoftBox>
    </Card>
  )
}

export default observer(MusicPlayerCard)
