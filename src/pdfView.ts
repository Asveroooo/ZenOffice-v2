import * as pdfjs from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { tr } from './tx'

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

export type PdfView = {
  pageCount: number
  destroy(): void
}

const STEPS = [0.5, 0.75, 1, 1.25, 1.5, 2, 3]
const ZMIN = STEPS[0]
const ZMAX = STEPS[STEPS.length - 1]
const MAX_PX = 4096
const U = 1.25 // skala UI ONLYOFFICE (pixel-ratio__1_25)
const px = (n: number) => Math.round(n * U * 100) / 100 + 'px'
const EASE = 'transform 220ms cubic-bezier(.2,.8,.2,1)'
const ACC = '#c8575a'
const LINE = 'var(--pv-line)'
const PAL: Record<string, Record<string, string>> = {
  light: { hdr: '#e9eaee', canvas: '#e9eaee', card: '#ffffff', text: '#1f2328', line: '#e3e5e8', press: '#e1e5ea', ctl: '#d5d8dd', menu: '#ffffff', shadow: 'rgba(0,0,0,.18)' },
  dark: { hdr: '#272727', canvas: '#272727', card: '#2c2c2c', text: '#e6e6e6', line: '#3a3a3a', press: '#444444', ctl: '#4a4a4a', menu: '#383838', shadow: 'rgba(0,0,0,.5)' }
}

const IC: Record<string, string> = {
  save: '<path d="M5 3h11l5 5v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M7 3v5h8V3M7 21v-7h10v7"/>',
  print: '<path d="M6 9V3h12v6"/><rect x="4" y="9" width="16" height="8" rx="2"/><path d="M7 14h10v7H7z"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>',
  cut: '<circle cx="6" cy="18" r="3"/><circle cx="6" cy="6" r="3"/><path d="M20 4L8.1 15.9M14.5 14.5L20 20M8.1 8.1L12 12"/>',
  paste: '<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4h6v3H9z"/>',
  selall: '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><path d="M9 9h6v6H9z"/>',
  editpdf: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h6"/><path d="M14 3l5 5v2"/><path d="M8 12h6M8 16h3"/><path d="M21 14l-6 6-3 1 1-3 6-6z"/>',
  hand: '<path d="M8 13V6a1.5 1.5 0 0 1 3 0v5M11 11V4.5a1.5 1.5 0 0 1 3 0V11M14 11V6a1.5 1.5 0 0 1 3 0v8c0 4-2.5 7-6.5 7-3 0-4.5-1.5-6-4l-1.5-3a1.5 1.5 0 0 1 2.5-1.5L8 14"/>',
  select: '<path d="M5 3l14 8-6 2-2 6z"/>',
  first: '<path d="M6 5v14M18 6l-8 6 8 6"/>',
  prev: '<path d="M15 5l-7 7 7 7"/>',
  next: '<path d="M9 5l7 7-7 7"/>',
  last: '<path d="M18 5v14M6 6l8 6-8 6"/>',
  fitpage: '<path d="M5 9V6a1 1 0 0 1 1-1h3M15 5h3a1 1 0 0 1 1 1v3M19 15v3a1 1 0 0 1-1 1h-3M9 19H6a1 1 0 0 1-1-1v-3"/>',
  fitwidth: '<path d="M4 6v12M20 6v12M8 12h8M10 9l-3 3 3 3M14 9l3 3-3 3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  chev: '<path d="M6 9l6 6 6-6"/>',
  textbox: '<rect x="4" y="4" width="16" height="16" rx="1"/><path d="M8 8h8M12 8v9"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
  shape: '<circle cx="9" cy="9" r="5"/><rect x="11" y="11" width="9" height="9" rx="1"/>',
  inspage: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M12 11v6M9 14h6"/>',
  rotpage: '<path d="M20 12a8 8 0 1 1-2.5-5.8"/><path d="M20 4v5h-5"/>',
  delpage: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M9.5 12.5l5 5M14.5 12.5l-5 5"/>',
  highlight: '<path d="M9 15l7-7 3 3-7 7H9z"/><path d="M4 21h8"/>',
  underline: '<path d="M7 4v7a5 5 0 0 0 10 0V4M5 21h14"/>',
  strike: '<path d="M5 12h14M16 7a4 4 0 0 0-4-2c-2.5 0-4 1.2-4 3 0 4 8 2 8 6 0 1.8-1.6 3-4 3a4.5 4.5 0 0 1-4-2"/>',
  textfield: '<rect x="3" y="7" width="18" height="10" rx="2"/><path d="M7 11v2"/>',
  checkbox: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 12l3 3 5-6"/>',
  comment: '<path d="M4 5h16v11H9l-5 4z"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M8.5 12h.01M12 12h.01M15.5 12h.01"/>',
  heads: '<path d="M4 6h16M4 11h10M4 16h16M4 21h10"/>',
  thumbs: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/>'
}
const ico = (k: string, s = 22) =>
  `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${IC[k] || ''}</svg>`

