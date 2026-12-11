import { useCallback, useEffect, useState } from 'react' // ZCLOUD-10
import { tr, useTx } from './tx'
import { nativeFilesOk } from './nativeFiles'
import { cloudAccounts, cloudConnect, cloudFlush, cloudForget, cloudList, cloudOpen, cloudPendingList } from './zoCloud'
import type { CloudAcc, CloudEntry } from './zoCloud'

// ZCLOUD-4
const OPENABLE = new Set(['docx', 'doc', 'odt', 'rtf', 'txt', 'xlsx', 'xls', 'ods', 'csv', 'pptx', 'ppt', 'odp', 'pdf'])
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

// ZCLOUD-9, ZCLOUD-10
const IC_DOC = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
    <path d="M14 3v5h5M9 13h6M9 17h6" />
  </svg>
)
const IC_DIR = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
  </svg>
)

function fmtDate(ms: number): string {
  return ms > 0 ? new Date(ms).toLocaleDateString(tr('dateLoc'), { day: 'numeric', month: 'short', year: 'numeric' }) : '—'
}

function fmtSize(n: number): string {
  if (n <= 0) return '\u2014'
  return n < 1048576 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toFixed(1) + ' MB'
}

function fmtTime(ms: number): string {
  return ms > 0 ? new Date(ms).toLocaleTimeString(tr('dateLoc'), { hour: '2-digit', minute: '2-digit' }) : '—'
}

export function CloudPage({ navigate }: { navigate: (to: string) => void }) {
  useTx()
  const ok = nativeFilesOk()
  const [accs, setAccs] = useState<CloudAcc[]>(() => cloudAccounts())
  const [acc, setAcc] = useState<CloudAcc | null>(null)
  const [trail, setTrail] = useState<Crumb[]>([])
  const [items, setItems] = useState<CloudEntry[]>([])
  const [busy, setBusy] = useState(false)
  const [pend, setPend] = useState<Pend[]>([])
  const [sel, setSel] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const qq = q.trim().toLowerCase()
  const shown = qq ? items.filter((x) => x.name.toLowerCase().includes(qq)) : items
  const selEn = items.find((x) => x.id === sel) || null

  const loadPend = useCallback(() => {
    void cloudPendingList().then(setPend).catch(() => {})
  }, [])
  useEffect(() => {
    loadPend()
  }, [loadPend])

  async function browse(a: CloudAcc, t: Crumb[]) {
    setBusy(true)
    try {
      const l = await cloudList(a.tree, t[t.length - 1].id)
      l.sort((x, y) => (x.dir === y.dir ? x.name.localeCompare(y.name) : x.dir ? -1 : 1))
      setAcc(a)
      setTrail(t)
      setItems(l)
      setSel(null)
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
    setAccs(cloudAccounts())
    if (acc && acc.tree === a.tree) {
      setAcc(null)
      setTrail([])
      setItems([])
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
    cloudOpen({ tree: acc.tree, id: en.id, name: en.name }, navigate)
      .catch((e: any) => toast(tr('cloudFail', { e: String((e && e.message) || e) })))
      .finally(() => setBusy(false))
  }

  function rowClick(en: CloudEntry) {
    if (en.dir || !window.matchMedia('(min-width: 900px)').matches) {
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

  return (
    <section className="trash-page cloud-page">
      <div className="trash-head">
        <div>
          <h2>{tr('vCloud')}</h2>
          <p>{tr('cloudNote')}</p>
        </div>
        {ok && (
          <button type="button" className="trash-btn" onClick={() => void connect()}>
            {tr('cloudConnect')}
          </button>
        )}
      </div>

      {!ok && <div className="trash-empty">{tr('cloudNoNative')}</div>}

      {ok && !acc && (
        accs.length === 0 ? (
          <div className="trash-empty">{tr('cloudNoAcc')}</div>
        ) : (
          <>
            <div className="cloud-sec">{tr('cloudAccounts')}</div>
            <ul className="trash-list">
              {accs.map((a) => (
                <li key={a.tree} className="trash-item cloud-item" onClick={() => void browse(a, rootOf(a))}>
                  <div className="tn">
                    <b>{'☁ ' + (a.name || a.auth)}</b>
                    <small>{a.auth}</small>
                  </div>
                  <div className="trash-acts">
                    <button
                      type="button"
                      className="trash-btn danger"
                      onClick={(ev) => {
                        ev.stopPropagation()
                        forget(a)
                      }}
                    >
                      {tr('cloudForget')}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )
      )}

      {ok && acc && (
        <>
          <div className="cloud-crumb">
            <button type="button" onClick={() => { setAcc(null); setTrail([]); setItems([]) }}>{tr('vCloud')}</button>
            {trail.map((c, i) => (
              <span key={c.id + i}>
                {'›'}
                <button type="button" onClick={() => void browse(acc, trail.slice(0, i + 1))}>{c.name}</button>
              </span>
            ))}
          </div>
          {items.length === 0 && !busy ? (
            <div className="trash-empty">{tr('cloudEmpty')}</div>
          ) : (
            <>
            <div className="cloud-split">
            <div className="cloud-main">
            <input className="cloud-q" type="search" value={q} placeholder={tr('cloudSearch')} onChange={(e) => setQ(e.target.value)} />
            <div className="cloud-cnt">{tr('cloudCount', { n: String(shown.length) })}</div>
            <div className="cloud-head" aria-hidden="true">
              <span />
              <span>{tr('cloudColName')}</span>
              <span className="cloud-ty">{tr('cloudColType')}</span>
              <span>{tr('cloudColDate')}</span>
              <span>{tr('cloudColTime')}</span>
            </div>
            <ul className="trash-list">
              {shown.map((en, i) => {
                const off = !en.dir && !OPENABLE.has(extOf(en.name))
                return (
                  <li
                    key={en.id}
                    className={'trash-item cloud-item cloud-row' + (off ? ' off' : '') + (en.id === sel ? ' sel' : '')}
                    style={{ animationDelay: Math.min(i, 8) * 30 + 'ms' }}
                    onClick={() => !off && rowClick(en)}
                    onDoubleClick={() => !off && pick(en)}
                  >
                    <span className="cloud-ic">{en.dir ? IC_DIR : IC_DOC}</span>
                    <b className="cloud-nm">{en.name}</b>
                    <span className="cloud-c cloud-ty">{en.dir ? tr('cloudTypeDir') : extOf(en.name).toUpperCase()}</span>
                    <span className="cloud-c">{fmtDate(en.mod)}</span>
                    <span className="cloud-c">{fmtTime(en.mod)}</span>
                  </li>
                )
              })}
            </ul>
            </div>
            <aside className="cloud-prev">
              <div className="cloud-ph">{tr('cloudPrevH')}</div>
              {selEn ? (
                <>
                  <div className="cloud-thumb"><i /><i /><i /><i /><i /></div>
                  <b className="cloud-pn">{selEn.name}</b>
                  <small>{extOf(selEn.name).toUpperCase() + ' \u00b7 ' + fmtSize(selEn.size)}</small>
                  <small>{tr('cloudModified', { d: fmtDate(selEn.mod) + ', ' + fmtTime(selEn.mod) })}</small>
                  <button type="button" className="trash-btn cloud-go" onClick={() => pick(selEn)}>
                    {tr('cloudOpenBtn')}
                  </button>
                </>
              ) : (
                <div className="cloud-nosel">{tr('cloudNoSel')}</div>
              )}
            </aside>
          </div>
          </>
          )}
        </>
      )}

      {ok && pend.length > 0 && (
        <>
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
        </>
      )}
    </section>
  )
}
