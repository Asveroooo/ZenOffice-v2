import { useTx } from './tx'
import { useLocale } from './i18n'
import { zlabel } from './refSchemaL'
import { ZTYPES } from './refSchema'
import type { RefItem } from './refStore'

// ZUI-4: panel Info (hanya baca). Kolom mengikuti urutan skema Zotero; kolom kosong tidak ditampilkan.
const ZID: Record<string, string> = { 'article-journal': 'journalArticle', chapter: 'bookSection' }
const CONT = ['publicationTitle', 'bookTitle', 'proceedingsTitle', 'websiteTitle', 'blogTitle', 'forumTitle', 'encyclopediaTitle', 'dictionaryTitle', 'programTitle', 'seriesTitle']
const PUB = ['publisher', 'university', 'institution', 'studio', 'distributor', 'company', 'label', 'network']
const SAME = ['volume', 'issue', 'pages', 'url'] as const

type Row = { label: string; val: string }

function people(s: string): string[] {
  return s.split(';').map((p) => p.trim()).filter(Boolean)
}

export function ZrInfo(props: { item: RefItem }) {
  useTx()
  const { locale } = useLocale()
  const x = props.item
  const tid = ZID[x.type] || x.type
  const zt = ZTYPES.find((z) => z.id === tid)
  const own = x.fields || {}
  const names = new Set(zt ? zt.fields.map((f) => f.f) : Object.keys(own))

  // kolom lama (container, publisher, year, dst) dipetakan ke kolom Zotero jenis ini
  const old: Record<string, string> = {}
  const c = CONT.find((n) => names.has(n))
  if (c && x.container) old[c] = x.container
  const p = PUB.find((n) => names.has(n))
  if (p && x.publisher) old[p] = x.publisher
  if (names.has('date') && x.year) old.date = x.year
  SAME.forEach((k) => {
    if (names.has(k) && x[k]) old[k] = x[k]
  })
  const val = (f: string) => own[f] || old[f] || ''

  const rows: Row[] = [{ label: zlabel('f', 'type', locale), val: zlabel('t', tid, locale) }]
  const prim = (zt && zt.creators[0]) || 'author'
  people(x.author).forEach((n) => rows.push({ label: zlabel('c', prim, locale), val: n }))
  const more = x.creators || {}
  const known = zt ? zt.creators : []
  const kinds = known.slice(1).concat(Object.keys(more).filter((k) => k !== prim && known.indexOf(k) < 0))
  kinds.forEach((k) => people(more[k] || '').forEach((n) => rows.push({ label: zlabel('c', k, locale), val: n })))
  const order = zt ? zt.fields.map((f) => f.f) : Object.keys(own).sort()
  order.forEach((f) => {
    if (f === 'title' || f === 'abstractNote') return
    const v = val(f)
    if (v) rows.push({ label: zlabel('f', f, locale), val: v })
  })
  const abs = val('abstractNote')

  return (
    <div className="zr-info">
      <h3 className="zr-title" dir="auto">{x.title}</h3>
      <dl className="zr-fields">
        {rows.map((r, i) => (
          <div className="zr-fr" key={i}>
            <dt>{r.label}</dt>
            <dd dir="auto">{r.val}</dd>
          </div>
        ))}
      </dl>
      {abs && (
        <section className="zr-abs">
          <h4>{zlabel('f', 'abstractNote', locale)}</h4>
          <p dir="auto">{abs}</p>
        </section>
      )}
    </div>
  )
}
