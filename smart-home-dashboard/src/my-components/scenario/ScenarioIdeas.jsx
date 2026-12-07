import { Card, Grid, Icon, IconButton, Tooltip } from "@mui/material"
import SoftBox from "components/SoftBox"
import SoftButton from "components/SoftButton"
import SoftTypography from "components/SoftTypography"
import Segmented from "my-components/Segmented"
import { useState } from "react"
import TEMPLATES, { CATEGORIES, categoryColor, missingFor } from "./templates"

const PREVIEW = 8 // ideas shown before "show all"

const FILTERS = [{ value: 'all', label: 'All' }, ...CATEGORIES.map(c => ({ value: c.value, label: c.label }))]

const IdeaCard = ({ template, added, missing, onAdd, onCustomize }) => {
  const fits = missing.length === 0
  return (
    <Card sx={{ height: '100%', boxShadow: 'none', border: ({ palette }) => `1px solid ${palette.grey[200]}`,
      opacity: fits ? 1 : 0.6, transition: 'transform 150ms ease, box-shadow 150ms ease',
      '&:hover': fits ? { transform: 'translateY(-2px)', boxShadow: ({ boxShadows }) => boxShadows.md } : {} }}>
      <SoftBox p={2} height="100%" display="flex" flexDirection="column" gap={1.5}>
        <SoftBox display="flex" alignItems="center" gap={1.5}>
          <SoftBox variant="gradient" bgColor={categoryColor(template.category)} color="white"
            width="2.5rem" height="2.5rem" borderRadius="md" flexShrink={0} shadow="sm"
            display="flex" justifyContent="center" alignItems="center">
            <Icon fontSize="small">{template.icon}</Icon>
          </SoftBox>
          <SoftTypography variant="button" fontWeight="bold" lineHeight={1.25} textTransform="none">{template.name}</SoftTypography>
        </SoftBox>
        <SoftTypography variant="caption" color="text" textTransform="none" flexGrow={1} lineHeight={1.45}>
          {template.description}
        </SoftTypography>
        {fits
          ? <SoftBox display="flex" alignItems="center" justifyContent="space-between">
              {added
                ? <SoftTypography variant="caption" fontWeight="bold" color="success" display="flex" alignItems="center" gap={0.5}>
                    <Icon fontSize="small">check_circle</Icon>Added
                  </SoftTypography>
                : <SoftButton size="small" variant="gradient" color="info" onClick={onAdd}>
                    <Icon sx={{ mr: 0.5 }}>add</Icon>add
                  </SoftButton>}
              <Tooltip title="Customize first" placement="top">
                <IconButton size="small" onClick={onCustomize} aria-label={`customize ${template.name}`}>
                  <Icon sx={{ color: ({ palette }) => palette.text.main }}>tune</Icon>
                </IconButton>
              </Tooltip>
            </SoftBox>
          : <SoftTypography variant="caption" color="secondary" display="flex" alignItems="center" gap={0.5} textTransform="none" noWrap
              title={`Needs: ${missing.join(', ')}`}>
              <Icon fontSize="inherit">block</Icon>Needs a {missing[0]}{missing.length > 1 ? ` +${missing.length - 1}` : ''}
            </SoftTypography>}
      </SoftBox>
    </Card>
  )
}

// Gallery of ready-made scenarios, by category. Ones the house can run come first.
const ScenarioIdeas = ({ scenarios, deviceTypes, meterIds, onAdd, onCustomize, adding }) => {
  const [filter, setFilter] = useState('all')
  const [expanded, setExpanded] = useState(false)
  const addedKeys = new Set(scenarios.map(s => s.templateKey).filter(Boolean))
  const shown = TEMPLATES
    .filter(t => filter === 'all' || t.category === filter)
    .map(t => ({ template: t, missing: missingFor(t, deviceTypes, meterIds) }))
    .sort((a, b) => (a.missing.length > 0) - (b.missing.length > 0))
  const visible = expanded || filter !== 'all' ? shown : shown.slice(0, PREVIEW)

  return (
    <Card>
      <SoftBox display="flex" justifyContent="space-between" alignItems={{ xs: 'flex-start', lg: 'center' }}
        flexDirection={{ xs: 'column', lg: 'row' }} gap={1.5} pt={2} px={2}>
        <SoftBox lineHeight={1}>
          <SoftTypography variant="h6" fontWeight="medium">Ideas</SoftTypography>
          <SoftTypography variant="caption" color="text" textTransform="none">
            Ready-made scenarios — add one as is, or tune it first
          </SoftTypography>
        </SoftBox>
        <SoftBox width={{ xs: '100%', lg: 'auto' }}>
          <Segmented wrap fullWidth={false} options={FILTERS} value={filter} onChange={setFilter} />
        </SoftBox>
      </SoftBox>
      <SoftBox p={2}>
        <Grid container spacing={2}>
          {visible.map(({ template, missing }) =>
            <Grid item xs={12} sm={6} lg={4} xl={3} key={template.key}>
              <IdeaCard template={template} missing={missing}
                added={addedKeys.has(template.key) || adding === template.key}
                onAdd={() => onAdd(template)} onCustomize={() => onCustomize(template)} />
            </Grid>)}
        </Grid>
        {visible.length < shown.length &&
          <SoftBox display="flex" justifyContent="center" mt={2}>
            <SoftButton variant="outlined" color="info" size="small" onClick={() => setExpanded(true)}>
              <Icon sx={{ mr: 0.5 }}>expand_more</Icon>show all {shown.length} ideas
            </SoftButton>
          </SoftBox>}
      </SoftBox>
    </Card>
  )
}

export default ScenarioIdeas
