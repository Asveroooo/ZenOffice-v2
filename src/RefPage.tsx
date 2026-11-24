import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { tr, useTx } from './tx'
import { Dialog, type DialogSpec } from './Dialog'
import { Dropdown } from './Dropdown'
import { useMountTransition } from './useMountTransition'
import { loadRefs, newId, saveRefs, type RefItem, type RefType } from './refStore'
import { parseRefs, type Imported } from './refImport'
import { fetchDoi, parseDoi } from './refDoi'
import { fetchIsbn, parseIsbn } from './refIsbn' // REF10e
import { toCslJson } from './refExport'
import { nativeFilesOk } from './nativeFiles'
import { saveNative } from './nativeSave'

type FKey = 'author' | 'title' | 'year' | 'container' | 'publisher' | 'volume' | 'issue' | 'pages' | 'url'
type Form = { id: string; type: RefType } & Record<FKey, string>

const ALL: RefType[] = ['book', 'article-journal', 'chapter', 'thesis', 'webpage']

const TYPES: { v: RefType; label: string }[] = [
  { v: 'book', get label() { return tr('citeBook') } },
  { v: 'article-journal', get label() { return tr('citeArticle') } },
  { v: 'chapter', get label() { return tr('refChapter') } },
  { v: 'thesis', get label() { return tr('refThesis') } },
  { v: 'webpage', get label() { return tr('citeWebsite') } }
]

const FIELDS: { k: FKey; types: RefType[]; label: string; ph: string }[] = [
  { k: 'author', types: ALL, get label() { return tr('citeAuthor') }, get ph() { return tr('citeAuthorHint') } },
  { k: 'title', types: ALL, get label() { return tr('citeTitle') }, ph: '' },
  { k: 'year', types: ALL, get label() { return tr('citeYear') }, ph: '' },
  { k: 'container', types: ['article-journal', 'chapter', 'webpage'], get label() { return tr('citeContainer') }, ph: '' },
  { k: 'publisher', types: ['book', 'chapter', 'thesis'], get label() { return tr('citePublisher') }, ph: '' },
  { k: 'volume', types: ['article-journal'], get label() { return tr('citeVolume') }, ph: '' },
  { k: 'issue', types: ['article-journal'], get label() { return tr('citeIssue') }, ph: '' },
  { k: 'pages', types: ['article-journal', 'chapter'], get label() { return tr('citePages') }, ph: '' },
  { k: 'url', types: ['article-journal', 'webpage'], get label() { return tr('citeUrl') }, ph: '' }
]

const EMPTY: Form = { id: '', type: 'book', author: '', title: '', year: '', container: '', publisher: '', volume: '', issue: '', pages: '', url: '' }

function toForm(x: RefItem): Form {
  return { id: x.id, type: x.type, author: x.author, title: x.title, year: x.year, container: x.container, publisher: x.publisher, volume: x.volume, issue: x.issue, pages: x.pages, url: x.url }
}

function typeLabel(t: RefType): string {
  const x = TYPES.find((y) => y.v === t)
  return x ? x.label : ''
}

