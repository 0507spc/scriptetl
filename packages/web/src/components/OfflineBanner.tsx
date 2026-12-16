import { useEffect, useState } from 'react'

import { IconWarning } from './icons'
import './OfflineBanner.css'

/**
 * Shown when the device loses its connection, so a failed request is not a
 * mystery.
 */
export function OfflineBanner() {
  const [offline, setOffline] = useState(() =>
    typeof navigator === 'undefined' ? false : !navigator.onLine,
  )

  useEffect(() => {
    const goOffline = () => setOffline(true)
    const goOnline = () => setOffline(false)

    window.addEventListener('offline', goOffline)
    window.addEventListener('online', goOnline)
    return () => {
      window.removeEventListener('offline', goOffline)
      window.removeEventListener('online', goOnline)
    }
  }, [])

  if (!offline) return null

  return (
    <div className="offline-banner" role="status">
      <IconWarning size={14} />
      <span>You are offline. Changes are saved locally and will sync when you reconnect.</span>
    </div>
  )
}
