import type { ElementNode } from '@scriptetl/shared'
import {
  createChartElement,
  createId,
  createTableElement,
  DEFAULT_CHART_STYLE,
} from '@scriptetl/shared'

import {
  IconChart,
  IconColumns,
  IconGauge,
  IconGrid,
  IconImage,
  IconLineChart,
  IconRows,
  IconTable,
  IconText,
} from '../../components/icons'

export type PaletteAction =
  | 'text'
  | 'image'
  | 'spacer'
  | 'divider'
  | 'vstack'
  | 'hstack'
  | 'barChart'
  | 'lineChart'
  | 'heatmap'
  | 'gauge'
  | 'table'

export function createElement(action: PaletteAction): ElementNode {
  switch (action) {
    case 'text':
      return {
        id: createId('el'),
        type: 'text',
        content: { kind: 'literal', value: 'Text' },
        style: {
          font: 'body',
          weight: 'regular',
          italic: false,
          color: 'primary',
          alignment: 'left',
        },
      }
    case 'image':
      return {
        id: createId('el'),
        type: 'image',
        style: { cornerRadius: 8, fit: 'fit', opacity: 1 },
      }
    case 'spacer':
      return { id: createId('el'), type: 'spacer' }
    case 'divider':
      return { id: createId('el'), type: 'divider', color: 'tertiary' }
    case 'vstack':
      return {
        id: createId('el'),
        type: 'container',
        axis: 'vertical',
        spacing: 6,
        alignment: 'start',
        children: [],
      }
    case 'hstack':
      return {
        id: createId('el'),
        type: 'container',
        axis: 'horizontal',
        spacing: 6,
        alignment: 'center',
        children: [],
      }
    case 'barChart':
      return createChartElement({ id: createId('el'), kind: 'bar' })
    case 'lineChart':
      return createChartElement({ id: createId('el'), kind: 'line' })
    case 'heatmap':
      return createChartElement({ id: createId('el'), kind: 'heatmap' })
    case 'gauge':
      return createChartElement({
        id: createId('el'),
        kind: 'gauge',
        style: { ...DEFAULT_CHART_STYLE, width: 160, height: 110 },
      })
    case 'table':
      return createTableElement({ id: createId('el') })
  }
}

/** The elements that can be added to a stack. */
export const PALETTE_ACTIONS: Array<{
  action: PaletteAction
  label: string
  icon: React.ReactNode
}> = [
  { action: 'text', label: 'Text', icon: <IconText size={15} /> },
  { action: 'image', label: 'Image', icon: <IconImage size={15} /> },
  { action: 'vstack', label: 'Stack', icon: <IconRows size={15} /> },
  { action: 'hstack', label: 'Row', icon: <IconColumns size={15} /> },
  { action: 'spacer', label: 'Spacer', icon: <span className="element-palette__spacer" /> },
  { action: 'divider', label: 'Divider', icon: <span className="element-palette__divider" /> },
]

/** The charts that can be added to a stack. */
export const CHART_ACTIONS: Array<{
  action: PaletteAction
  label: string
  icon: React.ReactNode
}> = [
  { action: 'barChart', label: 'Bar chart', icon: <IconChart size={15} /> },
  { action: 'lineChart', label: 'Line chart', icon: <IconLineChart size={15} /> },
  { action: 'heatmap', label: 'Heatmap', icon: <IconGrid size={15} /> },
  { action: 'gauge', label: 'Gauge', icon: <IconGauge size={15} /> },
  { action: 'table', label: 'Table', icon: <IconTable size={15} /> },
]
