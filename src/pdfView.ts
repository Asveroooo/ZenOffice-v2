import * as pdfjs from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

export type PdfView = {
  pageCount: number
  destroy(): void
}

export async function mountPdfView(host: HTMLElement, buffer: ArrayBuffer): Promise<PdfView> {
  const task = pdfjs.getDocument({ data: new Uint8Array(buffer.slice(0)) })
  const pdf = await task.promise
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const width = Math.max(host.clientWidth - 24, 200)
  const wrap = document.createElement('div')
  wrap.className = 'pdfv-scroll'
  wrap.style.cssText = 'height:100%;overflow:auto;padding:12px 0;box-sizing:border-box'
  host.appendChild(wrap)

  const first = await pdf.getPage(1)
  const fv = first.getViewport({ scale: 1 })
  const phH = Math.floor((width / fv.width) * fv.height)
  let dead = false
  const done = new Set<number>()

  const render = async (slot: HTMLDivElement) => {
    const n = Number(slot.dataset.n)
    if (dead || done.has(n)) return
    done.add(n)
    try {
      const page = await pdf.getPage(n)
      const base = page.getViewport({ scale: 1 })
      const vp = page.getViewport({ scale: (width / base.width) * dpr })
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
      done.delete(n)
      console.error('[pdfView] gagal render halaman', n, e)
    }
  }

  const io = new IntersectionObserver(
    (entries) => {
      for (const en of entries) if (en.isIntersecting) void render(en.target as HTMLDivElement)
    },
    { root: wrap, rootMargin: '600px 0px' }
  )

  for (let n = 1; n <= pdf.numPages; n++) {
    const slot = document.createElement('div')
    slot.dataset.n = String(n)
    slot.style.cssText = `width:${width}px;height:${phH}px;margin:0 auto 12px;background:#fff`
    wrap.appendChild(slot)
    io.observe(slot)
  }

  return {
    pageCount: pdf.numPages,
    destroy() {
      dead = true
      io.disconnect()
      wrap.remove()
      void task.destroy()
    }
  }
}
