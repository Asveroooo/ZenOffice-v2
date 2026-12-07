import { useRef, useState } from 'react'
import { tr, useTx } from './tx'
import { zsToast } from './zsToast'

// ZRTF-1: dialog RTF Scan (meniru Zotero PC). Tahap 1: hanya memilih berkas masukan dan keluaran.
// Tombol Next belum aktif: mesin scan sitasi dikerjakan di patch berikutnya.
const FMT = [
  '{Smith, 2009}',
  'Smith {2009}',
  '{Smith et al., 2009}',
  '{John Smith, 2009}',
  '{Smith, 2009, 10-14}',
  '{Smith, "Title," 2009}',
  '{Jones, 2005; Smith, 2009}'
]

export function ZrRtfScan(props: { onClose: () => void }) {
  useTx()
  const [inName, setInName] = useState('')
  const [outName, setOutName] = useState('')
  const [out, setOut] = useState(false)
  const gone = useRef(false)
  const inFile = useRef<File | null>(null)

  function close() {
    if (gone.current) return
    gone.current = true
    setOut(true)
    window.setTimeout(props.onClose, 170)
  }

  function pickIn() {
    import('./FilePicker')
      .then((m) =>
        m.showFilePicker(() => {}, {
          accept: '.rtf',
          onPick: (f: File, p?: string) => {
            inFile.current = f
            setInName(p || f.name)
          }
        })
      )
      .catch((e) => {
        console.warn('ZRTF picker in', e)
        zsToast(tr('zexPickFail'))
      })
  }

  function pickOut() {
    const base = inName ? inName.replace(/^.*\//, '').replace(/\.rtf$/i, '') : 'Scan'
    import('./FilePicker')
      .then((m) =>
        m.showFilePicker(() => {}, {
          save: {
            name: base + ' (ZenRef).rtf',
            ext: 'rtf',
            types: [{ ext: 'rtf', label: 'RTF' }],
            onSave: async (dir: string, name: string) => {
              setOutName((dir ? dir + '/' : '') + name)
            }
          }
        })
      )
      .catch((e) => {
        console.warn('ZRTF picker out', e)
        zsToast(tr('zexPickFail'))
      })
  }

  return (
    <div className={'zr-dlg' + (out ? ' out' : '')} role="dialog" aria-modal="true" aria-label={tr('zmbRtf')} onClick={close}>
      <div className="zr-card zrs-card" onClick={(e) => e.stopPropagation()}>
        <h3 className="zr-dt" dir="auto">{tr('zmbRtf')}</h3>
        <h4 className="zrs-h" dir="auto">{tr('zrsIntroH')}</h4>
        <p className="zrs-p" dir="auto">{tr('zrsIntro')}</p>
        <ul className="zrs-fm">
          {FMT.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
        <p className="zrs-p" dir="auto">{tr('zrsStart')}</p>
        <div className="zrs-row">
          <span dir="auto">{tr('zrsIn')}</span>
          <input className="zr-in" dir="auto" readOnly value={inName} placeholder={tr('zrsNone')} aria-label={tr('zrsIn')} />
          <button type="button" className="zr-btn" onClick={pickIn}>{tr('zrsChoose')}</button>
        </div>
        <div className="zrs-row">
          <span dir="auto">{tr('zrsOut')}</span>
          <input className="zr-in" dir="auto" readOnly value={outName} placeholder={tr('zrsNone')} aria-label={tr('zrsOut')} />
          <button type="button" className="zr-btn" onClick={pickOut}>{tr('zrsChoose')}</button>
        </div>
        <div className="zrs-foot">
          <button type="button" className="zr-btn" onClick={close}>{tr('zrCancel')}</button>
          <button type="button" className="zr-btn zr-pri" disabled>{tr('zrsNext')}</button>
        </div>
      </div>
    </div>
  )
}
