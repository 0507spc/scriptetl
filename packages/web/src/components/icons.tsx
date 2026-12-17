/**
 * Inline icon set.
 *
 * A small, curated set of SF-Symbols-inspired glyphs drawn on a 24×24 grid so
 * they stay crisp at any size without pulling in an icon dependency.
 */

interface IconProps {
  size?: number
  className?: string
  strokeWidth?: number
}

function svgProps({ size = 18, className, strokeWidth = 1.8 }: IconProps) {
  return {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className,
    'aria-hidden': true,
  }
}

export const IconSun = ({ size, className, strokeWidth }: IconProps) => (
  <svg {...svgProps({ size, className, strokeWidth })}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </svg>
)

export const IconMoon = ({ size, className, strokeWidth }: IconProps) => (
  <svg {...svgProps({ size, className, strokeWidth })}>
    <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
  </svg>
)

export const IconDatabase = ({ size, className, strokeWidth }: IconProps) => (
  <svg {...svgProps({ size, className, strokeWidth })}>
    <ellipse cx="12" cy="5" rx="8" ry="3" />
    <path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5" />
    <path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" />
  </svg>
)

export const IconLayers = ({ size, className, strokeWidth }: IconProps) => (
  <svg {...svgProps({ size, className, strokeWidth })}>
    <path d="m12 2 9 5-9 5-9-5 9-5Z" />
    <path d="m3 12 9 5 9-5M3 17l9 5 9-5" />
  </svg>
)

export const IconCode = ({ size, className, strokeWidth }: IconProps) => (
  <svg {...svgProps({ size, className, strokeWidth })}>
    <path d="m16 18 6-6-6-6M8 6l-6 6 6 6" />
  </svg>
)

export const IconPlus = ({ size, className, strokeWidth }: IconProps) => (
  <svg {...svgProps({ size, className, strokeWidth })}>
    <path d="M12 5v14M5 12h14" />
  </svg>
)

export const IconTrash = ({ size, className, strokeWidth }: IconProps) => (
  <svg {...svgProps({ size, className, strokeWidth })}>
    <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6" />
  </svg>
)

export const IconCopy = ({ size, className, strokeWidth }: IconProps) => (
  <svg {...svgProps({ size, className, strokeWidth })}>
    <rect x="9" y="9" width="12" height="12" rx="2" />
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </svg>
)

export const IconDownload = ({ size, className, strokeWidth }: IconProps) => (
  <svg {...svgProps({ size, className, strokeWidth })}>
    <path d="M12 3v12M7 11l5 5 5-5M4 21h16" />
  </svg>
)

export const IconRefresh = ({ size, className, strokeWidth }: IconProps) => (
  <svg {...svgProps({ size, className, strokeWidth })}>
    <path d="M21 12a9 9 0 1 1-3-6.7L21 8" />
    <path d="M21 3v5h-5" />
  </svg>
)

export const IconChevronDown = ({ size, className, strokeWidth }: IconProps) => (
  <svg {...svgProps({ size, className, strokeWidth })}>
    <path d="m6 9 6 6 6-6" />
  </svg>
)

export const IconChevronRight = ({ size, className, strokeWidth }: IconProps) => (
  <svg {...svgProps({ size, className, strokeWidth })}>
    <path d="m9 6 6 6-6 6" />
  </svg>
)

export const IconClose = ({ size, className, strokeWidth }: IconProps) => (
  <svg {...svgProps({ size, className, strokeWidth })}>
    <path d="M18 6 6 18M6 6l12 12" />
  </svg>
)

export const IconImage = ({ size, className, strokeWidth }: IconProps) => (
  <svg {...svgProps({ size, className, strokeWidth })}>
    <rect x="3" y="3" width="18" height="18" rx="2" />
    <circle cx="8.5" cy="8.5" r="1.5" />
    <path d="m21 15-5-5L5 21" />
  </svg>
)

export const IconText = ({ size, className, strokeWidth }: IconProps) => (
  <svg {...svgProps({ size, className, strokeWidth })}>
    <path d="M4 6V4h16v2M12 4v16M9 20h6" />
  </svg>
)

export const IconColumns = ({ size, className, strokeWidth }: IconProps) => (
  <svg {...svgProps({ size, className, strokeWidth })}>
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <path d="M12 4v16" />
  </svg>
)

export const IconRows = ({ size, className, strokeWidth }: IconProps) => (
  <svg {...svgProps({ size, className, strokeWidth })}>
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <path d="M3 12h18" />
  </svg>
)

export const IconSearch = ({ size, className, strokeWidth }: IconProps) => (
  <svg {...svgProps({ size, className, strokeWidth })}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </svg>
)

