import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { tr, useTx } from './tx'

// ZB-5: ZenBrowse dengan banyak tab (maksimal 10). Tiap tab adalah satu WebView native (plugin ZenBrowse).
const HOME = 'https://search.brave.com/'
const BRAVE = 'https://search.brave.com/search?q='
const MAX_TABS = 10

type St = { id: string; url: string; title: string; canBack: boolean; canForward: boolean; loading: boolean }
type Tb = St & { closing: boolean }

function fresh(id: string): Tb {
  return { id, url: '', title: '', canBack: false, canForward: false, loading: true, closing: false }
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
  if (t.url) {
    try {
      return new URL(t.url).hostname
    } catch {
      return t.url
    }
  }
  return tr('zbNew')
}

const ICO = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }

export function BrowsePage({ active }: { active: boolean }) {
  useTx()
  const bodyRef = useRef<HTMLDivElement>(null)
  const stripRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const seq = useRef(1)
  const [tabs, setTabs] = useState<Tb[]>(() => [fresh('zb-1')])
  const [activeId, setActiveId] = useState('zb-1')
  const [addr, setAddr] = useState('')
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
      await nat('setVisible', { visible: activeRef.current })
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
    nat('setVisible', { visible: active })
  }, [active, sync])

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
  const loading = !!(cur && cur.loading)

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
          onChange={(e) => setAddr(e.target.value)}
          onFocus={(e) => {
            focusRef.current = true
            e.target.select()
          }}
          onBlur={() => {
            focusRef.current = false
          }}
          placeholder={tr('zbPh')}
          inputMode="url"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
        />
      </form>
      <div className={`zb-prog${loading ? ' on' : ''}`}>
        <i />
      </div>
      <div className="zb-body" ref={bodyRef} />
    </div>
  )
}
