// ZGEN1: pane General di Settings. Diisi bertahap, satu pengaturan per patch.
// ZTRASH1: hari hapus otomatis Sampah.
import { useState } from 'react'
import { useTx } from './tx'
import { ZrSelect } from './ZrSelect'
import { readTrashRaw, saveTrashDays, TRASH_CHOICES } from './zrPrefs'

export function ZrGeneral() {
  const tr = useTx()
  const [days, setDays] = useState(readTrashRaw)
  const opts = TRASH_CHOICES.map((v) => ({ v, label: v === 'never' ? tr('zlNever') : v + ' ' + tr('zlDays') }))
  return (
    <>
      <h4 className="zl-ph">{tr('zlGeneral')}</h4>
      <div className="zl-row zl-aw">
        <span className="zl-aw-t">{tr('zlTrashAuto')}</span>
        <ZrSelect value={days} options={opts} onChange={(v) => { setDays(v); saveTrashDays(v) }} label={tr('zlTrashAuto')} />
      </div>
      <p className="zr-dm zl-aw-d">{tr('zlTrashAutoDesc')}</p>
    </>
  )
}
