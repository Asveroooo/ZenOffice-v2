// ZO-SHARE: kirim berkas ke aplikasi lain lewat daftar Share Android
export async function zoShareFile(name: string, buffer: ArrayBuffer): Promise<void> {
  const c = (window as any).Capacitor
  if (!c || typeof c.nativePromise !== 'function') throw new Error('Native tidak tersedia')
  const bytes = new Uint8Array(buffer)
  let s = ''
  const CH = 0x8000
  for (let i = 0; i < bytes.length; i += CH) {
    s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH) as unknown as number[])
  }
  await c.nativePromise('FileSave', 'share', { name, data: btoa(s) })
}
