// ZCLOUD-Pratinjau
import { useEffect, useState } from 'react'
import { buildPreview } from './cloudPreview'
import type { Pv } from './cloudPreview'

const cache = new Map<string, Pv | null>()

export function CloudThumb(props: { tree: string; id: string; name: string; size: number; mod: number; dir: boolean }) {
  const key = props.tree + '|' + props.id + '|' + props.mod
  const [pv, setPv] = useState<Pv | null | undefined>(() => (cache.has(key) ? cache.get(key) : undefined))
  useEffect(() => {
    if (cache.has(key)) return
    let dead = false
    const t = window.setTimeout(() => {
      buildPreview(props.tree, props.id, props.name, props.size, props.dir)
        .catch((e) => { console.error('[cloudPreview]', e); return null })
        .then((r) => {
          cache.set(key, r)
          if (cache.size > 30) {
            const k0 = cache.keys().next().value
            if (k0 !== undefined) cache.delete(k0)
          }
          if (!dead) setPv(r)
        })
    }, 250)
    return () => { dead = true; window.clearTimeout(t) }
  }, [key])
  if (pv && pv.k === 'img') return <div className="cloud-thumb pv"><img src={pv.url} alt="" /></div>
  if (pv && pv.k === 'text') return <div className="cloud-thumb tx">{pv.lines.map((l, i) => <p key={i} dir="auto">{l}</p>)}</div>
  if (pv && pv.k === 'table') {
    return (
      <div className="cloud-thumb tb">
        <table><tbody>{pv.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} dir="auto">{c}</td>)}</tr>)}</tbody></table>
      </div>
    )
  }
  return <div className={'cloud-thumb' + (pv === undefined ? ' ld' : '')}><i /><i /><i /><i /><i /></div>
}
