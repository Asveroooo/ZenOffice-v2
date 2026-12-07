import { useRef, useState } from 'react'
import { tr, useTx } from './tx'
import { zsToast } from './zsToast'
import { loadRefs } from './refStore'
import type { RefItem } from './refStore'
import { scanRtf, type RtfHit, type RtfScanOut } from './rtfScan'

// ZRTF-1: dialog RTF Scan (meniru Zotero PC). Halaman 1: pilih berkas. ZRTF-3: halaman 2 Verify Cited Items.
// Halaman 3 (Document Formatting) dan 4 (Complete) menyusul di patch berikutnya.
const FMT = [
  '{Smith, 2009}',
  'Smith {2009}',
  '{Smith et al., 2009}',
  '{John Smith, 2009}',
  '{Smith, 2009, 10-14}',
  '{Smith, "Title," 2009}',
  '{Jones, 2005; Smith, 2009}'
]

type Grp = 'unmapped' | 'ambiguous' | 'mapped'

export function ZrRtfScan(props: { onClose: () => void }) {
  useTx()
  const [inName, setInName] = useState('')
  const [outName, setOutName] = useState('')
  const [out, setOut] = useState(false)
  const [page, setPage] = useState(0)
  const [busy, setBusy] = useState(false)
  const [scan, setScan] = useState<RtfScanOut | null>(null)
  const [items, setItems] = useState<RefItem[]>([])
  const [res, setRes] = useState<Record<string, string>>({})
  const [shut, setShut] = useState<Record<string, boolean>>({})
  const [pk, setPk] = useState<RtfHit | null>(null)
  const [q, setQ] = useState('')
  const gone = useRef(false)
  const inFile = useRef<File | null>(null)
  const fwd = useRef(true)

  function close() {
    if (gone.current) return
    gone.current = true
    setOut(true)
    window.setTimeout(props.onClose, 170)
  }

  function pickIn() {
    import('./FilePicker')
      .then((m) =>
        m.showFilePicker(() => {}, {
          accept: '.rtf',
          onPick: (f: File, p?: string) => {
            inFile.current = f
            setInName(p || f.name)
          }
        })
      )
      .catch((e) => {
        console.warn('ZRTF picker in', e)
        zsToast(tr('zexPickFail'))
      })
  }

  function pickOut() {
    const base = inName ? inName.replace(/^.*\//, '').replace(/\.rtf$/i, '') : 'Scan'
    import('./FilePicker')
      .then((m) =>
        m.showFilePicker(() => {}, {
          save: {
            name: base + ' (ZenRef).rtf',
            ext: 'rtf',
            types: [{ ext: 'rtf', label: 'RTF' }],
            onSave: async (dir: string, name: string) => {
              setOutName((dir ? dir + '/' : '') + name)
            }
          }
        })
      )
      .catch((e) => {
        console.warn('ZRTF picker out', e)
        zsToast(tr('zexPickFail'))
      })
  }

  async function next() {
    if (page !== 0) return
    const f = inFile.current
    if (!f) return
    setBusy(true)
    try {
      const [txt, refs] = await Promise.all([f.text(), loadRefs()])
      setItems(refs)
      setScan(scanRtf(txt, refs))
      setRes({})
      setShut({})
      fwd.current = true
      setPage(1)
    } catch (e) {
      console.warn('ZRTF scan', e)
      zsToast(tr('zexPickFail'))
    } finally {
      setBusy(false)
    }
  }

  function back() {
    if (page === 0) return
    fwd.current = false
    setPk(null)
    setPage(page - 1)
  }

  const byId = (id: string) => items.find((x) => x.id === id)
  const stOf = (h: RtfHit): Grp => (res[h.part.key] ? 'mapped' : h.state)
  const idsOf = (h: RtfHit): string[] => (res[h.part.key] ? [res[h.part.key]] : h.items)
  const hits = scan ? scan.hits : []
  const ready = hits.length > 0 && hits.every((h) => stOf(h) === 'mapped')

  function cite(h: RtfHit): string {
    const p = h.part
    let s = p.author + (p.etal ? ' et al.' : '') + (p.year ? ', ' + p.year : '')
    if (p.pages) s += ', ' + p.pages
    if (h.count > 1) s += '  ×' + h.count
    return s
  }

  const groups: { k: Grp; l: string }[] = [
    { k: 'unmapped', l: tr('zrsUnm') },
    { k: 'ambiguous', l: tr('zrsAmb') },
    { k: 'mapped', l: tr('zrsMap') }
  ]

  let plist: RefItem[] = []
  if (pk) {
    const k = q.trim().toLowerCase()
    const cand = pk.items.map(byId).filter((x): x is RefItem => !!x)
    const base = !k && cand.length ? cand : items
    plist = (k ? base.filter((x) => (x.title + ' ' + x.author + ' ' + x.year).toLowerCase().indexOf(k) >= 0) : base).slice(0, 80)
  }

  const pg = 'zrs-pg ' + (fwd.current ? 'f' : 'b')

  return (
    <div className={'zr-dlg' + (out ? ' out' : '')} role="dialog" aria-modal="true" aria-label={tr('zmbRtf')} onClick={close}>
      <div className="zr-card zrs-card" onClick={(e) => e.stopPropagation()}>
        <h3 className="zr-dt" dir="auto">{tr('zmbRtf')}</h3>
        {page === 0 ? (
          <div key="p0" className={pg}>
            <h4 className="zrs-h" dir="auto">{tr('zrsIntroH')}</h4>
            <p className="zrs-p" dir="auto">{tr('zrsIntro')}</p>
            <ul className="zrs-fm">
              {FMT.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
            <p className="zrs-p" dir="auto">{tr('zrsStart')}</p>
            <div className="zrs-row">
              <span dir="auto">{tr('zrsIn')}</span>
              <input className="zr-in" dir="auto" readOnly value={inName} placeholder={tr('zrsNone')} aria-label={tr('zrsIn')} />
              <button type="button" className="zr-btn" onClick={pickIn}>{tr('zrsChoose')}</button>
            </div>
            <div className="zrs-row">
              <span dir="auto">{tr('zrsOut')}</span>
              <input className="zr-in" dir="auto" readOnly value={outName} placeholder={tr('zrsNone')} aria-label={tr('zrsOut')} />
              <button type="button" className="zr-btn" onClick={pickOut}>{tr('zrsChoose')}</button>
            </div>
          </div>
        ) : (
          <div key="p1" className={pg}>
            <h4 className="zrs-h" dir="auto">{tr('zrsVerifyH')}</h4>
            <p className="zrs-p" dir="auto">{tr('zrsVerifyP')}</p>
            <div className="zrs-th"><span>{tr('zrsColCite')}</span><span>{tr('zrsColItem')}</span></div>
            <div className="zrs-tree">
              {hits.length === 0 ? (
                <div className="zrs-empty" dir="auto">{tr('zrsNoCites')}</div>
              ) : (
                groups.map((g) => {
                  const rows = hits.filter((h) => stOf(h) === g.k)
                  const sh = !!shut[g.k]
                  return (
                    <div key={g.k}>
                      <button type="button" className="zrs-g" aria-expanded={!sh} onClick={() => setShut({ ...shut, [g.k]: !sh })}>
                        <span aria-hidden="true">{sh ? '▸' : '▾'}</span> {g.l} ({rows.length})
                      </button>
                      {!sh &&
                        rows.map((h) => {
                          const ids = idsOf(h)
                          const it = ids.length === 1 ? byId(ids[0]) : undefined
                          return (
                            <button type="button" key={h.part.key} className="zrs-r" dir="auto" onClick={() => { setQ(''); setPk(h) }}>
                              <span>{cite(h)}</span>
                              <span>{it ? it.title : ''}</span>
                            </button>
                          )
                        })}
                    </div>
                  )
                })
              )}
            </div>
          </div>
        )}
        <div className="zrs-foot">
          <button type="button" className="zr-btn" onClick={close}>{tr('zrCancel')}</button>
          <button type="button" className="zr-btn" disabled={page === 0} onClick={back}>{tr('zrsBack')}</button>
          <button type="button" className="zr-btn zr-pri" disabled={page === 0 ? busy || !inName || !outName : !ready} onClick={() => void next()}>{tr('zrsNext')}</button>
        </div>
        {pk && (
          <div className="zrs-pk">
            <input className="zr-in" dir="auto" autoFocus value={q} autoComplete="off" enterKeyHint="search" placeholder={tr('zbSearch')} aria-label={tr('zbSearch')} onChange={(e) => setQ(e.target.value)} />
            <div className="zrs-pl">
              {plist.map((x) => (
                <button type="button" key={x.id} className="zrs-r zrs-pi" dir="auto" onClick={() => { setRes({ ...res, [pk.part.key]: x.id }); setPk(null) }}>
                  <span>{(x.author || '') + (x.year ? ' (' + x.year + ')' : '')}</span>
                  <span>{x.title}</span>
                </button>
              ))}
            </div>
            <div className="zrs-foot">
              <button type="button" className="zr-btn" onClick={() => setPk(null)}>{tr('zrCancel')}</button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
