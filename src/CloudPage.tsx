import { Fragment, useCallback, useEffect, useRef, useState } from 'react' // ZCLOUD-11
import { cloudReorder } from './zoCloud' // ZCLOUD-Urut
import type { PointerEvent as RPointerEvent } from 'react'
import { tr, useTx } from './tx'
import { nativeFilesOk } from './nativeFiles'
import { cloudAccounts, cloudConnect, cloudDownload, cloudFlush, cloudForget, cloudList, cloudOpen, cloudPendingList } from './zoCloud'
import { ProvIcon, Spin, FileIco } from './CloudIcons' // ZCLOUD-Ikon provider
import type { CloudAcc, CloudEntry } from './zoCloud'

// ZCLOUD-4, ZCLOUD-9, ZCLOUD-10, ZCLOUD-11
const OPENABLE = new Set(['docx', 'doc', 'odt', 'rtf', 'txt', 'xlsx', 'xls', 'ods', 'csv', 'pptx', 'ppt', 'odp', 'pdf'])
const WORD: [string, string] = ['cloudKindWord', 'infoWordT']
const CELL: [string, string] = ['cloudKindCell', 'infoCellT']
const SLIDE: [string, string] = ['cloudKindSlide', 'infoSlideT']
const PDF: [string, string] = ['cloudKindPdf', 'infoPdfT']
const KIND: Record<string, [string, string]> = {
  docx: WORD, doc: WORD, odt: WORD, rtf: WORD, txt: WORD,
  xlsx: CELL, xls: CELL, ods: CELL, csv: CELL,
  pptx: SLIDE, ppt: SLIDE, odp: SLIDE,
  pdf: PDF,
}
type Crumb = { id: string; name: string }
type Pend = { key: string; name: string; t: number }

function toast(t: string) {
  const d = document.createElement('div')
  d.className = 'zs-toast zo-nt'
  d.textContent = t
  document.body.appendChild(d)
  window.setTimeout(() => d.remove(), 2700)
}

function extOf(n: string): string {
  const i = n.lastIndexOf('.')
  return i < 0 ? '' : n.slice(i + 1).toLowerCase()
}

const SVG = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
const IC_DOC = (
  <svg {...SVG} aria-hidden="true">
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
    <path d="M14 3v5h5M9 13h6M9 17h6" />
  </svg>
)
const IC_DIR = (
  <svg {...SVG} aria-hidden="true">
    <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
  </svg>
)
const IC_CLOUD = (
  <svg {...SVG} aria-hidden="true">
    <path d="M7 18a4 4 0 0 1-.6-7.96A5.5 5.5 0 0 1 17 8.5a4.75 4.75 0 0 1 .5 9.5z" />
  </svg>
)

function fmtDate(ms: number): string {
  return ms > 0 ? new Date(ms).toLocaleDateString(tr('dateLoc'), { day: 'numeric', month: 'short', year: 'numeric' }) : '\u2014'
}

function fmtTime(ms: number): string {
  return ms > 0 ? new Date(ms).toLocaleTimeString(tr('dateLoc'), { hour: '2-digit', minute: '2-digit' }) : '\u2014'
}

function zcfSize(n: number): string { // ZCLOUD-Samakan beranda
  if (n < 1024) return n + ' B'
  if (n < 1048576) return (n / 1024).toFixed(1) + ' KB'
  if (n < 1073741824) return (n / 1048576).toFixed(1) + ' MB'
  return (n / 1073741824).toFixed(1) + ' GB'
}

function provName(a: CloudAcc): string {
  return /google/i.test(a.auth) ? 'Google Drive' : a.name || a.auth
}

type CloudProps = { // ZCLOUD-TOOLBAR
  navigate: (to: string) => void
  chips: { k: string; label: string }[]
  kindOf: (ft: string) => string
  layout: 'list' | 'grid'
  pickLayout: (l: 'list' | 'grid') => void
  zoClock: boolean
  toggleClock: () => void
  showLoc: boolean
  toggleLoc: () => void
  stars: string[] // ZCLOUD-STAR
  toggleStar: (key: string) => void
  onShare: (f: { name: string; fileType: string; buffer: ArrayBuffer }) => void
}

