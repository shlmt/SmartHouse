import { Card, CardActionArea, Dialog, DialogActions, DialogContent, DialogTitle, Grid, Icon } from '@mui/material'
import SoftBox from 'components/SoftBox'
import SoftButton from 'components/SoftButton'
import SoftTypography from 'components/SoftTypography'
import MiniStatisticsCard from 'examples/Cards/StatisticsCards/MiniStatisticsCard'
import { inject, observer } from 'mobx-react'
import TaskDialog from 'my-components/schedule/TaskDialog'
import TaskList from 'my-components/schedule/TaskList'
import UpcomingTasks from 'my-components/schedule/UpcomingTasks'
import WeekCalendar from 'my-components/schedule/WeekCalendar'
import { relativeDay, sameDay, toTimeInput, upcoming } from 'my-components/schedule/scheduleUtils'
import { useEffect, useState } from 'react'

// Same footprint as a MiniStatisticsCard, but it's the primary action.
const NewTaskTile = ({ onClick }) => (
	<Card sx={{ height: '100%' }}>
		<CardActionArea onClick={onClick} sx={{ height: '100%' }}>
			<SoftBox variant='gradient' bgColor='info' height='100%' p={2} display='flex' alignItems='center' justifyContent='space-between'>
				<SoftBox lineHeight={1}>
					<SoftTypography variant='caption' color='white' fontWeight='medium' opacity={0.85} noWrap display='block'>
						Automate a device
					</SoftTypography>
					<SoftTypography variant='h5' color='white' fontWeight='bold'>
						New task
					</SoftTypography>
				</SoftBox>
				<SoftBox bgColor='white' color='info' width='3rem' height='3rem' borderRadius='md' shadow='md'
					display='flex' justifyContent='center' alignItems='center'>
					<Icon fontSize='small'>add</Icon>
				</SoftBox>
			</SoftBox>
		</CardActionArea>
	</Card>
)

const ScheduledTasks = ({ scheduledTasksStore: store, devicesStore }) => {
	const [dialog, setDialog] = useState({ open: false, task: null, day: null })
	const [toDelete, setToDelete] = useState(null)

	useEffect(() => {
		store.fetchTasks()
	}, [store])

	const tasks = store.tasks
	const actuators = devicesStore.controllables
	const now = new Date()
	const runs = upcoming(tasks, now)
	const next = runs[0]
	const todayLeft = runs.filter((x) => sameDay(x.at, now)).length

	const openNew = (day = null) => setDialog({ open: true, task: null, day })
	const openEdit = (task) => setDialog({ open: true, task, day: null })
	const close = () => setDialog((d) => ({ ...d, open: false }))

	const confirmDelete = async () => {
		if (await store.deleteTask(toDelete.id)) {
			setToDelete(null)
			close()
		}
	}

	const stats = [
		{ title: 'Scheduled', count: tasks.length, icon: 'event_note', color: 'info' },
		{
			title: 'Recurring',
			count: tasks.filter((t) => t.recurrence !== 'None').length,
			icon: 'repeat',
			color: 'primary'
		},
		{ title: 'Left today', count: todayLeft, icon: 'today', color: 'success' },
		{
			title: 'Next run',
			count: next ? `${relativeDay(next.at)} ${toTimeInput(next.at)}` : '—',
			icon: 'alarm',
			color: 'warning'
		}
	]

	return (
		<SoftBox py={3}>
			{/* header */}
			{/* <SoftBox display="flex" justifyContent="space-between" alignItems={{ xs: 'flex-start', sm: 'center' }}
        flexDirection={{ xs: 'column', sm: 'row' }} gap={2} mb={3}>
        <SoftBox lineHeight={1}>
          <SoftTypography variant="h4" fontWeight="bold">Schedule</SoftTypography>
          <SoftTypography variant="button"  color="text" fontWeight="regular">
            Automate your devices — the server runs tasks on time in house time.
          </SoftTypography>
        </SoftBox>
        <SoftButton variant="gradient" color="info" onClick={() => openNew()}>
          <Icon sx={{ mr: 0.75 }}>add</Icon>new task
        </SoftButton>
      </SoftBox> */}

			<Grid container spacing={3}>
				{/* "new task" is the first tile of a 5-column row with the stats */}
				<Grid item xs={12}>
					<Grid container spacing={3} columns={10}>
						<Grid item xs={10} sm={5} xl={2}>
							<NewTaskTile onClick={() => openNew()} />
						</Grid>
						{stats.map((s) => (
							<Grid item xs={10} sm={5} xl={2} key={s.title}>
								<MiniStatisticsCard
									title={{ text: s.title, fontWeight: 'medium' }}
									count={store.loaded ? s.count : '…'}
									icon={{ color: s.color, component: s.icon }}
								/>
							</Grid>
						))}
					</Grid>
				</Grid>

				<Grid item xs={12} lg={8}>
					<WeekCalendar tasks={tasks} actuators={actuators} onSelect={openEdit} onAdd={openNew} />
				</Grid>
				<Grid item xs={12} lg={4}>
					<UpcomingTasks tasks={tasks} actuators={actuators} loading={store.loading} limit={6} onSelect={openEdit} />
				</Grid>

				<Grid item xs={12}>
					<TaskList
						tasks={tasks}
						actuators={actuators}
						loading={store.loading}
						onEdit={openEdit}
						onDelete={setToDelete}
						onAdd={openNew}
					/>
				</Grid>
			</Grid>

			<TaskDialog
				open={dialog.open}
				task={dialog.task}
				day={dialog.day}
				onClose={close}
				onSave={store.saveTask}
				onDelete={setToDelete}
				saving={store.saving}
				actuators={actuators}
				types={devicesStore.actuatorTypes}
			/>

			<Dialog open={!!toDelete} onClose={() => setToDelete(null)} maxWidth='xs' fullWidth>
				<DialogTitle>Delete task?</DialogTitle>
				<DialogContent>
					<SoftTypography variant='button' color='text' fontWeight='regular'>
						“{toDelete?.name}” will stop running. This can't be undone.
					</SoftTypography>
				</DialogContent>
				<DialogActions>
					<SoftButton variant='text' color='secondary' onClick={() => setToDelete(null)}>
						cancel
					</SoftButton>
					<SoftButton variant='gradient' color='error' onClick={confirmDelete}>
						delete
					</SoftButton>
				</DialogActions>
			</Dialog>
		</SoftBox>
	)
}

export default inject('scheduledTasksStore', 'devicesStore')(observer(ScheduledTasks))
