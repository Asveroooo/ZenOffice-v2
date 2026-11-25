import { useRef, useState, type FocusEvent as RFocusEvent, type KeyboardEvent as RKeyEvent } from 'react'
import { tr, useTx } from './tx'
import { useLocale } from './i18n'
import { zlabel } from './refSchemaL'
import { credsOf, defsOf, MULTI, valueOf, withValue, zid } from './zrFields'
import type { RefItem } from './refStore'

// ZUI-5: panel Info. Ketuk satu kolom untuk mengedit. Enter atau keluar dari kolom menyimpan, Esc membatalkan, Tab pindah kolom.
// Penulis dan Item Type masih hanya baca (patch berikutnya).
type Row = { label: string; val: string }

function people(s: string): string[] {
  return s.split(';').map((p) => p.trim()).filter(Boolean)
}

export function ZrInfo(props: { item: RefItem; onChange: (x: RefItem) => void; fail: boolean }) {
  useTx()
  const { locale } = useLocale()
  const x = props.item
  const tid = zid(x.type)
  const defs = defsOf(x.type)
  const [edit, setEdit] = useState('')
  const [draft, setDraft] = useState('')
  const live = useRef('')

  const rowDefs = defs.filter((d) => d.f !== 'abstractNote')
  const absDef = defs.find((d) => d.f === 'abstractNote')
  const order = rowDefs.map((d) => d.f).concat(absDef ? ['abstractNote'] : [])

  function begin(f: string) {
    const d = defs.find((e) => e.f === f)
    if (!d) return
    live.current = f
    setDraft(valueOf(x, d))
    setEdit(f)
  }

  function stop() {
    live.current = ''
    setEdit('')
  }

  function commit(f: string, v: string) {
    if (live.current !== f) return
    stop()
    const d = defs.find((e) => e.f === f)
    if (!d) return
    const nv = v.trim()
    if (nv === valueOf(x, d).trim()) return
    if (f === 'title' && !nv) return
    props.onChange({ ...withValue(x, d, v), modified: Date.now() })
  }

  function key(e: RKeyEvent, f: string) {
    if (e.key === 'Escape') {
      e.preventDefault()
      stop()
    } else if (e.key === 'Enter') {
      if (MULTI.indexOf(f) < 0 || e.shiftKey) {
        e.preventDefault()
        commit(f, draft)
      }
    } else if (e.key === 'Tab') {
      e.preventDefault()
      const i = order.indexOf(f) + (e.shiftKey ? -1 : 1)
      commit(f, draft)
      if (i >= 0 && i < order.length) begin(order[i])
    }
  }

  function cell(f: string) {
    const d = defs.find((e) => e.f === f)
    if (!d) return null
    if (edit !== f) {
      return (
        <button type="button" className="zr-val" dir="auto" onClick={() => begin(f)}>
          {valueOf(x, d) || '\u00a0'}
        </button>
      )
    }
    const common = {
      className: 'zr-in',
      dir: 'auto' as const,
      value: draft,
      autoFocus: true,
      autoComplete: 'off',
      'aria-label': zlabel('f', f, locale),
      onBlur: () => commit(f, draft),
      onKeyDown: (e: RKeyEvent) => key(e, f),
      onFocus: (e: RFocusEvent<HTMLElement>) => {
        const el = e.currentTarget
        if (el.scrollIntoView) el.scrollIntoView({ block: 'nearest' })
      }
    }
    return MULTI.indexOf(f) >= 0 ? (
      <textarea {...common} rows={f === 'abstractNote' ? 6 : 3} onChange={(e) => setDraft(e.target.value)} />
    ) : (
      <input {...common} enterKeyHint="done" onChange={(e) => setDraft(e.target.value)} />
    )
  }

  const info: Row[] = [{ label: tr('zrItemType'), val: zlabel('t', tid, locale) }]
  const cs = credsOf(x.type)
  cs.forEach((c, i) => {
    const src = i === 0 ? x.author : (x.creators && x.creators[c]) || ''
    people(src).forEach((n) => info.push({ label: zlabel('c', c, locale), val: n }))
  })

  return (
    <div className="zr-info">
      <h3 className="zr-title" dir="auto">{x.title}</h3>
      {props.fail && <div className="zr-fail" role="alert">{tr('refSaveFail')}</div>}
      <dl className="zr-fields">
        {info.map((r, i) => (
          <div className="zr-fr" key={'s' + i}>
            <dt>{r.label}</dt>
            <dd dir="auto">{r.val}</dd>
          </div>
        ))}
        {rowDefs.map((d) => (
          <div className="zr-fr" key={d.f}>
            <dt>{zlabel('f', d.f, locale)}</dt>
            <dd>{cell(d.f)}</dd>
          </div>
        ))}
        {x.added > 0 && (
          <div className="zr-fr">
            <dt>{tr('zrDateAdded')}</dt>
            <dd dir="auto">{new Date(x.added).toLocaleString(tr('dateLoc'))}</dd>
          </div>
        )}
        {(x.modified || 0) > 0 && (
          <div className="zr-fr">
            <dt>{tr('zrModified')}</dt>
            <dd dir="auto">{new Date(x.modified as number).toLocaleString(tr('dateLoc'))}</dd>
          </div>
        )}
      </dl>
      {absDef && (
        <section className="zr-abs">
          <h4>{zlabel('f', 'abstractNote', locale)}</h4>
          {cell('abstractNote')}
        </section>
      )}
    </div>
  )
}
