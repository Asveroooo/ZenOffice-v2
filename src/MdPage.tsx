import { tr, useTx } from './tx'
import { FormaIcon } from './formaIcons'

// ZM-1: kerangka ZenMark (OpenMarkdown dipasang di patch berikutnya)
export function MdPage() {
  useTx()
  return (
    <div className="zm-ph">
      <span className="zs-tile md">
        <FormaIcon kind="md" size={44} />
      </span>
      <strong>{tr('mdT')}</strong>
      <small>{tr('mdD')}</small>
    </div>
  )
}
