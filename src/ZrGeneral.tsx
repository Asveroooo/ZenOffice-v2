// ZGEN1: pane General di Settings. Diisi bertahap, satu pengaturan per patch.
import { useTx } from './tx'

export function ZrGeneral() {
  const tr = useTx()
  return (
    <>
      <h4 className="zl-ph">{tr('zlGeneral')}</h4>
    </>
  )
}
