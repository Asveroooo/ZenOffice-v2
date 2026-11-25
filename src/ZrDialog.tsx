import { useEffect, useRef, useState } from 'react'
import { tr, useTx } from './tx'
import { ZrSelect } from './ZrSelect'

// ZUI-9: dialog nama (New Collection, Rename) dan dialog konfirmasi.
// ZUI-10: animasi masuk dan keluar, dropdown buatan sendiri.
export type ZrDlg =
  | { kind: 'name'; title: string; ok: string; name: string; parents?: { v: string; label: string }[]; parent?: string; onOk: (name: string, parent: string) => void }
  | { kind: 'ask'; title: string; msg: string; ok: string; onOk: () => void }

export function ZrDialog(props: { d: ZrDlg; onClose: () => void }) {
  useTx()
  const d = props.d
  const [name, setName] = useState(d.kind === 'name' ? d.name : '')
  const [parent, setParent] = useState(d.kind === 'name' ? d.parent || '' : '')
  const [out, setOut] = useState(false)
  const tm = useRef(0)

  useEffect(() => () => window.clearTimeout(tm.current), [])

  function close() {
    if (out) return
    setOut(true)
    tm.current = window.setTimeout(props.onClose, 170)
  }

  function ok() {
    if (out) return
    if (d.kind === 'name') {
      const n = name.trim()
      if (!n) return
      d.onOk(n, parent)
    } else {
      d.onOk()
    }
    close()
  }

  return (
    <div className={`zr-dlg${out ? ' out' : ''}`} role="dialog" aria-modal="true" aria-label={d.title} onClick={close}>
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
                    close()
                  }
                }}
              />
            </label>
            {d.parents && (
              <div className="zr-dl">
                {tr('zrCreateIn')}
                <ZrSelect value={parent} options={d.parents} onChange={setParent} label={tr('zrCreateIn')} />
              </div>
            )}
          </>
        )}
        <div className="zr-da">
          <button type="button" className="zr-btn" onClick={close}>{tr('zrCancel')}</button>
          <button type="button" className="zr-btn zr-pri" onClick={ok}>{d.ok}</button>
        </div>
      </div>
    </div>
  )
}