type Mode = 'editing' | 'commenting' | 'viewing'
type TabId = 'file' | 'home' | 'insert' | 'forms' | 'comment' | 'view'
const TABS: Record<Mode, TabId[]> = {
  editing: ['file', 'home', 'insert', 'forms', 'comment', 'view'],
  commenting: ['file', 'home', 'comment', 'view'],
  viewing: ['file', 'home', 'view']
}
const TAB_KEY: Record<TabId, string> = { file: 'pvFile', home: 'pvHome', insert: 'pvInsert', forms: 'pvForms', comment: 'pvComment', view: 'pvView' }
const MODE_KEY: Record<Mode, string> = { editing: 'pvEditing', commenting: 'pvCommenting', viewing: 'pvViewing' }
const MODES: Mode[] = ['editing', 'commenting', 'viewing']

function mk<K extends keyof HTMLElementTagNameMap>(tag: K, style = '', html = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag)
  if (style) e.style.cssText = style
  if (html) e.innerHTML = html
  return e
}
const box = (style: string, kids: HTMLElement[]) => {
  const d = mk('div', style)
  for (const k of kids) d.appendChild(k)
  return d
}

type Item = { k: string; label?: string; on?: () => void; act?: boolean; big?: boolean }
function itemBtn(it: Item): HTMLButtonElement {
  const b = mk('button')
  b.type = 'button'
  const live = !!it.on || !!it.act
  b.style.cssText = `display:flex;flex-direction:${it.big ? 'column' : 'row'};align-items:center;justify-content:center;gap:${it.big ? px(2) : px(6)};min-width:${it.big ? px(54) : px(24)};height:${it.big ? px(52) : px(24)};padding:0 ${px(3)};border:0;border-radius:8px;background:${it.act ? 'var(--pv-press)' : 'transparent'};color:inherit;font:inherit;touch-action:manipulation;opacity:${live ? 1 : 0.38};pointer-events:${it.on ? 'auto' : 'none'};flex:none`
  b.innerHTML = ico(it.k, it.big ? 26 : 20) + (it.label ? `<span style="font-size:11px;line-height:1.1;text-align:center;white-space:nowrap">${it.label}</span>` : '')
  if (it.label) b.setAttribute('aria-label', it.label)
  if (it.on) {
    b.onclick = it.on
    b.onpointerdown = () => { b.animate([{ transform: 'scale(1)' }, { transform: 'scale(.9)' }, { transform: 'scale(1)' }], { duration: 160 }) }
  }
  return b
}

