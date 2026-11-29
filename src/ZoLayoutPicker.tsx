import { useState } from 'react'
import { tr, useTx } from './tx'
import { ZO_LAYOUTS, getZoLayout, applyZoLayout } from './zoLayout'

export function ZoLayoutPicker() {
  useTx()
  const [cur, setCur] = useState(getZoLayout())
  return (
    <div className="zs-chips" role="listbox" aria-label={tr('homeLayout')}>
      {ZO_LAYOUTS.map((x) => (
        <button
          key={x.value}
          type="button"
          role="option"
          aria-selected={cur === x.value}
          className={cur === x.value ? 'on' : ''}
          onClick={() => { setCur(x.value); applyZoLayout(x.value) }}
        >
          {x.label}
        </button>
      ))}
    </div>
  )
}
