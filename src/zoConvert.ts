const W = window as any
const V = (import.meta.env.BASE_URL || '/') + 'vendor/'
const XOR_KEY = [160, 102, 214, 32, 20, 150, 71, 250, 149, 105, 184, 80, 176, 65, 73, 72]
const CORE_FONTS = ['Arial', 'Times New Roman', 'Courier New', 'Liberation Serif', 'Liberation Sans', 'Liberation Mono', 'Carlito', 'Caladea', 'Calibri', 'Cambria', 'DejaVu Sans', 'DejaVu Serif']

const FAMILIES: Record<string, [string, string][]> = {
  word: [['docx', 'Word Document (*.docx)'], ['pdf', 'PDF (*.pdf)'], ['odt', 'OpenDocument Text (*.odt)'], ['rtf', 'Rich Text Format (*.rtf)'], ['txt', 'Plain Text (*.txt)'], ['html', 'HTML (*.html)'], ['dotx', 'Word Template (*.dotx)'], ['ott', 'OpenDocument Template (*.ott)']],
  cell: [['xlsx', 'Excel Workbook (*.xlsx)'], ['pdf', 'PDF (*.pdf)'], ['ods', 'OpenDocument Spreadsheet (*.ods)'], ['csv', 'CSV (*.csv)'], ['xltx', 'Excel Template (*.xltx)'], ['ots', 'OpenDocument Template (*.ots)']],
  slide: [['pptx', 'PowerPoint Presentation (*.pptx)'], ['pdf', 'PDF (*.pdf)'], ['odp', 'OpenDocument Presentation (*.odp)'], ['potx', 'PowerPoint Template (*.potx)'], ['otp', 'OpenDocument Template (*.otp)']]
}
const FAMILY_OF: Record<string, string> = {
  docx: 'word', doc: 'word', odt: 'word', rtf: 'word', txt: 'word', dotx: 'word', ott: 'word',
  xlsx: 'cell', xls: 'cell', ods: 'cell', csv: 'cell', xltx: 'cell', ots: 'cell',
  pptx: 'slide', ppt: 'slide', odp: 'slide', potx: 'slide', otp: 'slide'
}

// Daftar format untuk dialog Bagikan. Sumber PDF atau format tak dikenal: hanya format aslinya.
export function zoTypesFor(ext: string): { ext: string; label: string }[] {
  const fam = FAMILY_OF[ext]
  const l = fam ? FAMILIES[fam] : undefined
  const base = l ? l.map(([e, label]) => ({ ext: e, label })) : []
  if (!base.some((t) => t.ext === ext)) base.unshift({ ext, label: ext.toUpperCase() })
  return base
}

function loadScript(src: string): Promise<void> {
  return new Promise((res, rej) => {
    const s = document.createElement('script')
    s.src = src
    s.onload = () => res()
    s.onerror = () => rej(new Error('Gagal memuat ' + src))
    document.head.appendChild(s)
  })
}

let wantFonts = false
const fontCache = new Map<string, Uint8Array>()

async function loadFontFile(id: string): Promise<Uint8Array> {
  const hit = fontCache.get(id)
  if (hit) return hit
  const r = await fetch(V + 'fonts/' + id)
  if (!r.ok) throw new Error('HTTP ' + r.status)
  const d = new Uint8Array(await r.arrayBuffer())
  for (let i = 0, n = Math.min(32, d.length); i < n; i++) d[i] ^= XOR_KEY[i % 16]
  fontCache.set(id, d)
  return d
}

// Pengganti AscCommon.fetchFonts milik editor. Urutan info: [nama, R, faceR, I, faceI, B, faceB, BI, faceBI]
function fetchFonts(cb: (r: { fileName: string; binary: Uint8Array }[]) => void) {
  const infos: any[][] = W.__fonts_infos || []
  const files: string[] = W.__fonts_files || []
  if (!wantFonts || !infos.length) return cb([])
  const jobs: Promise<{ fileName: string; binary: Uint8Array } | null>[] = []
  for (const f of infos) {
    if (CORE_FONTS.indexOf(f[0]) < 0) continue
    const styles: [number, string][] = [[f[1], ''], [f[3], '_Italic'], [f[5], '_Bold'], [f[7], '_Bold_Italic']]
    for (const [idx, suf] of styles) {
      if (typeof idx !== 'number' || idx < 0 || !files[idx]) continue
      jobs.push(loadFontFile(files[idx]).then((binary) => ({ fileName: f[0] + suf + '.ttf', binary })).catch(() => null))
    }
  }
  Promise.all(jobs).then((r) => cb(r.filter((x): x is { fileName: string; binary: Uint8Array } => !!x)))
}

let ready: Promise<any> | null = null
function init(): Promise<any> {
  if (!ready) {
    ready = (async () => {
      if (!W.__fonts_infos) await loadScript(V + 'sdkjs/common/AllFonts.js')
      if (!W.AscCommon || !W.AscCommon.x2t) await loadScript(V + 'sdkjs/common/wasm/x2t/x2t_helper.js')
      W.AscCommon.fetchFonts = fetchFonts
      W.AscCommon.x2t.SCRIPT_PATH = V + 'sdkjs/common/wasm/x2t/x2t.js'
      return W.AscCommon.x2t
    })()
    ready.catch(() => { ready = null })
  }
  return ready
}

let chain: Promise<unknown> = Promise.resolve()

export function convertFile(buffer: ArrayBuffer, fromExt: string, toExt: string): Promise<ArrayBuffer> {
  const from = fromExt.toLowerCase()
  const to = toExt.toLowerCase()
  if (from === to) return Promise.resolve(buffer)
  const run = async (): Promise<ArrayBuffer> => {
    const x2t = await init()
    wantFonts = to === 'pdf'
    const r = await x2t._convertDocument({ binary: new Uint8Array(buffer.slice(0)), fileName: 'doc', fileExt: from, targetExt: to })
    const out: Uint8Array | undefined = r instanceof Uint8Array ? r : r && (r.data || r.binary || r.result)
    if (!out || !out.length) throw new Error('Konversi ' + from + ' ke ' + to + ' tidak menghasilkan berkas')
    if (to === 'pdf' && String.fromCharCode(out[0], out[1], out[2], out[3]) !== '%PDF') throw new Error('Hasil PDF tidak valid')
    return out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength) as ArrayBuffer
  }
  const p = chain.then(run, run)
  chain = p.catch(() => undefined)
  return p
}
