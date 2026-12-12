import { useCallback, useEffect, useRef, useState } from 'react' // ZCLOUD-11
import { tr, useTx } from './tx'
import { nativeFilesOk } from './nativeFiles'
import { cloudAccounts, cloudConnect, cloudFlush, cloudForget, cloudList, cloudOpen, cloudPendingList } from './zoCloud'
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

export function CloudPage({ navigate }: { navigate: (to: string) => void }) {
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
  const prevRef = useRef<HTMLElement>(null)
  const qq = q.trim().toLowerCase()
  const shown = qq ? items.filter((x) => x.name.toLowerCase().includes(qq)) : items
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
      return false
    }
    return () => { delete (window as any).__zoCloudBack }
  }, [acc, trail])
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
  }, [acc, trail, items.length, busy])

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
          <div className="cloud-3">
            <div className="cloud-side">
              <h2>{tr('vCloud')}</h2>
              <p>{tr('cloudNote')}</p>
              <div className="cloud-sec">{tr('cloudAccounts')}</div>
              {accs.length === 0 ? (
                <div className="cloud-hint">{tr('cloudNoAcc')}</div>
              ) : (
                accs.map((a) => (
                  <button
                    key={a.tree}
                    type="button"
                    className={'cloud-acc' + (acc && acc.tree === a.tree ? ' on' : '')}
                    onClick={() => void browse(a, rootOf(a))}
                  >
                    <ProvIcon auth={a.auth} name={a.name} />
                    <span>
                      <b>{a.name || a.auth}</b>
                      <small>{a.auth}</small>
                    </span>
                  </button>
                ))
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
                    <span className="zcf-n">{tr('cloudCount', { n: String(shown.length) })}</span>
                    {busy && <Spin />}
                  </div>
                  {openId && (
                    <div className="zcl-ov">
                      <Spin />
                      <span>{tr('opening')}</span>
                      <b>{(items.find((x) => x.id === openId) || { name: '' }).name}</b>
                    </div>
                  )}
                  <div className="zo-cols" aria-hidden="true">
                    <span>{tr('zohColName')}</span>
                    <span>{tr('zohColModified')}</span>
                  </div>
                  <div className="zs-scroll" key={acc.tree + '|' + (trail.length ? trail[trail.length - 1].id : '')}>
                    {busy && items.length === 0 ? (
                      <div className="zpi-load"><Spin /></div>
                    ) : shown.length === 0 ? (
                      <div className="zs-empty"><b>{tr('cloudEmpty')}</b></div>
                    ) : (
                      shown.map((en, i) => {
                        const off = !en.dir && !OPENABLE.has(extOf(en.name))
                        return (
                          <div
                            key={en.id}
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
                              <small>{en.dir ? tr('cloudTypeDir') : extOf(en.name).toUpperCase() + (en.size > 0 ? ' · ' + zcfSize(en.size) : '') + (en.mod ? ' · ' + fmtTime(en.mod) : '')}</small>
                            </span>
                            <time>{fmtDate(en.mod)}</time>
                          </div>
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
