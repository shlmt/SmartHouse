import { Card, CardActionArea, Dialog, DialogActions, DialogContent, DialogTitle, Grid, Icon } from '@mui/material'
import SoftBox from 'components/SoftBox'
import SoftButton from 'components/SoftButton'
import SoftTypography from 'components/SoftTypography'
import MiniStatisticsCard from 'examples/Cards/StatisticsCards/MiniStatisticsCard'
import { inject, observer } from 'mobx-react'
import LiveConditions from 'my-components/scenario/LiveConditions'
import ScenarioDialog from 'my-components/scenario/ScenarioDialog'
import ScenarioIdeas from 'my-components/scenario/ScenarioIdeas'
import ScenarioList from 'my-components/scenario/ScenarioList'
import { lastRunLabel } from 'my-components/scenario/scenarioUtils'
import { scenarioFromTemplate } from 'my-components/scenario/templates'
import { sameDay, toTimeInput } from 'my-components/schedule/scheduleUtils'
import { useEffect, useRef, useState } from 'react'

// Same footprint as a MiniStatisticsCard, but it's the primary action.
const NewScenarioTile = ({ onClick }) => (
	<Card sx={{ height: '100%' }}>
		<CardActionArea onClick={onClick} sx={{ height: '100%' }}>
			<SoftBox variant='gradient' bgColor='info' height='100%' p={2} display='flex' alignItems='center' justifyContent='space-between'>
				<SoftBox lineHeight={1} minWidth={0}>
					<SoftTypography variant='caption' color='white' fontWeight='medium' opacity={0.85} noWrap display='block'>
						When this, do that
					</SoftTypography>
					<SoftTypography variant='h5' color='white' fontWeight='bold' noWrap sx={{ fontSize: { xl: '1rem' }, '@media (min-width: 1700px)': { fontSize: '1.25rem' } }}>
						New scenario
					</SoftTypography>
				</SoftBox>
				<SoftBox bgColor='white' color='info' width='3rem' height='3rem' borderRadius='md' shadow='md' flexShrink={0} ml={1}
					display='flex' justifyContent='center' alignItems='center'>
					<Icon fontSize='small'>add</Icon>
				</SoftBox>
			</SoftBox>
		</CardActionArea>
	</Card>
)

// next sunrise/sunset from the house's environment
const nextSunEvent = (env, now) => {
	if (!env?.sunrise || !env?.sunset) return null
	if (now < env.sunrise) return { label: 'Sunrise', at: env.sunrise, icon: 'wb_sunny' }
	if (now < env.sunset) return { label: 'Sunset', at: env.sunset, icon: 'wb_twilight' }
	return { label: 'Sunrise', at: null, icon: 'wb_sunny' } // tomorrow's time isn't known yet
}

