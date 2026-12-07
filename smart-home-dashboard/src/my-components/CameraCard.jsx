import { Card, CircularProgress, Divider, Icon, IconButton, Menu, MenuItem, Tab, Tabs } from "@mui/material"
import SoftBox from "components/SoftBox"
import SoftButton from "components/SoftButton"
import SoftTypography from "components/SoftTypography"
import { observer } from "mobx-react"
import { useEffect, useRef, useState } from "react"
import cameraStore from "stores/camera"

// live date/time stamp shown over the video (like a CCTV overlay)
// const TimeStamp = () => {
//     const [now, setNow] = useState(new Date())
//     useEffect(() => {
//         const t = setInterval(() => setNow(new Date()), 1000)
//         return () => clearInterval(t)
//     }, [])
//     return (
//         <SoftTypography variant="button" fontWeight="medium" color="white"
//             sx={{ textShadow: '0 1px 4px rgba(0,0,0,.6)', userSelect: 'none' }}>
//             {formatNow(now)}
//         </SoftTypography>
//     )
// }

const RecordingBadge = () => (
    <SoftBox display="flex" alignItems="center" gap={0.75} px={1.5} py={0.75} borderRadius="md"
        sx={{ backgroundColor: 'rgba(255,255,255,.85)', backdropFilter: 'blur(4px)', userSelect: 'none' }}>
        <SoftBox width={9} height={9} borderRadius="50%" bgColor="error" sx={{
            animation: 'cameraPulse 1.6s ease-in-out infinite',
            '@keyframes cameraPulse': { '0%,100%': { opacity: 1 }, '50%': { opacity: 0.35 } }
        }} />
        <SoftTypography variant="caption" fontWeight="bold" color="text" textTransform="uppercase" lineHeight={1}>
            Recording
        </SoftTypography>
    </SoftBox>
)

