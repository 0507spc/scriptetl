/**
 * Maps the element model onto the CSS the Scriptable widget would produce.
 *
 * Font sizes and colours follow iOS so the preview in the editor matches what
 * the generated script renders on the device.
 */

import type {
  ColorToken,
  ElementNode,
  FontToken,
  Padding,
  TextElement,
  TextStyle,
} from '@scriptetl/shared'

/** Point sizes for the iOS text styles Scriptable exposes. */
export const FONT_SIZES: Record<FontToken, number> = {
  body: 17,
  caption: 12,
  caption2: 11,
  footnote: 13,
  headline: 17,
  subheadline: 15,
  title1: 28,
  title2: 22,
  title3: 20,
  monospace: 15,
  custom: 16,
}

export const FONT_WEIGHTS: Record<TextStyle['weight'], number> = {
  regular: 400,
  medium: 500,
  semibold: 600,
  bold: 700,
}

export const FONT_FAMILIES: Record<FontToken, string> = {
  body: 'var(--font-sans)',
  caption: 'var(--font-sans)',
  caption2: 'var(--font-sans)',
  footnote: 'var(--font-sans)',
  headline: 'var(--font-sans)',
  subheadline: 'var(--font-sans)',
  title1: 'var(--font-sans)',
  title2: 'var(--font-sans)',
  title3: 'var(--font-sans)',
  monospace: 'var(--font-mono)',
  custom: 'var(--font-sans)',
}

export const COLOR_TOKENS: Record<ColorToken, string> = {
  primary: 'var(--label)',
  secondary: 'var(--label-secondary)',
  tertiary: 'var(--label-tertiary)',
  accent: 'var(--accent)',
  success: 'var(--success)',
  warning: 'var(--warning)',
  danger: 'var(--danger)',
  label: 'var(--label)',
  custom: 'var(--label)',
}

export function colorValue(token: ColorToken, hex?: string): string {
  if (token === 'custom' && hex) return hex
  return COLOR_TOKENS[token]
}

export function paddingStyle(padding?: Padding): string {
  if (!padding) return ''
  return `padding:${padding.top}px ${padding.right}px ${padding.bottom}px ${padding.left}px`
}

/** The CSS for a text element. */
export function textStyle(element: TextElement): React.CSSProperties {
  const { style } = element
  const size = style.font === 'custom' ? (style.size ?? 16) : FONT_SIZES[style.font]

  return {
    fontFamily: FONT_FAMILIES[style.font],
    fontSize: `${size}px`,
    fontWeight: FONT_WEIGHTS[style.weight],
    fontStyle: style.italic ? 'italic' : 'normal',
    color: colorValue(style.color, style.colorHex),
    textAlign: style.alignment,
    lineHeight: 1.25,
    ...(style.lineLimit
      ? {
          display: '-webkit-box',
          WebkitLineClamp: style.lineLimit,
          WebkitBoxOrient: 'vertical' as const,
          overflow: 'hidden',
        }
      : {}),
  }
}

/** The CSS for a container element. */
export function containerStyle(
  element: Extract<ElementNode, { type: 'container' }>,
): React.CSSProperties {
  return {
    display: 'flex',
    flexDirection: element.axis === 'horizontal' ? 'row' : 'column',
    gap: `${element.spacing}px`,
    alignItems:
      element.alignment === 'center'
        ? 'center'
        : element.alignment === 'end'
          ? 'flex-end'
          : 'flex-start',
    justifyContent:
      element.alignment === 'center'
        ? 'center'
        : element.alignment === 'end'
          ? 'flex-end'
          : 'flex-start',
    width: element.axis === 'horizontal' ? '100%' : undefined,
  }
}
