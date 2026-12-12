import { useLayoutEffect, useRef } from 'react'

// ZO-FLIP: saat zoom berubah, tile meluncur dari posisi lama ke posisi baru
type Pos = { x: number; y: number; w: number }

export function useZoomFlip(zoom: number, selector: string): void {
  const seen = useRef(new WeakMap<Element, Pos>())
  const last = useRef(zoom)
  useLayoutEffect(() => {
    const changed = last.current !== zoom
    last.current = zoom
    document.querySelectorAll<HTMLElement>(selector).forEach((el) => {
      const now = { x: el.offsetLeft + el.offsetWidth / 2, y: el.offsetTop + el.offsetHeight / 2, w: el.offsetWidth }
      const old = seen.current.get(el)
      seen.current.set(el, now)
      if (!changed || !old || !now.w) return
      const t = getComputedStyle(el).transform
      const m = t === 'none' ? new DOMMatrix() : new DOMMatrix(t)
      const dx = old.x + m.e - now.x
      const dy = old.y + m.f - now.y
      const s = (old.w * m.a) / now.w
      el.getAnimations().forEach((a) => {
        if (a.id === 'zo-flip') a.cancel()
      })
      const anim = el.animate(
        [{ transform: `translate(${dx}px, ${dy}px) scale(${s})` }, { transform: 'translate(0px, 0px) scale(1)' }],
        { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' }
      )
      anim.id = 'zo-flip'
    })
  })
}
