import { useState } from 'react'
import { tr, useTx } from './tx'

// ZUI-9: dialog nama (New Collection, Rename) dan dialog konfirmasi.
export type ZrDlg =
  | { kind: 'name'; title: string; ok: string; name: string; parents?: { v: string; label: string }[]; parent?: string; onOk: (name: string, parent: string) => void }
  | { kind: 'ask'; title: string; msg: string; ok: string; onOk: () => void }

export function ZrDialog(props: { d: ZrDlg; onClose: () => void }) {
  useTx()
  const d = props.d
  const [name, setName] = useState(d.kind === 'name' ? d.name : '')
  const [parent, setParent] = useState(d.kind === 'name' ? d.parent || '' : '')

  function ok() {
    if (d.kind === 'name') {
      const n = name.trim()
      if (!n) return
      d.onOk(n, parent)
    } else {
      d.onOk()
    }
    props.onClose()
  }

  return (
    <div className="zr-dlg" role="dialog" aria-modal="true" aria-label={d.title} onClick={props.onClose}>
      <div className="zr-card" onClick={(e) => e.stopPropagation()}>
        <h3 className="zr-dt" dir="auto">{d.title}</h3>
        {d.kind === 'ask' ? (
          <p className="zr-dm" dir="auto">{d.msg}</p>
        ) : (
          <>
            <label className="zr-dl">
              {tr('zrName')}
              <input
                className="zr-in"
                dir="auto"
                value={name}
                autoFocus
                autoComplete="off"
                enterKeyHint="done"
                onChange={(e) => setName(e.target.value)}
                onFocus={(e) => e.currentTarget.select()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    ok()
                  } else if (e.key === 'Escape') {
                    e.preventDefault()
                    props.onClose()
                  }
                }}
              />
            </label>
            {d.parents && (
              <label className="zr-dl">
                {tr('zrCreateIn')}
                <select className="zr-select" value={parent} onChange={(e) => setParent(e.target.value)}>
                  {d.parents.map((p) => (
                    <option key={p.v} value={p.v}>{p.label}</option>
                  ))}
                </select>
              </label>
            )}
          </>
        )}
        <div className="zr-da">
          <button type="button" className="zr-btn" onClick={props.onClose}>{tr('zrCancel')}</button>
          <button type="button" className="zr-btn zr-pri" onClick={ok}>{d.ok}</button>
        </div>
      </div>
    </div>
  )
}
