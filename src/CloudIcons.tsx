// ZCLOUD-Ikon provider
import { FormaIcon, type FormaKind } from './formaIcons'
const S = { viewBox: '0 0 24 24', className: 'zpi' } as const

export function provKind(auth: string, name: string): string {
  const a = (auth || '').toLowerCase()
  const n = (name || '').toLowerCase()
  const has = (k: string) => a.indexOf(k) >= 0 || n.indexOf(k) >= 0
  if (has('s3.drive') || has('s3drive')) return 's3drive' // ZCLOUD-Ikon S3Drive
  if (has('koofr')) return 'koofr' // ZCLOUD-Koofr hijau
  if (has('jotta')) return 'jotta' // ZCLOUD-Jotta
  if (has('dropbox')) return 'dropbox'
  if (has('nextcloud')) return 'nextcloud'
  if (has('pcloud')) return 'pcloud'
  if (has('mega')) return 'mega'
  if (has('onedrive') || has('microsoft')) return 'onedrive'
  if (a.indexOf('google') >= 0 || n.indexOf('gdrive') >= 0 || n.indexOf('google') >= 0) return 'gdrive'
  if (has('box')) return 'box'
  return 'generic'
}

export function ProvIcon(props: { auth: string; name: string }) {
  const k = provKind(props.auth, props.name)
  if (k === 's3drive')
    return (
      <svg {...S}>
        <path d="M12 2l8.7 5v10L12 22l-8.7-5V7z" fill="#1e9bf0" />
        <path d="M3.3 7L12 12l8.7-5M12 12v10" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
      </svg>
    )
  if (k === 'koofr') // ZCLOUD-Koofr asli
    return (
      <svg {...S}>
        <image href="data:image/png;base64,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" x="0" y="0" width="24" height="24" />
      </svg>
    )
  if (k === 'jotta') // ZCLOUD-Jotta2
    return (
      <svg {...S}>
        <rect x="0.5" y="0.5" width="23" height="23" rx="5.3" fill="#fff" stroke="#d9d9e0" strokeWidth="0.6" />
        <g transform="scale(0.1935)" fill="#7b61e6">
          <path d="M24 65H35A23 23 0 0 1 58 88V100H47A23 23 0 0 1 24 77Z" />
          <path d="M65 100V46A23 23 0 0 1 88 23H99V77A23 23 0 0 1 76 100Z" />
        </g>
      </svg>
    )
  if (k === 'gdrive')
    return (
      <svg {...S}>
        <path d="M9 3h6l7 12h-6z" fill="#fbbc04" />
        <path d="M9 3L2 15l3 5 7-12z" fill="#0f9d58" />
        <path d="M22 15l-3 5H5l3-5z" fill="#4285f4" />
      </svg>
    )
  if (k === 'dropbox')
    return (
      <svg {...S} fill="#0061ff">
        <path d="M7 3l5 3.4L7 9.8 2 6.4z" />
        <path d="M17 3l5 3.4-5 3.4-5-3.4z" />
        <path d="M7 9.8l5 3.4L7 16.6 2 13.2z" />
        <path d="M17 9.8l5 3.4-5 3.4-5-3.4z" />
        <path d="M12 14.5l5 3.3-5 3.2-5-3.2z" />
      </svg>
    )
  if (k === 'onedrive')
    return (
      <svg {...S}>
        <path d="M7 19a4.5 4.5 0 01-.4-9A6 6 0 0118 9.5 4.8 4.8 0 0118.5 19z" fill="#0f6cbd" />
      </svg>
    )
  if (k === 'nextcloud')
    return (
      <svg {...S} fill="none" stroke="#0082c9" strokeWidth="2.2">
        <circle cx="4.5" cy="12" r="2.8" />
        <circle cx="12" cy="12" r="4.6" />
        <circle cx="19.5" cy="12" r="2.8" />
      </svg>
    )
  if (k === 'pcloud')
    return (
      <svg {...S}>
        <circle cx="12" cy="12" r="10" fill="#17bed0" />
        <path d="M10 18V6.5h3.2a3.3 3.3 0 010 6.6H10" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    )
  if (k === 'mega')
    return (
      <svg {...S}>
        <circle cx="12" cy="12" r="10" fill="#d9272e" />
        <path d="M7.5 16.5v-9l4.5 5 4.5-5v9" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    )
  if (k === 'box')
    return (
      <svg {...S}>
        <rect x="3" y="3" width="18" height="18" rx="4" fill="#0061d5" />
        <path d="M9 7v10M9 13a2.6 2.6 0 105.2 0 2.6 2.6 0 10-5.2 0" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    )
  return (
    <svg {...S} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M7 18a4 4 0 010-8 5 5 0 019.6-1.2A4.5 4.5 0 0117 18z" />
    </svg>
  )
}

export function Spin() {
  return (
    <svg viewBox="0 0 24 24" className="zpi-spin" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
      <circle cx="12" cy="12" r="9" opacity=".2" />
      <path d="M21 12a9 9 0 00-9-9" />
    </svg>
  )
}

// ZCLOUD-Ikon berkas
export function FileIco(props: { name: string; size?: number }) {
  const e = (props.name.split('.').pop() || '').toLowerCase()
  let kind = 'docx'
  let cls = 'word'
  if (['xlsx', 'xltx', 'ots', 'xls', 'ods', 'csv'].includes(e)) { kind = 'xlsx'; cls = 'cell' }
  else if (['pptx', 'ppt', 'odp', 'potx', 'otp', 'ppsx', 'pps'].includes(e)) { kind = 'pptx'; cls = 'slide' }
  else if (e === 'pdf') { kind = 'pdf'; cls = 'pdf' }
  return (
    <span className={'zs-ficon ' + cls}>
      <FormaIcon kind={kind as FormaKind} size={props.size || 22} />
    </span>
  )
}
