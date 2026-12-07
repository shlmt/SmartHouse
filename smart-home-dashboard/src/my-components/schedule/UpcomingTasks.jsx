import { Icon, Skeleton } from "@mui/material"
import SoftBox from "components/SoftBox"
import SoftTypography from "components/SoftTypography"
import TimelineItem from "examples/Timeline/TimelineItem"
import TimelineList from "examples/Timeline/TimelineList"
import { deviceIcon } from "my-components/deviceMeta"
import { recurrenceLabel, relativeDay, taskSummary, targetType, toTimeInput, upcoming } from "./scheduleUtils"

// Timeline of the next scheduled runs. onSelect(task) makes items clickable.
const UpcomingTasks = ({ tasks, actuators, loading, limit = 5, onSelect, title = "Coming up", emptyAction }) => {
  const items = upcoming(tasks).slice(0, limit)

  return (
    <TimelineList title={title}>
      {loading && !tasks.length
        ? [0, 1, 2].map(i => <Skeleton key={i} height={48} sx={{ mb: 1 }} />)
        : items.length === 0
          ? <SoftBox textAlign="center" py={3} color="secondary">
              <Icon sx={{ fontSize: '2.5rem !important' }}>event_available</Icon>
              <SoftTypography variant="button" color="text" display="block">Nothing scheduled</SoftTypography>
              {emptyAction}
            </SoftBox>
          : items.map(({ task, at }, i) => (
              <SoftBox key={task.id} onClick={onSelect && (() => onSelect(task))}
                sx={onSelect && { cursor: 'pointer', borderRadius: 2, '&:hover': { opacity: 0.75 } }}>
                <TimelineItem
                  color={task.isOn ? "success" : "error"}
                  icon={deviceIcon(targetType(task, actuators))}
                  title={task.name || taskSummary(task, actuators)}
                  dateTime={`${relativeDay(at)} · ${toTimeInput(at)}` +
                    (task.name && task.name !== taskSummary(task, actuators) ? ` — ${taskSummary(task, actuators)}` : '')}
                  badges={[recurrenceLabel(task)]}
                  lastItem={i === items.length - 1}
                />
              </SoftBox>
            ))}
    </TimelineList>
  )
}

export default UpcomingTasks
