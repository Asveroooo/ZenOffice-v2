import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { tr, useTx } from './tx'

// ZB-7: ZenBrowse, banyak tab (maks 10) + riwayat tersimpan (localStorage). Tiap tab adalah satu WebView native (plugin ZenBrowse).
const HOME = 'https://search.brave.com/'
const BRAVE = 'https://search.brave.com/search?q='
const MAX_TABS = 10
const HKEY = 'zb.history.v1'
const HMAX = 500

type St = { id: string; url: string; title: string; canBack: boolean; canForward: boolean; loading: boolean }
type Tb = St & { closing: boolean }
type He = { k: string; u: string; t: string; q: boolean; ts: number }

function fresh(id: string): Tb {
  return { id, url: '', title: '', canBack: false, canForward: false, loading: true, closing: false }
}

function loadHist(): He[] {
  try {
    const v = JSON.parse(localStorage.getItem(HKEY) || '[]')
    if (!Array.isArray(v)) return []
    return v.filter((x: any) => x && typeof x.k === 'string' && typeof x.u === 'string' && typeof x.t === 'string')
  } catch {
    return []
  }
}

function saveHist(h: He[]) {
  try {
    localStorage.setItem(HKEY, JSON.stringify(h))
  } catch (e) {
    console.warn('zenbrowse history save', e)
  }
}

