import { Card } from "@mui/material"
import SoftBox from "components/SoftBox"
import SoftTypography from "components/SoftTypography"
import { useEffect, useState } from "react"
import { glass } from "./glass"

const pad = n => String(n).padStart(2, "0")

// Big, light-weight time + date (glass widget).
const Clock = () => {
  const [time, setTime] = useState(new Date())

  useEffect(() => {
    const interval = setInterval(() => setTime(new Date()), 1000)
    return () => clearInterval(interval)
  }, [])

  return (
    <Card sx={theme => ({ ...glass(theme), height: '100%' })}>
      <SoftBox px={2.5} py={2} height="100%" display="flex" flexDirection="column" justifyContent="center">
        <SoftBox display="flex" alignItems="baseline" lineHeight={1}>
          <SoftTypography fontWeight="light" color="dark" lineHeight={1}
            sx={{ fontSize: '2.75rem', letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums' }}>
            {pad(time.getHours())}
            <SoftTypography component="span" fontWeight="light" color="secondary"
              sx={{ fontSize: 'inherit', animation: 'clockBlink 2s steps(1) infinite',
                '@keyframes clockBlink': { '50%': { opacity: 0.25 } } }}>:</SoftTypography>
            {pad(time.getMinutes())}
          </SoftTypography>
          <SoftTypography variant="button" fontWeight="light" color="secondary" ml={0.75} sx={{ fontVariantNumeric: 'tabular-nums' }}>
            {pad(time.getSeconds())}
          </SoftTypography>
        </SoftBox>
        <SoftTypography variant="caption" color="text" mt={0.75}>
          <b>{time.toLocaleDateString("en-GB", { weekday: "long" })}</b>
          {' · ' + time.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
        </SoftTypography>
      </SoftBox>
    </Card>
  )
}

export default Clock
