import { tr, useTx } from './tx'

export function RefPage() {
  useTx()
  return <div className="ref-page">{tr('refEmpty')}</div>
}
