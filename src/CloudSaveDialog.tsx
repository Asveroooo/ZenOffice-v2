// ZCLOUD-Redesain
import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { tr } from './tx'
import { cloudAccounts, cloudConnect, cloudList, cloudSaveNew } from './zoCloud'
import type { CloudAcc, CloudEntry, CloudRef } from './zoCloud'
import { ProvIcon, Spin, FileIco } from './CloudIcons'

type Crumb = { id: string; name: string }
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
    return new Date(ms).toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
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

const SV = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
const IC_HOME = (<svg {...SV}><path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10" /></svg>)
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
  const [acc, setAcc] = useState<CloudAcc | null>(() => accs[0] || null)
  const [trail, setTrail] = useState<Crumb[]>(() => (accs[0] ? [{ id: accs[0].root, name: accs[0].name }] : []))
  const [items, setItems] = useState<CloudEntry[]>([])
  const [loading, setLoading] = useState(false)
  const [fname, setFname] = useState(() => fixName(o.name, o.ext))
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [conf, setConf] = useState(false)
  const [q, setQ] = useState('')
  const [desc, setDesc] = useState(false)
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
  }, [acc, cur ? cur.id : ''])

  function pickAcc(a: CloudAcc) {
    setAcc(a)
    setTrail([{ id: a.root, name: a.name }])
    setConf(false)
    setQ('')
  }

  function enter(c: Crumb[]) {
    setTrail(c)
    setConf(false)
    setQ('')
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

  const ql = q.trim().toLowerCase()
  const list = items
    .filter((e) => !ql || e.name.toLowerCase().indexOf(ql) >= 0)
    .slice()
    .sort((a, b) => (a.dir === b.dir ? (desc ? -1 : 1) * a.name.localeCompare(b.name) : a.dir ? -1 : 1))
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
          <section className="zcn-main">
            {!acc || !cur ? (
              <div className="zcn-empty">{tr('cloudNoAcc')}</div>
            ) : (
              <>
                <div className="zcn-bar">
                  <div className="zcn-crumbs">
                    <button type="button" className="zcn-home" onClick={() => enter([trail[0]])} aria-label={tr('up')}>{IC_HOME}</button>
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
                  <label className="zcn-search">
                    {IC_SEARCH}
                    <input value={q} placeholder={tr('search')} onChange={(e) => setQ(e.target.value)} />
                  </label>
                </div>
                <div className="zcn-cols">
                  <button type="button" onClick={() => setDesc(!desc)}>
                    {tr('cloudColName')}
                    <em>{desc ? '\u25BE' : '\u25B4'}</em>
                  </button>
                  <span>{tr('cloudColDate')}</span>
                  <span className="r">Size</span>
                </div>
                <div className="zcn-list">
                  {loading && <div className="zcn-load"><Spin /></div>}
                  {!loading && list.length === 0 && !err && <div className="zcn-empty">{tr('cloudEmpty')}</div>}
                  {list.map((it) =>
                    it.dir ? (
                      <button key={it.id} type="button" className="zcn-row" onClick={() => enter([...trail, { id: it.id, name: it.name }])}>
                        <span className="zcn-nm"><span className="zcn-fold">{IC_FOLDER}</span><b>{it.name}</b></span>
                        <span className="zcn-c">{fmtMod(it.mod)}</span>
                        <span className="zcn-c r" />
                      </button>
                    ) : (
                      <button key={it.id} type="button" className="zcn-row file" onClick={() => { setFname(it.name); setConf(false) }}>
                        <span className="zcn-nm"><FileIco name={it.name} size={20} /><b>{it.name}</b></span>
                        <span className="zcn-c">{fmtMod(it.mod)}</span>
                        <span className="zcn-c r">{fmtSize(it.size)}</span>
                      </button>
                    )
                  )}
                </div>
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