export function CloudPage({ navigate, chips, kindOf, layout, pickLayout, zoClock, toggleClock, showLoc, toggleLoc, stars, toggleStar, onShare }: CloudProps) {
  useTx()
  const ok = nativeFilesOk()
  const [accs, setAccs] = useState<CloudAcc[]>(() => cloudAccounts())
  const [acc, setAcc] = useState<CloudAcc | null>(null)
  const [trail, setTrail] = useState<Crumb[]>([])
  const [openId, setOpenId] = useState<string | null>(null) // ZCLOUD-Muat
  const [items, setItems] = useState<CloudEntry[]>([])
  const [busy, setBusy] = useState(false)
  const [pend, setPend] = useState<Pend[]>([])
  const [sel, setSel] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [kind, setKind] = useState('all')
  const [sortKey, setSortKey] = useState<'date' | 'name' | 'size'>('name')
  const [sortAsc, setSortAsc] = useState(true)
  const prevRef = useRef<HTMLElement>(null)
  const [pg, setPg] = useState(false) // ZCLOUD-Slide
  useEffect(() => { if (!acc) setPg(false) }, [acc])
  const noClick = useRef(false) // ZCLOUD-Urut
  function accDown(e: RPointerEvent<HTMLButtonElement>, from: number) {
    if (e.button !== 0 || accs.length < 2) return
    const host = e.currentTarget.parentElement
    if (!host) return
    const btns = Array.from(host.querySelectorAll<HTMLElement>(':scope > .cloud-acc'))
    const el = btns[from]
    if (!el || btns.length !== accs.length) return
    const pid = e.pointerId
    const sx = e.clientX
    const sy = e.clientY
    let on = false
    let to = from
    let done = false
    let rects: DOMRect[] = []
    let shift = 0
    const tm = window.setTimeout(() => {
      on = true
      rects = btns.map((b) => b.getBoundingClientRect())
      shift = rects[from].height + (parseFloat(getComputedStyle(el).marginBottom) || 0)
      el.classList.add('zc-lift')
      el.style.transition = 'transform .18s ease, box-shadow .18s'
      el.style.transform = 'scale(1.03)'
      btns.forEach((b, i) => { if (i !== from) b.style.transition = 'transform .2s ease' })
      try { if (navigator.vibrate) navigator.vibrate(15) } catch (er) { /* abaikan */ }
    }, 420)
    const mv = (ev: PointerEvent) => {
      if (ev.pointerId !== pid) return
      if (!on) {
        if (Math.hypot(ev.clientX - sx, ev.clientY - sy) > 8) fin(false)
        return
      }
      const lo = rects[0].top - rects[from].top
      const hi = rects[rects.length - 1].bottom - rects[from].bottom
      const dy = Math.max(lo, Math.min(hi, ev.clientY - sy))
      el.style.transition = 'box-shadow .18s'
      el.style.transform = 'translateY(' + dy + 'px) scale(1.03)'
      const mid = (rects[from].top + rects[from].bottom) / 2 + dy
      let n = 0
      rects.forEach((r, i) => { if (i !== from && (r.top + r.bottom) / 2 < mid) n++ })
      to = n
      btns.forEach((b, i) => {
        if (i === from) return
        let off = 0
        if (from < to && i > from && i <= to) off = -shift
        else if (from > to && i < from && i >= to) off = shift
        b.style.transform = off ? 'translateY(' + off + 'px)' : ''
      })
    }
    const up = (ev: PointerEvent) => { if (ev.pointerId === pid) fin(true) }
    const cancel = (ev: PointerEvent) => { if (ev.pointerId === pid) fin(false) }
    const tmv = (ev: TouchEvent) => { if (on && ev.cancelable) ev.preventDefault() }
    const fin = (commit: boolean) => {
      if (done) return
      done = true
      window.clearTimeout(tm)
      window.removeEventListener('pointermove', mv)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
      window.removeEventListener('touchmove', tmv)
      if (!on) return
      noClick.current = true
      window.setTimeout(() => { noClick.current = false }, 400)
      const dst = commit ? to : from
      let off = 0
      if (dst > from) off = rects[dst].bottom - rects[from].height - rects[from].top
      else if (dst < from) off = rects[dst].top - rects[from].top
      el.style.transition = 'transform .18s ease, box-shadow .18s'
      el.style.transform = 'translateY(' + off + 'px)'
      if (dst === from) btns.forEach((b, i) => { if (i !== from) b.style.transform = '' })
      window.setTimeout(() => {
        btns.forEach((b) => { b.style.transition = 'none'; b.style.transform = ''; b.style.zIndex = '' })
        el.classList.remove('zc-lift')
        if (dst !== from) {
          const nx = accs.slice()
          const m = nx.splice(from, 1)[0]
          nx.splice(dst, 0, m)
          setAccs(nx)
          cloudReorder(nx)
        }
        window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
          btns.forEach((b) => { b.style.transition = '' })
        }))
      }, 200)
    }
    window.addEventListener('pointermove', mv)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    window.addEventListener('touchmove', tmv, { passive: false })
  }
  const qq = q.trim().toLowerCase()
  const starKey = (x: CloudEntry) => 'cloud:' + (acc ? acc.tree : '') + '|' + x.id
  const isPin = (x: CloudEntry) => !x.dir && stars.includes(starKey(x))
  async function shareEntry(en: CloudEntry) {
    if (!acc || busy) return
    setBusy(true)
    setOpenId(en.id)
    try {
      const buffer = await cloudDownload(acc.tree, en.id)
      onShare({ name: en.name, fileType: extOf(en.name), buffer })
    } catch (e: any) {
      toast(tr('cloudFail', { e: String((e && e.message) || e) }))
    } finally {
      setBusy(false)
      setOpenId(null)
    }
  }
  const shown = items
    .filter((x) => (!qq || x.name.toLowerCase().includes(qq)) && (kind === 'all' || x.dir || (OPENABLE.has(extOf(x.name)) && kindOf(extOf(x.name)) === kind)))
    .sort((x, y) => {
      if (isPin(x) !== isPin(y)) return isPin(x) ? -1 : 1
      if (x.dir !== y.dir) return x.dir ? -1 : 1
      const byName = x.name.localeCompare(y.name, undefined, { numeric: true, sensitivity: 'base' })
      const r = sortKey === 'date' ? (x.mod || 0) - (y.mod || 0) : sortKey === 'size' ? (x.size || 0) - (y.size || 0) : byName
      return (sortAsc ? r : -r) || byName
    })
  const pickSort = (k: 'date' | 'name' | 'size') => {
    if (k === sortKey) setSortAsc(!sortAsc)
    else {
      setSortKey(k)
      setSortAsc(k === 'name')
    }
  }
  const selEn = items.find((x) => x.id === sel) || null
  const selKind = selEn ? KIND[extOf(selEn.name)] : undefined

  const loadPend = useCallback(() => {
    void cloudPendingList().then(setPend).catch(() => {})
  }, [])
  useEffect(() => {
    loadPend()
  }, [loadPend])
  useEffect(() => {
    if (ok && accs.length > 0) void browse(accs[0], rootOf(accs[0]))
  }, [])
  useEffect(() => { // ZCLOUD-Back: tombol back Android naik satu folder
    ;(window as any).__zoCloudBack = () => {
      if (acc && trail.length > 1) {
        void browse(acc, trail.slice(0, -1))
        return true
      }
      const cp = document.querySelector('.cloud-page') as HTMLElement | null // ZCLOUD-BackPg
      if (pg && cp && cp.clientWidth <= 560) {
        setPg(false)
        return true
      }
      return false
    }
    return () => { delete (window as any).__zoCloudBack }
  }, [acc, trail, pg])
  useEffect(() => { // ZCLOUD-Muat: daftar memanjang sampai dasar kartu
    const fit = () => {
      const el = document.querySelector('.cloud-mid .zs-scroll') as HTMLElement | null
      if (!el) return
      const top = el.getBoundingClientRect().top
      const card = el.closest('.cloud-page') as HTMLElement | null
      const bottom = card ? card.getBoundingClientRect().bottom : window.innerHeight
      const h = Math.max(160, bottom - top - 24)
      ;(window as any).__zcFit = { top: top, bottom: bottom, h: h, ih: window.innerHeight }
      el.style.setProperty('flex', 'none', 'important') // ZCLOUD-Tinggi2
      el.style.setProperty('max-height', 'none', 'important')
      el.style.setProperty('height', h + 'px', 'important')
      const k = el.getBoundingClientRect().height / h // ZCLOUD-Zoom: koreksi zoom/scale induk
      if (k > 0.2 && k < 5) el.style.setProperty('height', h / k + 'px', 'important')
      ;(window as any).__zcFit.k = k
      ;(window as any).__zcFit.actual = el.getBoundingClientRect().height
    }
    fit()
    const t = window.setTimeout(fit, 120)
    window.addEventListener('resize', fit)
    return () => { window.clearTimeout(t); window.removeEventListener('resize', fit) }
  }, [acc, trail, items.length, busy, kind, sortKey, sortAsc, layout])

  async function browse(a: CloudAcc, t: Crumb[]) {
    setBusy(true)
    try {
      const l = await cloudList(a.tree, t[t.length - 1].id)
      l.sort((x, y) => (x.dir === y.dir ? x.name.localeCompare(y.name) : x.dir ? -1 : 1))
      const f = l.find((x) => !x.dir && OPENABLE.has(extOf(x.name)))
      setAcc(a)
      setTrail(t)
      setItems(l)
      setSel(f ? f.id : null)
      setQ('')
    } catch (e: any) {
      toast(tr('cloudFail', { e: String((e && e.message) || e) }))
    } finally {
      setBusy(false)
    }
  }

  function rootOf(a: CloudAcc): Crumb[] {
    return [{ id: a.root, name: a.name || tr('vCloud') }]
  }

  async function connect() {
    try {
      const a = await cloudConnect()
      if (!a) return
      setAccs(cloudAccounts())
      void browse(a, rootOf(a))
    } catch (e: any) {
      toast(tr('cloudFail', { e: String((e && e.message) || e) }))
    }
  }

  function forget(a: CloudAcc) {
    cloudForget(a.tree)
    const rest = cloudAccounts()
    setAccs(rest)
    if (acc && acc.tree === a.tree) {
      if (rest.length > 0) {
        void browse(rest[0], rootOf(rest[0]))
      } else {
        setAcc(null)
        setTrail([])
        setItems([])
        setSel(null)
      }
    }
  }

  function pick(en: CloudEntry) {
    if (!acc || busy) return
    if (en.dir) {
      void browse(acc, [...trail, { id: en.id, name: en.name }])
      return
    }
    if (!OPENABLE.has(extOf(en.name))) return
    setBusy(true)
    setOpenId(en.id) // ZCLOUD-Muat
    cloudOpen({ tree: acc.tree, id: en.id, name: en.name }, navigate)
      .catch((e: any) => toast(tr('cloudFail', { e: String((e && e.message) || e) })))
      .finally(() => { setBusy(false); setOpenId(null) })
  }

  function rowClick(en: CloudEntry) {
    const wide = !!prevRef.current && getComputedStyle(prevRef.current).display !== 'none'
    if (en.dir || !wide) {
      pick(en)
      return
    }
    setSel(en.id)
  }

  async function retry() {
    setBusy(true)
    try {
      await cloudFlush()
    } catch (e) { /* tetap menunggu */ }
    setBusy(false)
    loadPend()
  }

  void selEn // ZCLOUD-Samakan beranda: sisa pratinjau, boleh dibersihkan nanti
  void selKind
  void provName
  return (
    <section className="trash-page cloud-page">
      {!ok ? (
        <div className="cloud-solo">
          <h2>{tr('vCloud')}</h2>
          <p>{tr('cloudNote')}</p>
          <div className="trash-empty">{tr('cloudNoNative')}</div>
        </div>
      ) : (
        <>
          <div className={'cloud-3' + (pg ? ' zc-p2' : '')}>
            <div className="cloud-side">
              <h2>{tr('vCloud')}</h2>
              <p>{tr('cloudNote')}</p>
              <div className="cloud-sec">{tr('cloudAccounts')}</div>
              {accs.length === 0 ? (
                <div className="cloud-hint">{tr('cloudNoAcc')}</div>
              ) : (
                <div className="cloud-accs">{accs.map((a, ai) => (
                  <button
                    key={a.tree}
                    type="button"
                    className={'cloud-acc' + (acc && acc.tree === a.tree ? ' on' : '')}
                    onClick={() => { setPg(true); void browse(a, rootOf(a)) }}
                    onPointerDown={(e) => accDown(e, ai)}
                    onClickCapture={(e) => { if (noClick.current) { e.preventDefault(); e.stopPropagation() } }}
                    onContextMenu={(e) => e.preventDefault()}
                  >
                    <ProvIcon auth={a.auth} name={a.name} />
                    <span>
                      <b>{a.name || a.auth}</b>
                      <small>{a.auth}</small>
                    </span>
                  </button>
                ))}</div>
              )}
              <div className={"zcl-load" + (busy ? " on" : "")} aria-hidden={!busy}>
                <Spin />
                <span>{tr('opening')}</span>
              </div> {/* ZCLOUD-Pindah */}
              {acc && (
                <button type="button" className="cloud-forget" onClick={() => forget(acc)}>
                  {tr('cloudForgetBtn')}
                </button>
              )}
              <div className="cloud-grow" />
              <button type="button" className="cloud-conn" onClick={() => void connect()}>
                {tr('cloudConnect')}
              </button>
            </div>

            <div className="cloud-mid">
              <button type="button" className="zc-back" onClick={() => setPg(false)}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
                {tr('back')}
              </button>
              {acc && (
                <>
                  <input className="cloud-q" type="search" value={q} placeholder={tr('cloudSearch')} onChange={(e) => setQ(e.target.value)} />
                  <div className="zcf-path">
                    <button type="button" className="zcf-up" disabled={trail.length < 2 || busy} onClick={() => void browse(acc, trail.slice(0, -1))} aria-label={tr('up')}>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 19V5M5 12l7-7 7 7" /></svg>
                    </button>
                    <div className="zcf-crumbs">
                      <span className="zcf-home"><ProvIcon auth={acc.auth} name={acc.name} /></span>
                      {trail.map((cr, i) => (
                        <span key={cr.id + '|' + i} className="zcf-seg">
                          {i > 0 && <i>{'›'}</i>}
                          <button type="button" onClick={() => void browse(acc, trail.slice(0, i + 1))}>{cr.name}</button>
                        </span>
                      ))}
                    </div>
                    
                    {busy && <Spin />}
                  </div>
                  <div className="zcl-tools">
                    <div className="zcl-head">
                      <h3 className="zcl-title" key={kind}>
                        {kind === 'all' ? tr('vFiles') : (chips.find((ch) => ch.k === kind) || { label: '' }).label} <span>· {shown.length}</span>
                      </h3>
                      <div className="zs-tabs">
                      {chips.map((ch) => (
                        <button key={ch.k} type="button" className={kind === ch.k ? 'on' : ''} onClick={() => setKind(ch.k)}>{ch.label}</button>
                      ))}
                    </div>
                    </div>
                    <div className="zs-sortbar">
                      <span>{tr('sort')}</span>
                      {(['date', 'name', 'size'] as const).map((k) => (
                        <button key={k} type="button" className={sortKey === k ? 'on' : ''} onClick={() => pickSort(k)}>
                          {k === 'date' ? tr('byDate') : k === 'name' ? tr('byName') : tr('bySize')}
                          {sortKey === k ? (sortAsc ? ' ↑' : ' ↓') : ''}
                        </button>
                      ))}
                      <button type="button" className="zs-sortdir" aria-label={tr('reverse')} title={tr('reverse')} onClick={() => setSortAsc(!sortAsc)}>
                        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ transform: sortAsc ? 'rotate(180deg)' : 'none', transition: 'transform .3s cubic-bezier(.2,.8,.2,1)' }}>
                          <path d="M12 5v14M6 13l6 6 6-6" />
                        </svg>
                      </button>
                      <span className="zs-sp" />
                      <div className="zs-layout" role="group" aria-label={tr('zohClock')} style={{ marginInlineEnd: 8 }}>
                        <button type="button" className={zoClock ? 'on' : ''} aria-label={tr('zohClock')} aria-pressed={zoClock} title={tr('zohClock')} onClick={toggleClock}>
                          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
                        </button>
                      </div>
                      <div className="zs-layout" role="group" aria-label={tr('location')} style={{ marginInlineEnd: 8 }}>
                        <button type="button" className={showLoc ? 'on' : ''} aria-label={tr('showLoc')} aria-pressed={showLoc} title={tr('showLoc')} onClick={toggleLoc}>
                          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></svg>
                        </button>
                      </div>
                      <div className="zs-layout" role="group" aria-label={tr('layout')}>
                        <button type="button" className={layout === 'list' ? 'on' : ''} aria-label={tr('listView')} onClick={() => pickLayout('list')}>
                          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
                        </button>
                        <button type="button" className={layout === 'grid' ? 'on' : ''} aria-label={tr('gridView')} onClick={() => pickLayout('grid')}>
                          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><path d="M4 4h6.5v6.5H4zM13.5 4H20v6.5h-6.5zM4 13.5h6.5V20H4zM13.5 13.5H20V20h-6.5z" /></svg>
                        </button>
                      </div>
                    </div>
                  </div>
                  {openId && (
                    <div className="zcl-ov">
                      <Spin />
                      <span>{tr('opening')}</span>
                      <b>{(items.find((x) => x.id === openId) || { name: '' }).name}</b>
                    </div>
                  )}
                  {layout === 'list' && (<div className="zo-cols" aria-hidden="true">
                    <span>{tr('zohColName')}</span>
                    <span>{tr('zohColModified')}</span>
                  </div>)}
                  <div className={'zs-scroll' + (layout === 'grid' ? ' grid' : '')} key={[acc.tree, trail.length ? trail[trail.length - 1].id : '', kind, sortKey, sortAsc, layout].join('|')}>
                    {busy && items.length === 0 ? (
                      <div className="zpi-load"><Spin /></div>
                    ) : shown.length === 0 ? (
                      <div className="zs-empty"><b>{tr('cloudEmpty')}</b></div>
                    ) : (
                      shown.map((en, i) => {
                        const off = !en.dir && !OPENABLE.has(extOf(en.name))
                        return (
                          <Fragment key={en.id}>
                          {isPin(en) && i === 0 && <div className="zs-group">{tr('pinned')}</div>}
                          {!isPin(en) && i > 0 && isPin(shown[i - 1]) && <div className="zs-group">{tr('vFiles')}</div>}
                          <div
                            className={'zs-file' + (off ? ' off' : '') + (en.id === sel ? ' sel' : '')}
                            style={{ '--i': Math.min(i, 14) } as any}
                            role="button"
                            tabIndex={0}
                            onClick={() => !off && rowClick(en)}
                            onKeyDown={(e) => { if (e.key === 'Enter' && !off) rowClick(en) }}
                          >
                            {en.dir ? <span className="zs-ficon zcf-dir">{IC_DIR}</span> : <FileIco name={en.name} size={24} />}
                            <span className="zs-fname">
                              <strong>{en.name}</strong>
                              <small>{en.dir ? tr('cloudTypeDir') : extOf(en.name).toUpperCase() + (en.size > 0 ? ' · ' + zcfSize(en.size) : '') + (zoClock && layout === 'list' && en.mod ? ' · ' + fmtTime(en.mod) : '')}{showLoc && <span className="zs-loc"> · {trail.map((t) => t.name).join('/')}</span>}</small>
                            </span>
                            <time>{fmtDate(en.mod)}{layout === 'grid' && zoClock && en.mod ? ' · ' + fmtTime(en.mod) : ''}</time>
                            {!en.dir && !off && (
                              <>
                                <button type="button" className={'zs-star' + (isPin(en) ? ' on' : '')} aria-label={tr('star')} onClick={(e) => { e.stopPropagation(); toggleStar(starKey(en)) }}>
                                  {isPin(en) ? '★' : '☆'}
                                </button>
                                <button type="button" className="zo-shic" aria-label={tr('zoShare')} title={tr('zoShare')} onClick={(e) => { e.stopPropagation(); void shareEntry(en) }}>
                                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="M8.6 10.5l6.8-4M8.6 13.5l6.8 4" /></svg>
                                </button>
                                <span className="zs-more-ph" />
                              </>
                            )}
                          </div>
                          </Fragment>
                        )
                      })
                    )}
                  </div>
                </>
              )}
            </div>
          </div>

          {pend.length > 0 && (
            <div className="cloud-pend">
              <div className="cloud-sec">{tr('cloudPendingH')}</div>
              <ul className="trash-list">
                {pend.map((p) => (
                  <li key={p.key} className="trash-item">
                    <div className="tn">
                      <b>{p.name}</b>
                      <small>{new Date(p.t).toLocaleString(tr('dateLoc'))}</small>
                    </div>
                    <div className="trash-acts">
                      <button type="button" className="trash-btn" onClick={() => void retry()}>
                        {tr('cloudRetry')}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </section>
  )
}
