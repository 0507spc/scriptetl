/**
 * Sharing.
 *
 * A project can be published to a link so other people can open it — or copy
 * the source on its own — without an account.
 */

import { useEffect, useRef, useState } from 'react'

import { IconCheck, IconCopy, IconLink } from '../../components/icons'
import { Button } from '../../components/ui'
import { setProjectShared } from '../../lib/projects'
import './ShareButton.css'

export function ShareButton({ projectId }: { projectId: string | null }) {
  const [open, setOpen] = useState(false)
  const [isPublic, setIsPublic] = useState(false)
  const [shareToken, setShareToken] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const containerRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  const toggle = async () => {
    if (!projectId) return
    const next = !isPublic
    try {
      const project = await setProjectShared(projectId, next)
      setIsPublic(project.isPublic)
      setShareToken(project.shareToken)
    } catch {
      // Leave the state untouched when the request fails.
    }
  }

  const link = shareToken ? `${window.location.origin}/shared/${shareToken}` : ''

  const copyLink = async () => {
    if (!link) return
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="share" ref={containerRef}>
      <Button
        variant="plain"
        size="sm"
        icon={<IconLink size={16} />}
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        disabled={!projectId}
      >
        Share
      </Button>

      {open ? (
        <div className="share__popover" role="dialog" aria-label="Share this widget">
          <p className="share__title">Share this widget</p>
          <p className="share__message">
            {isPublic
              ? 'Anyone with the link can view a copy of this widget.'
              : 'Publish a read-only copy that anyone with the link can open.'}
          </p>

          <Button
            variant={isPublic ? 'gray' : 'filled'}
            size="sm"
            fullWidth
            onClick={() => void toggle()}
          >
            {isPublic ? 'Stop sharing' : 'Create share link'}
          </Button>

          {isPublic && link ? (
            <div className="share__link">
              <input className="share__link-field" readOnly value={link} aria-label="Share link" />
              <button
                type="button"
                className="share__copy"
                onClick={() => void copyLink()}
                aria-label="Copy the share link"
              >
                {copied ? <IconCheck size={14} /> : <IconCopy size={14} />}
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
