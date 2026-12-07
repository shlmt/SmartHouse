import SoftBox from "components/SoftBox"

// Soft colored blobs behind a section, so glass cards on top have something to blur.
const blob = (top, left, size, color) => (
  <SoftBox position="absolute" top={top} left={left} width={size} height={size} borderRadius="50%"
    variant="gradient" bgColor={color} sx={{ filter: 'blur(70px)', opacity: 0.35 }} />
)

const GlassBackdrop = ({ children }) => (
  <SoftBox position="relative">
    <SoftBox position="absolute" top={0} left={0} right={0} bottom={0} overflow="hidden" aria-hidden
      sx={{ pointerEvents: 'none',
        // fade out towards every edge so the color wash has no hard border
        maskImage: 'radial-gradient(farthest-side at 50% 50%, #000 45%, transparent 100%)',
        WebkitMaskImage: 'radial-gradient(farthest-side at 50% 50%, #000 45%, transparent 100%)' }}>
      {blob('5%', '5%', '22rem', 'info')}
      {blob('35%', '35%', '18rem', 'primary')}
      {blob('0%', '62%', '20rem', 'warning')}
    </SoftBox>
    <SoftBox position="relative">{children}</SoftBox>
  </SoftBox>
)

export default GlassBackdrop
