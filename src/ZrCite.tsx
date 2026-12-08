// ZCITE1 + ZSTY1: pane Cite di Settings (Style Manager dan Citation Options).
import { useRef, useState, type ChangeEvent, type ReactElement } from 'react'
import { useTx } from './tx'
import { createPortal } from 'react-dom' // ZSTYGEN3
import { readCiteUrl, saveCiteUrl } from './zsCite'
import { addCustomStyle, readCustom, removeCustomStyle } from './zsStyles'
import { bibStyleAdd, bibStyleRemove } from './zbStyles'
import { buildCsl, type GenKind, type GenOrder } from './zsStyleGen' // ZSTYGEN2

function updOf(xml: string): string { // ZSTY2
  const m = /<updated>\s*([^<]+?)\s*<\/updated>/.exec(xml)
  if (!m) return ''
  const t = new Date(m[1])
  return isNaN(t.getTime()) ? '' : t.toLocaleDateString()
}

export function ZrCite() {
  const tr = useTx()
  const [on, setOn] = useState(readCiteUrl)
  const [list, setList] = useState(readCustom)
  const [err, setErr] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const [gen, setGen] = useState(false) // ZSTYGEN2
  const [genOut, setGenOut] = useState(false)
  const [gName, setGName] = useState('')
  const [gKind, setGKind] = useState<GenKind>('author-date')
  const [gOrd, setGOrd] = useState<GenOrder>('fg')
  const [gErr, setGErr] = useState('')
  const genTm = useRef(0)

  function flip() {
    const n = !on
    setOn(n)
    saveCiteUrl(n)
  }

  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files && e.target.files[0]
    e.target.value = ''
    if (!f) return
    setErr('')
    let text = ''
    try { text = await f.text() } catch { setErr(tr('zlStyleBad')); return }
    const r = addCustomStyle(text)
    if (!r.ok) { setErr(tr(r.err === 'quota' ? 'zlStyleFull' : 'zlStyleBad')); return }
    bibStyleAdd(r.id, r.title)
    setList(readCustom())
  }

  function genOpen() { // ZSTYGEN2
    window.clearTimeout(genTm.current)
    setGName('')
    setGErr('')
    setGenOut(false)
    setGen(true)
  }

  function genClose() {
    setGenOut(true)
    window.clearTimeout(genTm.current)
    genTm.current = window.setTimeout(() => { setGen(false); setGenOut(false) }, 180)
  }

  function genMake() {
    const nm = gName.trim()
    if (!nm) { setGErr(tr('zgNeedName')); return }
    const r = addCustomStyle(buildCsl({ title: nm, kind: gKind, order: gOrd }))
    if (!r.ok) { setGErr(tr(r.err === 'quota' ? 'zlStyleFull' : 'zlStyleBad')); return }
    bibStyleAdd(r.id, r.title)
    setList(readCustom())
    setErr('')
    genClose()
  }

  function del(id: string) {
    removeCustomStyle(id)
    bibStyleRemove(id)
    setList(readCustom())
    setErr('')
  }

  const zgHost = gen && fileRef.current ? fileRef.current.closest('.zr') : null // ZSTYGEN3
  const zgPortal = (n: ReactElement) => (zgHost ? createPortal(n, zgHost) : n)

  return (
    <>
      <h4 className="zl-ph">{tr('zlStyleMgr')}</h4>
      <p className="zr-dm zl-aw-d">{tr('zlStyleMgrDesc')}</p>
      <div className="zl-st" role="table"> {/* ZSTY2 */}
        <div className="zl-st-h" role="row">
          <span role="columnheader">{tr('zlStyleColT')}</span>
          <span role="columnheader">{tr('zlStyleColU')}</span>
          <span />
        </div>
        <div className="zl-st-b">
          {list.length === 0 ? <div className="zl-st-e">{tr('zlStyleNone')}</div> : list.map((s) => (
            <div className="zl-st-r" role="row" key={s.id}>
              <span dir="auto" className="zl-st-t">{s.title}</span>
              <span className="zl-st-u" dir="ltr">{updOf(s.xml)}</span>
              <button type="button" className="zl-st-x" aria-label={tr('zlStyleDel')} title={tr('zlStyleDel')} onClick={() => del(s.id)}>−</button>
            </div>
          ))}
        </div>
      </div>
      <div className="zl-row">
        <button type="button" className="zr-btn" onClick={() => { if (fileRef.current) fileRef.current.click() }}>{tr('zlStyleAdd')}</button>
        <button type="button" className="zr-btn" onClick={genOpen}>{tr('zgGen')}</button>
        {err ? <span className="zr-dm" role="alert">{err}</span> : null}
      </div>
      <input ref={fileRef} type="file" hidden onChange={pick} />
      {gen ? zgPortal( /* ZSTYGEN2 */
        <div className={'zg-ov' + (genOut ? ' out' : '')} onClick={genClose}>
          <div className="zr-card zg-card" role="dialog" aria-modal="true" aria-label={tr('zgTitle')} onClick={(e) => e.stopPropagation()}>
            <h4 className="zl-ph">{tr('zgTitle')}</h4>
            <label className="zg-lb">{tr('zgName')}</label>
            <input
              className="zg-in"
              dir="auto"
              value={gName}
              maxLength={80}
              autoFocus
              onChange={(e) => { setGName(e.target.value); setGErr('') }}
              onKeyDown={(e) => { if (e.key === 'Enter') genMake() }}
            />
            <label className="zg-lb">{tr('zgKind')}</label>
            <div className="zg-seg" role="radiogroup" aria-label={tr('zgKind')}>
              <button type="button" role="radio" aria-checked={gKind === 'author-date'} className={gKind === 'author-date' ? 'on' : ''} onClick={() => setGKind('author-date')}>{tr('zgKindAD')}</button>
              <button type="button" role="radio" aria-checked={gKind === 'numeric'} className={gKind === 'numeric' ? 'on' : ''} onClick={() => setGKind('numeric')}>{tr('zgKindNum')}</button>
              <button type="button" role="radio" aria-checked={gKind === 'note'} className={gKind === 'note' ? 'on' : ''} onClick={() => setGKind('note')}>{tr('zgKindNote')}</button>
            </div>
            <label className="zg-lb">{tr('zgOrder')}</label>
            <div className="zg-seg" role="radiogroup" aria-label={tr('zgOrder')}>
              <button type="button" role="radio" aria-checked={gOrd === 'fg'} className={gOrd === 'fg' ? 'on' : ''} onClick={() => setGOrd('fg')}>{tr('zgOrdFG')}</button>
              <button type="button" role="radio" aria-checked={gOrd === 'gf'} className={gOrd === 'gf' ? 'on' : ''} onClick={() => setGOrd('gf')}>{tr('zgOrdGF')}</button>
            </div>
            {gErr ? <p className="zr-dm" role="alert">{gErr}</p> : null}
            <div className="zg-act">
              <button type="button" className="zr-btn" onClick={genClose}>{tr('zgCancel')}</button>
              <button type="button" className="zr-btn zg-pri" onClick={genMake}>{tr('zgCreate')}</button>
            </div>
          </div>
        </div>
      ) : null}
      <h4 className="zl-ph zl-sub">{tr('zlCiteOpts')}</h4>
      <div className="zl-row zl-aw">
        <span className="zl-aw-t">{tr('zlCiteUrl')}</span>
        <button
          type="button"
          role="switch"
          className={'zl-sw' + (on ? ' on' : '')}
          aria-checked={on}
          aria-label={tr('zlCiteUrl')}
          onClick={flip}
        ><i /></button>
      </div>
      <p className="zr-dm zl-aw-d">{tr('zlCiteUrlDesc')}</p>
    </>
  )
}
