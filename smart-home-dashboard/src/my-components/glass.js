// Frosted-glass surface (sx callback). Looks right only over something colorful — see GlassBackdrop.
export const glass = ({ functions: { rgba }, palette }) => ({
  backgroundColor: rgba(palette.white.main, 0.45),
  backdropFilter: 'saturate(180%) blur(22px)',
  WebkitBackdropFilter: 'saturate(180%) blur(22px)',
  border: `1px solid ${rgba(palette.white.main, 0.7)}`,
  boxShadow: `0 8px 32px ${rgba(palette.dark.main, 0.08)}`,
})

// Denser, nearly opaque variant of the glass surface, with a light shadow.
// Used by compact widgets (meters) so they read differently from the clock/weather glass.
export const glassSolid = ({ functions: { rgba }, palette }) => ({
  backgroundColor: rgba(palette.white.main, 0.85),
  backdropFilter: 'saturate(120%) blur(6px)',
  WebkitBackdropFilter: 'saturate(120%) blur(6px)',
  border: `1px solid ${rgba(palette.white.main, 0.9)}`,
  boxShadow: `0 2px 6px ${rgba(palette.dark.main, 0.03)}`,
})
