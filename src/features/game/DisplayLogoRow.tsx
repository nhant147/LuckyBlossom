import type { DisplaySettings } from '../../services/displaySettings'

export function DisplayLogoRow({ settings }: { settings: DisplaySettings }) {
  const logos = settings.logoDataUrls.filter((logo): logo is string => Boolean(logo))
  if (logos.length === 0) return null
  return <div className="display-logo-row" aria-label="Logo đơn vị tổ chức">
    {logos.map((logo, index) => <img key={`${index}-${logo.slice(0, 28)}`} src={logo} alt={`Logo ${index + 1}`} style={{ height: `${settings.logoSize}px` }} />)}
  </div>
}
