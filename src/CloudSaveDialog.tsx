// ZCLOUD-Redesain
import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { tr } from './tx'
import { cloudAccounts, cloudConnect, cloudList, cloudSaveNew } from './zoCloud'
import type { CloudAcc, CloudEntry, CloudRef } from './zoCloud'
import { ProvIcon, Spin } from './CloudIcons'
import { FormaIcon, kindFromCls } from './formaIcons'
import { ZoFileIcon } from './zoFileIcons'
import { useZoomFlip } from './zoFlip'

type Crumb = { id: string; name: string }
type Loc = { acc: CloudAcc | null; trail: Crumb[] }

function rootLoc(a: CloudAcc | undefined): Loc { // ZCLOUD-NAV
  return a ? { acc: a, trail: [{ id: a.root, name: a.name }] } : { acc: null, trail: [] }
}
export type CloudSaveOpts = {
  name: string
  ext: string
  buffer: ArrayBuffer
  onDone: (ref: CloudRef, st: 'ok' | 'pending') => void
}

function fixName(raw: string, ext: string): string {
  let n = raw.trim().replace(/[\\/:*?"<>|]/g, '_')
  if (n && ext && !n.toLowerCase().endsWith('.' + ext)) n += '.' + ext
  return n
}

function fmtSize(n: number): string {
  if (!n || n < 0) return ''
  if (n < 1024) return n + ' B'
  if (n < 1048576) return (n / 1024).toFixed(1) + ' KB'
  if (n < 1073741824) return (n / 1048576).toFixed(1) + ' MB'
  return (n / 1073741824).toFixed(1) + ' GB'
}

function fmtMod(ms: number): string {
  if (!ms || ms < 0) return ''
  try {
    return new Date(ms).toLocaleString(tr('dateLoc'), { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
  } catch (e) {
    return ''
  }
}

const FMT: Record<string, string> = {
  docx: 'Microsoft Word Document (*.docx)',
  xlsx: 'Microsoft Excel Workbook (*.xlsx)',
  pptx: 'Microsoft PowerPoint Presentation (*.pptx)',
  pdf: 'PDF Document (*.pdf)'
}

type SortKey = 'name' | 'size' | 'modified' | 'type' // ZCLOUD-VIEW
type View = { grid: boolean; key: SortKey; asc: boolean }
const VIEW_KEY = 'oo-web-local-cloud-view'
const KEYS: SortKey[] = ['name', 'size', 'modified', 'type']

function loadView(): View {
  const d: View = { grid: false, key: 'name', asc: true }
  try {
    const v = JSON.parse(localStorage.getItem(VIEW_KEY) || '{}')
    return { grid: !!v.grid, key: KEYS.indexOf(v.key) >= 0 ? v.key : d.key, asc: v.asc !== false }
  } catch (e) {
    return d
  }
}

function keyLabel(k: SortKey): string {
  return k === 'name' ? tr('byName') : k === 'size' ? tr('bySize') : k === 'modified' ? tr('colModified') : tr('colType')
}

function ordLabel(k: SortKey, asc: boolean): string {
  if (k === 'size') return asc ? tr('ordSmall') : tr('ordLarge')
  if (k === 'modified') return asc ? tr('ordOld') : tr('ordNew')
  return asc ? tr('ordAZ') : tr('ordZA')
}

const extOf = (n: string) => (n.indexOf('.') >= 0 ? (n.split('.').pop() || '').toLowerCase() : '')

// ZCLOUD-GRID: ikon tampilan grid disamakan dengan FilePicker
const CELL = ['xlsx', 'xltx', 'ots', 'xls', 'ods', 'csv']
const SLIDE = ['pptx', 'ppt', 'odp', 'potx', 'otp', 'ppsx', 'pps']
const OFFICE = ['docx', 'doc', 'odt', 'rtf', 'dotx', 'ott', 'pdf', ...CELL, ...SLIDE]

function typeLabel(name: string): string { // ZCLOUD-LIST
  const x = extOf(name)
  return /^[a-z0-9]{1,5}$/.test(x) ? tr('typeExtFile', { e: x.toUpperCase() }) : tr('typeFile')
}

function gridIcon(name: string, size: number) {
  const x = extOf(name)
  const e = /^[a-z0-9]{1,5}$/.test(x) ? x : '' // nama Google Docs bisa mengandung titik
  if (e && OFFICE.indexOf(e) < 0) return <ZoFileIcon ext={e} size={size} />
  const k = CELL.indexOf(e) >= 0 ? 'cell' : SLIDE.indexOf(e) >= 0 ? 'slide' : e === 'pdf' ? 'pdf' : 'word'
  return <FormaIcon kind={kindFromCls(k)} size={size} />
}

type Scope = 'here' | 'sub' | 'all' // ZCLOUD-SEARCH
type From = { acc: CloudAcc; trail: Crumb[] }
type Hit = CloudEntry & { from?: From }
const SCOPE_KEY = 'oo-web-local-cloud-scope'
const SCOPES: Scope[] = ['here', 'sub', 'all']

function loadScope(): Scope {
  try {
    const v = localStorage.getItem(SCOPE_KEY)
    return v === 'sub' || v === 'all' ? v : 'here'
  } catch (e) {
    return 'here'
  }
}

const ZMIN = 0.7 // ZCLOUD-ZOOM
const ZMAX = 2.5
const ZOOM_KEY = 'oo-web-local-cloud-zoom'
const clampZ = (z: number) => Math.min(ZMAX, Math.max(ZMIN, Math.round(z * 100) / 100))

function loadZoom(): number {
  try {
    const v = parseFloat(localStorage.getItem(ZOOM_KEY) || '')
    return v >= ZMIN && v <= ZMAX ? v : 1
  } catch (e) {
    return 1
  }
}

const SV = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
const IC_LIST = (<svg {...SV}><path d="M4 7h16M4 12h16M4 17h16" /></svg>)
const IC_GRID = (<svg {...SV}><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" /></svg>)
const IC_SORT = (<svg {...SV}><path d="M8 5v14M4 15l4 4 4-4M16 19V5M12 9l4-4 4 4" /></svg>)
const SC_IC = {
  here: (<svg {...SV}><path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z" /></svg>),
  sub: (<svg {...SV}><path d="M4 4h6v5H4zM14 15h6v5h-6zM7 9v8.5h7" /></svg>),
  all: (<svg {...SV}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" /></svg>)
}
const IC_BACK = (<svg {...SV}><path d="M15 5l-7 7 7 7" /></svg>)
const IC_FWD = (<svg {...SV}><path d="M9 5l7 7-7 7" /></svg>)
const IC_UP = (<svg {...SV}><path d="M12 19V5M5 12l7-7 7 7" /></svg>)
const IC_REFRESH = (<svg {...SV}><path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5" /></svg>)
const IC_SEARCH = (<svg {...SV}><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.2-4.2" /></svg>)
const IC_CHEV = (<svg {...SV}><path d="M9 6l6 6-6 6" /></svg>)
const IC_PLUS = (<svg {...SV}><circle cx="12" cy="12" r="9" /><path d="M12 8v8M8 12h8" /></svg>)
const IC_CLOSE = (<svg {...SV}><path d="M6 6l12 12M18 6L6 18" /></svg>)
const IC_CLOUD = (<svg {...SV} strokeWidth={1.6}><path d="M7 18a4 4 0 010-8 5 5 0 019.6-1.2A4.5 4.5 0 0117 18z" /></svg>)
const IC_FOLDER = (
  <svg viewBox="0 0 24 24">
    <path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z" fill="#f6b93b" />
  </svg>
)
const IC_SAVE = (<svg {...SV}><path d="M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6" /></svg>)

function Dlg(props: { o: CloudSaveOpts; onClose: () => void }) {
  const { o, onClose } = props
  const [accs, setAccs] = useState<CloudAcc[]>(() => cloudAccounts())
  const [nav, setNav] = useState<{ h: Loc[]; i: number }>(() => ({ h: [rootLoc(accs[0])], i: 0 }))
  const { acc, trail } = nav.h[nav.i]
  const [nonce, setNonce] = useState(0)
  const [items, setItems] = useState<CloudEntry[]>([])
  const [loading, setLoading] = useState(false)
  const [fname, setFname] = useState(() => fixName(o.name, o.ext))
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [conf, setConf] = useState(false)
  const [q, setQ] = useState('')
  const [view, setView] = useState<View>(loadView)
  const [zoom, setZoom] = useState(loadZoom)
  const [listEl, setListEl] = useState<HTMLDivElement | null>(null)
  const zoomRef = useRef(zoom)
  zoomRef.current = zoom
  useZoomFlip(zoom, '.zcn .zcn-list.grid .zcn-row')

  useEffect(() => {
    try { localStorage.setItem(ZOOM_KEY, String(zoom)) } catch (e) { /* abaikan */ }
  }, [zoom])

  useEffect(() => {
    let acc = 0
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return
      e.preventDefault()
      e.stopImmediatePropagation()
      const t = e.target as HTMLElement | null
      if (!t || !t.closest || !t.closest('.zcn-main')) return
      acc += e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY
      if (Math.abs(acc) < 50) return
      const dir = acc < 0 ? 1 : -1
      acc = 0
      setZoom((z) => clampZ(z + dir * 0.15))
    }
    window.addEventListener('wheel', onWheel, { passive: false, capture: true })
    return () => window.removeEventListener('wheel', onWheel, true)
  }, [])

  useEffect(() => {
    const el = listEl
    if (!el) return undefined
    let d0 = 0
    let z0 = 1
    const dist = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY)
    const ts = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        d0 = dist(e.touches)
        z0 = zoomRef.current
      } else d0 = 0
    }
    const tm = (e: TouchEvent) => {
      if (e.touches.length !== 2 || d0 <= 0) return
      e.preventDefault()
      setZoom(clampZ((z0 * dist(e.touches)) / d0))
    }
    const te = () => { d0 = 0 }
    el.addEventListener('touchstart', ts, { passive: true })
    el.addEventListener('touchmove', tm, { passive: false })
    el.addEventListener('touchend', te, { passive: true })
    el.addEventListener('touchcancel', te, { passive: true })
    return () => {
      el.removeEventListener('touchstart', ts)
      el.removeEventListener('touchmove', tm)
      el.removeEventListener('touchend', te)
      el.removeEventListener('touchcancel', te)
    }
  }, [listEl])
  const [sOpen, setSOpen] = useState(false)
  const sortBox = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    try { localStorage.setItem(VIEW_KEY, JSON.stringify(view)) } catch (e) { /* abaikan */ }
  }, [view])

  useEffect(() => {
    if (!sOpen) return
    const h = (e: Event) => { if (!sortBox.current?.contains(e.target as Node)) setSOpen(false) }
    window.addEventListener('pointerdown', h, true)
    return () => window.removeEventListener('pointerdown', h, true)
  }, [sOpen])

  function sortBy(k: SortKey) {
    setView((v) => ({ ...v, key: k, asc: v.key === k ? !v.asc : true }))
  }
  const [shown, setShown] = useState(false)
  const closing = useRef(false)
  const nameIn = useRef<HTMLInputElement | null>(null)
  const cur = trail.length ? trail[trail.length - 1] : null

  useEffect(() => {
    const t = window.setTimeout(() => {
      setShown(true)
      if (nameIn.current) { nameIn.current.focus(); nameIn.current.select() }
    }, 30)
    return () => window.clearTimeout(t)
  }, [])

  function close() {
    if (closing.current) return
    closing.current = true
    setShown(false)
    window.setTimeout(onClose, 260)
  }

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [])

  useEffect(() => {
    if (!acc || !cur) return
    let dead = false
    setLoading(true)
    setErr('')
    cloudList(acc.tree, cur.id)
      .then((l) => {
        if (dead) return
        setItems(l)
        setLoading(false)
      })
      .catch((e) => {
        if (dead) return
        setItems([])
        setErr(String((e as Error)?.message || e))
        setLoading(false)
      })
    return () => { dead = true }
  }, [acc, cur ? cur.id : '', nonce])

  const [sx, setSx] = useState(false)
  const [scope, setScope] = useState<Scope>(loadScope)
  const [scOpen, setScOpen] = useState(false)
  const [allAcc, setAllAcc] = useState(() => { // ZCLOUD-ACC
    try { return localStorage.getItem(SCOPE_KEY + '-allacc') === '1' } catch (e) { return false }
  })

  function pickRange(v: boolean) {
    setAllAcc(v)
    setScope('all')
    setScOpen(false)
    try { localStorage.setItem(SCOPE_KEY + '-allacc', v ? '1' : '0') } catch (e) { /* abaikan */ }
  }
  const [found, setFound] = useState<Hit[]>([])
  const [seeking, setSeeking] = useState(false)
  const sxIn = useRef<HTMLInputElement | null>(null)
  const scBox = useRef<HTMLDivElement | null>(null)
  const ql = q.trim().toLowerCase()
  const deep = !!ql && scope !== 'here'

  useEffect(() => {
    try { localStorage.setItem(SCOPE_KEY, scope) } catch (e) { /* abaikan */ }
  }, [scope])

  useEffect(() => {
    if (!scOpen) return
    const h = (e: Event) => { if (!scBox.current?.contains(e.target as Node)) setScOpen(false) }
    window.addEventListener('pointerdown', h, true)
    return () => window.removeEventListener('pointerdown', h, true)
  }, [scOpen])

  useEffect(() => {
    if (!deep || !acc) return
    let dead = false
    setFound([])
    setSeeking(true)
    const t = window.setTimeout(async () => {
      const out: Hit[] = []
      const queue: From[] = scope === 'all' ? (allAcc ? accs : [acc]).map((a) => ({ acc: a, trail: [{ id: a.root, name: a.name }] })) : [{ acc, trail }]
      for (let n = 0; n < queue.length && n < 300 && out.length < 500 && !dead; n++) {
        const d = queue[n]
        try {
          const l = await cloudList(d.acc.tree, d.trail[d.trail.length - 1].id)
          for (const e of l) {
            if (e.name.toLowerCase().indexOf(ql) >= 0) out.push({ ...e, from: d })
            if (e.dir) queue.push({ acc: d.acc, trail: [...d.trail, { id: e.id, name: e.name }] })
          }
        } catch (e) { /* folder yang gagal dibaca dilewati */ }
        if (!dead) setFound(out.slice())
      }
      if (!dead) setSeeking(false)
    }, 400)
    return () => { dead = true; window.clearTimeout(t) }
  }, [deep, ql, scope, allAcc, acc, cur ? cur.id : '', nonce])

  function openSx() {
    setSx(true)
    window.setTimeout(() => sxIn.current?.focus(), 120)
  }

  function openDir(it: Hit) {
    const f = it.from
    visit({ acc: f ? f.acc : acc, trail: [...(f ? f.trail : trail), { id: it.id, name: it.name }] })
  }

  function pickFile(it: Hit) {
    if (it.from) visit(it.from)
    setFname(it.name)
    setConf(false)
  }

  function where(it: Hit) {
    return it.from ? <small className="zcn-from">{it.from.trail.map((x) => x.name).join(' / ')}</small> : null
  }

  function reset() {
    setSx(false)
    setConf(false)
    setQ('')
    setErr('')
  }

  function visit(l: Loc) {
    setNav((n) => ({ h: [...n.h.slice(0, n.i + 1), l], i: n.i + 1 }))
    reset()
  }

  function step(d: number) {
    setNav((n) => ({ h: n.h, i: Math.max(0, Math.min(n.h.length - 1, n.i + d)) }))
    reset()
  }

  function pickAcc(a: CloudAcc) {
    if (acc && a.tree === acc.tree && trail.length === 1) return
    visit(rootLoc(a))
  }

  function enter(c: Crumb[]) {
    if (c.length === trail.length) return
    visit({ acc, trail: c })
  }

  async function addCloud() {
    try {
      const a = await cloudConnect()
      if (a) {
        setAccs(cloudAccounts())
        pickAcc(a)
      }
    } catch (e) {
      setErr(String((e as Error)?.message || e))
    }
  }

  async function go(force?: boolean) {
    if (!acc || !cur || busy || loading) return
    const n = fixName(fname, o.ext)
    if (!n) return
    const hit = items.find((e) => e.name.toLowerCase() === n.toLowerCase())
    if (hit && hit.dir) { setErr(tr('nameIsFolder')); return }
    if (hit && !force) { setConf(true); return }
    setBusy(true)
    setErr('')
    try {
      const r = await cloudSaveNew(acc.tree, cur.id, n, o.buffer, hit ? hit.id : undefined)
      o.onDone(r.ref, r.st)
      close()
    } catch (e) {
      setErr(String((e as Error)?.message || e))
      setBusy(false)
    }
  }

  const list: Hit[] = (deep ? found : items.filter((e) => !ql || e.name.toLowerCase().indexOf(ql) >= 0))
    .slice()
    .sort((a, b) => {
      if (a.dir !== b.dir) return a.dir ? -1 : 1
      const x = view.key === 'size' ? a.size - b.size
        : view.key === 'modified' ? a.mod - b.mod
        : view.key === 'type' ? extOf(a.name).localeCompare(extOf(b.name)) : 0
      return (view.asc ? 1 : -1) * (x || a.name.localeCompare(b.name))
    })
  const accName = acc ? acc.name || acc.auth : ''

  return (
    <div className={'fp-back' + (shown ? ' in' : '')} onMouseDown={(e) => { if (e.target === e.currentTarget) close() }}>
      <div className="zcn" role="dialog" aria-label={tr('saveAs')}>
        <div className="zcn-head">
          <span className="zcn-logo">{IC_CLOUD}</span>
          <h3>{tr('saveAs') + ' - ' + tr('vCloud')}</h3>
          <button type="button" className="zcn-x" onClick={close} aria-label={tr('close')}>{IC_CLOSE}</button>
        </div>
        <div className="zcn-body">
          <aside className="zcn-side">
            {accs.map((a) => (
              <button key={a.tree} type="button" className={'zcn-prov' + (acc && a.tree === acc.tree ? ' on' : '')} onClick={() => pickAcc(a)}>
                <ProvIcon auth={a.auth} name={a.name} />
                <span>{a.name || a.auth}</span>
              </button>
            ))}
            <div className="zcn-sep" />
            <button type="button" className="zcn-prov add" onClick={() => void addCloud()}>
              {IC_PLUS}
              <span>{tr('cloudConnect')}</span>
            </button>
          </aside>
          <section className="zcn-main" style={{ '--zcz': zoom } as any}>
            {!acc || !cur ? (
              <div className="zcn-empty">{tr('cloudNoAcc')}</div>
            ) : (
              <>
                <div className={'zcn-bar' + (sx ? ' sx' : '')}>
                  <div className="zcn-nav">
                    <button type="button" className="flip" disabled={nav.i === 0} onClick={() => step(-1)} aria-label={tr('back')} title={tr('back')}>{IC_BACK}</button>
                    <button type="button" className="flip" disabled={nav.i >= nav.h.length - 1} onClick={() => step(1)} aria-label={tr('forward')} title={tr('forward')}>{IC_FWD}</button>
                    <button type="button" disabled={trail.length < 2} onClick={() => enter(trail.slice(0, -1))} aria-label={tr('up')} title={tr('up')}>{IC_UP}</button>
                  </div>
                  <div className="zcn-crumbs">
                    <button type="button" className="zcn-pill" onClick={() => enter([trail[0]])}>
                      <ProvIcon auth={acc.auth} name={acc.name} />
                      {accName}
                    </button>
                    {trail.slice(1).map((c, i) => (
                      <span key={c.id + '|' + i} className="zcn-seg">
                        <i>{IC_CHEV}</i>
                        <button type="button" onClick={() => enter(trail.slice(0, i + 2))}>{c.name}</button>
                      </span>
                    ))}
                  </div>
                  <div className="zcn-sx">
                    <button type="button" className="zcn-sbtn" onClick={openSx} aria-label={tr('search')} title={tr('search')}>{IC_SEARCH}</button>
                    <div className="zcn-sbox">
                      {IC_SEARCH}
                      <input
                        ref={sxIn}
                        value={q}
                        tabIndex={sx ? 0 : -1}
                        placeholder={tr('search')}
                        onChange={(e) => setQ(e.target.value)}
                        onBlur={() => { if (!q) setSx(false) }}
                        onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setQ(''); setSx(false); e.currentTarget.blur() } }}
                      />
                      <button type="button" onClick={() => { setQ(''); setSx(false) }} aria-label={tr('cancel')}>{IC_CLOSE}</button>
                    </div>
                  </div>
                  <div className="zcn-nav">
                    <div className="zcn-sortw" ref={scBox}>
                      <button type="button" className={(scOpen ? 'act' : '') + (scope !== 'here' ? ' dot' : '')} onClick={() => setScOpen(!scOpen)} aria-label={tr('srchScope')} title={tr('srchScope')}>{SC_IC[scope]}</button>
                      <div className={'zcn-menu' + (scOpen ? ' open' : '')}>
                        {SCOPES.map((v) => (
                          <button key={v} type="button" className={scope === v ? 'on' : ''} onClick={() => { setScope(v); setScOpen(false) }}>
                            <b>{scope === v ? '\u2713' : ''}</b>{v === 'all' ? tr('srchAll') : v === 'sub' ? tr('srchSub') : tr('srchHere')}
                          </button>
                        ))}
                        <hr />
                        {[false, true].map((v) => (
                          <button key={String(v)} type="button" className={allAcc === v ? 'on' : ''} onClick={() => pickRange(v)}>
                            <b>{allAcc === v ? '\u2713' : ''}</b>{v ? tr('cloudAccAll') : tr('cloudAccCur')}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="zcn-nav">
                    <button type="button" onClick={() => setView((v) => ({ ...v, grid: !v.grid }))} aria-label={tr('toggleView')} title={tr('listGrid')}>
                      <span key={view.grid ? 'l' : 'g'} className="zcn-swap">{view.grid ? IC_LIST : IC_GRID}</span>
                    </button>
                    <div className="zcn-sortw" ref={sortBox}>
                      <button type="button" className={sOpen ? 'act' : ''} onClick={() => setSOpen(!sOpen)} aria-label={tr('sort')} title={tr('sort')}>{IC_SORT}</button>
                      <div className={'zcn-menu' + (sOpen ? ' open' : '')}>
                        {KEYS.map((k) => (
                          <button key={k} type="button" className={view.key === k ? 'on' : ''} onClick={() => { setView((v) => ({ ...v, key: k })); setSOpen(false) }}>
                            <b>{view.key === k ? '\u2713' : ''}</b>{keyLabel(k)}
                          </button>
                        ))}
                        <hr />
                        {[true, false].map((a) => (
                          <button key={String(a)} type="button" className={view.asc === a ? 'on' : ''} onClick={() => { setView((v) => ({ ...v, asc: a })); setSOpen(false) }}>
                            <b>{view.asc === a ? '\u2713' : ''}</b>{ordLabel(view.key, a)}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="zcn-nav">
                    <button type="button" className={loading ? 'spin' : ''} disabled={loading} onClick={() => setNonce((v) => v + 1)} aria-label={tr('refresh')} title={tr('refresh')}>{IC_REFRESH}</button>
                  </div>
                </div>
                {!view.grid && (
                  <div className="zcn-cols">
                    {KEYS.map((k) => (
                      <button key={k} type="button" onClick={() => sortBy(k)}>
                        {keyLabel(k)}
                        {view.key === k && <em>{view.asc ? '\u25B4' : '\u25BE'}</em>}
                      </button>
                    ))}
                  </div>
                )}
                <div key={view.grid ? 'g' : 'l'} className={'zcn-list' + (view.grid ? ' grid' : '')} ref={setListEl}>
                  {(deep ? seeking : loading) && <div className="zcn-load"><Spin /></div>}
                  {!(deep ? seeking : loading) && list.length === 0 && !err && <div className="zcn-empty">{ql ? tr('noResults') : tr('cloudEmpty')}</div>}
                  {(deep || !loading) && list.map((it) =>
                    it.dir ? (
                      <button key={(it.from ? it.from.acc.tree : '') + it.id} type="button" className="zcn-row" onClick={() => openDir(it)}>
                        <span className="zcn-nm"><span className="zcn-fold">{IC_FOLDER}</span><b>{it.name}{where(it)}</b></span>
                        <span className="zcn-c">{fmtMod(it.mod)}</span>
                        <span className="zcn-c r" /><span className="zcn-c zcn-t">{tr('typeFolder')}</span>
                      </button>
                    ) : (
                      <button key={(it.from ? it.from.acc.tree : '') + it.id} type="button" className="zcn-row file" onClick={() => pickFile(it)}>
                        <span className="zcn-nm"><span className="zcn-ic">{gridIcon(it.name, Math.round((view.grid ? 72 : 26) * zoom))}</span><b>{it.name}{where(it)}</b></span>
                        <span className="zcn-c">{fmtMod(it.mod)}</span>
                        <span className="zcn-c r">{fmtSize(it.size)}</span><span className="zcn-c zcn-t">{typeLabel(it.name)}</span>
                      </button>
                    )
                  )}
                </div>
                <div className="zcn-stat">{deep ? (seeking ? tr('srchBusy') : tr('srchCount', { n: list.length })) : loading ? '\u2026' : tr('nItems', { n: list.length })}</div>
                {err && <div className="zcn-err">{err}</div>}
                {conf && (
                  <div className="zcn-conf">
                    <span>{tr('replaceAsk', { n: fixName(fname, o.ext) })}</span>
                    <button type="button" className="fp-ok" onClick={() => void go(true)}>{tr('replace')}</button>
                    <button type="button" className="fp-cancel" onClick={() => setConf(false)}>{tr('cancel')}</button>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
        <div className="zcn-foot">
          <label className="zcn-lbl">{tr('fileName')}</label>
          <input
            ref={nameIn}
            className="zcn-in"
            value={fname}
            onChange={(e) => { setFname(e.target.value); setConf(false) }}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void go() } }}
          />
          <div className="zcn-fmt" title={FMT[o.ext] || '*.' + o.ext}>{FMT[o.ext] || '*.' + o.ext}</div>
          <button type="button" className="zcn-save" disabled={!acc || !fname.trim() || busy || loading} onClick={() => void go()}>
            {IC_SAVE}
            {busy ? tr('saving') : tr('save')}
          </button>
          <button type="button" className="zcn-cancel" onClick={close}>{tr('cancel')}</button>
        </div>
      </div>
    </div>
  )
}

export function showCloudSave(o: CloudSaveOpts): void {
  if (document.querySelector('.zcn')) return
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  root.render(<Dlg o={o} onClose={() => { root.unmount(); host.remove() }} />)
}
