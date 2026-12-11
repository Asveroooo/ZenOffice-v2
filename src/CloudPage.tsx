import { useCallback, useEffect, useState } from 'react'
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

export function CloudPage({ navigate }: { navigate: (to: string) => void }) {
  useTx()
  const ok = nativeFilesOk()
  const [accs, setAccs] = useState<CloudAcc[]>(() => cloudAccounts())
  const [acc, setAcc] = useState<CloudAcc | null>(null)
  const [trail, setTrail] = useState<Crumb[]>([])
  const [items, setItems] = useState<CloudEntry[]>([])
  const [busy, setBusy] = useState(false)
  const [pend, setPend] = useState<Pend[]>([])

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
            <ul className="trash-list">
              {items.map((en) => {
                const off = !en.dir && !OPENABLE.has(extOf(en.name))
                return (
                  <li key={en.id} className={'trash-item cloud-item' + (off ? ' off' : '')} onClick={() => !off && pick(en)}>
                    <div className="tn">
                      <b>{(en.dir ? '📁 ' : '📄 ') + en.name}</b>
                    </div>
                  </li>
                )
              })}
            </ul>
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
                  <small>{new Date(p.t).toLocaleString()}</small>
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
