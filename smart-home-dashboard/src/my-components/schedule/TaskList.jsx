import { Card, Divider, Icon, IconButton, Skeleton, Tooltip } from "@mui/material"
import SoftBadge from "components/SoftBadge"
import SoftBox from "components/SoftBox"
import SoftButton from "components/SoftButton"
import SoftTypography from "components/SoftTypography"
import { deviceIcon } from "my-components/deviceMeta"
import Segmented from "my-components/Segmented"
import { Fragment, useState } from "react"
import { nextOccurrence, recurrenceLabel, relativeDay, targetType, taskSummary, taskTime, toTimeInput } from "./scheduleUtils"

const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'None', label: 'Once' },
  { value: 'Daily', label: 'Daily' },
  { value: 'Weekly', label: 'Weekly' },
]

const statusText = status => Object.entries(status ?? {}).map(([k, v]) => `${k}: ${v}`).join(' · ')

// Every saved task, sorted by time of day.
const TaskList = ({ tasks, actuators, loading, onEdit, onDelete, onAdd }) => {
  const [filter, setFilter] = useState('all')
  const shown = tasks
    .filter(t => filter === 'all' || t.recurrence === filter)
    .sort((a, b) => taskTime(a).localeCompare(taskTime(b)))

  return (
    <Card>
      <SoftBox display="flex" justifyContent="space-between" alignItems={{ xs: 'flex-start', md: 'center' }}
        flexDirection={{ xs: 'column', md: 'row' }} gap={1.5} pt={2} px={2}>
        <SoftBox lineHeight={1}>
          <SoftTypography variant="h6" fontWeight="medium">All tasks</SoftTypography>
          <SoftTypography variant="caption" color="text">{tasks.length} saved</SoftTypography>
        </SoftBox>
        <SoftBox width={{ xs: '100%', md: '22rem' }}>
          <Segmented options={FILTERS} value={filter} onChange={setFilter} />
        </SoftBox>
      </SoftBox>

      <SoftBox p={2}>
        {loading && !tasks.length
          ? [0, 1, 2].map(i => <Skeleton key={i} height={56} />)
          : shown.length === 0
            ? <SoftBox textAlign="center" py={4} color="secondary">
                <Icon sx={{ fontSize: '3rem !important' }}>event_note</Icon>
                <SoftTypography variant="h6" color="text">{tasks.length ? 'No tasks of this kind' : 'No scheduled tasks yet'}</SoftTypography>
                <SoftTypography variant="button" color="text" fontWeight="regular" display="block" mb={2}>
                  Turn devices on or off automatically — once, every day or every week.
                </SoftTypography>
                <SoftButton variant="gradient" color="info" size="small" onClick={() => onAdd()}>
                  <Icon sx={{ mr: 0.5 }}>add</Icon>new task
                </SoftButton>
              </SoftBox>
            : shown.map((task, i) => {
                const next = nextOccurrence(task)
                return (
                  <Fragment key={task.id}>
                    {i > 0 && <Divider sx={{ my: 1 }} />}
                    <SoftBox display="flex" alignItems="center" gap={2} flexWrap={{ xs: 'wrap', md: 'nowrap' }}>
                      <SoftBox variant="gradient" bgColor={task.isOn ? "success" : "error"} color="white"
                        width="2.75rem" height="2.75rem" borderRadius="md" flexShrink={0} shadow="md"
                        display="flex" justifyContent="center" alignItems="center">
                        <Icon fontSize="small">{deviceIcon(targetType(task, actuators))}</Icon>
                      </SoftBox>

                      <SoftBox flexGrow={1} minWidth={{ xs: 'calc(100% - 4.75rem)', md: 0 }} lineHeight={1.2}>
                        <SoftTypography variant="button" fontWeight="bold" display="block" noWrap>{task.name}</SoftTypography>
                        <SoftTypography variant="caption" color="text" display="block" noWrap textTransform="none">
                          {taskSummary(task, actuators)}
                          {task.isOn && task.status && Object.keys(task.status).length > 0 && ` · ${statusText(task.status)}`}
                        </SoftTypography>
                      </SoftBox>

                      <SoftBox display="flex" alignItems="center" gap={2} ml={{ xs: '4.75rem', md: 0 }} flexShrink={0}>
                        <SoftBox textAlign={{ xs: 'left', md: 'right' }} lineHeight={1.1} minWidth="7rem">
                          <SoftTypography variant="h6" fontWeight="bold">{taskTime(task)}</SoftTypography>
                          <SoftBadge variant="contained" color={task.recurrence === 'None' ? 'secondary' : 'info'}
                            size="xs" badgeContent={recurrenceLabel(task)} container />
                        </SoftBox>
                        <SoftBox minWidth="6.5rem" display={{ xs: 'none', sm: 'block' }} lineHeight={1.1}>
                          <SoftTypography variant="caption" color="secondary" display="block">Next run</SoftTypography>
                          <SoftTypography variant="caption" fontWeight="medium" color={next ? "text" : "error"}>
                            {next ? `${relativeDay(next)} ${toTimeInput(next)}` : 'Expired'}
                          </SoftTypography>
                        </SoftBox>
                        <SoftBox display="flex">
                          <Tooltip title="Edit" placement="top">
                            <IconButton size="small" onClick={() => onEdit(task)} aria-label="edit task">
                              <Icon sx={{ color: ({ palette }) => palette.text.main }}>edit</Icon>
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="Delete" placement="top">
                            <IconButton size="small" onClick={() => onDelete(task)} aria-label="delete task">
                              <Icon color="error">delete_outline</Icon>
                            </IconButton>
                          </Tooltip>
                        </SoftBox>
                      </SoftBox>
                    </SoftBox>
                  </Fragment>
                )
              })}
      </SoftBox>
    </Card>
  )
}

export default TaskList