export function RefPage() {
  useTx()
  const [items, setItems] = useState<RefItem[]>([])
  const [loading, setLoading] = useState(true)
  const [loadErr, setLoadErr] = useState(false)
  const [q, setQ] = useState('')
  const [form, setForm] = useState<Form | null>(null)
  const [formErr, setFormErr] = useState('')
  const [shake, setShake] = useState(0)
  const [busy, setBusy] = useState(false)
  const [leaving, setLeaving] = useState('')
  const [err, setErr] = useState('')
  const [dlg, setDlg] = useState<DialogSpec | null>(null)
  const [impOpen, setImpOpen] = useState(false) // REF10a
  const [impText, setImpText] = useState('')
  const [impMsg, setImpMsg] = useState('')
  const imt = useMountTransition(impOpen, 220)
  const fileRef = useRef<HTMLInputElement>(null)
  const [idOpen, setIdOpen] = useState(false) // REF10b
  const [idText, setIdText] = useState('')
  const [idMsg, setIdMsg] = useState('')
  const [idRun, setIdRun] = useState(false)
  const idt = useMountTransition(idOpen, 220)
  const { mounted, visible } = useMountTransition(!!form, 220)
  const last = useRef<Form | null>(form)
  if (form) last.current = form
  const f = form ?? last.current

  useEffect(() => {
    let on = true
    loadRefs()
      .then((r) => {
        if (on) setItems(r)
      })
      .catch((e) => {
        console.warn('REF4b load', e)
        if (on) setLoadErr(true)
      })
      .then(() => {
        if (on) setLoading(false)
      })
    return () => {
      on = false
    }
  }, [])

  useEffect(() => {
    if (!err) return
    const tm = setTimeout(() => setErr(''), 4500)
    return () => clearTimeout(tm)
  }, [err])

  useEffect(() => {
    if (!form) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) setForm(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [form, busy])

  useEffect(() => { // REF10a
    if (!impOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) setImpOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [impOpen, busy])

  function openImport() {
    setImpMsg('')
    setImpText('')
    setImpOpen(true)
  }

  function pickFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files && e.target.files[0]
    e.target.value = ''
    if (!file) return
    const r = new FileReader()
    r.onload = () => {
      setImpText(String(r.result || ''))
      setImpMsg('')
    }
    r.onerror = () => console.warn('REF10a read', r.error)
    r.readAsText(file)
  }

  async function doImport() {
    if (busy) return
    const list = parseRefs(impText)
    if (!list.length) {
      setImpMsg(tr('refImpNone'))
      setShake((n) => n + 1)
      return
    }
    const key = (a: { title: string; author: string; year: string }): string =>
      [a.title, a.author, a.year].join('|').toLowerCase().replace(/\s+/g, ' ').trim()
    const have: Record<string, number> = {}
    items.forEach((x) => { have[key(x)] = 1 })
    const fresh: RefItem[] = []
    let dup = 0
    const now = Date.now()
    for (const x of list) {
      const k = key(x)
      if (have[k]) { dup++; continue }
      have[k] = 1
      fresh.push({ id: newId(), ...x, added: now })
    }
    if (!fresh.length) {
      setImpMsg(tr('refImpDup', { n: dup }))
      setShake((n) => n + 1)
      return
    }
    const next = fresh.concat(items)
    setBusy(true)
    try {
      await saveRefs(next)
      setItems(next)
      const parts = [tr('refImpOk', { n: fresh.length })]
      if (dup) parts.push(tr('refImpDup', { n: dup }))
      setImpOpen(false)
      setImpText('')
      setErr('\u2713 ' + parts.join(' \u00b7 '))
    } catch (e) {
      console.warn('REF10a save', e)
      setImpMsg(tr('refSaveFail'))
      setShake((n) => n + 1)
    }
    setBusy(false)
  }

  useEffect(() => { // REF10b
    if (!idOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) setIdOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [idOpen, busy])

  function openDoi() {
    setIdMsg('')
    setIdText('')
    setIdOpen(true)
  }

  async function doDoi() {
    if (busy) return
    const seen: Record<string, number> = {}
    const ids: { isbn: boolean; v: string }[] = []
    let badIsbn = 0
    idText.split(/\n+/).forEach((ln) => {
      let hit = false
      ln.split(/\s+/).forEach((tk) => {
        const d = parseDoi(tk)
        if (!d) return
        hit = true
        const k = 'd' + d.toLowerCase()
        if (!seen[k]) { seen[k] = 1; ids.push({ isbn: false, v: d }) }
      })
      if (hit) return
      const b = parseIsbn(ln)
      if (b) {
        const k = 'i' + b
        if (!seen[k]) { seen[k] = 1; ids.push({ isbn: true, v: b }) }
        return
      }
      const m = /^\s*(?:isbn(?:-?1[03])?\s*[:=]?\s*)?([0-9][0-9\- ]*[0-9Xx])\s*$/i.exec(ln)
      const n = m ? m[1].replace(/[\- ]/g, '').length : 0
      if (n === 10 || n === 13) badIsbn++
    })
    if (!ids.length) {
      setIdMsg(badIsbn ? tr('refIdIsbnBad', { n: badIsbn }) : tr('refIdBad'))
      setShake((n) => n + 1)
      return
    }
    setBusy(true)
    setIdRun(true)
    setIdMsg('')
    const key = (a: { title: string; author: string; year: string }): string =>
      [a.title, a.author, a.year].join('|').toLowerCase().replace(/\s+/g, ' ').trim()
    const have: Record<string, number> = {}
    const urls: Record<string, number> = {}
    items.forEach((x) => {
      have[key(x)] = 1
      if (x.url) urls[x.url.toLowerCase()] = 1
    })
    const fresh: RefItem[] = []
    let dup = 0
    let miss = 0
    let net = false
    const now = Date.now()
    for (const id of ids) {
      let x: Imported
      try {
        x = await (id.isbn ? fetchIsbn(id.v) : fetchDoi(id.v))
      } catch (e: any) {
        const m = String((e && e.message) || e)
        if (m === 'notfound' || m === 'format') { miss++; continue }
        console.warn('REF10b fetch', e)
        net = true
        break
      }
      if (!x.title && !x.author) { miss++; continue }
      const k = key(x)
      const u = x.url.toLowerCase()
      if (have[k] || (u && urls[u])) { dup++; continue }
      have[k] = 1
      if (u) urls[u] = 1
      fresh.push({ id: newId(), ...x, added: now })
    }
    if (fresh.length) {
      const next = fresh.concat(items)
      try {
        await saveRefs(next)
        setItems(next)
        const parts = [tr('refImpOk', { n: fresh.length })]
        if (dup) parts.push(tr('refImpDup', { n: dup }))
        if (miss) parts.push(tr('refIdMiss', { n: miss }))
        if (badIsbn) parts.push(tr('refIdIsbnBad', { n: badIsbn }))
        if (net) parts.push(tr('refIdNet'))
        setIdOpen(false)
        setIdText('')
        setErr('\u2713 ' + parts.join(' \u00b7 '))
      } catch (e) {
        console.warn('REF10b save', e)
        setIdMsg(tr('refSaveFail'))
        setShake((n) => n + 1)
      }
    } else {
      const bits: string[] = []
      if (net) bits.push(tr('refIdNet'))
      if (miss) bits.push(tr('refIdMiss', { n: miss }))
      if (dup) bits.push(tr('refImpDup', { n: dup }))
      if (badIsbn) bits.push(tr('refIdIsbnBad', { n: badIsbn }))
      setIdMsg(bits.join(' \u00b7 ') || tr('refIdBad'))
      setShake((n) => n + 1)
    }
    setIdRun(false)
    setBusy(false)
  }

  async function doExport() { // REF10c
    if (busy) return
    if (!items.length) {
      setErr(tr('refExpEmpty'))
      return
    }
    const name = 'zenref-export.json'
    const text = toCslJson(items)
    setBusy(true)
    try {
      let saved = name
      if (nativeFilesOk()) {
        const buf = new TextEncoder().encode(text).buffer as ArrayBuffer
        const r = await saveNative(name, buf, true)
        if (!r) throw new Error('save: null')
        if (r.name) saved = r.name
      } else {
        const u = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
        const a = document.createElement('a')
        a.href = u
        a.download = name
        document.body.appendChild(a)
        a.click()
        a.remove()
        setTimeout(() => URL.revokeObjectURL(u), 1000)
      }
      setErr('\u2713 ' + tr('refExpOk', { n: items.length, name: saved }))
    } catch (e) {
      console.warn('REF10c export', e)
      setErr(tr('refExpFail'))
    }
    setBusy(false)
  }

  function openNew() {
    setFormErr('')
    setForm({ ...EMPTY })
  }

  function openEdit(x: RefItem) {
    if (loadErr) return
    setFormErr('')
    setForm(toForm(x))
  }

  async function submit() {
    if (!form || busy) return
    const vis = FIELDS.filter((x) => x.types.indexOf(form.type) >= 0).map((x) => x.k)
    const pick = (k: FKey): string => (vis.indexOf(k) >= 0 ? form[k].trim() : '')
    if (!pick('author') || !pick('title')) {
      setFormErr(tr('refNeed'))
      setShake((n) => n + 1)
      return
    }
    const base: RefItem = {
      id: form.id || newId(),
      type: form.type,
      author: pick('author'),
      title: pick('title'),
      year: pick('year'),
      container: pick('container'),
      publisher: pick('publisher'),
      volume: pick('volume'),
      issue: pick('issue'),
      pages: pick('pages'),
      url: pick('url'),
      added: Date.now()
    }
    const old = items.find((x) => x.id === base.id)
    if (old) base.added = old.added
    const next = old ? items.map((x) => (x.id === base.id ? base : x)) : [base, ...items]
    setBusy(true)
    try {
      await saveRefs(next)
      setItems(next)
      setFormErr('')
      setForm(null)
    } catch (e) {
      console.warn('REF4b save', e)
      setFormErr(tr('refSaveFail'))
      setShake((n) => n + 1)
    }
    setBusy(false)
  }

  async function doDelete(id: string) {
    if (busy) return
    setBusy(true)
    setLeaving(id)
    await new Promise((r) => setTimeout(r, 300))
    const next = items.filter((x) => x.id !== id)
    try {
      await saveRefs(next)
      setItems(next)
    } catch (e) {
      console.warn('REF4b delete', e)
      setErr(tr('refSaveFail'))
    }
    setLeaving('')
    setBusy(false)
  }

  function askDelete(x: RefItem) {
    setDlg({
      title: tr('citeDelete'),
      text: tr('citeDelQ'),
      actions: [
        { label: tr('cancel'), tone: 'plain', onClick: () => setDlg(null) },
        {
          label: tr('citeDelete'),
          tone: 'danger',
          onClick: () => {
            setDlg(null)
            void doDelete(x.id)
          }
        }
      ]
    })
  }

  const ql = q.trim().toLowerCase()
  const shown = ql
    ? items.filter((x) => [x.title, x.author, x.year, x.container, x.publisher].join(' ').toLowerCase().indexOf(ql) >= 0)
    : items

  return (
    <div className="rf-page">
      <div className="rf-wrap">
        <div className="rf-head">
          <div>
            <h2>{tr('refT')}</h2>
            <small>{tr('refCount', { n: items.length })}</small>
          </div>
          <div className="rf-acts">
            <button type="button" className="rf-btn" disabled={loading || loadErr} onClick={openImport}>
              {tr('refImport')}
            </button>
            <button type="button" className="rf-btn" disabled={loading || loadErr} aria-label={tr('refIdT')} onClick={openDoi}>
              {tr('refIdBtn')}
            </button>
            <button type="button" className="rf-btn" disabled={loading || loadErr || busy} onClick={() => void doExport()}>
              {tr('refExport')}
            </button>
            <button type="button" className="rf-btn primary" disabled={loading || loadErr} onClick={openNew}>
              + {tr('citeAdd')}
            </button>
          </div>
        </div>
        <div className="rf-search">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" />
          </svg>
          <input value={q} placeholder={tr('refSearch')} autoComplete="off" onChange={(e) => setQ(e.target.value)} />
        </div>
        {err && <div className={`rf-err${err.charAt(0) === '\u2713' ? ' ok' : ''}`} key={err + shake}>{err}</div>}
        {loadErr && <div className="rf-err">{tr('refLoadFail')}</div>}
        <div className="rf-list">
          {shown.length > 0 && (
            <div className="rf-th">
              <span>{tr('citeTitle')}</span>
              <span>{tr('citeAuthor')}</span>
              <span>{tr('citeYear')}</span>
              <span>{tr('citeType')}</span>
              <i />
            </div>
          )}
          {shown.map((x, i) => (
            <div
              key={x.id}
              className={`rf-row${leaving === x.id ? ' out' : ''}`}
              role="button"
              tabIndex={0}
              style={leaving === x.id ? undefined : { animationDelay: `${Math.min(i, 10) * 35}ms` }}
              onClick={() => openEdit(x)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') openEdit(x)
              }}
            >
              <div className="rf-main">
                <strong>{x.title}</strong>
              </div>
              <div className="rf-cr">{x.author.split(';').map((s) => s.trim()).filter(Boolean).join('; ')}</div>
              <div className="rf-yr">{x.year}</div>
              <span className="rf-chip">{typeLabel(x.type)}</span>
              <button
                type="button"
                className="rf-ib del"
                aria-label={tr('citeDelete')}
                onClick={(e) => {
                  e.stopPropagation()
                  askDelete(x)
                }}
              >
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 002 2h6a2 2 0 002-2l1-12M9 7V4h6v3" />
                </svg>
              </button>
            </div>
          ))}
          {!loading && !loadErr && items.length === 0 && <div className="rf-empty">{tr('refEmpty')}</div>}
          {!loading && items.length > 0 && shown.length === 0 && <div className="rf-empty">{tr('refNoMatch')}</div>}
        </div>
      </div>

      {mounted && f && (
        <div className={`rf-back${visible ? ' in' : ''}`} onClick={() => { if (!busy) setForm(null) }}>
          <div className="rf-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <h3>{f.id ? tr('citeEdit') : tr('citeAdd')}</h3>
            <div className="rf-body">
              <div className="rf-fld">
                <label>{tr('citeType')}</label>
                <Dropdown
                  value={f.type}
                  options={TYPES.map((t) => ({ v: t.v, label: t.label }))}
                  onChange={(v) => setForm((p) => (p ? { ...p, type: v as RefType } : p))}
                />
              </div>
              {FIELDS.filter((x) => x.types.indexOf(f.type) >= 0).map((x, i) => (
                <div className="rf-fld" key={x.k} style={{ animationDelay: `${(i + 1) * 30}ms` }}>
                  <label>{x.label}</label>
                  <input
                    value={f[x.k]}
                    placeholder={x.ph}
                    autoComplete="off"
                    onChange={(e) => {
                      const val = e.target.value
                      setForm((p) => (p ? { ...p, [x.k]: val } : p))
                    }}
                  />
                </div>
              ))}
            </div>
            <div className="rf-foot">
              {formErr && <span className="rf-ferr" key={shake}>{formErr}</span>}
              <button type="button" className="rf-btn" disabled={busy} onClick={() => setForm(null)}>
                {tr('cancel')}
              </button>
              <button type="button" className="rf-btn primary" disabled={busy} onClick={() => void submit()}>
                {tr('save')}
              </button>
            </div>
          </div>
        </div>
      )}
      {idt.mounted && (
        <div className={`rf-back${idt.visible ? ' in' : ''}`} onClick={() => { if (!busy) setIdOpen(false) }}>
          <div className="rf-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <h3>{tr('refIdT')}</h3>
            <div className="rf-body">
              <div className="rf-fld">
                <label>{tr('refIdHint')}</label>
                <textarea
                  className="rf-ta sm"
                  value={idText}
                  placeholder={tr('refIdPh')}
                  autoComplete="off"
                  spellCheck={false}
                  disabled={busy}
                  onChange={(e) => {
                    setIdText(e.target.value)
                    setIdMsg('')
                  }}
                />
              </div>
            </div>
            <div className="rf-foot">
              {idMsg && <span className="rf-ferr" key={shake}>{idMsg}</span>}
              <button type="button" className="rf-btn" disabled={busy} onClick={() => setIdOpen(false)}>
                {tr('cancel')}
              </button>
              <button type="button" className="rf-btn primary" disabled={busy || !idText.trim()} onClick={() => void doDoi()}>
                {idRun ? tr('refIdBusy') : tr('citeAdd')}
              </button>
            </div>
          </div>
        </div>
      )}
      {imt.mounted && (
        <div className={`rf-back${imt.visible ? ' in' : ''}`} onClick={() => { if (!busy) setImpOpen(false) }}>
          <div className="rf-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <h3>{tr('refImpT')}</h3>
            <div className="rf-body">
              <div className="rf-fld">
                <label>{tr('refImpHint')}</label>
                <button type="button" className="rf-btn" disabled={busy} onClick={() => fileRef.current && fileRef.current.click()}>
                  {tr('refImpFile')}
                </button>
                <input ref={fileRef} type="file" hidden onChange={pickFile} />
              </div>
              <div className="rf-fld">
                <textarea
                  className="rf-ta"
                  value={impText}
                  placeholder={tr('refImpPaste')}
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(e) => {
                    setImpText(e.target.value)
                    setImpMsg('')
                  }}
                />
              </div>
            </div>
            <div className="rf-foot">
              {impMsg && <span className="rf-ferr" key={shake}>{impMsg}</span>}
              <button type="button" className="rf-btn" disabled={busy} onClick={() => setImpOpen(false)}>
                {tr('cancel')}
              </button>
              <button type="button" className="rf-btn primary" disabled={busy || !impText.trim()} onClick={() => void doImport()}>
                {tr('refImport')}
              </button>
            </div>
          </div>
        </div>
      )}
      <Dialog spec={dlg} onDismiss={() => setDlg(null)} />
    </div>
  )
}
