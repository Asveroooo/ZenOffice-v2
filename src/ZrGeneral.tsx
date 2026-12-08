// ZGEN1: pane General di Settings. Diisi bertahap, satu pengaturan per patch.
// ZTRASH1: hari hapus otomatis Sampah.
import { useState } from 'react'
import { useTx } from './tx'
import { ZrSelect } from './ZrSelect'
import { readTrashRaw, saveTrashDays, TRASH_CHOICES, readAutoRename, saveAutoRename } from './zrPrefs' // ZREN1

export function ZrGeneral() {
  const tr = useTx()
  const [days, setDays] = useState(readTrashRaw)
  const [ren, setRen] = useState(readAutoRename)
  const opts = TRASH_CHOICES.map((v) => ({ v, label: v === 'never' ? tr('zlNever') : v + ' ' + tr('zlDays') }))
  return (
    <>
      <h4 className="zl-ph">{tr('zlGeneral')}</h4>
      <div className="zl-row zl-aw">
        <span className="zl-aw-t">{tr('zlTrashAuto')}</span>
        <ZrSelect value={days} options={opts} onChange={(v) => { setDays(v); saveTrashDays(v) }} label={tr('zlTrashAuto')} />
      </div>
      <p className="zr-dm zl-aw-d">{tr('zlTrashAutoDesc')}</p>
      <h4 className="zl-ph zl-sub">{tr('zlFiles')}</h4>
      <div className="zl-row zl-aw">
        <span className="zl-aw-t">{tr('zlAutoRename')}</span>
        <button
          type="button"
          role="switch"
          className={'zl-sw' + (ren ? ' on' : '')}
          aria-checked={ren}
          aria-label={tr('zlAutoRename')}
          onClick={() => { const n = !ren; setRen(n); saveAutoRename(n) }}
        ><i /></button>
      </div>
      <p className="zr-dm zl-aw-d">{tr('zlAutoRenameDesc')}</p>
    </>
  )
}
