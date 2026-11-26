import { tr, useTx } from './tx'
import type { Attachment } from './refMeta'

// NT-2: panel info lampiran (tautan web).
export function NtAttInfo(props: { att: Attachment; onDelete: () => void }) {
  useTx()
  const a = props.att
  const href = /^(https?:|mailto:)/i.test(a.url) ? a.url : ''
  return (
    <div className="zr-info nt-att">
      <h3 className="zr-title" dir="auto">{a.title}</h3>
      <div className="nt-ai">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
        </svg>
        {href ? (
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
        <div className="zr-fr">
          <dt>{tr('ntAccessed')}</dt>
          <dd dir="auto">{new Date(a.added).toLocaleString(tr('dateLoc'))}</dd>
        </div>
      </dl>
      <div className="nt-ad">
        <button type="button" className="zr-btn" onClick={props.onDelete}>{tr('ntDelAtt')}</button>
      </div>
    </div>
  )
}
