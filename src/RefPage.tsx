import { useEffect, useRef, useState } from 'react'
import { tr, useTx } from './tx'
import { Dialog, type DialogSpec } from './Dialog'
import { Dropdown } from './Dropdown'
import { useMountTransition } from './useMountTransition'
import { loadRefs, newId, saveRefs, type RefItem, type RefType } from './refStore'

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
          <button type="button" className="rf-btn primary" disabled={loading || loadErr} onClick={openNew}>
            + {tr('citeAdd')}
          </button>
        </div>
        <div className="rf-search">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" />
          </svg>
          <input value={q} placeholder={tr('refSearch')} autoComplete="off" onChange={(e) => setQ(e.target.value)} />
        </div>
        {err && <div className="rf-err" key={err + shake}>{err}</div>}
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
      <Dialog spec={dlg} onDismiss={() => setDlg(null)} />
    </div>
  )
}
