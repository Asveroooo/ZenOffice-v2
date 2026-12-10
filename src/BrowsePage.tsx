import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { tr, useTx } from './tx'

// ZB-1: ZenBrowse, halaman peramban (WebView native lewat plugin ZenBrowse)
const HOME = 'https://search.brave.com/'
const BRAVE = 'https://search.brave.com/search?q='
const TAB = 'zb-1'

type St = { id: string; url: string; title: string; canBack: boolean; canForward: boolean; loading: boolean }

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

const ICO = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }

export function BrowsePage({ active }: { active: boolean }) {
  useTx()
  const bodyRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const activeRef = useRef(active)
  activeRef.current = active
  const readyRef = useRef(false)
  const focusRef = useRef(false)
  const [st, setSt] = useState<St | null>(null)
  const [addr, setAddr] = useState('')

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
        if (!e || e.id !== TAB) return
        setSt(e)
        if (!focusRef.current) setAddr(e.url)
      })
    } catch (err) {
      console.warn('zenbrowse listener', err)
    }
    ;(async () => {
      await sync()
      if (dead) return
      await nat('open', { id: TAB, url: HOME })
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
      nat('close', { id: TAB })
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

  const go = (e: FormEvent) => {
    e.preventDefault()
    const u = zbToUrl(addr)
    if (!u) return
    nat('load', { id: TAB, url: u })
    if (inputRef.current) inputRef.current.blur()
  }
  const nav = (op: string) => {
    nat('nav', { id: TAB, op })
  }
  const loading = !!(st && st.loading)

  return (
    <div className="zb-wrap">
      <form className="zb-bar" onSubmit={go}>
        <button type="button" className="zb-btn zb-flip" disabled={!st || !st.canBack} onClick={() => nav('back')} title={tr('zbBack')} aria-label={tr('zbBack')}>
          <svg {...ICO}>
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>
        <button type="button" className="zb-btn zb-flip" disabled={!st || !st.canForward} onClick={() => nav('forward')} title={tr('zbFwd')} aria-label={tr('zbFwd')}>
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
