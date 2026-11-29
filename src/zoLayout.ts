import { tr } from './tx'

export const ZO_LAYOUT_KEY = 'oo-web-local-home-layout'
export const ZO_LAYOUTS: { value: string; label: string }[] = [
  { value: 'classic', get label() { return tr('layoutClassic') } },
  { value: 'rail', get label() { return tr('layoutRail') } },
  { value: 'start', get label() { return tr('layoutStart') } },
  { value: 'split', get label() { return tr('layoutSplit') } },
  { value: 'bento', get label() { return tr('layoutBento') } }
]

export function getZoLayout(): string {
  try {
    const v = localStorage.getItem(ZO_LAYOUT_KEY) || ''
    if (ZO_LAYOUTS.some((x) => x.value === v)) return v
  } catch {}
  return 'classic'
}

export function applyZoLayout(v: string) {
  document.documentElement.setAttribute('data-zo-layout', v)
  try { localStorage.setItem(ZO_LAYOUT_KEY, v) } catch {}
}

document.documentElement.setAttribute('data-zo-layout', getZoLayout())
