import { useRef, useState } from 'react'
import { tr, useTx } from './tx'
import { useLocale } from './i18n'
import { zlabel } from './refSchemaL'
import type { RefItem } from './refStore'
import { makePress } from './zrPress'

// ZUI-3: tabel item (hanya baca). Virtualisasi baris menyusul.
type Col = 'title' | 'creator' | 'year'
type Sort = { col: Col; asc: boolean }

const KEY = 'oo-web-local-zr-sort'
const ZID: Record<string, string> = { 'article-journal': 'journalArticle', chapter: 'bookSection' }

function readSort(): Sort {
  try {
    const d = JSON.parse(window.localStorage.getItem(KEY) || '{}')
    return { col: d.col === 'creator' || d.col === 'year' ? d.col : 'title', asc: d.asc !== false }
  } catch {
    return { col: 'title', asc: true }
  }
}

// Aturan Zotero: satu nama belakang, dua "A and B", tiga atau lebih "A et al."
function creatorText(author: string, loc: string): string {
  const names = author.split(';').map((s) => s.split(',')[0].trim()).filter(Boolean)
  if (names.length < 2) return names[0] || ''
  if (names.length > 2) return names[0] + ' et al.'
  const LF = (Intl as any).ListFormat
  return LF ? new LF(loc, { type: 'conjunction' }).format(names) : names.join(' & ')
}

// ZUI-15: tahun dari field Date (diutamakan) atau year; hanya empat angka pertama.
function yearOf(x: RefItem): string {
  const d = (x.fields && x.fields.date) || x.year || ''
  const m = /\d{4}/.exec(d)
  return m ? m[0] : ''
}

function TypeIcon(props: { type: string; label: string }) {
  const book = props.type === 'book' || props.type === 'chapter' || props.type === 'bookSection'
  return (
    <svg className={`zr-ti${book ? ' book' : ''}`} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" role="img" aria-label={props.label}>
      {book ? <path d="M5 3h14v18H5zM8 3v18" /> : <path d="M6 3h8l5 5v13H6zM14 3v5h5M9 12h7M9 16h7" />}
    </svg>
  )
}

export function ZrItems(props: { items: RefItem[]; state: 'load' | 'ok' | 'err'; sel: string; onSel: (id: string) => void; onCtx?: (id: string, x: number, y: number) => void }) {
  useTx()
  const { locale } = useLocale()
  const [sort, setSort] = useState<Sort>(readSort)
  const press = useRef(makePress()).current

  function by(col: Col) {
    const next = { col, asc: sort.col === col ? !sort.asc : true }
    setSort(next)
    try {
      window.localStorage.setItem(KEY, JSON.stringify(next))
    } catch {
      /* abaikan */
    }
  }

  const rows = props.items.map((x) => ({ x, creator: creatorText(x.author, locale), year: yearOf(x) }))
  rows.sort((a, b) => {
    const p = sort.col === 'title' ? a.x.title : sort.col === 'year' ? a.year : a.creator
    const q = sort.col === 'title' ? b.x.title : sort.col === 'year' ? b.year : b.creator
    return p.localeCompare(q, locale) * (sort.asc ? 1 : -1)
  })

  const head = (col: Col, label: string) => (
    <button type="button" className={`zr-th ${col}`} aria-sort={sort.col === col ? (sort.asc ? 'ascending' : 'descending') : 'none'} onClick={() => by(col)}>
      <span>{label}</span>
      {sort.col === col && (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
          <path d={sort.asc ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} />
        </svg>
      )}
    </button>
  )

  return (
    <div className="zr-table">
      <div className="zr-head">
        {head('title', tr('citeTitle'))}
        {head('creator', tr('citeAuthor'))}
        {head('year', tr('zrColYear'))}
      </div>
      <div className="zr-list">
        {rows.map(({ x, creator, year }) => (
          <button
            type="button"
            key={x.id}
            className={`zr-row${props.sel === x.id ? ' sel' : ''}`}
            aria-pressed={props.sel === x.id}
            onPointerDown={(e) => press.down(e, (px, py) => (props.onCtx ? props.onCtx(x.id, px, py) : undefined))}
            onPointerMove={press.move}
            onPointerUp={press.end}
            onPointerCancel={press.end}
            onPointerLeave={press.end}
            onContextMenu={(e) => (props.onCtx ? press.menu(e, (px, py) => (props.onCtx ? props.onCtx(x.id, px, py) : undefined)) : undefined)}
            onClick={() => {
              if (press.took()) return
              props.onSel(x.id)
            }}
          >
            <span className="zr-c title">
              <TypeIcon type={x.type} label={zlabel('t', ZID[x.type] || x.type, locale)} />
              <span dir="auto">{x.title}</span>
            </span>
            <span className="zr-c creator" dir="auto">{creator}</span>
            <span className="zr-c year">{year}</span>
          </button>
        ))}
        {props.state === 'err' && <div className="zr-note">{tr('refLoadFail')}</div>}
        {props.state === 'ok' && !rows.length && <div className="zr-note">{tr('refEmpty')}</div>}
      </div>
    </div>
  )
}
