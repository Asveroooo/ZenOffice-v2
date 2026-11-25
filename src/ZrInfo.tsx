import { useRef, useState, type FocusEvent as RFocusEvent, type KeyboardEvent as RKeyEvent } from 'react'
import { tr, useTx } from './tx'
import { useLocale } from './i18n'
import { zlabel } from './refSchemaL'
import { ZTYPES } from './refSchema'
import { Dropdown } from './Dropdown'
import { credsOf, defsOf, fromZ, MULTI, valueOf, withValue, zid } from './zrFields'
import type { RefItem } from './refStore'

// ZUI-5: panel Info. Ketuk satu kolom untuk mengedit. Enter atau keluar dari kolom menyimpan, Esc membatalkan, Tab pindah kolom.
// Penulis dan Item Type masih hanya baca (patch berikutnya).

function people(s: string): string[] {
  return s.split(';').map((p) => p.trim()).filter(Boolean)
}

export function ZrInfo(props: { item: RefItem; onChange: (x: RefItem) => void; fail: boolean }) {
  useTx()
  const { locale } = useLocale()
  const x = props.item
  const tcur = fromZ(zid(x.type))
  const topts = ZTYPES.map((z) => ({ v: fromZ(z.id), label: zlabel('t', z.id, locale) })).sort((a, b) => a.label.localeCompare(b.label, locale))
  const defs = defsOf(x.type)
  const [edit, setEdit] = useState('')
  const [draft, setDraft] = useState('')
  const live = useRef('')

  // ZUI-7: baris penulis. Satu orang ditulis "Belakang, Depan"; beberapa orang dipisah ";".
  const crs = credsOf(x.type)

  // ZUI-8: ganti jenis item. Semua data tetap tersimpan; kolom yang tidak ada di jenis baru hanya tidak tampil.
  function chType(v: string) {
    if (v === tcur) return
    stop()
    cstop()
    props.onChange({ ...x, type: v, modified: Date.now() })
  }

  function putMany(m: Record<string, string[]>) {
    const next: RefItem = { ...x, modified: Date.now() }
    const cr: Record<string, string> = { ...(x.creators || {}) }
    Object.keys(m).forEach((k) => {
      const v = m[k].join('; ')
      if (crs.indexOf(k) === 0) next.author = v
      else if (v) cr[k] = v
      else delete cr[k]
    })
    next.creators = cr
    props.onChange(next)
  }

  function cmove(c: string, i: number, c2: string) {
    if (c2 === c) return
    cstop()
    const a = people(srcOf(c))
    const n = a.splice(i, 1)[0]
    if (!n) return
    const b = people(srcOf(c2))
    b.push(n)
    putMany({ [c]: a, [c2]: b })
  }
  type CEdit = { c: string; i: number; ins: boolean }
  const [ce, setCe] = useState<CEdit | null>(null)
  const [cl, setCl] = useState('')
  const [cf, setCf] = useState('')
  const cref = useRef<CEdit | null>(null)

  function srcOf(c: string): string {
    return crs.indexOf(c) === 0 ? x.author : (x.creators && x.creators[c]) || ''
  }

  function putPeople(c: string, list: string[]) {
    const v = list.join('; ')
    const next: RefItem = { ...x, modified: Date.now() }
    if (crs.indexOf(c) === 0) {
      next.author = v
    } else {
      const cr: Record<string, string> = { ...(x.creators || {}) }
      if (v) cr[c] = v
      else delete cr[c]
      next.creators = cr
    }
    props.onChange(next)
  }

  function cbegin(c: string, i: number, ins: boolean) {
    const n = ins ? '' : people(srcOf(c))[i] || ''
    const k = n.indexOf(',')
    setCl(k < 0 ? n.trim() : n.slice(0, k).trim())
    setCf(k < 0 ? '' : n.slice(k + 1).trim())
    const e: CEdit = { c, i, ins }
    cref.current = e
    setCe(e)
  }

  function cstop() {
    cref.current = null
    setCe(null)
  }

  function ccommit() {
    const e = cref.current
    if (!e) return
    cstop()
    const a = cl.trim()
    const b = cf.trim()
    const nv = a && b ? a + ', ' + b : a || b
    const list = people(srcOf(e.c))
    if (e.ins) {
      if (!nv) return
      list.splice(e.i, 0, nv)
    } else if (!nv) {
      list.splice(e.i, 1)
    } else if (list[e.i] === nv) {
      return
    } else {
      list[e.i] = nv
    }
    putPeople(e.c, list)
  }

  function cremove(c: string, i: number) {
    cstop()
    const list = people(srcOf(c))
    list.splice(i, 1)
    putPeople(c, list)
  }

  function ckey(e: RKeyEvent) {
    if (e.key === 'Escape') {
      e.preventDefault()
      cstop()
    } else if (e.key === 'Enter') {
      e.preventDefault()
      ccommit()
    }
  }

  function cfoc(e: RFocusEvent<HTMLInputElement>) {
    const el = e.currentTarget
    if (el.scrollIntoView) el.scrollIntoView({ block: 'nearest' })
  }

  function crView(c: string) {
    const lab = zlabel('c', c, locale)
    const cro = crs.map((k) => ({ v: k, label: zlabel('c', k, locale) }))
    const list = people(srcOf(c))
    const rows = list.map((n, i) => ({ n, i, ins: false }))
    if (ce && ce.c === c && ce.ins) rows.splice(ce.i, 0, { n: '', i: ce.i, ins: true })
    else if (!list.length && crs.indexOf(c) === 0) rows.push({ n: '', i: 0, ins: true })
    return rows.map((r) => {
      const on = !!ce && ce.c === c && ce.i === r.i && ce.ins === r.ins
      return (
        <div className="zr-fr" key={c + ':' + r.i + (r.ins ? 'n' : '')}>
          <dt>{crs.length > 1 && !r.ins ? <Dropdown value={c} options={cro} onChange={(v) => cmove(c, r.i, v)} /> : lab}</dt>
          <dd>
            {on ? (
              <div
                className="zr-cn"
                onBlur={(ev) => {
                  if (!ev.currentTarget.contains(ev.relatedTarget as Node | null)) ccommit()
                }}
              >
                <input className="zr-in" dir="auto" value={cl} autoFocus autoComplete="off" enterKeyHint="next" aria-label={tr('zrLastName')} placeholder={tr('zrLastName')} onChange={(ev) => setCl(ev.target.value)} onKeyDown={ckey} onFocus={cfoc} />
                <span className="zr-cs" aria-hidden="true">,</span>
                <input className="zr-in" dir="auto" value={cf} autoComplete="off" enterKeyHint="done" aria-label={tr('zrFirstName')} placeholder={tr('zrFirstName')} onChange={(ev) => setCf(ev.target.value)} onKeyDown={ckey} onFocus={cfoc} />
              </div>
            ) : (
              <div className="zr-cr">
                <button type="button" className="zr-val" dir="auto" onClick={() => cbegin(c, r.i, r.ins)}>
                  {r.n || '\u00a0'}
                </button>
                {!r.ins && (
                  <>
                    <button type="button" className="zr-ca" aria-label={tr('zrRemoveCreator')} onClick={() => cremove(c, r.i)}>−</button>
                    <button type="button" className="zr-ca" aria-label={tr('zrAddCreator')} onClick={() => cbegin(c, r.i + 1, true)}>+</button>
                  </>
                )}
              </div>
            )}
          </dd>
        </div>
      )
    })
  }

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


  return (
    <div className="zr-info">
      <h3 className="zr-title" dir="auto">{x.title}</h3>
      {props.fail && <div className="zr-fail" role="alert">{tr('refSaveFail')}</div>}
      <dl className="zr-fields">
        <div className="zr-fr">
          <dt>{tr('zrItemType')}</dt>
          <dd>
            <Dropdown value={tcur} options={topts} onChange={chType} />
          </dd>
        </div>
        {crs.map((c) => crView(c))}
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