// Trigger-based automations: "when X happens (only if Y) → do Z".
// Separate from Schedule on purpose: these aren't tied to a clock time, so a calendar can't show them.
const Scenarios = ({ scenariosStore: store, devicesStore }) => {
	const [dialog, setDialog] = useState({ open: false, scenario: null })
	const [toDelete, setToDelete] = useState(null)
	const [adding, setAdding] = useState(null) // template key being added
	const ideasRef = useRef(null)

	useEffect(() => {
		store.fetchScenarios()
	}, [store])

	const scenarios = store.scenarios
	const env = store.environment
	const devices = devicesStore.actuators.filter((d) => d.name?.toLowerCase() !== 'camera') // triggers may watch sensors
	const actuators = devicesStore.controllables
	const meters = devicesStore.meters
	const deviceTypes = [...new Set(devicesStore.actuators.map((d) => d.name))]
	const ctx = { actuators: devices, meters }
	const now = new Date()

	const lastRun = scenarios
		.filter((s) => s.lastTriggeredAt)
		.sort((a, b) => new Date(b.lastTriggeredAt) - new Date(a.lastTriggeredAt))[0]
	const sun = nextSunEvent(env, now)

	const openNew = (scenario = null) => setDialog({ open: true, scenario })
	const close = () => setDialog((d) => ({ ...d, open: false }))
	const browse = () => ideasRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })

	const addTemplate = async (template) => {
		setAdding(template.key)
		await store.saveScenario(scenarioFromTemplate(template, deviceTypes))
		setAdding(null)
	}

	const runNow = (s) => {
		store.runNow(s.id)
	}

	const confirmDelete = async () => {
		if (await store.deleteScenario(toDelete.id)) {
			setToDelete(null)
			close()
		}
	}

	const stats = [
		{
			title: 'Active',
			count: `${scenarios.filter((s) => s.isEnabled).length}/${scenarios.length}`,
			icon: 'bolt',
			color: 'info'
		},
		{
			title: 'Ran today',
			count: scenarios.filter((s) => s.lastTriggeredAt && sameDay(new Date(s.lastTriggeredAt), now)).length,
			icon: 'history',
			color: 'success'
		},
		{
			title: 'Last run',
			count: lastRun ? lastRunLabel(lastRun) : '—',
			icon: 'play_circle',
			color: 'primary'
		},
		{
			title: sun?.label ?? 'Sunset',
			count: sun?.at ? toTimeInput(sun.at) : '—',
			icon: sun?.icon ?? 'wb_twilight',
			color: 'warning'
		}
	]

	return (
		<SoftBox py={3}>
			<Grid container spacing={3}>
				<Grid item xs={12}>
					<Grid container spacing={3} columns={10}>
						<Grid item xs={10} sm={5} xl={2}>
							<NewScenarioTile onClick={() => openNew()} />
						</Grid>
						{stats.map((s) => (
							<Grid item xs={10} sm={5} xl={2} key={s.icon}>
								<MiniStatisticsCard
									title={{ text: s.title, fontWeight: 'medium' }}
									count={
										<SoftBox component='span' display='block' title={String(s.count)} sx={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
											{store.loaded || s.icon === sun?.icon ? s.count : '…'}
										</SoftBox>
									}
									icon={{ color: s.color, component: s.icon }}
								/>
							</Grid>
						))}
					</Grid>
				</Grid>

				<Grid item xs={12} lg={8}>
					<ScenarioList
						scenarios={scenarios}
						loading={store.loading}
						ctx={ctx}
						houseConnected={devicesStore.houseConnected}
						onToggle={store.setEnabled}
						onRun={runNow}
						onEdit={openNew}
						onDelete={setToDelete}
						onBrowse={browse}
					/>
				</Grid>
				<Grid item xs={12} lg={4}>
					<LiveConditions environment={env} houseConnected={devicesStore.houseConnected} />
				</Grid>

				<Grid item xs={12} ref={ideasRef} sx={{ scrollMarginTop: '6rem' }}>
					<ScenarioIdeas
						scenarios={scenarios}
						deviceTypes={devicesStore.houseConnected ? deviceTypes : []}
						meterIds={meters.map((m) => m.id)}
						adding={adding}
						onAdd={addTemplate}
						onCustomize={(t) => openNew(scenarioFromTemplate(t, deviceTypes))}
					/>
				</Grid>
			</Grid>

			<ScenarioDialog
				open={dialog.open}
				scenario={dialog.scenario}
				onClose={close}
				onSave={store.saveScenario}
				onDelete={setToDelete}
				saving={store.saving}
				devices={devices}
				actuators={actuators}
				types={devicesStore.actuatorTypes}
				meters={meters}
				environment={env}
			/>

			<Dialog open={!!toDelete} onClose={() => setToDelete(null)} maxWidth='xs' fullWidth>
				<DialogTitle>Remove scenario?</DialogTitle>
				<DialogContent>
					<SoftTypography variant='button' color='text' fontWeight='regular' textTransform='none'>
						“{toDelete?.name}” will stop reacting. To stop it for a while, pause it instead.
					</SoftTypography>
				</DialogContent>
				<DialogActions>
					<SoftButton variant='text' color='secondary' onClick={() => setToDelete(null)}>
						cancel
					</SoftButton>
					<SoftButton variant='gradient' color='error' onClick={confirmDelete}>
						remove
					</SoftButton>
				</DialogActions>
			</Dialog>
		</SoftBox>
	)
}

export default inject('scenariosStore', 'devicesStore')(observer(Scenarios))
