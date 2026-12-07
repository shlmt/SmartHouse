import { Card, Divider, Grid, Icon } from "@mui/material"
import axios from "axios"
import SoftBadge from "components/SoftBadge"
import SoftBox from "components/SoftBox"
import SoftButton from "components/SoftButton"
import SoftTypography from "components/SoftTypography"
import { inject, observer } from "mobx-react"
import PlanCard, { PaymentCard, UpgradeButton } from "my-components/PlanCard"
import { useEffect, useState } from "react"
import { useNavigate } from "react-router"

// Town/country for the house coordinates ("lat lon"), cached for the session.
const useLocation = (coordinates) => {
  const [location, setLocation] = useState(() => sessionStorage.getItem('location') || null)

  useEffect(() => {
    if (location || !coordinates) return
    const [lat, lon] = coordinates.split(' ')
    if (!lat || !lon) return
    axios.get(`https://api.opencagedata.com/geocode/v1/json?q=${lat}%2C${lon}&key=${process.env.REACT_APP_GEO_API_KEY}&language=en&no_annotations=1`)
      .then(res => {
        const c = res?.data?.results?.[0]?.components
        if (!c) return
        const loc = [c.town ?? c.city ?? c.village, c.country].filter(Boolean).join(', ')
        sessionStorage.setItem('location', loc)
        setLocation(loc)
      })
  }, [coordinates, location])

  return location
}

const InfoRow = ({ icon, label, value }) => (
  <SoftBox display="flex" alignItems="center" gap={1.5} py={1}>
    <SoftBox bgColor="grey-100" color="text" width="2.25rem" height="2.25rem" borderRadius="md" flexShrink={0}
      display="flex" justifyContent="center" alignItems="center">
      <Icon fontSize="small">{icon}</Icon>
    </SoftBox>
    <SoftBox lineHeight={1.2} minWidth={0}>
      <SoftTypography variant="caption" color="text" display="block">{label}</SoftTypography>
      <SoftTypography variant="button" fontWeight="medium" display="block" noWrap>{value || '—'}</SoftTypography>
    </SoftBox>
  </SoftBox>
)

const Stat = ({ value, label }) => (
  <SoftBox textAlign="center" flex={1}>
    <SoftTypography variant="h4" fontWeight="bold">{value}</SoftTypography>
    <SoftTypography variant="caption" color="text">{label}</SoftTypography>
  </SoftBox>
)

const initials = name => (name ?? '?').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase()