export async function mountPdfView(host: HTMLElement, buffer: ArrayBuffer, onSave?: () => Promise<void>, title?: string): Promise<PdfView> {
  const res = new URL('pdfjs/', new URL(import.meta.env.BASE_URL || './', window.location.href)).href
  const task = pdfjs.getDocument({
    data: new Uint8Array(buffer.slice(0)),
    wasmUrl: res + 'wasm/',
    cMapUrl: res + 'cmaps/',
    cMapPacked: true,
    standardFontDataUrl: res + 'standard_fonts/'
  })
  const pdf = await task.promise
  const dpr0 = Math.min(window.devicePixelRatio || 1, 2)
  const baseW = Math.max(host.clientWidth - 24 - Math.round(32 * U), 200)

  const root = mk('div', 'position:relative;display:flex;flex-direction:column;height:100%;width:100%;background:var(--pv-canvas);color:var(--pv-text);font:13px system-ui,sans-serif;overflow:hidden')
  root.className = 'pdfv-root'
  const applyPal = () => {
    const p = PAL[document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light']
    for (const k of Object.keys(p)) root.style.setProperty('--pv-' + k, p[k])
  }
  applyPal()
  const mo = new MutationObserver(applyPal)
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  const quick = mk('div', 'flex:none;display:flex;align-items:center;gap:2px;height:44px;padding:0 8px')
  const tabsRow = mk('div', 'flex:none;display:flex;align-items:center;justify-content:space-between;gap:8px;height:40px;padding:0 10px')
  const tabsL = mk('div', 'display:flex;align-items:center;gap:2px;overflow-x:auto;min-width:0')
  const tabsR = mk('div', 'display:flex;align-items:center;gap:4px;flex:none')
  const card = mk('div', 'flex:none;margin:4px 10px 6px;padding:6px 4px;border-radius:14px;background:var(--pv-card);display:flex;align-items:stretch;overflow-x:auto;min-height:84px;box-shadow:0 1px 6px var(--pv-shadow)')
  const wrap = mk('div', 'position:relative;flex:1 1 auto;min-height:0;overflow:auto;padding:12px 0 24px;box-sizing:border-box;touch-action:pan-x pan-y;overscroll-behavior:contain')
  wrap.className = 'pdfv-scroll'
  const inner = mk('div', 'display:flex;flex-direction:column;width:max-content;min-width:100%')
  inner.className = 'pdfv-inner'
  wrap.appendChild(inner)
  const status = mk('div', 'flex:none;display:flex;align-items:center;justify-content:space-between;height:40px;padding:0 12px;background:var(--pv-hdr);border-top:1px solid ' + LINE)
  const stPage = mk('span', 'min-width:96px;white-space:nowrap')
  const stZoom = mk('span', 'min-width:96px;text-align:center;white-space:nowrap')
  tabsRow.append(tabsL, tabsR)
  const side = mk('div', `flex:none;width:${px(32)};display:flex;flex-direction:column;align-items:center;gap:${px(6)};padding-top:${px(8)}`)
  side.className = 'pdfv-side'
  for (const k of ['search', 'comment', 'chat', 'heads', 'thumbs', 'info']) side.appendChild(itemBtn({ k }))
  wrap.style.minWidth = '0'
  const mid = mk('div', 'flex:1 1 auto;min-height:0;display:flex')
  mid.append(side, wrap)
  root.append(quick, tabsRow, card, mid, status)
  host.appendChild(root)
  root.style.fontSize = '11px'
  quick.style.height = px(24)
  quick.style.padding = '0 ' + px(6)
  tabsRow.style.height = px(24)
  tabsRow.style.padding = '0 ' + px(8)
  card.style.height = px(66)
  card.style.minHeight = px(66)
  card.style.padding = px(7) + ' 0'
  card.style.overflowY = 'hidden'
  status.style.height = '32px'
  status.style.padding = '0 ' + px(10)

  const first = await pdf.getPage(1)
  const fv = first.getViewport({ scale: 1 })
  let zoom = 1
  let gen = 0
  let dead = false
  let done = new Set<number>()
  let slots: HTMLDivElement[] = []
  let io: IntersectionObserver | null = null
  const canvases = new Map<number, HTMLCanvasElement>()
  let pageIn: HTMLInputElement | null = null
  let pageTot: HTMLElement | null = null
  let zoomTxt: HTMLElement | null = null
  let mode: Mode = 'commenting'
  let tab: TabId = 'home'
  let collapsed = false

  const showPct = (z: number) => {
    const t = Math.round(z * 100) + '%'
    if (zoomTxt) zoomTxt.textContent = t
    stZoom.textContent = tr('pvZoom') + ' ' + t
  }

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
    showPct(zoom)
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
  const updPage = () => {
    const c = curPage()
    if (pageIn && document.activeElement !== pageIn) pageIn.value = String(c)
    if (pageTot) pageTot.textContent = '/ ' + pdf.numPages
    stPage.textContent = tr('pvPageOf', { n: c, m: pdf.numPages })
  }
  const goPage = (n: number) => {
    const k = Math.min(Math.max(Math.round(n) || 1, 1), pdf.numPages)
    const s = slots[k - 1]
    if (s) wrap.scrollTop = s.offsetTop - 12 * zoom
    updPage()
  }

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
  const zoomOut = () => { const p = STEPS.filter((s) => s < zoom - 0.001); if (p.length) setZoom(p[p.length - 1]) }
  const zoomIn = () => { const n = STEPS.find((s) => s > zoom + 0.001); if (n) setZoom(n) }
  const fitWidth = () => setZoom(1)
  const fitPage = () => {
    const ph = (baseW / fv.width) * fv.height
    setZoom(Math.min(1, Math.max((wrap.clientHeight - 24) / ph, ZMIN)))
  }

  let raf = 0
  const onScroll = () => {
    if (raf) return
    raf = requestAnimationFrame(() => { raf = 0; updPage() })
  }
  wrap.addEventListener('scroll', onScroll, { passive: true })

  // ---------- menu popup ----------
  let menuEl: HTMLDivElement | null = null
  let menuAnchor: HTMLElement | null = null
  const closeMenu = () => {
    menuEl?.remove()
    menuEl = null
    menuAnchor = null
  }
  const openMenu = (a: HTMLElement, items: { label: string; on: () => void; sel?: boolean }[]) => {
    if (menuAnchor === a) { closeMenu(); return }
    closeMenu()
    const m = mk('div', 'position:absolute;z-index:5;min-width:120px;max-height:50vh;overflow:auto;padding:6px;border-radius:12px;background:var(--pv-menu);box-shadow:0 6px 24px var(--pv-shadow);display:flex;flex-direction:column')
    for (const it of items) {
      const b = mk('button', `display:flex;align-items:center;height:36px;padding:0 14px;border:0;border-radius:8px;background:${it.sel ? 'var(--pv-press)' : 'transparent'};color:inherit;font:inherit;text-align:left;white-space:nowrap;touch-action:manipulation`)
      b.type = 'button'
      b.textContent = it.label
      b.onclick = () => { closeMenu(); it.on() }
      m.appendChild(b)
    }
    const r = root.getBoundingClientRect()
    const ar = a.getBoundingClientRect()
    m.style.top = ar.bottom - r.top + 4 + 'px'
    if (ar.left - r.left > r.width / 2) m.style.right = r.right - ar.right + 'px'
    else m.style.left = ar.left - r.left + 'px'
    root.appendChild(m)
    m.animate([{ opacity: 0, transform: 'translateY(-6px) scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 160, easing: 'ease-out' })
    menuEl = m
    menuAnchor = a
  }
  const onRootDown = (e: PointerEvent) => {
    const t = e.target as Node
    if (menuEl && !menuEl.contains(t) && !(menuAnchor && menuAnchor.contains(t))) closeMenu()
  }
  root.addEventListener('pointerdown', onRootDown)

  // ---------- simpan ----------
  const saveBtn = itemBtn({ k: 'save', on: onSave ? () => { void doSave() } : undefined })
  saveBtn.className = 'pdfv-save'
  let saving = false
  async function doSave() {
    if (!onSave || saving) return
    saving = true
    const pulse = saveBtn.animate([{ opacity: 1 }, { opacity: 0.35 }, { opacity: 1 }], { duration: 700, iterations: Infinity })
    try {
      await onSave()
    } finally {
      pulse.cancel()
      saving = false
    }
  }
  const ttl = mk('span', 'flex:1;min-width:0;text-align:center;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14px;opacity:.9;padding:0 8px')
  ttl.textContent = title || ''
  quick.append(saveBtn, itemBtn({ k: 'print' }), itemBtn({ k: 'undo' }), itemBtn({ k: 'redo' }), ttl)

  // ---------- ribbon ----------
  const navGroup = () => {
    const pb = mk('div', 'display:flex;align-items:center;gap:4px;height:32px;padding:0 12px;border-radius:8px;border:1px solid var(--pv-ctl);align-self:flex-start')
    const inp = mk('input', 'width:36px;background:transparent;border:0;outline:none;color:inherit;font:inherit;text-align:right;padding:0')
    inp.inputMode = 'numeric'
    const tot = mk('span', 'opacity:.8')
    inp.onfocus = () => inp.select()
    inp.onchange = () => goPage(Number(inp.value))
    inp.onkeydown = (e) => { if (e.key === 'Enter') inp.blur() }
    pb.append(inp, tot)
    pageIn = inp
    pageTot = tot
    const navs: [string, () => void][] = [
      ['first', () => goPage(1)],
      ['prev', () => goPage(curPage() - 1)],
      ['next', () => goPage(curPage() + 1)],
      ['last', () => goPage(pdf.numPages)]
    ]
    const row = box('display:flex', navs.map(([k, on]) => itemBtn({ k, on })))
    return box('display:flex;flex-direction:column;justify-content:space-between;padding:2px 10px;gap:4px', [pb, row])
  }
  const zoomGroup = () => {
    const zb = mk('button', 'display:flex;align-items:center;justify-content:space-between;gap:6px;width:88px;height:32px;padding:0 10px;border-radius:8px;border:1px solid var(--pv-ctl);background:transparent;color:inherit;font:inherit;touch-action:manipulation')
    zb.type = 'button'
    const zt = mk('span')
    zb.appendChild(zt)
    zb.insertAdjacentHTML('beforeend', ico('chev', 14))
    zoomTxt = zt
    zb.onclick = () => openMenu(zb, STEPS.map((s) => ({ label: Math.round(s * 100) + '%', sel: Math.abs(s - zoom) < 0.001, on: () => setZoom(s) })))
    const zl = mk('span', 'opacity:.85;text-align:center;font-size:12.5px')
    zl.textContent = tr('pvZoom')
    const a = box('display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:2px 8px;gap:4px', [zb, zl])
    const b = box('display:flex;flex-direction:column;justify-content:center;padding:0 8px', [
      itemBtn({ k: 'fitpage', label: tr('pvFitPage'), on: fitPage }),
      itemBtn({ k: 'fitwidth', label: tr('pvFitWidth'), on: fitWidth })
    ])
    return box('display:flex;align-items:stretch', [a, b])
  }
  const fontGroup = () => {
    const dimBox = (w: number) => mk('div', `width:${w}px;height:30px;border-radius:8px;border:1px solid var(--pv-ctl);opacity:.38;flex:none`)
    const row1 = box('display:flex;gap:6px;align-items:center', [dimBox(150), dimBox(56)])
    const row2 = box('display:flex;gap:2px', ['B', 'I', 'U', 'S'].map((ch) => {
      const s = mk('span', `width:32px;height:30px;display:flex;align-items:center;justify-content:center;opacity:.38;font-size:15px;font-weight:${ch === 'B' ? 700 : 400};font-style:${ch === 'I' ? 'italic' : 'normal'};text-decoration:${ch === 'U' ? 'underline' : ch === 'S' ? 'line-through' : 'none'}`)
      s.textContent = ch
      return s
    }))
    return box('display:flex;flex-direction:column;justify-content:center;gap:8px;padding:0 10px', [row1, row2])
  }
  const insertItems = () => [
    itemBtn({ k: 'inspage', label: tr('pvInsertPage'), big: true }),
    itemBtn({ k: 'rotpage', label: tr('pvRotatePage'), big: true }),
    itemBtn({ k: 'delpage', label: tr('pvDeletePage'), big: true }),
    itemBtn({ k: 'textbox', label: tr('pvTextBox'), big: true }),
    itemBtn({ k: 'image', label: tr('pvImage'), big: true }),
    itemBtn({ k: 'shape', label: tr('pvShape'), big: true })
  ]

  const renderRibbon = () => {
    card.replaceChildren()
    pageIn = null
    pageTot = null
    zoomTxt = null
    card.style.display = collapsed ? 'none' : 'flex'
    if (collapsed) return
    const g: HTMLElement[] = []
    const dis = (k: string, label: string, extra: Partial<Item> = {}) => itemBtn({ k, label, big: true, ...extra })
    if (tab === 'file') {
      g.push(box('display:flex', [itemBtn({ k: 'save', label: tr('save'), big: true, on: onSave ? () => { void doSave() } : undefined })]))
    } else if (tab === 'home') {
      g.push(box('display:grid;grid-template-columns:repeat(2,auto);align-content:center;padding:0 6px', ['copy', 'cut', 'paste', 'selall'].map((k) => itemBtn({ k }))))
      g.push(box('display:flex;align-items:center;padding:0 4px', [
        dis('editpdf', tr('pvEditPdf'), { act: mode === 'editing' }),
        dis('hand', tr('pvHand')),
        dis('select', tr('pvSelect'), { act: true })
      ]))
      if (mode === 'editing') {
        g.push(fontGroup())
        g.push(box('display:flex;align-items:center', [dis('editpdf', tr('pvEditText')), ...insertItems()]))
      } else {
        g.push(navGroup(), zoomGroup())
      }
    } else if (tab === 'insert') {
      g.push(box('display:flex;align-items:center', insertItems()))
    } else if (tab === 'forms') {
      g.push(box('display:flex;align-items:center', [dis('textfield', tr('pvTextField')), dis('checkbox', tr('pvCheckbox'))]))
    } else if (tab === 'comment') {
      g.push(box('display:flex;align-items:center', [dis('comment', tr('pvComment')), dis('highlight', tr('pvHighlight')), dis('underline', tr('pvUnderline')), dis('strike', tr('pvStrike'))]))
    } else {
      g.push(navGroup(), zoomGroup())
    }
    g.forEach((el, i) => {
      el.style.flex = 'none'
      if (i > 0) el.style.borderLeft = '1px solid ' + LINE
      card.appendChild(el)
    })
    card.animate([{ opacity: 0, transform: 'translateY(-4px)' }, { opacity: 1, transform: 'none' }], { duration: 180, easing: 'ease-out' })
    showPct(zoom)
    updPage()
  }

  const modeTxt = mk('span')
  const modeBtn = mk('button', `display:flex;align-items:center;gap:6px;height:34px;padding:0 12px;border:0;border-radius:17px;background:transparent;color:inherit;font:inherit;touch-action:manipulation`)
  modeBtn.type = 'button'
  modeBtn.append(modeTxt)
  modeBtn.insertAdjacentHTML('beforeend', ico('chev', 14))
  modeBtn.onclick = () => openMenu(modeBtn, MODES.map((m) => ({
    label: tr(MODE_KEY[m]),
    sel: m === mode,
    on: () => { mode = m; collapsed = false; renderTabs(); renderRibbon() }
  })))
  tabsR.append(modeBtn, itemBtn({ k: 'search' }))

  function renderTabs() {
    tabsL.replaceChildren()
    const list = TABS[mode]
    if (!list.includes(tab)) tab = 'home'
    for (const t of list) {
      const b = mk('button', `height:${px(22)};padding:0 ${px(12)};border:0;border-bottom:2px solid ${t === tab && !collapsed ? ACC : 'transparent'};background:transparent;color:inherit;font:inherit;font-size:12px;opacity:${t === tab ? 1 : 0.8};touch-action:manipulation;white-space:nowrap`)
      b.type = 'button'
      b.textContent = tr(TAB_KEY[t])
      b.onclick = () => {
        if (t === tab) collapsed = !collapsed
        else { tab = t; collapsed = false }
        renderTabs()
        renderRibbon()
      }
      tabsL.appendChild(b)
    }
    modeTxt.textContent = tr(MODE_KEY[mode])
  }

  // ---------- status bar ----------
  status.append(
    box('display:flex;align-items:center;gap:2px', [
      stPage,
      itemBtn({ k: 'prev', on: () => goPage(curPage() - 1) }),
      itemBtn({ k: 'next', on: () => goPage(curPage() + 1) })
    ]),
    box('display:flex;align-items:center;gap:2px', [
      itemBtn({ k: 'fitpage', on: fitPage }),
      itemBtn({ k: 'fitwidth', on: fitWidth }),
      itemBtn({ k: 'minus', on: zoomOut }),
      stZoom,
      itemBtn({ k: 'plus', on: zoomIn })
    ])
  )

  // ---------- gestur ----------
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
    else showPct(zoom)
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
    showPct(nz)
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
          showPct(zoom * p.s)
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

  renderTabs()
  renderRibbon()
  build()
  updPage()

  return {
    pageCount: pdf.numPages,
    destroy() {
      dead = true
      gen++
      io?.disconnect()
      closeMenu()
      root.removeEventListener('pointerdown', onRootDown)
      mo.disconnect()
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
