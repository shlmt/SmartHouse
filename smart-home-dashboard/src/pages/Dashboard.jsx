import { Card, Grid, Icon, LinearProgress } from "@mui/material"
import SoftBox from "components/SoftBox"
import SoftButton from "components/SoftButton"
import SoftTypography from "components/SoftTypography"
import { inject, observer } from "mobx-react"
import CameraCard from "my-components/CameraCard"
import Clock from "my-components/Clock"
import DeviceControllerCard from "my-components/DeviceControllerCard"
import GlassBackdrop from "my-components/GlassBackdrop"
import GroupControls from "my-components/GroupControls"
import Meter from "my-components/Meter"
import MusicPlayerCard from "my-components/MusicPlayerCard"
import Segmented from "my-components/Segmented"
import UpcomingTasks from "my-components/schedule/UpcomingTasks"
import Weather from "my-components/Weather"
import { useEffect, useState } from "react"
import { useNavigate } from "react-router"

const WaitingForHouse = () => (
  <Card>
    <SoftBox p={4} textAlign="center">
      <SoftBox variant="gradient" bgColor="secondary" color="white" width="4rem" height="4rem" borderRadius="lg"
        display="inline-flex" justifyContent="center" alignItems="center" shadow="md" mb={2}>
        <Icon fontSize="large">home</Icon>
      </SoftBox>
      <SoftTypography variant="h5">Waiting for your house…</SoftTypography>
      <SoftTypography variant="button" color="text" fontWeight="regular" display="block" mb={2}>
        Open the house client and sign in with this account — your devices will appear here.
      </SoftTypography>
      <SoftBox maxWidth="12rem" mx="auto"><LinearProgress color="info" /></SoftBox>
    </SoftBox>
  </Card>
)

const Dashboard = ({ devicesStore, authStore, scheduledTasksStore }) => {
  const [room, setRoom] = useState(null)
  const navigate = useNavigate()
  const user = authStore.user
  const isPro = !!(user?.creditCard && user?.role?.toLowerCase() === 'pro')

  useEffect(() => {
    if (isPro && !scheduledTasksStore.loaded) scheduledTasksStore.fetchTasks()
  }, [isPro, scheduledTasksStore])

  const devices = devicesStore.controllables
  const sensors = devicesStore.sensors
  const cameras = devicesStore.cameras
  const groups = devicesStore.actuatorTypes
  const rooms = devicesStore.rooms
  const hasCameras = cameras.length > 0
  const hasDevices = devicesStore.actuators.length > 0
  const onCount = devices.filter(d => d.isOn).length

  // one room at a time by default (all rooms at once is too busy); "all" is still available
  const currentRoom = room === 'all' || rooms.includes(room) ? room : rooms[0]
  const inRoom = d => currentRoom === 'all' || d.room === currentRoom
  const shown = [...devices.filter(inRoom), ...sensors.filter(inRoom)]
  const shownOn = shown.filter(d => d.isOn && devices.includes(d)).length

  const music = devicesStore.musicPlayers[0]
  const meters = [
    <Meter key="devices" meter={{ name: 'devices', value: hasDevices ? `${onCount}/${devices.length}` : '—' }}
      icon="power" caption={hasDevices ? 'on' : 'offline'} />,
    ...devicesStore.meters.map(m => <Meter key={m.id} meter={m} />),
  ]

  const quickActions = groups.some(g => g.devices.length > 1) &&
    <GroupControls groups={groups} notifyChangeAll={devicesStore.causeActuatorUpdateAll} />
  // A room with one row of devices (<= 4 cards on desktop) is shorter than "Coming up",
  // so quick actions fill the gap under the devices; otherwise they go under "Coming up".
  const actionsUnderDevices = !isPro || shown.length <= 4

  return (
    <SoftBox py={3}>
      <Grid container spacing={3}>
        {/* top: glass widgets over a soft color wash | camera on the right */}
        <Grid item xs={12}>
          <GlassBackdrop>
            <Grid container spacing={3}>
              <Grid item xs={12} lg={hasCameras ? 7 : 12}>
                <Grid container spacing={2}>
                  <Grid item xs={12} sm={5}><Clock /></Grid>
                  <Grid item xs={12} sm={7}>
                    {user?.coordinates ? <Weather coordinates={user.coordinates} /> : null}
                  </Grid>
                  {/* meters 2x2 under the clock, music player under the weather */}
                  <Grid item xs={12} sm={music ? 6 : 12}>
                    <Grid container spacing={2}>
                      {meters.map(m => <Grid item xs={6} sm={music ? 6 : 3} key={m.key}>{m}</Grid>)}
                    </Grid>
                  </Grid>
                  {music &&
                    <Grid item xs={12} sm={6}>
                      <MusicPlayerCard device={music} notifyChange={devicesStore.causeDeviceUpdate} />
                    </Grid>}
                </Grid>
              </Grid>
              {hasCameras &&
                <Grid item xs={12} lg={5}>
                  <CameraCard cameras={cameras} notifyChange={devicesStore.causeDeviceUpdate} />
                </Grid>}
            </Grid>
          </GlassBackdrop>
        </Grid>

        {!hasDevices && <Grid item xs={12}><WaitingForHouse /></Grid>}

        {/* bottom-left: devices of one room (+ quick actions when the room is short) */}
        {rooms.length > 0 &&
          <Grid item xs={12} lg={isPro ? 8 : 12}>
            <SoftBox display="flex" justifyContent="space-between" alignItems={{ xs: 'flex-start', md: 'center' }}
              flexDirection={{ xs: 'column', md: 'row' }} gap={1.5} mb={2}>
              <SoftBox lineHeight={1}>
                <SoftTypography variant="h5" fontWeight="bold" textTransform="capitalize">
                  {currentRoom === 'all' ? 'All rooms' : currentRoom}
                </SoftTypography>
                <SoftTypography variant="caption" color="text">{shownOn} on</SoftTypography>
              </SoftBox>
              <SoftBox maxWidth="100%">
                <Segmented wrap fullWidth={false} value={currentRoom} onChange={setRoom}
                  options={[...rooms.map(r => ({ value: r, label: r })), { value: 'all', label: 'All', icon: 'apps' }]} />
              </SoftBox>
            </SoftBox>
            <Grid container spacing={2}>
              {shown.map(d =>
                <Grid item xs={6} sm={4} md={3} xl={isPro ? 3 : 2} key={d.id}>
                  <DeviceControllerCard device={d} notifyChange={devicesStore.causeDeviceUpdate} />
                </Grid>)}
            </Grid>
            {quickActions && actionsUnderDevices && <SoftBox mt={3}>{quickActions}</SoftBox>}
          </Grid>}

        {/* bottom-right: upcoming tasks (+ quick actions when the devices column is tall) */}
        {isPro &&
          <Grid item xs={12} lg={rooms.length > 0 ? 4 : 12}>
            <SoftBox display="flex" flexDirection="column" gap={3}>
              <UpcomingTasks
                title="Coming up"
                tasks={scheduledTasksStore.tasks}
                actuators={devices}
                loading={scheduledTasksStore.loading}
                limit={3}
                onSelect={() => navigate('/schedule')}
                emptyAction={<SoftButton size="small" variant="text" color="info" onClick={() => navigate('/schedule')}>schedule a task</SoftButton>}
              />
              {quickActions && !actionsUnderDevices && quickActions}
            </SoftBox>
          </Grid>}
      </Grid>
    </SoftBox>
  )
}

export default inject('devicesStore', 'authStore', 'scheduledTasksStore')(observer(Dashboard))
