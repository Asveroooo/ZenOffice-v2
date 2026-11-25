import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import { tr, useTx } from './tx'
import { loadRefs, saveRefs, type RefItem } from './refStore'
import { ZrItems } from './ZrItems'
import { ZrInfo } from './ZrInfo'

// ZUI-2: kerangka tiga panel. Isi panel menyusul di ZUI-3 sampai ZUI-5.
type Mode = 'wide' | 'mid' | 'narrow'
type Side = 'left' | 'right'
type Sizes = Record<Side, number>

const KEY = 'oo-web-local-zr-sizes'
const LIMIT: Record<Side, [number, number]> = { left: [160, 360], right: [260, 520] }
const DEF: Sizes = { left: 220, right: 340 }

function clamp(side: Side, v: number): number {
  return Math.min(LIMIT[side][1], Math.max(LIMIT[side][0], v))
}

function readSizes(): Sizes {
  try {
    const d = JSON.parse(window.localStorage.getItem(KEY) || '{}')
    return { left: clamp('left', Number(d.left) || DEF.left), right: clamp('right', Number(d.right) || DEF.right) }
  } catch {
    return DEF
  }
}

function modeOf(w: number): Mode {
  return w >= 1100 ? 'wide' : w >= 700 ? 'mid' : 'narrow'
}

export function ZrLayout(props: { onLegacy: () => void }) {
  useTx()
  const root = useRef<HTMLDivElement>(null)
  const [mode, setMode] = useState<Mode>(() => modeOf(window.innerWidth))
  const [sizes, setSizes] = useState<Sizes>(readSizes)
  const [drawer, setDrawer] = useState(false)
  const drag = useRef<{ side: Side; x: number; w: number } | null>(null)
  const [items, setItems] = useState<RefItem[]>([])
  const [state, setState] = useState<'load' | 'ok' | 'err'>('load')
  const [sel, setSel] = useState('')
  const cur = items.find((x) => x.id === sel)
  const [sheet, setSheet] = useState(false)

  function pick(id: string) {
    setSel(id)
    if (mode === 'narrow') setSheet(true)
  }

  const itemsRef = useRef(items)
  itemsRef.current = items
  const [fail, setFail] = useState(false)

  useEffect(() => {
    if (!fail) return
    const tm = setTimeout(() => setFail(false), 4500)
    return () => clearTimeout(tm)
  }, [fail])

  function change(next: RefItem) {
    const prev = itemsRef.current
    const list = prev.map((x) => (x.id === next.id ? next : x))
    itemsRef.current = list
    setItems(list)
    saveRefs(list).catch((e) => {
      console.warn('ZUI-5 save', e)
      itemsRef.current = prev
      setItems(prev)
      setFail(true)
    })
  }

  useEffect(() => {
    let on = true
    loadRefs()
      .then((r) => {
        if (!on) return
        setItems(r)
        setState('ok')
      })
      .catch((e) => {
        console.warn('ZUI-3 load', e)
        if (on) setState('err')
      })
    return () => {
      on = false
    }
  }, [])

  useEffect(() => {
    const el = root.current
    if (!el) return
    const ro = new ResizeObserver(() => {
      // tab yang tersembunyi bisa berlebar 0, jangan ganti mode saat itu
      if (el.clientWidth > 0) setMode(modeOf(el.clientWidth))
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    if (mode === 'wide') setDrawer(false)
    if (mode !== 'narrow') setSheet(false)
  }, [mode])

  useEffect(() => {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(sizes))
    } catch {
      /* abaikan */
    }
  }, [sizes])

  function down(side: Side, e: RPointerEvent<HTMLDivElement>) {
    drag.current = { side, x: e.clientX, w: sizes[side] }
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  function move(e: RPointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d) return
    const rtl = document.documentElement.dir === 'rtl' ? -1 : 1
    const delta = (e.clientX - d.x) * rtl * (d.side === 'left' ? 1 : -1)
    setSizes((s) => ({ ...s, [d.side]: clamp(d.side, d.w + delta) }))
  }

  function up() {
    drag.current = null
  }

  const splitter = (side: Side) => (
    <div
      className="zr-split"
      role="separator"
      aria-orientation="vertical"
      onPointerDown={(e) => down(side, e)}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    />
  )

  const left = (
    <>
      <div className="zr-bar" />
      <div className="zr-tree" />
      <div className="zr-tags" />
    </>
  )

  return (
    <div className={`zr zr-${mode}`} ref={root}>
      <div className="zr-tabs">
        <span className="zr-tab">{tr('refT')}</span>
        <button type="button" className="zr-btn" onClick={props.onLegacy}>
          {tr('layout')}
        </button>
      </div>
      <div className="zr-body">
        {mode === 'wide' && (
          <>
            <aside className="zr-left" style={{ width: sizes.left }}>{left}</aside>
            {splitter('left')}
          </>
        )}
        {mode === 'narrow' && sheet && cur ? (
          <main className="zr-mid zr-sheet">
            <div className="zr-bar">
              <button type="button" className="zr-icon zr-back" aria-label={tr('close')} onClick={() => setSheet(false)}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M15 5l-7 7 7 7" />
                </svg>
              </button>
            </div>
            <ZrInfo key={cur.id} item={cur} onChange={change} fail={fail} />
          </main>
        ) : (
        <main className="zr-mid">
          <div className="zr-bar">
            {mode !== 'wide' && (
              <button type="button" className="zr-icon" aria-label={tr('more')} aria-expanded={drawer} onClick={() => setDrawer(true)}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                  <path d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>
            )}
          </div>
          <ZrItems items={items} state={state} sel={sel} onSel={pick} />
        </main>
        )}
        {mode !== 'narrow' && (
          <>
            {splitter('right')}
            <section className="zr-right" style={{ width: sizes.right }}>
              {cur ? <ZrInfo key={cur.id} item={cur} onChange={change} fail={fail} /> : <div className="zr-empty">{tr('nItems', { n: items.length })}</div>}
            </section>
          </>
        )}
        {mode !== 'wide' && (
          <div className={`zr-scrim${drawer ? ' on' : ''}`} onClick={() => setDrawer(false)}>
            <aside className="zr-left" onClick={(e) => e.stopPropagation()}>{left}</aside>
          </div>
        )}
      </div>
    </div>
  )
}