const Profile = ({ authStore, devicesStore, scheduledTasksStore }) => {
  const navigate = useNavigate()
  const user = authStore.user
  const isPro = !!(user?.creditCard && user?.role?.toLowerCase() === 'pro')
  const location = useLocation(user?.coordinates)

  useEffect(() => {
    if (isPro && !scheduledTasksStore.loaded) scheduledTasksStore.fetchTasks()
  }, [isPro, scheduledTasksStore])

  const memberSince = user?.createdAt && new Date(user.createdAt).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
  const connected = devicesStore.houseConnected

  return (
    <SoftBox py={3}>
      {/* header */}
      <SoftBox position="relative" mb={3}>
        <SoftBox variant="gradient" bgColor={isPro ? "primary" : "info"} borderRadius="xl" minHeight="10rem" />
        <Card sx={{ mx: { xs: 1.5, md: 3 }, mt: -8, py: 2, px: 2,
          backdropFilter: 'saturate(200%) blur(30px)', backgroundColor: ({ functions, palette }) => functions.rgba(palette.white.main, 0.8) }}>
          <Grid container spacing={2} alignItems="center">
            <Grid item>
              <SoftBox variant="gradient" bgColor="dark" color="white" width="4.5rem" height="4.5rem" borderRadius="lg"
                display="flex" justifyContent="center" alignItems="center" shadow="md">
                <SoftTypography variant="h4" color="white" fontWeight="bold">{initials(user?.username)}</SoftTypography>
              </SoftBox>
            </Grid>
            <Grid item xs>
              <SoftBox display="flex" alignItems="center" gap={1} flexWrap="wrap">
                <SoftTypography variant="h5" fontWeight="bold" textTransform="capitalize">{user?.username}</SoftTypography>
                <SoftBadge variant="gradient" color={isPro ? "primary" : "secondary"} size="xs" container
                  badgeContent={isPro ? 'pro' : 'free'} />
              </SoftBox>
              <SoftTypography variant="button" color="text" fontWeight="regular">
                {user?.email}{memberSince && ` · member since ${memberSince}`}
              </SoftTypography>
            </Grid>
            <Grid item xs={12} md="auto">
              <SoftButton variant="outlined" color="dark" size="small" onClick={() => navigate('/logout')}>
                <Icon sx={{ mr: 0.5 }}>logout</Icon>sign out
              </SoftButton>
            </Grid>
          </Grid>
        </Card>
      </SoftBox>

      <Grid container spacing={3}>
        {/* account */}
        <Grid item xs={12} md={6} xl={4}>
          <Card sx={{ height: '100%' }}>
            <SoftBox p={3}>
              <SoftTypography variant="h6" fontWeight="medium" mb={1}>Account</SoftTypography>
              <InfoRow icon="person" label="Name" value={user?.username} />
              <InfoRow icon="mail" label="Email" value={user?.email} />
              <InfoRow icon="place" label="Home location" value={location ?? user?.coordinates} />
              <InfoRow icon="verified_user" label="Plan" value={isPro ? 'Pro' : 'Free'} />
            </SoftBox>
          </Card>
        </Grid>

        {/* plan + payment */}
        <Grid item xs={12} md={6} xl={4}>
          {isPro
            ? <PlanCard plan="pro" current dark action={
                <>
                  <PaymentCard card={user.creditCard} />
                  <SoftButton variant="text" color="white" size="small" fullWidth sx={{ mt: 1 }} onClick={() => navigate('/billing')}>
                    billing details <Icon sx={{ ml: 0.5 }}>arrow_forward</Icon>
                  </SoftButton>
                </>} />
            : <PlanCard plan="free" current action={<UpgradeButton onClick={() => navigate('/profile/upgrade')} />} />}
        </Grid>

        {/* home */}
        <Grid item xs={12} xl={4}>
          <Card sx={{ height: '100%' }}>
            <SoftBox p={3} display="flex" flexDirection="column" height="100%">
              <SoftBox display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                <SoftTypography variant="h6" fontWeight="medium">My home</SoftTypography>
                <SoftBox display="flex" alignItems="center" gap={0.75}>
                  <SoftBox width={8} height={8} borderRadius="50%" bgColor={connected ? "success" : "error"} />
                  <SoftTypography variant="caption" fontWeight="medium" color="text">
                    {connected ? 'House connected' : 'House offline'}
                  </SoftTypography>
                </SoftBox>
              </SoftBox>
              <SoftBox display="flex" flexWrap="wrap" rowGap={2}>
                <Stat value={devicesStore.controllables.length} label="devices" />
                <Stat value={devicesStore.rooms.length} label="rooms" />
                <Stat value={devicesStore.cameras.length} label="cameras" />
              </SoftBox>
              <Divider />
              <SoftBox display="flex" flexWrap="wrap" rowGap={2}>
                <Stat value={devicesStore.sensors.length} label="sensors" />
                <Stat value={devicesStore.meters.length} label="meters" />
                <Stat value={isPro ? scheduledTasksStore.tasks.length : '—'} label="scheduled" />
              </SoftBox>
              <SoftBox mt="auto" pt={2}>
                <SoftButton variant="gradient" color="info" fullWidth onClick={() => navigate('/dashboard')}>
                  <Icon sx={{ mr: 0.5 }}>dashboard</Icon>open dashboard
                </SoftButton>
              </SoftBox>
            </SoftBox>
          </Card>
        </Grid>
      </Grid>
    </SoftBox>
  )
}

export default inject('authStore', 'devicesStore', 'scheduledTasksStore')(observer(Profile))
