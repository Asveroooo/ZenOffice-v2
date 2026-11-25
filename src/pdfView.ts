import * as pdfjs from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

export type PdfView = {
  pageCount: number
  destroy(): void
}

const STEPS = [0.5, 0.75, 1, 1.25, 1.5, 2, 3]
const MAX_PX = 4096

export async function mountPdfView(host: HTMLElement, buffer: ArrayBuffer): Promise<PdfView> {
  const task = pdfjs.getDocument({ data: new Uint8Array(buffer.slice(0)) })
  const pdf = await task.promise
  const dpr0 = Math.min(window.devicePixelRatio || 1, 2)
  const baseW = Math.max(host.clientWidth - 24, 200)

  const root = document.createElement('div')
  root.className = 'pdfv-root'
  root.style.cssText = 'position:relative;height:100%;width:100%'
  const wrap = document.createElement('div')
  wrap.className = 'pdfv-scroll'
  wrap.style.cssText = 'position:relative;height:100%;overflow:auto;padding:12px 0 88px;box-sizing:border-box;display:flex;flex-direction:column'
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

  const first = await pdf.getPage(1)
  const fv = first.getViewport({ scale: 1 })
  let zoom = 1
  let gen = 0
  let dead = false
  let done = new Set<number>()
  let slots: HTMLDivElement[] = []
  let io: IntersectionObserver | null = null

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
      const w = Math.floor(vp.width / dpr)
      const h = Math.floor(vp.height / dpr)
      canvas.style.width = w + 'px'
      canvas.style.height = h + 'px'
      slot.style.width = w + 'px'
      slot.style.height = h + 'px'
      slot.appendChild(canvas)
      await page.render({ canvas, viewport: vp }).promise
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
    wrap.replaceChildren()
    slots = []
    const width = Math.floor(baseW * zoom)
    const h = Math.floor((width / fv.width) * fv.height)
    io = new IntersectionObserver(
      (entries) => {
        for (const en of entries) if (en.isIntersecting) void render(en.target as HTMLDivElement, g)
      },
      { root: wrap, rootMargin: '600px 0px' }
    )
    for (let n = 1; n <= pdf.numPages; n++) {
      const slot = document.createElement('div')
      slot.dataset.n = String(n)
      slot.style.cssText = `flex:none;width:${width}px;height:${h}px;margin:0 auto 12px;background:#fff`
      wrap.appendChild(slot)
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

  const setZoom = (z: number) => {
    const ratio = wrap.scrollHeight ? wrap.scrollTop / wrap.scrollHeight : 0
    zoom = z
    build()
    wrap.scrollTop = ratio * wrap.scrollHeight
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

  build()
  updPage()

  return {
    pageCount: pdf.numPages,
    destroy() {
      dead = true
      gen++
      io?.disconnect()
      wrap.removeEventListener('scroll', onScroll)
      if (raf) cancelAnimationFrame(raf)
      root.remove()
      void task.destroy()
    }
  }
}
