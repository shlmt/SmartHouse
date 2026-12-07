import { Card, Divider, Icon, IconButton, Skeleton, Switch, Tooltip } from "@mui/material"
import SoftBox from "components/SoftBox"
import SoftButton from "components/SoftButton"
import SoftTypography from "components/SoftTypography"
import { Fragment } from "react"
import { describeActions, describeCondition, describeTrigger, lastRunLabel, scenarioColor, scenarioIcon } from "./scenarioUtils"

// The user's scenarios: what triggers them, what they do, on/off switch, run now / edit / delete.
const ScenarioList = ({ scenarios, loading, ctx, houseConnected, onToggle, onRun, onEdit, onDelete, onBrowse }) => (
  <Card sx={{ height: '100%' }}>
    <SoftBox display="flex" justifyContent="space-between" alignItems="center" pt={2} px={2}>
      <SoftBox lineHeight={1}>
        <SoftTypography variant="h6" fontWeight="medium">My scenarios</SoftTypography>
        <SoftTypography variant="caption" color="text" textTransform="none">
          {scenarios.length ? `${scenarios.filter(s => s.isEnabled).length} of ${scenarios.length} active` : 'Nothing automated yet'}
        </SoftTypography>
      </SoftBox>
    </SoftBox>

    <SoftBox p={2}>
      {loading && !scenarios.length
        ? [0, 1, 2].map(i => <Skeleton key={i} height={60} />)
        : scenarios.length === 0
          ? <SoftBox textAlign="center" py={4} color="secondary">
              <Icon sx={{ fontSize: '3rem !important' }}>bolt</Icon>
              <SoftTypography variant="h6" color="text">No scenarios yet</SoftTypography>
              <SoftTypography variant="button" color="text" fontWeight="regular" display="block" mb={2} textTransform="none">
                Pick a ready-made idea below, or build your own.
              </SoftTypography>
              <SoftButton variant="gradient" color="info" size="small" onClick={onBrowse}>
                <Icon sx={{ mr: 0.5 }}>lightbulb</Icon>browse ideas
              </SoftButton>
            </SoftBox>
          : scenarios.map((s, i) => {
              const conditions = (s.conditions ?? []).map(describeCondition).join(' and ')
              return (
                <Fragment key={s.id}>
                  {i > 0 && <Divider sx={{ my: 1 }} />}
                  <SoftBox display="flex" alignItems="center" gap={2} flexWrap={{ xs: 'wrap', md: 'nowrap' }}
                    sx={{ opacity: s.isEnabled ? 1 : 0.6, transition: 'opacity 150ms' }}>
                    <SoftBox variant="gradient" bgColor={s.isEnabled ? scenarioColor(s) : 'secondary'} color="white"
                      width="2.75rem" height="2.75rem" borderRadius="md" flexShrink={0} shadow="md"
                      display="flex" justifyContent="center" alignItems="center">
                      <Icon fontSize="small">{scenarioIcon(s)}</Icon>
                    </SoftBox>

                    <SoftBox flexGrow={1} minWidth={{ xs: 'calc(100% - 4.75rem)', md: 0 }} lineHeight={1.25}
                      onClick={() => onEdit(s)} sx={{ cursor: 'pointer' }}>
                      <SoftTypography variant="button" fontWeight="bold" display="block" noWrap textTransform="none">{s.name}</SoftTypography>
                      <SoftTypography variant="caption" color="text" display="block" noWrap textTransform="none"
                        title={`${describeTrigger(s.trigger, ctx)}${conditions ? ` (only if ${conditions})` : ''} → ${describeActions(s.actions, ctx.actuators)}`}>
                        <Icon fontSize="inherit" sx={{ verticalAlign: '-2px', mr: 0.5 }}>flash_on</Icon>
                        {describeTrigger(s.trigger, ctx)}{conditions && ` · if ${conditions}`}
                      </SoftTypography>
                      <SoftTypography variant="caption" color="secondary" display="block" noWrap textTransform="none">
                        → {describeActions(s.actions, ctx.actuators)}
                      </SoftTypography>
                    </SoftBox>

                    <SoftBox display="flex" alignItems="center" gap={1.5} ml={{ xs: '4.75rem', md: 0 }} flexShrink={0}>
                      <SoftBox minWidth="5.5rem" display={{ xs: 'none', sm: 'block' }} lineHeight={1.1}>
                        <SoftTypography variant="caption" color="secondary" display="block">Last run</SoftTypography>
                        <SoftTypography variant="caption" fontWeight="medium" color="text" noWrap display="block">
                          {lastRunLabel(s)}{s.runCount > 1 ? ` · ${s.runCount}×` : ''}
                        </SoftTypography>
                      </SoftBox>
                      <Tooltip title={s.isEnabled ? 'Active — click to pause' : 'Paused — click to activate'} placement="top">
                        <Switch checked={s.isEnabled} onChange={e => onToggle(s, e.target.checked)}
                          inputProps={{ 'aria-label': `${s.isEnabled ? 'pause' : 'activate'} ${s.name}` }} />
                      </Tooltip>
                      <SoftBox display="flex">
                        <Tooltip title={houseConnected ? 'Run now' : 'House is offline'} placement="top">
                          <span>
                            <IconButton size="small" onClick={() => onRun(s)} disabled={!houseConnected} aria-label="run now">
                              <Icon color={houseConnected ? 'info' : 'disabled'}>play_arrow</Icon>
                            </IconButton>
                          </span>
                        </Tooltip>
                        <Tooltip title="Edit" placement="top">
                          <IconButton size="small" onClick={() => onEdit(s)} aria-label="edit scenario">
                            <Icon sx={{ color: ({ palette }) => palette.text.main }}>edit</Icon>
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Remove" placement="top">
                          <IconButton size="small" onClick={() => onDelete(s)} aria-label="remove scenario">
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

export default ScenarioList
