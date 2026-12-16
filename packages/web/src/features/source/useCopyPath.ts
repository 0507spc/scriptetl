/**
 * Copying a field path.
 *
 * The path is what binds an element to a field, and what a `{{template}}`
 * uses — so it is worth being able to take a copy of it.
 */

import { useCallback, useEffect, useRef, useState } from 'react'

export function useCopyPath(): {
  copied: string | null
  copyPath: (path: string) => Promise<void>
} {
  const [copied, setCopied] = useState<string | null>(null)
  const timer = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current)
    }
  }, [])

  const copyPath = useCallback(async (path: string) => {
    try {
      await navigator.clipboard.writeText(path)
    } catch {
      // Clipboard access can be refused; the field path is still shown in the
      // inspector, so this is not worth reporting.
    }

    setCopied(path)
    if (timer.current !== null) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setCopied(null), 1800)
  }, [])

  return { copied, copyPath }
}
