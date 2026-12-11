import type { SaveResult } from './types'

const STREAM_TYPE = 'onlyoffice-file-stream'
const SAVE_TIMEOUT_MS = 60000

type DownloadFn = (data: ArrayBuffer | Uint8Array, fileName: string, mime?: string) => void

function findEditorIframe(container: HTMLElement): HTMLIFrameElement | null {
  return container.querySelector('iframe')
}

function setStreamFlagOnFrame(frame: HTMLIFrameElement | null, value: boolean): void {
  if (value) window.OO_FILE_STREAM_ONLY = true
  else delete window.OO_FILE_STREAM_ONLY
  if (!frame || !frame.contentWindow) return
  try {
    if (value) frame.contentWindow.OO_FILE_STREAM_ONLY = true
    else delete frame.contentWindow.OO_FILE_STREAM_ONLY
  } catch {
    /* ignore cross-origin */
  }
}

/**
 * 离线产物里 _downloadAsFromLocal 直接走 DownloadFileFromBytes，不会发 file-stream。
 * 在编辑器帧内 hook：始终 postMessage；仅当 OO_FILE_STREAM_ONLY 时跳过浏览器下载
 *（供宿主 imperative save 使用）。平时不置位，以便文件菜单「下载为」正常落盘。
 */
function hookDownloadInFrame(frame: HTMLIFrameElement): boolean {
  try {
    const win = frame.contentWindow as Window & {
      AscCommon?: { DownloadFileFromBytes?: DownloadFn }
    }
    if (!win || !win.AscCommon || typeof win.AscCommon.DownloadFileFromBytes !== 'function') {
      return false
    }
    const original = win.AscCommon.DownloadFileFromBytes
    if ((original as DownloadFn & { __ooHooked?: boolean }).__ooHooked) return true

    const hooked: DownloadFn & { __ooHooked?: boolean } = function (data, fileName, mime) {
      let buffer: ArrayBuffer
      if (data instanceof ArrayBuffer) {
        buffer = data.slice(0)
      } else {
        const copy = new Uint8Array(data.byteLength)
        copy.set(data)
        buffer = copy.buffer
      }
      const ext = String(fileName || '').split('.').pop() || ''
      const payload = {
        type: STREAM_TYPE,
        fileName,
        fileType: ext.toLowerCase(),
        buffer
      }
      try {
        win.parent.postMessage(payload, '*', [buffer])
      } catch {
        win.parent.postMessage({ ...payload, buffer: buffer.slice(0) }, '*')
      }
      // 仅宿主 save() 期间吞掉浏览器下载；文件菜单下载仍走 original
      if (win.OO_FILE_STREAM_ONLY === true || window.OO_FILE_STREAM_ONLY === true) {
        return
      }
      const sa = (window as unknown as { __ooSaveAs?: (d: unknown, n: string, m?: string, fb?: () => void) => boolean }).__ooSaveAs
      if (typeof sa === 'function' && sa(data, fileName, mime, () => original.call(win.AscCommon, data, fileName, mime)) === true) return
      original.call(win.AscCommon, data, fileName, mime)
    }
    hooked.__ooHooked = true
    win.AscCommon.DownloadFileFromBytes = hooked
    return true
  } catch {
    return false
  }
}

/** 挂载后周期性尝试 hook；不永久打开 OO_FILE_STREAM_ONLY */
function ooToast(e: KeyboardEvent, text: string): void {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const w = e.view as any
    const d: Document = w.document
    let t = d.getElementById('oo-key-toast') as HTMLElement | null
    if (!t) {
      t = d.createElement('div')
      t.id = 'oo-key-toast'
      t.style.cssText = 'position:fixed;top:8px;right:8px;z-index:2147483647;background:#000d;color:#ff8;font:13px monospace;padding:4px 8px;border-radius:6px;pointer-events:none;white-space:pre'
      d.body.appendChild(t)
    }
    const el = t
    const where = String(w.location.pathname).split('/').slice(-3, -1).join('/')
    el.textContent = where + ' ' + text
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const anyEl = el as any
    w.clearTimeout(anyEl.__h)
    anyEl.__h = w.setTimeout(() => { el.textContent = '' }, 2500)
  } catch {
    /* ignore */
  }
}