// Live camera widget. cameras = actuators with name 'camera' ({id, room, isOn}).
const CameraCard = ({ cameras, notifyChange }) => {
    const [selectedId, setSelectedId] = useState(cameras[0]?.id)
    const [paused, setPaused] = useState(false)
    const [menuAnchor, setMenuAnchor] = useState(null)
    const videoRef = useRef(null)

    const camera = cameras.find(c => c.id === selectedId) ?? cameras[0]
    const cameraId = camera?.id
    const isOn = !!camera?.isOn
    const status = cameraStore.statuses[cameraId]
    const stream = cameraStore.streams[cameraId]
    const watching = isOn && !paused

    // watch only the selected camera, only while it's on and not paused
    useEffect(() => {
        if (!cameraId || !watching) return
        cameraStore.start(cameraId)
        return () => cameraStore.stop(cameraId)
    }, [cameraId, watching])

    useEffect(() => {
        if (videoRef.current) videoRef.current.srcObject = stream ?? null
    }, [stream])

    const selectCamera = (id) => {
        setSelectedId(id)
        setPaused(false)
    }

    const retry = () => {
        cameraStore.stop(cameraId)
        cameraStore.start(cameraId)
    }

    const setCameraOn = (on) => {
        setPaused(false)
        notifyChange?.({ ...camera, isOn: on }, 'actuator', 'update')
    }

    const menuAction = (fn) => () => {
        setMenuAnchor(null)
        fn()
    }

    if (!camera) return null

    const overlay = !isOn
        ? { icon: 'videocam_off', text: 'Camera is off', action: { label: 'turn on', onClick: () => setCameraOn(true) } }
        : paused
            ? { icon: 'pause_circle', text: 'Paused', action: { label: 'resume', onClick: () => setPaused(false) } }
            : status === 'error'
                ? { icon: 'error_outline', text: cameraStore.errors[cameraId], action: { label: 'retry', onClick: retry } }
                : status !== 'live' && { loading: true, text: 'Connecting to camera...' }

    return (
        <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
            {/* header: title | room tabs | menu */}
            <SoftBox display="flex" alignItems="center" flexWrap={{ xs: 'wrap', sm: 'nowrap' }} gap={2} pt={2} px={2}>
                <SoftTypography variant="h6" fontWeight="medium" sx={{ flexGrow: { xs: 1, sm: 0 }, whiteSpace: 'nowrap' }}>
                    Cameras
                </SoftTypography>
                <SoftBox ml="auto" order={{ xs: 3, sm: 0 }} width={{ xs: '100%', sm: 'auto' }} minWidth={{ sm: '55%' }}>
                    <Tabs value={cameraId} onChange={(e, id) => selectCamera(id)} variant="fullWidth">
                        {cameras.map(c => <Tab key={c.id} value={c.id} label={c.room} sx={{ textTransform: 'capitalize' }} />)}
                    </Tabs>
                </SoftBox>
                <IconButton size="small" onClick={e => setMenuAnchor(e.currentTarget)} aria-label="camera actions">
                    <Icon sx={{ color: ({ palette }) => palette.text.main }}>more_vert</Icon>
                </IconButton>
                <Menu
                    anchorEl={menuAnchor}
                    open={!!menuAnchor}
                    onClose={() => setMenuAnchor(null)}
                    anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                    transformOrigin={{ vertical: 'top', horizontal: 'right' }}
                >
                    {isOn && <MenuItem onClick={menuAction(() => setPaused(p => !p))}>{paused ? 'Resume' : 'Pause'}</MenuItem>}
                    <MenuItem onClick={menuAction(() => setCameraOn(!isOn))}>{isOn ? 'Stop' : 'Turn on'}</MenuItem>
                    {status === 'error' && <Divider />}
                    {status === 'error' && <MenuItem onClick={menuAction(retry)}>Reconnect</MenuItem>}
                </Menu>
            </SoftBox>

            {/* video */}
            {/* fills the card's height when the grid stretches it; 16:9 otherwise */}
            <SoftBox p={2} flexGrow={1} display="flex" flexDirection="column">
                <SoftBox
                    position="relative"
                    bgColor="dark"
                    variant="gradient"
                    borderRadius="lg"
                    overflow="hidden"
                    flexGrow={1}
                    // stretched by the grid on desktop (fills the card, no taller than its row); 16:9 on mobile
                    sx={{ aspectRatio: { xs: '16 / 9', lg: 'auto' }, minHeight: { lg: '10rem' } }}
                >
                    <video
                        ref={videoRef}
                        autoPlay
                        muted
                        playsInline
                        // absolute: the video's intrinsic size must not drive the card's height
                        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block', visibility: status === 'live' && watching ? 'visible' : 'hidden' }}
                    />

                    {status === 'live' && watching && <>
                        {/* <SoftBox position="absolute" top={16} left={16}><TimeStamp /></SoftBox> */}
                        <SoftBox position="absolute" top={16} right={16}><RecordingBadge /></SoftBox>
                    </>}

                    {overlay &&
                        <SoftBox position="absolute" top={0} left={0} width="100%" height="100%"
                            display="flex" flexDirection="column" alignItems="center" justifyContent="center" gap={0.75}
                            color="white" textAlign="center" px={2}>
                            {overlay.loading
                                ? <CircularProgress color="inherit" size={24} />
                                : <Icon sx={{ fontSize: '1.75rem !important', opacity: .6 }}>{overlay.icon}</Icon>}
                            <SoftTypography variant="caption" fontWeight="regular" color="white" opacity={0.75}
                                textTransform="none" sx={{ '&::first-letter': { textTransform: 'uppercase' } }}>
                                {overlay.text}
                            </SoftTypography>
                            {overlay.action &&
                                <SoftButton size="small" variant="text" color="white" onClick={overlay.action.onClick} sx={{ opacity: .85 }}>
                                    {overlay.action.label}
                                </SoftButton>}
                        </SoftBox>}
                </SoftBox>
            </SoftBox>
        </Card>
    )
}

export default observer(CameraCard)
