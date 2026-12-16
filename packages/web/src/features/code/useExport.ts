/**
 * Export helpers — copy the generated script to the clipboard or download it
 * as a `.js` file.
 */

import { useCallback, useState } from 'react'

export type ExportState = 'idle' | 'copied' | 'downloaded' | 'error'

export function useExport() {
  const [state, setState] = useState<ExportState>('idle')

  const copy = useCallback(async (code: string) => {
    try {
      await navigator.clipboard.writeText(code)
      setState('copied')
      window.setTimeout(() => setState('idle'), 2200)
      return true
    } catch {
      // Fall back to a hidden textarea for browsers without clipboard access.
      const textarea = document.createElement('textarea')
      textarea.value = code
      textarea.style.position = 'fixed'
      textarea.style.opacity = '0'
      document.body.appendChild(textarea)
      textarea.select()
      const ok = document.execCommand('copy')
      document.body.removeChild(textarea)
      setState(ok ? 'copied' : 'error')
      window.setTimeout(() => setState('idle'), 2200)
      return ok
    }
  }, [])

  const download = useCallback((code: string, fileName: string) => {
    try {
      const blob = new Blob([code], { type: 'text/javascript;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = fileName
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
      setState('downloaded')
      window.setTimeout(() => setState('idle'), 2200)
      return true
    } catch {
      setState('error')
      window.setTimeout(() => setState('idle'), 2200)
      return false
    }
  }, [])

  return { state, copy, download }
}

/** Turn a project name into a safe file name. */
export function toFileName(name: string): string {
  const cleaned = name
    .trim()
    .replace(/[^a-zA-Z0-9-_ ]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
  return `${cleaned || 'widget'}.js`
}
