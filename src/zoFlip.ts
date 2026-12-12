import { useLayoutEffect, useRef } from 'react'

// ZO-FLIP2: tile meluncur ke posisi baru hanya saat jumlah kolom grid berubah
type Pos = { x: number; y: number }

export function useZoomFlip(zoom: number, selector: string): void {
  const seen = useRef(new WeakMap<Element, Pos>())
  const prev = useRef({ zoom, cols: 0 })
  useLayoutEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>(selector))
    const grid = els[0]?.closest('.fp-grid')
    const cols = grid ? getComputedStyle(grid).gridTemplateColumns.split(' ').length : 0
    const before = prev.current
    prev.current = { zoom, cols }
    const jump = before.zoom !== zoom && before.cols > 0 && cols > 0 && before.cols !== cols
    els.forEach((el) => {
      const now = { x: el.offsetLeft + el.offsetWidth / 2, y: el.offsetTop }
      const old = seen.current.get(el)
      seen.current.set(el, now)
      if (!jump || !old) return
      const t = getComputedStyle(el).transform
      const m = t === 'none' ? new DOMMatrix() : new DOMMatrix(t)
      const dx = old.x + m.e - now.x
      const dy = old.y + m.f - now.y
      const s = (before.zoom / zoom) * m.a
      el.getAnimations().forEach((a) => {
        if (a.id === 'zo-flip') a.cancel()
      })
      const anim = el.animate(
        [
          { transformOrigin: '50% 0', transform: `translate(${dx}px, ${dy}px) scale(${s})` },
          { transformOrigin: '50% 0', transform: 'translate(0px, 0px) scale(1)' }
        ],
        { duration: 300, easing: 'cubic-bezier(.25,.8,.25,1)' }
      )
      anim.id = 'zo-flip'
    })
  })
}
