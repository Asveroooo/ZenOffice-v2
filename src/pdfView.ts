import * as pdfjs from 'pdfjs-dist'
import { tr } from './tx'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

export type PdfView = {
  pageCount: number
  destroy(): void
}

const STEPS = [0.5, 0.75, 1, 1.25, 1.5, 2, 3]
const ZMIN = STEPS[0]
const ZMAX = STEPS[STEPS.length - 1]
const MAX_PX = 4096
const EASE = 'transform 220ms cubic-bezier(.2,.8,.2,1)'

export async function mountPdfView(host: HTMLElement, buffer: ArrayBuffer, onSave?: () => Promise<void>): Promise<PdfView> {
  const task = pdfjs.getDocument({ data: new Uint8Array(buffer.slice(0)) })
  const pdf = await task.promise
  const dpr0 = Math.min(window.devicePixelRatio || 1, 2)
  const baseW = Math.max(host.clientWidth - 24, 200)

  const root = document.createElement('div')
  root.className = 'pdfv-root'
  root.style.cssText = 'position:relative;height:100%;width:100%'
  const wrap = document.createElement('div')
  wrap.className = 'pdfv-scroll'
  wrap.style.cssText = 'position:relative;height:100%;overflow:auto;padding:12px 0 88px;box-sizing:border-box;touch-action:pan-x pan-y;overscroll-behavior:contain'
  const inner = document.createElement('div')
  inner.className = 'pdfv-inner'
  inner.style.cssText = 'display:flex;flex-direction:column;width:max-content;min-width:100%'
  wrap.appendChild(inner)
  const bar = document.createElement('div')
  bar.className = 'pdfv-bar'
  bar.style.cssText = 'position:absolute;left:50%;bottom:16px;transform:translateX(-50%);display:flex;align-items:center;gap:2px;padding:4px 10px;border-radius:999px;background:rgba(30,30,32,.94);color:#fff;font:13px system-ui,sans-serif;box-shadow:0 2px 12px rgba(0,0,0,.45);z-index:2;white-space:nowrap'
  root.appendChild(wrap)
  root.appendChild(bar)
  host.appendChild(root)

  const mkBtn = (label: string, w: number) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.textContent = label
    b.style.cssText = `min-width:${w}px;height:40px;border:0;border-radius:20px;background:transparent;color:inherit;font:inherit;font-size:${label.length > 1 ? 13 : 22}px;touch-action:manipulation;padding:0 6px`
    bar.appendChild(b)
    return b
  }
  const bMinus = mkBtn('-', 40)
  const bPct = mkBtn('100%', 52)
  const bPlus = mkBtn('+', 40)
  const sep = document.createElement('span')
  sep.style.cssText = 'width:1px;height:20px;background:rgba(255,255,255,.25);margin:0 8px'
  bar.appendChild(sep)
  const pageLbl = document.createElement('span')
  pageLbl.style.cssText = 'min-width:56px;text-align:center'
  bar.appendChild(pageLbl)

  if (onSave) {
    const sep2 = sep.cloneNode() as HTMLSpanElement
    bar.appendChild(sep2)
    const bSave = mkBtn('', 40)
    bSave.className = 'pdfv-save'
    bSave.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3h11l5 5v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M7 3v5h8V3M7 21v-7h10v7"/></svg>'
    bSave.style.display = 'flex'
    bSave.style.alignItems = 'center'
    bSave.style.justifyContent = 'center'
    bSave.setAttribute('aria-label', tr('save'))
    bSave.animate([{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' })
    bSave.onclick = async () => {
      if (bSave.disabled) return
      bSave.disabled = true
      bSave.animate([{ transform: 'scale(1)' }, { transform: 'scale(.82)' }, { transform: 'scale(1)' }], { duration: 200, easing: 'ease-out' })
      const pulse = bSave.animate([{ opacity: 1 }, { opacity: 0.35 }, { opacity: 1 }], { duration: 700, iterations: Infinity })
      try {
        await onSave()
      } finally {
        pulse.cancel()
        bSave.disabled = false
      }
    }
  }

  const first = await pdf.getPage(1)
  const fv = first.getViewport({ scale: 1 })
  let zoom = 1
  let gen = 0
  let dead = false
  let done = new Set<number>()
  let slots: HTMLDivElement[] = []
  let io: IntersectionObserver | null = null
  const canvases = new Map<number, HTMLCanvasElement>()

  const render = async (slot: HTMLDivElement, g: number) => {
    const n = Number(slot.dataset.n)
    if (dead || g !== gen || done.has(n)) return
    done.add(n)
    try {
      const page = await pdf.getPage(n)
      if (dead || g !== gen) return
      const width = baseW * zoom
      const base = page.getViewport({ scale: 1 })
      const css = width / base.width
      const dpr = Math.min(dpr0, MAX_PX / width)
      const vp = page.getViewport({ scale: css * dpr })
      const canvas = document.createElement('canvas')
      canvas.width = Math.floor(vp.width)
      canvas.height = Math.floor(vp.height)
      canvas.style.width = '100%'
      canvas.style.height = '100%'
      canvas.style.display = 'block'
      await page.render({ canvas, viewport: vp }).promise
      if (dead || g !== gen) return
      slot.style.height = (width * base.height) / base.width + 'px'
      slot.replaceChildren(canvas)
      canvases.set(n, canvas)
    } catch (e) {
      if (g === gen) done.delete(n)
      console.error('[pdfView] gagal render halaman', n, e)
    }
  }

  const build = () => {
    gen++
    const g = gen
    io?.disconnect()
    done = new Set()
    inner.replaceChildren()
    slots = []
    const width = baseW * zoom
    const h = (width / fv.width) * fv.height
    const gap = 12 * zoom
    wrap.style.paddingTop = gap + 'px'
    io = new IntersectionObserver(
      (entries) => {
        for (const en of entries) if (en.isIntersecting) void render(en.target as HTMLDivElement, g)
      },
      { root: wrap, rootMargin: '600px 0px' }
    )
    for (let n = 1; n <= pdf.numPages; n++) {
      const slot = document.createElement('div')
      slot.dataset.n = String(n)
      slot.style.cssText = `flex:none;width:${width}px;height:${h}px;margin:0 auto ${gap}px;background:#fff`
      const old = canvases.get(n)
      if (old) {
        old.style.width = '100%'
        old.style.height = '100%'
        old.style.display = 'block'
        slot.appendChild(old)
      }
      inner.appendChild(slot)
      slots.push(slot)
      io.observe(slot)
    }
    bPct.textContent = Math.round(zoom * 100) + '%'
  }

  const curPage = () => {
    const y = wrap.scrollTop + wrap.clientHeight / 3
    let c = 1
    for (const s of slots) {
      if (s.offsetTop <= y) c = Number(s.dataset.n)
      else break
    }
    return c
  }
  const updPage = () => { pageLbl.textContent = curPage() + ' / ' + pdf.numPages }

  const setZoom = (z: number, f?: { x: number; y: number }) => {
    const r = z / zoom
    const ratio = wrap.scrollHeight ? wrap.scrollTop / wrap.scrollHeight : 0
    const sl = wrap.scrollLeft
    const st = wrap.scrollTop
    const x0 = slots[0] ? slots[0].offsetLeft : 0
    zoom = z
    build()
    if (f) {
      const x1 = slots[0] ? slots[0].offsetLeft : 0
      wrap.scrollLeft = (sl + f.x - x0) * r + x1 - f.x
      wrap.scrollTop = (st + f.y) * r - f.y
    } else {
      wrap.scrollTop = ratio * wrap.scrollHeight
    }
    updPage()
  }
  bMinus.onclick = () => { const p = STEPS.filter((s) => s < zoom - 0.001); if (p.length) setZoom(p[p.length - 1]) }
  bPlus.onclick = () => { const n = STEPS.find((s) => s > zoom + 0.001); if (n) setZoom(n) }
  bPct.onclick = () => setZoom(1)

  let raf = 0
  const onScroll = () => {
    if (raf) return
    raf = requestAnimationFrame(() => { raf = 0; updPage() })
  }
  wrap.addEventListener('scroll', onScroll, { passive: true })

  const clamp = (z: number) => Math.min(Math.max(z, ZMIN), ZMAX)
  const setOrigin = (fx: number, fy: number) => {
    inner.style.transformOrigin = `${wrap.scrollLeft + fx - inner.offsetLeft}px ${wrap.scrollTop + fy - inner.offsetTop}px`
  }
  const clearFx = () => {
    inner.style.transition = ''
    inner.style.transform = ''
    inner.style.transformOrigin = ''
    inner.style.willChange = ''
    wrap.style.overflow = 'auto'
  }

  let pin: { d0: number; s: number; fx: number; fy: number } | null = null
  let pinRaf = 0
  let multi = false
  let moved = false
  let t0 = 0
  let sx = 0
  let sy = 0
  let lastT = 0
  let lastX = 0
  let lastY = 0
  let anim = false
  let animTimer: ReturnType<typeof setTimeout> | 0 = 0

  const dist = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY)

  const finishPinch = () => {
    const p = pin
    pin = null
    if (pinRaf) { cancelAnimationFrame(pinRaf); pinRaf = 0 }
    clearFx()
    if (!p) return
    const nz = clamp(zoom * p.s)
    if (Math.abs(nz - zoom) > 0.02) setZoom(nz, { x: p.fx, y: p.fy })
    else bPct.textContent = Math.round(zoom * 100) + '%'
  }

  const doubleTap = (cx: number, cy: number) => {
    const r = wrap.getBoundingClientRect()
    const fx = cx - r.left
    const fy = cy - r.top
    const nz = zoom < 1.4 ? 2 : 1
    anim = true
    wrap.style.overflow = 'hidden'
    inner.style.willChange = 'transform'
    inner.style.transition = 'none'
    setOrigin(fx, fy)
    void inner.offsetWidth
    inner.style.transition = EASE
    inner.style.transform = `scale(${nz / zoom})`
    bPct.textContent = Math.round(nz * 100) + '%'
    animTimer = setTimeout(() => {
      animTimer = 0
      if (dead) return
      clearFx()
      anim = false
      setZoom(nz, { x: fx, y: fy })
    }, 240)
  }

  const onTouchStart = (e: TouchEvent) => {
    if (anim) return
    if (e.touches.length === 1) {
      t0 = Date.now()
      sx = e.touches[0].clientX
      sy = e.touches[0].clientY
      moved = false
    } else if (e.touches.length >= 2) {
      multi = true
      lastT = 0
      if (e.touches.length === 2 && !pin) {
        const d0 = dist(e.touches)
        if (d0 >= 10) {
          pin = { d0, s: 1, fx: wrap.clientWidth / 2, fy: 0 }
          inner.style.transition = 'none'
          inner.style.willChange = 'transform'
          setOrigin(pin.fx, pin.fy)
          wrap.style.overflow = 'hidden'
        }
      }
    }
  }
  const onTouchMove = (e: TouchEvent) => {
    if (pin && e.touches.length >= 2) {
      if (e.cancelable) e.preventDefault()
      pin.s = Math.min(Math.max(dist(e.touches) / pin.d0, ZMIN / zoom), ZMAX / zoom)
      if (!pinRaf) {
        pinRaf = requestAnimationFrame(() => {
          pinRaf = 0
          const p = pin
          if (!p) return
          inner.style.transform = `scale(${p.s})`
          bPct.textContent = Math.round(zoom * p.s * 100) + '%'
        })
      }
      return
    }
    if (e.touches.length === 1 && Math.hypot(e.touches[0].clientX - sx, e.touches[0].clientY - sy) > 10) moved = true
  }
  const onTouchEnd = (e: TouchEvent) => {
    if (pin) {
      if (e.touches.length >= 2) return
      finishPinch()
      if (e.touches.length === 0) multi = false
      return
    }
    if (e.touches.length > 0) return
    const t = e.changedTouches[0]
    const now = Date.now()
    if (!multi && !moved && !anim && t && now - t0 < 250) {
      if (now - lastT < 300 && Math.hypot(t.clientX - lastX, t.clientY - lastY) < 40) {
        lastT = 0
        doubleTap(t.clientX, t.clientY)
      } else {
        lastT = now
        lastX = t.clientX
        lastY = t.clientY
      }
    }
    multi = false
  }
  const onTouchCancel = () => {
    if (pin) finishPinch()
    multi = false
    lastT = 0
  }
  wrap.addEventListener('touchstart', onTouchStart, { passive: true })
  wrap.addEventListener('touchmove', onTouchMove, { passive: false })
  wrap.addEventListener('touchend', onTouchEnd, { passive: true })
  wrap.addEventListener('touchcancel', onTouchCancel, { passive: true })

  build()
  updPage()

  return {
    pageCount: pdf.numPages,
    destroy() {
      dead = true
      gen++
      io?.disconnect()
      wrap.removeEventListener('scroll', onScroll)
      wrap.removeEventListener('touchstart', onTouchStart)
      wrap.removeEventListener('touchmove', onTouchMove)
      wrap.removeEventListener('touchend', onTouchEnd)
      wrap.removeEventListener('touchcancel', onTouchCancel)
      if (raf) cancelAnimationFrame(raf)
      if (pinRaf) cancelAnimationFrame(pinRaf)
      if (animTimer) clearTimeout(animTimer)
      canvases.clear()
      root.remove()
      void task.destroy()
    }
  }
}
