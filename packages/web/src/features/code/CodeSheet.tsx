/**
 * The code sheet.
 *
 * The generated script opens in a sheet that covers the editor, so there is
 * room to read it, copy it, or save it.
 */

import { useEffect, useRef } from 'react'

import { IconCheck, IconClose, IconCopy, IconDownload } from '../../components/icons'
import { Button } from '../../components/ui'
import { CodeView } from './CodeView'
import { useExport } from './useExport'
import './CodeSheet.css'

export interface CodeSheetProps {
  code: string
  fileName: string
  onClose: () => void
}

export function CodeSheet({ code, fileName, onClose }: CodeSheetProps) {
  const { state, copy, download } = useExport()
  const closeRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    closeRef.current?.focus()
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  return (
    <div className="code-sheet" role="dialog" aria-modal="true" aria-label="Generated code">
      <div className="code-sheet__backdrop" onClick={onClose} aria-hidden />

      <div className="code-sheet__panel">
        <header className="code-sheet__header">
          <div className="code-sheet__titles">
            <h2 className="code-sheet__title">Generated script</h2>
            <p className="code-sheet__subtitle">{fileName}</p>
          </div>
          <div className="code-sheet__actions">
            <Button
              variant="gray"
              size="sm"
              icon={state === 'copied' ? <IconCheck size={15} /> : <IconCopy size={15} />}
              onClick={() => void copy(code)}
            >
              {state === 'copied' ? 'Copied' : 'Copy'}
            </Button>
            <Button
              variant="filled"
              size="sm"
              icon={state === 'downloaded' ? <IconCheck size={15} /> : <IconDownload size={15} />}
              onClick={() => download(code, fileName)}
            >
              {state === 'downloaded' ? 'Saved' : 'Download'}
            </Button>
            <button
              ref={closeRef}
              type="button"
              className="code-sheet__close"
              onClick={onClose}
              aria-label="Close"
            >
              <IconClose size={16} />
            </button>
          </div>
        </header>

        <div className="code-sheet__body">
          <CodeView code={code} />
        </div>

        <footer className="code-sheet__footer">
          <p>
            Paste this into a new script in the Scriptable app, then add it to your Home Screen
            widget.
          </p>
        </footer>
      </div>
    </div>
  )
}