function histEntry(e: St): He | null {
  if (!e.url || e.loading) return null
  let u: URL
  try {
    u = new URL(e.url)
  } catch {
    return null
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null
  if (u.hostname === 'search.brave.com') {
    if (u.pathname === '/search') {
      const q = (u.searchParams.get('q') || '').trim()
      if (!q) return null
      return { k: 'q:' + q.toLowerCase(), u: BRAVE + encodeURIComponent(q), t: q, q: true, ts: Date.now() }
    }
    if (u.pathname === '/') return null
  }
  u.hash = ''
  return { k: 'u:' + u.href, u: u.href, t: e.title || u.hostname, q: false, ts: Date.now() }
}

function hostOf(u: string): string {
  try {
    return new URL(u).hostname
  } catch {
    return u
  }
}

function cap(): any {
  const c = (window as any).Capacitor
  if (!c || typeof c.isNativePlatform !== 'function' || !c.isNativePlatform()) return null
  if (typeof c.nativePromise !== 'function') return null
  return c
}

function nat(method: string, args: Record<string, unknown>): Promise<unknown> {
  const c = cap()
  if (!c) return Promise.resolve(null)
  return Promise.resolve(c.nativePromise('ZenBrowse', method, args)).catch((e: unknown) => {
    console.warn('zenbrowse', method, e)
    return null
  })
}

export function zbToUrl(raw: string): string {
  const s = raw.trim()
  if (!s) return ''
  if (/^https?:\/\//i.test(s)) return s
  if (!/\s/.test(s) && (/^localhost(:\d+)?([\/?#]|$)/i.test(s) || /^[^\s\/]+\.[a-z]{2,}(:\d+)?([\/?#]|$)/i.test(s))) return 'https://' + s
  return BRAVE + encodeURIComponent(s)
}

function label(t: Tb): string {
  if (t.title) return t.title
  if (t.url) return hostOf(t.url)
  return tr('zbNew')
}

const ICO = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
const ICS = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }

export function BrowsePage({ active }: { active: boolean }) {
  useTx()
  const bodyRef = useRef<HTMLDivElement>(null)
  const stripRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const seq = useRef(1)
  const [tabs, setTabs] = useState<Tb[]>(() => [fresh('zb-1')])
  const [activeId, setActiveId] = useState('zb-1')
  const [addr, setAddr] = useState('')
  const [focused, setFocused] = useState(false)
  const [edited, setEdited] = useState(false)
  const [note, setNote] = useState('')
  const [noteOn, setNoteOn] = useState(false)
  const noteTimer = useRef(0)
  useEffect(() => () => window.clearTimeout(noteTimer.current), [])
  const histRef = useRef<He[]>(loadHist())
  const [hist, setHist] = useState<He[]>(() => histRef.current)
  const tabsRef = useRef(tabs)
  tabsRef.current = tabs
  const activeIdRef = useRef(activeId)
  activeIdRef.current = activeId
  const activeRef = useRef(active)
  activeRef.current = active
  const readyRef = useRef(false)
  const focusRef = useRef(false)

  const sync = useCallback((): Promise<unknown> => {
    const el = bodyRef.current
    if (!el) return Promise.resolve(null)
    const r = el.getBoundingClientRect()
    return nat('setRect', { x: r.left, y: r.top, w: r.width, h: r.height })
  }, [])

  useEffect(() => {
    const c = cap()
    if (!c) return
    let dead = false
    let handle: any = null
    try {
      handle = c.addListener('ZenBrowse', 'state', (e: St) => {
        if (!e || !e.id) return
        setTabs((ts) => ts.map((t) => (t.id === e.id ? { ...t, url: e.url, title: e.title, canBack: e.canBack, canForward: e.canForward, loading: e.loading } : t)))
        if (e.id === activeIdRef.current && !focusRef.current) setAddr(e.url)
        const en = histEntry(e)
        if (en) {
          const next = [en, ...histRef.current.filter((x) => x.k !== en.k)].slice(0, HMAX)
          histRef.current = next
          setHist(next)
          saveHist(next)
        }
      })
    } catch (err) {
      console.warn('zenbrowse listener', err)
    }
    ;(async () => {
      await sync()
      if (dead) return
      await nat('open', { id: 'zb-1', url: HOME })
      if (dead) return
      readyRef.current = true
      await nat('setVisible', { visible: activeRef.current && !focusRef.current })
    })()
    const ro = new ResizeObserver(() => {
      sync()
    })
    if (bodyRef.current) ro.observe(bodyRef.current)
    const onWin = () => {
      sync()
    }
    window.addEventListener('resize', onWin)
    const t = window.setTimeout(() => {
      sync()
    }, 450)
    return () => {
      dead = true
      readyRef.current = false
      ro.disconnect()
      window.removeEventListener('resize', onWin)
      window.clearTimeout(t)
      nat('setVisible', { visible: false })
      tabsRef.current.forEach((tb) => {
        nat('close', { id: tb.id })
      })
      Promise.resolve(handle).then((h: any) => {
        if (h && typeof h.remove === 'function') h.remove()
      })
    }
  }, [sync])

  useEffect(() => {
    if (!readyRef.current) return
    if (active) sync()
    nat('setVisible', { visible: active && !focused })
  }, [active, focused, sync])

  useEffect(() => {
    const el = stripRef.current
    if (!el) return
    const n = el.querySelector('[data-id="' + activeId + '"]') as HTMLElement | null
    if (n && typeof n.scrollIntoView === 'function') n.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'smooth' })
  }, [activeId, tabs.length])

  const live = tabs.filter((t) => !t.closing)
  const full = live.length >= MAX_TABS
  const cur = tabs.find((t) => t.id === activeId)

  const addTab = () => {
    if (tabsRef.current.filter((t) => !t.closing).length >= MAX_TABS) return
    seq.current += 1
    const id = 'zb-' + seq.current
    setTabs((ts) => [...ts, fresh(id)])
    setActiveId(id)
    if (!focusRef.current) setAddr('')
    nat('open', { id, url: HOME })
  }

  const switchTo = (id: string) => {
    if (id === activeIdRef.current) return
    const t = tabsRef.current.find((x) => x.id === id)
    if (!t || t.closing) return
    setActiveId(id)
    if (!focusRef.current) setAddr(t.url)
    nat('activate', { id })
  }

  const closeTab = (id: string) => {
    const lv = tabsRef.current.filter((t) => !t.closing)
    const idx = lv.findIndex((t) => t.id === id)
    if (idx < 0) return
    let add: Tb | null = null
    if (lv.length === 1) {
      seq.current += 1
      const nid = 'zb-' + seq.current
      add = fresh(nid)
      setActiveId(nid)
      if (!focusRef.current) setAddr('')
      nat('open', { id: nid, url: HOME })
    } else if (activeIdRef.current === id) {
      const next = lv[idx + 1] || lv[idx - 1]
      setActiveId(next.id)
      if (!focusRef.current) setAddr(next.url)
      nat('activate', { id: next.id })
    }
    setTabs((ts) => {
      const m = ts.map((t) => (t.id === id ? { ...t, closing: true } : t))
      return add ? [...m, add] : m
    })
    window.setTimeout(() => {
      setTabs((ts) => ts.filter((t) => t.id !== id))
      nat('close', { id })
    }, 220)
  }

  const go = (e: FormEvent) => {
    e.preventDefault()
    const u = zbToUrl(addr)
    if (!u) return
    nat('load', { id: activeIdRef.current, url: u })
    if (inputRef.current) inputRef.current.blur()
  }
  const nav = (op: string) => {
    nat('nav', { id: activeIdRef.current, op })
  }
  const pick = (h: He) => {
    nat('load', { id: activeIdRef.current, url: h.u })
    setAddr(h.u)
    if (inputRef.current) inputRef.current.blur()
  }
  const delHist = (k: string) => {
    const next = histRef.current.filter((x) => x.k !== k)
    histRef.current = next
    setHist(next)
    saveHist(next)
  }
  const clearHist = () => {
    histRef.current = []
    setHist([])
    saveHist([])
  }
  const openVivaldi = async () => {
    const u = cur ? cur.url : ''
    if (!u) return
    const c = cap()
    if (!c) return
    try {
      await c.nativePromise('ZenBrowse', 'openExternal', { url: u })
    } catch (e) {
      setNote(tr('zbNoVivaldi'))
      setNoteOn(true)
      window.clearTimeout(noteTimer.current)
      noteTimer.current = window.setTimeout(() => setNoteOn(false), 2800)
    }
  }
  const loading = !!(cur && cur.loading)
  const needle = edited ? addr.trim().toLowerCase() : ''
  const rows = (needle ? hist.filter((h) => h.t.toLowerCase().includes(needle) || h.u.toLowerCase().includes(needle)) : hist).slice(0, 40)

  return (
    <div className="zb-wrap">
      <div className="zb-tabrow">
        <div className="zb-tabs" ref={stripRef} role="tablist">
          {tabs.map((t) => (
            <div
              key={t.id}
              data-id={t.id}
              role="tab"
              aria-selected={t.id === activeId}
              className={`zb-tab${t.id === activeId ? ' on' : ''}${t.closing ? ' closing' : ''}`}
              onClick={() => switchTo(t.id)}
            >
              {t.loading ? <i className="zb-spin" /> : <i className="zb-dot" />}
              <span className="zb-tt" dir="auto">
                {label(t)}
              </span>
              <button
                type="button"
                className="zb-x"
                onClick={(e) => {
                  e.stopPropagation()
                  closeTab(t.id)
                }}
                title={tr('zbClose')}
                aria-label={tr('zbClose')}
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>
          ))}
        </div>
        <button
          type="button"
          className="zb-btn zb-plus"
          disabled={full}
          onClick={addTab}
          title={full ? tr('zbMax', { n: MAX_TABS }) : tr('zbNew')}
          aria-label={full ? tr('zbMax', { n: MAX_TABS }) : tr('zbNew')}
        >
          <svg {...ICO}>
            <path d="M12 5v14M5 12h14" />
          </svg>
        </button>
      </div>
      <form className="zb-bar" onSubmit={go}>
        <button type="button" className="zb-btn zb-flip" disabled={!cur || !cur.canBack} onClick={() => nav('back')} title={tr('zbBack')} aria-label={tr('zbBack')}>
          <svg {...ICO}>
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>
        <button type="button" className="zb-btn zb-flip" disabled={!cur || !cur.canForward} onClick={() => nav('forward')} title={tr('zbFwd')} aria-label={tr('zbFwd')}>
          <svg {...ICO}>
            <path d="M9 6l6 6-6 6" />
          </svg>
        </button>
        <button type="button" className="zb-btn" onClick={() => nav(loading ? 'stop' : 'reload')} title={loading ? tr('zbStop') : tr('zbReload')} aria-label={loading ? tr('zbStop') : tr('zbReload')}>
          {loading ? (
            <svg {...ICO}>
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          ) : (
            <svg {...ICO}>
              <path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5" />
            </svg>
          )}
        </button>
        <input
          ref={inputRef}
          className="zb-addr"
          dir="auto"
          value={addr}
          onChange={(e) => {
            setAddr(e.target.value)
            setEdited(true)
          }}
          onFocus={(e) => {
            focusRef.current = true
            setEdited(false)
            setFocused(true)
            e.target.select()
          }}
          onBlur={() => {
            focusRef.current = false
            setFocused(false)
          }}
          placeholder={tr('zbPh')}
          inputMode="url"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
        />
        <button
          type="button"
          className="zb-btn"
          disabled={!cur || !/^https?:\/\//i.test(cur.url)}
          onClick={openVivaldi}
          title={tr('zbVivaldi')}
          aria-label={tr('zbVivaldi')}
        >
          <svg {...ICO}>
            <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
          </svg>
        </button>
      </form>
      <div className={`zb-prog${loading ? ' on' : ''}`}>
        <i />
      </div>
      <div className={`zb-note${noteOn ? ' on' : ''}`} role="status">
        {note}
      </div>
      <div className="zb-body" ref={bodyRef}>
        {focused && (
          <div
            className="zb-hist"
            onPointerDown={(e) => {
              e.preventDefault()
            }}
            onClick={(e) => {
              if (e.target === e.currentTarget && inputRef.current) inputRef.current.blur()
            }}
          >
            <div className="zb-hhead">{tr('zbHist')}</div>
            {rows.length === 0 && <div className="zb-hempty">{tr('zbHistEmpty')}</div>}
            {rows.map((h) => (
              <div key={h.k} className="zb-hrow" onClick={() => pick(h)}>
                {h.q ? (
                  <svg {...ICS}>
                    <circle cx="11" cy="11" r="7" />
                    <path d="M20 20l-3.5-3.5" />
                  </svg>
                ) : (
                  <svg {...ICS}>
                    <circle cx="12" cy="12" r="9" />
                    <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
                  </svg>
                )}
                <span className="zb-hmain">
                  <b dir="auto">{h.t}</b>
                  {!h.q && <small>{hostOf(h.u)}</small>}
                </span>
                <button
                  type="button"
                  className="zb-x"
                  onClick={(e) => {
                    e.stopPropagation()
                    delHist(h.k)
                  }}
                  title={tr('zbHistDel')}
                  aria-label={tr('zbHistDel')}
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              </div>
            ))}
            {hist.length > 0 && (
              <button type="button" className="zb-hclear" onClick={clearHist}>
                {tr('zbHistClear')}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
