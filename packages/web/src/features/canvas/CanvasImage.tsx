/**
 * An image element in the preview.
 *
 * A URL that does not load is reported rather than silently left blank, so a
 * broken source is obvious in the preview.
 */

import type { ElementNode } from '@scriptetl/shared'
import { useState } from 'react'

import './CanvasElement.css'

export function CanvasImage({
  node,
  values,
}: {
  node: Extract<ElementNode, { type: 'image' }>
  values: Record<string, string>
}) {
  const [failed, setFailed] = useState(false)
  const src = node.urlFromField ? values[node.urlFromField] : node.url

  if (!src || failed) {
    return (
      <div className="canvas-image canvas-image--empty" style={imageBoxStyle(node)}>
        <span className="canvas-image__message">
          {failed ? 'Could not load the image' : 'No image source'}
        </span>
        {src ? <span className="canvas-image__url">{src}</span> : null}
      </div>
    )
  }

  return (
    <img
      className="canvas-image"
      src={src}
      alt=""
      style={imageBoxStyle(node)}
      draggable={false}
      onError={() => setFailed(true)}
    />
  )
}

function imageBoxStyle(node: Extract<ElementNode, { type: 'image' }>): React.CSSProperties {
  return {
    width: node.style.width ? `${node.style.width}px` : '100%',
    height: node.style.height ? `${node.style.height}px` : 'auto',
    borderRadius: `${node.style.cornerRadius}px`,
    opacity: node.style.opacity,
    objectFit:
      node.style.fit === 'fill' ? 'fill' : node.style.fit === 'stretch' ? 'fill' : 'contain',
  }
}