export const IconGrip = ({ size, className, strokeWidth }: IconProps) => (
  <svg {...svgProps({ size, className, strokeWidth })}>
    <circle cx="9" cy="6" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="15" cy="6" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="9" cy="12" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="15" cy="12" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="9" cy="18" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="15" cy="18" r="1.2" fill="currentColor" stroke="none" />
  </svg>
)

export const IconDrag = ({ size, className, strokeWidth }: IconProps) => (
  <svg {...svgProps({ size, className, strokeWidth })}>
    <path d="M12 3v18M3 12h18M6 6l12 12M18 6 6 18" />
  </svg>
)

export const IconSparkle = ({ size, className, strokeWidth }: IconProps) => (
  <svg {...svgProps({ size, className, strokeWidth })}>
    <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z" />
    <path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z" />
  </svg>
)

export const IconFolder = ({ size, className, strokeWidth }: IconProps) => (
  <svg {...svgProps({ size, className, strokeWidth })}>
    <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" />
  </svg>
)

export const IconWarning = ({ size, className, strokeWidth }: IconProps) => (
  <svg {...svgProps({ size, className, strokeWidth })}>
    <path d="M12 4 2.5 20h19L12 4Z" />
    <path d="M12 10v4M12 17.5v.01" />
  </svg>
)

export const IconCheck = ({ size, className, strokeWidth }: IconProps) => (
  <svg {...svgProps({ size, className, strokeWidth })}>
    <path d="m4 12.5 5 5L20 6.5" />
  </svg>
)

export const IconSettings = ({ size, className, strokeWidth }: IconProps) => (
  <svg {...svgProps({ size, className, strokeWidth })}>
    <circle cx="12" cy="12" r="3" />
    <path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" />
  </svg>
)

export const IconGrid = ({ size, className, strokeWidth }: IconProps) => (
  <svg {...svgProps({ size, className, strokeWidth })}>
    <rect x="3" y="3" width="7" height="7" rx="1.5" />
    <rect x="14" y="3" width="7" height="7" rx="1.5" />
    <rect x="3" y="14" width="7" height="7" rx="1.5" />
    <rect x="14" y="14" width="7" height="7" rx="1.5" />
  </svg>
)

export const IconPhone = ({ size, className, strokeWidth }: IconProps) => (
  <svg {...svgProps({ size, className, strokeWidth })}>
    <rect x="6" y="2" width="12" height="20" rx="3" />
    <path d="M11 18.5h2" />
  </svg>
)

export const IconUpload = ({ size, className, strokeWidth }: IconProps) => (
  <svg {...svgProps({ size, className, strokeWidth })}>
    <path d="M12 21V9M7 13l5-5 5 5M4 3h16" />
  </svg>
)

export const IconLink = ({ size, className, strokeWidth }: IconProps) => (
  <svg {...svgProps({ size, className, strokeWidth })}>
    <path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" />
    <path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" />
  </svg>
)

export const IconArrowUp = ({ size, className, strokeWidth }: IconProps) => (
  <svg {...svgProps({ size, className, strokeWidth })}>
    <path d="M12 19V5M6 11l6-6 6 6" />
  </svg>
)

export const IconArrowDown = ({ size, className, strokeWidth }: IconProps) => (
  <svg {...svgProps({ size, className, strokeWidth })}>
    <path d="M12 5v14M6 13l6 6 6-6" />
  </svg>
)

export const IconChart = ({ size, className, strokeWidth }: IconProps) => (
  <svg {...svgProps({ size, className, strokeWidth })}>
    <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
  </svg>
)

export const IconLineChart = ({ size, className, strokeWidth }: IconProps) => (
  <svg {...svgProps({ size, className, strokeWidth })}>
    <path d="M3 17l5-6 4 3 5-7 4 4" />
    <path d="M3 21h18" />
  </svg>
)

export const IconGauge = ({ size, className, strokeWidth }: IconProps) => (
  <svg {...svgProps({ size, className, strokeWidth })}>
    <path d="M4.5 17a8.5 8.5 0 1 1 15 0" />
    <path d="M12 14l3.5-4" />
  </svg>
)

export const IconTable = ({ size, className, strokeWidth }: IconProps) => (
  <svg {...svgProps({ size, className, strokeWidth })}>
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <path d="M3 9h18M3 14.5h18M9 9v11M15 9v11" />
  </svg>
)

export const IconBug = ({ size, className, strokeWidth }: IconProps) => (
  <svg {...svgProps({ size, className, strokeWidth })}>
    <path d="M8 10h8a4 4 0 0 1 4 4v1a8 8 0 0 1-16 0v-1a4 4 0 0 1 4-4Z" />
    <path d="M9 10V7a3 3 0 0 1 6 0v3" />
    <path d="M3 13h5M16 13h5M4 19l4-2M20 19l-4-2M4 7l4 2M20 7l-4 2" />
  </svg>
)
