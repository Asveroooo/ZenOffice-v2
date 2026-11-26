import { tr, useTx } from './tx'
import type { Attachment } from './refMeta'

function fmtSize(n: number): string {
  if (n < 1024) return n + ' B'
  if (n < 1048576) return (n / 1024).toFixed(1) + ' KB'
  if (n < 1073741824) return (n / 1048576).toFixed(1) + ' MB'
  return (n / 1073741824).toFixed(1) + ' GB'
}

// NT-2: panel info lampiran (tautan web). NT-3: lampiran berkas (jenis dan ukuran).
export function NtAttInfo(props: { att: Attachment; onDelete: () => void }) {
  useTx()
  const a = props.att
  const file = a.kind === 'file'
  const href = !file && /^(https?:|mailto:)/i.test(a.url) ? a.url : ''
  return (
    <div className="zr-info nt-att">
      <h3 className="zr-title" dir="auto">{a.title}</h3>
      <div className="nt-ai">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d={file ? 'M6 3h8l5 5v13H6zM14 3v5h5' : 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1'} />
        </svg>
        {file ? (
          <span dir="ltr">{[fmtSize(a.size), a.mime].filter(Boolean).join(' \u00b7 ')}</span>
        ) : href ? (
          <a href={href} target="_blank" rel="noopener noreferrer" dir="ltr">{a.url}</a>
        ) : (
          <span dir="ltr">{a.url}</span>
        )}
      </div>
      <dl className="zr-fields">
        <div className="zr-fr">
          <dt>{tr('citeTitle')}</dt>
          <dd dir="auto">{a.title}</dd>
        </div>
        {!file && (
          <div className="zr-fr">
            <dt>{tr('ntAccessed')}</dt>
            <dd dir="auto">{new Date(a.added).toLocaleString(tr('dateLoc'))}</dd>
          </div>
        )}
      </dl>
      <div className="nt-ad">
        <button type="button" className="zr-btn" onClick={props.onDelete}>{tr('ntDelAtt')}</button>
      </div>
    </div>
  )
}
