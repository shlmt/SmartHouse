import { Slider, Switch } from "@mui/material"
import SoftBox from "components/SoftBox"
import SoftInput from "components/SoftInput"
import SoftTypography from "components/SoftTypography"
import Segmented from "./Segmented"

const isNumber = v => /^-?\d+(\.\d+)?$/.test(String(v ?? '').trim())
const isBoolean = v => v === 'true' || v === 'false'

// Picks the right control for each status key.
// spec: { key: [min,max] | [optA,optB] | ['true','false'] }  (known ranges, see deviceMeta.statusRanges)
//    or { key: currentValue }                                  (unknown device: infer from the value)
// value: { key: string }  -- all values cross the wire as strings
const StatusFields = ({ spec, value = {}, onChange }) => {
  const set = (key, v) => onChange({ ...value, [key]: String(v) })

  return (
    <SoftBox display="flex" flexDirection="column" gap={2}>
      {Object.entries(spec ?? {}).map(([key, def]) => {
        const current = value[key] ?? (Array.isArray(def) ? def[0] : def)
        let control

        const booleanDef = Array.isArray(def) ? def.length === 2 && def.every(isBoolean) : isBoolean(def)

        if (booleanDef)
          control = <Switch checked={current === 'true'} onChange={e => set(key, e.target.checked)} />
        else if (Array.isArray(def) && def.length === 2 && isNumber(def[0]) && isNumber(def[1])) {
          const [min, max] = def.map(Number)
          const range = max - min
          control = <SoftBox px={1}>
            <Slider
              min={min}
              max={max}
              step={range >= 1000 ? 100 : range >= 50 ? 5 : 1}
              value={Number(current)}
              valueLabelDisplay="auto"
              onChange={(e, v) => set(key, v)}
            />
          </SoftBox>
        }
        else if (Array.isArray(def))
          control = <Segmented options={def.map(o => ({ value: o, label: o }))} value={current} onChange={v => set(key, v)} />
        else
          control = <SoftInput
            size="small"
            type={isNumber(def) ? "number" : "text"}
            value={current}
            onChange={e => set(key, e.target.value)}
          />

        return (
          <SoftBox key={key}>
            <SoftBox display="flex" justifyContent="space-between" alignItems="center" mb={0.5}>
              <SoftTypography variant="caption" fontWeight="bold" textTransform="capitalize" color="text">{key}</SoftTypography>
              {Array.isArray(def) && isNumber(def[0]) &&
                <SoftTypography variant="caption" color="secondary">{current}</SoftTypography>}
            </SoftBox>
            {control}
          </SoftBox>
        )
      })}
    </SoftBox>
  )
}

export default StatusFields