// OO-KEYS3: shortcut sadar-editor (Word/Sheet/Slide)
function ctrlAction(e: KeyboardEvent): boolean {
  try {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return false
    if ((e as unknown as { __ooFixed?: boolean }).__ooFixed) return false
    let k = String(e.key || '').toLowerCase()
    if (k.length !== 1) {
      const m = /^Key([A-Z])$/.exec(String(e.code || ''))
      k = m ? m[1].toLowerCase() : ''
    }
    if (!k) return false
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const w = e.view as any
    const ed = w && w.Asc && (w.Asc.editor || w.editor)
    if (!ed) { ooToast(e, 'ctrl+' + k + ' TIDAK ADA editor (Asc.editor)'); return false }
    const d: Document = w.document
    const click = (ids: string[]): boolean => {
      for (const id of ids) {
        const el = d.getElementById(id)
        if (!el) continue
        const b = (el.tagName === 'BUTTON' ? el : el.querySelector('button') || el) as HTMLElement
        if (b.classList.contains('disabled') || el.classList.contains('disabled')) continue
        b.click()
        return true
      }
      return false
    }
    const call = (names: string[]): boolean => {
      for (const n of names) {
        if (typeof ed[n] === 'function') { ed[n](); return true }
      }
      return false
    }
    let ok = false
    if (!e.shiftKey && k === 'b') ok = click(['id-toolbar-btn-bold'])
    else if (!e.shiftKey && k === 'i') ok = click(['id-toolbar-btn-italic'])
    else if (!e.shiftKey && k === 'u') ok = click(['id-toolbar-btn-underline'])
    else if (k === 'z' && !e.shiftKey) ok = call(['Undo', 'asc_Undo', 'asc_undo']) || click(['id-toolbar-btn-undo', 'id-toolbar-btn-undo-header'])
    else if (k === 'y' || (k === 'z' && e.shiftKey)) ok = call(['Redo', 'asc_Redo', 'asc_redo']) || click(['id-toolbar-btn-redo', 'id-toolbar-btn-redo-header'])
    else if (k === 'a' && !e.shiftKey) ok = call(['asc_EditSelectAll', 'asc_selectAll'])
    void ooToast
    if (ok) {
      e.preventDefault()
      e.stopImmediatePropagation()
    }
    return ok
  } catch {
    return false
  }
}

function fixKeys(e: KeyboardEvent): void {
  try {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return
    if ((e as unknown as { __ooFixed?: boolean }).__ooFixed) return
    let ch = String(e.key || '')
    if (ch.length !== 1 || !/[a-z]/i.test(ch)) {
      const m = /^Key([A-Z])$/.exec(String(e.code || ''))
      ch = m ? m[1] : ''
    }
    if (!ch) return
    ch = ch.toLowerCase()
    if (ch === 's' || ch === 'c' || ch === 'v' || ch === 'x') return
    const want = ch.toUpperCase().charCodeAt(0)
    console.log('[oo-key] ctrl+' + ch, 'keyCode=' + e.keyCode, 'which=' + e.which, 'code=' + e.code)
    if (e.keyCode === want) return
    const W = ((e.view as unknown) as typeof window) || window
    const ne = new W.KeyboardEvent('keydown', {
      key: e.key, code: e.code, ctrlKey: e.ctrlKey, metaKey: e.metaKey,
      shiftKey: e.shiftKey, altKey: false, bubbles: true, cancelable: true, composed: true
    })
    Object.defineProperty(ne, 'keyCode', { get: () => want })
    Object.defineProperty(ne, 'which', { get: () => want })
    Object.defineProperty(ne, '__ooFixed', { value: true })
    e.preventDefault()
    e.stopImmediatePropagation()
    if (e.target) (e.target as EventTarget).dispatchEvent(ne)
  } catch {
    /* ignore */
  }
}

function hookNativeClicks(frame: HTMLIFrameElement, host: HTMLElement): void {
  const emit = (type: string, detail: Record<string, unknown>) => {
    host.dispatchEvent(new CustomEvent(type, { detail }))
  }
  try {
    const win = frame.contentWindow as any
    const doc = frame.contentDocument as any
    if (!win || !doc || doc.__ooClickHooked) return
    doc.__ooClickHooked = true
    const SKIP = /save-?as|save-?copy|download|autosave|auto-save|recover|chb|cmb|txt/i
    doc.addEventListener(
      'click',
      (e: Event) => {
        let el = e.target as HTMLElement | null
        for (let i = 0; el && i < 5; i++, el = el.parentElement) {
          const cls = typeof el.className === 'string' ? el.className : ''
          const key = (el.id || '') + ' ' + cls
          if (/save/i.test(key) && !SKIP.test(key)) {
            e.preventDefault()
            e.stopPropagation()
            emit('oo-native-save', { from: el.id || cls })
            return
          }
        }
      },
      true
    )
    doc.addEventListener(
      'keydown',
      (e: KeyboardEvent) => {
        if (ctrlAction(e)) return
        fixKeys(e)
        if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && String(e.key).toLowerCase() === 's') {
          e.preventDefault()
          e.stopPropagation()
          emit('oo-native-save', { from: 'Ctrl+S' })
        }
      },
      true
    )
  } catch {
    /* ignore */
  }
}

