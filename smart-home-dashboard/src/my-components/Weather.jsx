import { Card, Skeleton } from "@mui/material"
import axios from "axios"
import SoftBox from "components/SoftBox"
import SoftTypography from "components/SoftTypography"
import { useEffect, useState } from "react"
import { glass } from "./glass"

const HOUR = 3600000
const timeOf = ms => new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' }).format(new Date(ms))

// Current weather for "lat lon" coordinates (OpenWeather), cached for an hour in the session.
const useWeather = (coordinates) => {
  const [state, setState] = useState(() => {
    const updated = Number(sessionStorage.getItem('UpdateWeather'))
    const cached = sessionStorage.getItem('weather')
    return cached && updated && Date.now() - updated < HOUR ? { data: JSON.parse(cached), updated } : null
  })

  useEffect(() => {
    if (state) return
    const [lat, lon] = (coordinates ?? '').split(' ')
    if (!lat || !lon) return
    axios.get(`https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&units=metric&appid=${process.env.REACT_APP_WEATHER_API_KEY}`)
      .then(res => {
        if (res?.status !== 200) return
        const now = Date.now()
        sessionStorage.setItem('UpdateWeather', now)
        sessionStorage.setItem('weather', JSON.stringify(res.data))
        setState({ data: res.data, updated: now })
      })
  }, [coordinates, state])

  return state
}

// Big temperature + large weather illustration (glass widget).
const Weather = ({ coordinates }) => {
  const weather = useWeather(coordinates)
  const w = weather?.data
  const cond = w?.weather?.[0]

  return (
    <Card sx={theme => ({ ...glass(theme), height: '100%', overflow: 'visible' })}>
      <SoftBox px={2.5} py={2} height="100%" display="flex" justifyContent="space-between" alignItems="center" gap={1.5} position="relative">
        {w ? <>
          <SoftBox lineHeight={1} zIndex={1} minWidth={0}>
            <SoftBox display="flex" alignItems="flex-start">
              <SoftTypography fontWeight="light" color="dark" lineHeight={1}
                sx={{ fontSize: '2.75rem', letterSpacing: '-0.03em' }}>
                {Math.round(w.main.temp)}
              </SoftTypography>
              <SoftTypography variant="h6" fontWeight="light" color="dark" mt={0.25}>°C</SoftTypography>
            </SoftBox>
            <SoftTypography variant="caption" fontWeight="bold" color="text" display="block" mt={0.75} noWrap
              sx={{ '&::first-letter': { textTransform: 'uppercase' } }}>
              {cond?.description}
            </SoftTypography>
            <SoftTypography variant="caption" color="secondary" display="block" noWrap
              title={`Humidity ${w.main.humidity}% · updated ${timeOf(weather.updated)}`}>
              {w.name} · feels {Math.round(w.main.feels_like)}°
            </SoftTypography>
          </SoftBox>
          {cond?.icon &&
            <SoftBox component="img" src={`https://openweathermap.org/img/wn/${cond.icon}@4x.png`} alt={cond.description}
              width="5rem" flexShrink={0} my={-1.5}
              sx={{ filter: 'drop-shadow(0 12px 18px rgba(0,0,0,.18))' }} />}
        </> : <SoftBox width="100%">
          <Skeleton variant="text" width="40%" height={50} />
          <Skeleton variant="text" width="70%" />
        </SoftBox>}
      </SoftBox>
    </Card>
  )
}

export default Weather
