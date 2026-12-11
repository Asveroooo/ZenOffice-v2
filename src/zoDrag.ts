import type { PointerEvent as RPE } from 'react'

// ZDRAG-1: seret berkas dari daftar ke aplikasi lain (native startDragAndDrop, lihat FileSavePlugin)
const LONG_MS = 450
const MOVE_PX = 8
const MAX_BYTES = 40 * 1024 * 1024
let blockUntil = 0

interface Gest { x: number; y: number; type: string; timer: number; fired: boolean }
let cur: Gest | null = null
export let zoDragFile: any = null // ZDROP-2: berkas yang sedang diseret

function cap(): any {
  const c = (window as any).Capacitor
  if (!c || typeof c.nativePromise !== 'function') return null
  if (typeof c.isNativePlatform === 'function' && !c.isNativePlatform()) return null
  return c
}

function b64(buf: any): string {
  const u = new Uint8Array(buf)
  let s = ''
  for (let i = 0; i < u.length; i += 0x8000) {
    s += String.fromCharCode.apply(null, Array.from(u.subarray(i, i + 0x8000)) as any)
  }
  return btoa(s)
}

async function fire(g: Gest, name: string, read: () => Promise<any>): Promise<void> {
  if (g.fired) return
  g.fired = true
  blockUntil = Date.now() + 1500
  const c = cap()
  if (!c) return
  try {
    const buf = await read()
    if (!buf || buf.byteLength > MAX_BYTES) return
    await c.nativePromise('FileSave', 'dragPrepare', { name, data: b64(buf) })
    try { window.getSelection()?.removeAllRanges() } catch (e) { /* abaikan */ }
    await c.nativePromise('FileSave', 'dragStart', {})
    blockUntil = Date.now() + 600
  } catch (e) {
    console.error('zoDrag', e)
  }
}

function clear(): void {
  if (cur) {
    window.clearTimeout(cur.timer)
    cur = null
  }
}

export function zoDragProps(f: any, read: () => Promise<any>): any {
  return {
    onPointerDown: (e: RPE) => {
      if (!cap()) return
      if (e.pointerType === 'mouse' && e.button !== 0) return
      clear()
      const g: Gest = { x: e.clientX, y: e.clientY, type: e.pointerType, timer: 0, fired: false }
      if (e.pointerType !== 'mouse') {
        g.timer = window.setTimeout(() => { void fire(g, f.name, read) }, LONG_MS)
      }
      cur = g
      zoDragFile = f // ZDROP-2
    },
    onPointerMove: (e: RPE) => {
      const g = cur
      if (!g || g.fired) return
      if (Math.hypot(e.clientX - g.x, e.clientY - g.y) < MOVE_PX) return
      if (g.type === 'mouse') {
        if (e.buttons === 1) void fire(g, f.name, read)
        else clear()
      } else {
        clear()
      }
    },
    onPointerUp: () => clear(),
    onPointerCancel: () => clear(),
    onClickCapture: (e: any) => {
      if (Date.now() < blockUntil) { e.preventDefault(); e.stopPropagation() }
    },
    onContextMenu: (e: any) => {
      if (Date.now() < blockUntil) e.preventDefault()
    },
  }
}