function hookNativeSave(frame: HTMLIFrameElement, host: HTMLElement): string | null {
  const emit = (type: string, detail: Record<string, unknown>) => {
    host.dispatchEvent(new CustomEvent(type, { detail }))
  }
  try {
    const win = frame.contentWindow as any
    if (!win) return null
    const safe = (f: () => any) => { try { return f() } catch { return undefined } }
    const cands: [string, any][] = [
      ['Asc.editor', safe(() => win.Asc && win.Asc.editor)],
      ['editor', safe(() => win.editor)],
      ['DE', safe(() => win.DE.getController('Main').api)],
      ['SSE', safe(() => win.SSE.getController('Main').api)],
      ['PE', safe(() => win.PE.getController('Main').api)],
      ['PDFE', safe(() => win.PDFE.getController('Main').api)]
    ]
    for (const [name, api] of cands) {
      if (api && typeof api.asc_Save === 'function') {
        if (api.asc_Save.__ooHooked) return name
        const fn: any = function () {
          emit('oo-native-save', { from: 'asc_Save' })
        }
        fn.__ooHooked = true
        api.asc_Save = fn
        emit('oo-native-save-hooked', { how: name })
        return name
      }
    }
  } catch {
    /* ignore */
  }
  return null
}

// ZAT-1 ZAT-2 ZAT-3: toggle Simpan otomatis di kiri tombol simpan header, sama dengan kotak centang di Pengaturan Lanjut
const AS_PREFIX: Record<string, string> = {"documenteditor": "de", "spreadsheeteditor": "sse", "presentationeditor": "pe", "pdfeditor": "pdfe"}
const AS_COLOR: Record<string, string> = { documenteditor: '#2f6fdb', spreadsheeteditor: '#1f9d55', presentationeditor: '#e8743b', pdfeditor: '#e05555' }

function hookAutosaveToggle(frame: HTMLIFrameElement, host: HTMLElement): void {
  try {
    const win = frame.contentWindow as any
    const doc = frame.contentDocument as any
    if (!win || !doc || doc.__ooAsDone) return
    const safe = (f: () => any) => { try { return f() } catch { return undefined } }
    const path = String(safe(() => win.location.pathname) || '')
    let prefix = ''
    let color = '#3b82f6'
    for (const k in AS_PREFIX) {
      if (path.indexOf('/' + k + '/') >= 0) { prefix = AS_PREFIX[k]; color = AS_COLOR[k] || color }
    }
    if (!prefix) return
    const slot = doc.getElementById('slot-btn-dt-save')
    const C = win.Common
    if (!slot || !slot.parentNode || !C || !C.localStorage || !C.Utils || !C.Utils.InternalSettings) return
    const api = [
      safe(() => win.Asc && win.Asc.editor),
      safe(() => win.editor),
      safe(() => win.DE.getController('Main').api),
      safe(() => win.SSE.getController('Main').api),
      safe(() => win.PE.getController('Main').api),
      safe(() => win.PDFE.getController('Main').api)
    ].find((a: any) => a && typeof a.asc_setAutoSaveGap === 'function')
    if (!api) return
    const key = prefix + '-settings-autosave'
    const cur = safe(() => C.Utils.InternalSettings.get(key))
    if (cur === undefined || cur === null) return
    const isOn = (v: any) => parseInt(String(v), 10) !== 0
    const label = host.getAttribute('data-oo-as-label') || 'Autosave'
    const txOn = host.getAttribute('data-oo-as-on') || 'On'
    const txOff = host.getAttribute('data-oo-as-off') || 'Off'
    const css = [
      '#ooAsSw{display:inline-flex;align-items:center;gap:6px;height:32px;margin:0 4px 0 -8px;padding:0 4px;cursor:pointer;opacity:0;transition:opacity .2s ease;outline:none;-webkit-tap-highlight-color:transparent;user-select:none}',
      '#ooAsSw.oo-as-in{opacity:1}',
      '#ooAsSw .oo-as-lb{font-size:12px;line-height:1;white-space:nowrap;color:var(--text-normal,inherit)}',
      '#ooAsSw .oo-as-tr{position:relative;display:grid;align-items:center;justify-items:center;min-width:44px;height:20px;padding:0 6px 0 22px;box-sizing:border-box;border-radius:10px;background:#8a8f98;transition:background .16s ease,padding .16s ease}',
      '#ooAsSw .oo-as-tx{grid-area:1/1;font-size:10px;font-weight:700;line-height:1;white-space:nowrap;color:#fff;transition:opacity .16s ease}',
      '#ooAsSw .oo-as-on{opacity:0}',
      '#ooAsSw .oo-as-kn{position:absolute;top:3px;left:3px;width:14px;height:14px;border-radius:50%;background:#fff;transition:left .16s ease}',
      '#ooAsSw[aria-checked="true"] .oo-as-tr{background:' + color + ';padding:0 22px 0 6px}',
      '#ooAsSw[aria-checked="true"] .oo-as-on{opacity:1}',
      '#ooAsSw[aria-checked="true"] .oo-as-off{opacity:0}',
      '#ooAsSw[aria-checked="true"] .oo-as-kn{left:calc(100% - 17px)}',
      '#ooAsSw:focus-visible .oo-as-tr{box-shadow:0 0 0 2px ' + color + '66}',
      '@media (max-width:700px){#ooAsSw .oo-as-lb{display:none}}'
    ].join('')
    const st = doc.createElement('style')
    st.textContent = css
    ;(doc.head || doc.documentElement).appendChild(st)
    const el = doc.createElement('div')
    el.id = 'ooAsSw'
    el.setAttribute('role', 'switch')
    el.setAttribute('tabindex', '0')
    el.setAttribute('aria-label', label)
    el.setAttribute('title', label)
    const lb = doc.createElement('span')
    lb.className = 'oo-as-lb'
    lb.textContent = label
    const tr = doc.createElement('span')
    tr.className = 'oo-as-tr'
    const a = doc.createElement('span')
    a.className = 'oo-as-tx oo-as-on'
    a.textContent = txOn
    const b = doc.createElement('span')
    b.className = 'oo-as-tx oo-as-off'
    b.textContent = txOff
    const kn = doc.createElement('i')
    kn.className = 'oo-as-kn'
    tr.appendChild(a)
    tr.appendChild(b)
    tr.appendChild(kn)
    el.appendChild(lb)
    el.appendChild(tr)
    const set = (on: boolean) => { // ZTOAST-1: status autosave dibaca EditorPage untuk menyembunyikan toast simpan
      el.setAttribute('aria-checked', on ? 'true' : 'false')
      host.setAttribute('data-oo-as-state', on ? '1' : '0')
    }
    set(isOn(cur))
    const toggle = () => {
      const n = el.getAttribute('aria-checked') === 'true' ? 0 : 1
      safe(() => C.localStorage.setItem(key, n))
      safe(() => C.Utils.InternalSettings.set(key, n))
      safe(() => api.asc_setAutoSaveGap(n))
      set(n === 1)
    }
    el.addEventListener('click', toggle)
    el.addEventListener('keydown', (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle() }
    })
    const orig = api.asc_setAutoSaveGap
    if (!orig.__ooAs) {
      const f: any = function (this: any, ...args: any[]) {
        const r = orig.apply(this, args)
        if (args[0] !== undefined) safe(() => set(isOn(args[0])))
        return r
      }
      f.__ooAs = true
      api.asc_setAutoSaveGap = f
    }
    slot.parentNode.insertBefore(el, slot)
    doc.__ooAsDone = true
    win.requestAnimationFrame(() => el.classList.add('oo-as-in'))
  } catch {
    /* ignore */
  }
}

