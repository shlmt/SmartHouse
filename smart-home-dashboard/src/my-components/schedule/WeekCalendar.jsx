import { Card, Icon, IconButton, Tooltip } from "@mui/material"
import SoftBox from "components/SoftBox"
import SoftButton from "components/SoftButton"
import SoftTypography from "components/SoftTypography"
import { deviceIcon } from "my-components/deviceMeta"
import { useState } from "react"
import { addDays, occursOn, sameDay, startOfWeek, targetLabel, targetType, taskTime } from "./scheduleUtils"

const TaskChip = ({ task, actuators, onClick, past }) => (
  <SoftBox
    component="button"
    type="button"
    onClick={() => onClick(task)}
    display="flex" alignItems="center" gap={0.75} width="100%" p={0.75} pl={1} mb={0.75}
    borderRadius="md" bgColor="white" shadow="xs" textAlign="left"
    sx={({ palette }) => ({
      border: 0,
      borderLeft: `3px solid ${task.isOn ? palette.success.main : palette.error.main}`,
      cursor: 'pointer',
      opacity: past ? 0.5 : 1,
      transition: 'transform 120ms ease, box-shadow 120ms ease',
      '&:hover': { transform: 'translateY(-1px)' },
    })}
  >
    <Icon fontSize="small" sx={{ color: ({ palette }) => palette.text.main, flexShrink: 0 }}>
      {deviceIcon(targetType(task, actuators))}
    </Icon>
    <SoftBox minWidth={0} lineHeight={1.1}>
      <SoftTypography variant="caption" fontWeight="bold" display="block">{taskTime(task)}</SoftTypography>
      <SoftTypography variant="caption" color="text" display="block" noWrap title={task.name}>
        {task.name || targetLabel(task, actuators)}
      </SoftTypography>
    </SoftBox>
  </SoftBox>
)

// Week view (Sun–Sat). Recurring tasks are expanded onto every day they run.
const WeekCalendar = ({ tasks, actuators, onSelect, onAdd }) => {
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()))
  const today = new Date()
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const days = [...Array(7)].map((_, i) => addDays(weekStart, i))
  const isCurrentWeek = sameDay(weekStart, startOfWeek(today))

  const range = `${days[0].toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} – ${days[6].toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`

  return (
    <Card sx={{ height: '100%' }}>
      <SoftBox display="flex" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1} pt={2} px={2}>
        <SoftBox lineHeight={1}>
          <SoftTypography variant="h6" fontWeight="medium">Week</SoftTypography>
          <SoftTypography variant="caption" color="text">{range}</SoftTypography>
        </SoftBox>
        <SoftBox display="flex" alignItems="center" gap={0.5}>
          <IconButton size="small" onClick={() => setWeekStart(addDays(weekStart, -7))} aria-label="previous week">
            <Icon>chevron_left</Icon>
          </IconButton>
          <SoftButton size="small" variant="outlined" color="secondary" disabled={isCurrentWeek}
            onClick={() => setWeekStart(startOfWeek(new Date()))}>today</SoftButton>
          <IconButton size="small" onClick={() => setWeekStart(addDays(weekStart, 7))} aria-label="next week">
            <Icon>chevron_right</Icon>
          </IconButton>
        </SoftBox>
      </SoftBox>

      <SoftBox p={2} display="grid" gap={1} sx={{ gridTemplateColumns: { xs: '1fr', md: 'repeat(7, minmax(0, 1fr))' } }}>
        {days.map(day => {
          const isToday = sameDay(day, today)
          const past = day < todayStart
          const dayTasks = tasks.filter(t => occursOn(t, day)).sort((a, b) => taskTime(a).localeCompare(taskTime(b)))
          return (
            <SoftBox key={day.toISOString()} borderRadius="lg" p={1} minHeight={{ md: '14rem' }}
              display="flex" flexDirection={{ xs: 'row', md: 'column' }} gap={{ xs: 1.5, md: 0 }}
              sx={({ palette }) => ({ backgroundColor: isToday ? palette.grey[200] : palette.grey[100] })}>
              {/* day header */}
              <SoftBox display="flex" flexDirection={{ xs: 'column', md: 'row' }} alignItems="center"
                justifyContent="space-between" mb={{ md: 1 }} minWidth={{ xs: '3rem', md: 0 }}>
                <SoftTypography variant="caption" fontWeight="bold" color={past ? "secondary" : "text"} textTransform="uppercase">
                  {day.toLocaleDateString('en-US', { weekday: 'short' })}
                </SoftTypography>
                <SoftBox variant={isToday ? "gradient" : "contained"} bgColor={isToday ? "info" : "transparent"}
                  width="1.75rem" height="1.75rem" borderRadius="50%" display="flex" justifyContent="center" alignItems="center">
                  <SoftTypography variant="button" fontWeight="bold" color={isToday ? "white" : past ? "secondary" : "dark"}>
                    {day.getDate()}
                  </SoftTypography>
                </SoftBox>
              </SoftBox>
              {/* tasks */}
              <SoftBox flexGrow={1} minWidth={0} display="flex" flexDirection="column">
                {dayTasks.map(t => <TaskChip key={t.id} task={t} actuators={actuators} onClick={onSelect} past={past} />)}
                {!past &&
                  <Tooltip title="Schedule on this day" placement="top">
                    <SoftBox component="button" type="button" onClick={() => onAdd(day)} mt="auto"
                      width="100%" py={0.5} borderRadius="md" color="secondary" aria-label="add task on this day"
                      sx={({ palette }) => ({
                        border: `1px dashed ${palette.grey[400]}`, background: 'transparent', cursor: 'pointer',
                        opacity: dayTasks.length ? 0.5 : 1, '&:hover': { opacity: 1 },
                      })}>
                      <Icon fontSize="small">add</Icon>
                    </SoftBox>
                  </Tooltip>}
              </SoftBox>
            </SoftBox>
          )
        })}
      </SoftBox>
    </Card>
  )
}

export default WeekCalendar
