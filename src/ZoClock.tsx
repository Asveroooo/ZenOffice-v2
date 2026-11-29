import { useEffect, useState } from 'react'
import { tr, useTx } from './tx'
import { useMountTransition } from './useMountTransition'

export function ZoClock({ on }: { on: boolean }) {
  useTx()
  const { mounted, visible } = useMountTransition(on, 220)
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    if (!mounted) return
    setNow(new Date())
    const id = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(id)
  }, [mounted])
  if (!mounted) return null
  const loc = tr('dateLoc')
  let time = ''
  let date = ''
  try {
    time = now.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    date = now.toLocaleDateString(loc, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
  } catch {
    time = now.toLocaleTimeString()
    date = now.toLocaleDateString()
  }
  return (
    <span className={'zo-clock' + (visible ? ' in' : '')}>
      <span aria-hidden="true"> · </span>
      {time}
      <span aria-hidden="true"> · </span>
      {date}
    </span>
  )
}