export function prepareSaveStream(container: HTMLElement): () => void {
  let attempts = 0
  const timer = window.setInterval(() => {
    attempts += 1
    const frame = findEditorIframe(container)
    if (frame) hookDownloadInFrame(frame)
    if (frame) hookNativeSave(frame, container)
    if (frame) hookNativeClicks(frame, container)
    if (frame) hookAutosaveToggle(frame, container) // ZAT-1
    if (attempts > 150) window.clearInterval(timer)
  }, 200)

  return () => window.clearInterval(timer)
}

/** 宿主 imperative save 前打开流模式，结束后务必 close */
export function beginFileStreamCapture(container: HTMLElement): () => void {
  const frame = findEditorIframe(container)
  if (frame) hookDownloadInFrame(frame)
  setStreamFlagOnFrame(frame, true)
  return () => setStreamFlagOnFrame(findEditorIframe(container), false)
}

export function waitForFileStream(requestId: string, timeoutMs = SAVE_TIMEOUT_MS): Promise<SaveResult> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      window.removeEventListener('message', onMessage)
      reject(new Error(`保存超时（${timeoutMs}ms），未收到 ${STREAM_TYPE}`))
    }, timeoutMs)

    function onMessage(event: MessageEvent) {
      const data = event.data
      if (!data || data.type !== STREAM_TYPE) return
      if (!data.buffer) {
        window.clearTimeout(timer)
        window.removeEventListener('message', onMessage)
        reject(new Error('未获取到文件流'))
        return
      }
      window.clearTimeout(timer)
      window.removeEventListener('message', onMessage)
      resolve({
        buffer: data.buffer as ArrayBuffer,
        fileName: String(data.fileName || ''),
        fileType: String(data.fileType || '')
      })
    }

    window.addEventListener('message', onMessage)
  })
}
