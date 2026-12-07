import SoftBox from "components/SoftBox"
import SoftTypography from "components/SoftTypography"

// Minimal safe markdown -> React elements: paragraphs, line breaks, **bold**, `code`, - / 1. lists.
const inline = (text, keyBase) => {
  const parts = []
  const re = /(\*\*[^*]+\*\*|`[^`]+`)/g
  let last = 0
  let m
  let i = 0
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index))
    const tok = m[0]
    if (tok.startsWith('**')) parts.push(<strong key={`${keyBase}-${i++}`}>{tok.slice(2, -2)}</strong>)
    else parts.push(
      <SoftBox key={`${keyBase}-${i++}`} component="code" px={0.5} borderRadius="sm" bgColor="grey-100"
        sx={{ fontFamily: 'ui-monospace, Menlo, Consolas, monospace', fontSize: '0.85em' }}>
        {tok.slice(1, -1)}
      </SoftBox>
    )
    last = m.index + tok.length
  }
  if (last < text.length) parts.push(text.slice(last))
  return parts
}

const parse = (src) => {
  const blocks = []
  let cur = null
  const flush = () => { if (cur) blocks.push(cur); cur = null }
  src.replace(/\r\n/g, '\n').split('\n').forEach(raw => {
    const line = raw.trimEnd()
    if (!line.trim()) return flush()
    const bullet = line.match(/^\s*[-*•]\s+(.*)$/)
    const num = line.match(/^\s*\d+[.)]\s+(.*)$/)
    const type = bullet ? 'ul' : num ? 'ol' : 'p'
    const text = (bullet ?? num)?.[1] ?? line.replace(/^#{1,6}\s+/, '')
    if (type === 'p') {
      if (cur?.type === 'p') cur.items.push(text)
      else { flush(); cur = { type, items: [text] } }
    } else {
      if (cur?.type !== type) { flush(); cur = { type, items: [] } }
      cur.items.push(text)
    }
  })
  flush()
  return blocks
}

const textSx = { lineHeight: 1.55, textAlign: 'start', overflowWrap: 'anywhere' }

const Markdown = ({ text }) => (
  <SoftBox display="flex" flexDirection="column" gap={1}>
    {parse(text ?? '').map((b, bi) => {
      if (b.type === 'p') {
        return (
          <SoftTypography key={bi} variant="button" fontWeight="regular" color="dark" textTransform="none" dir="auto" sx={textSx}>
            {b.items.map((l, li) => <span key={li}>{li > 0 && <br />}{inline(l, `${bi}-${li}`)}</span>)}
          </SoftTypography>
        )
      }
      return (
        <SoftBox key={bi} component={b.type} m={0} pl={2.5} dir="auto" sx={{ textAlign: 'start' }}>
          {b.items.map((l, li) => (
            <SoftTypography key={li} component="li" variant="button" fontWeight="regular" color="dark" textTransform="none" sx={textSx}>
              {inline(l, `${bi}-${li}`)}
            </SoftTypography>
          ))}
        </SoftBox>
      )
    })}
  </SoftBox>
)

export default Markdown
