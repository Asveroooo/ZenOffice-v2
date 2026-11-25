import { PDFDocument } from 'pdf-lib'
import type { OfficeEditor, SaveResult } from 'oo-offline'

export type PdfEditorOptions = {
  buffer: ArrayBuffer
  title: string
}

export async function createPdfEditor(opts: PdfEditorOptions): Promise<OfficeEditor> {
  const base = opts.buffer.slice(0)
  const first = await PDFDocument.load(base)
  const pages = first.getPageCount()
  if (pages === 0) throw new Error('PDF tanpa halaman')
  let destroyed = false

  return {
    async save(): Promise<SaveResult> {
      if (destroyed) throw new Error('Editor PDF sudah ditutup')
      const doc = await PDFDocument.load(base)
      const bytes = await doc.save()
      const check = await PDFDocument.load(bytes)
      if (check.getPageCount() !== pages) {
        throw new Error(`Jumlah halaman berubah: ${pages} jadi ${check.getPageCount()}`)
      }
      const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
      return { buffer, fileName: opts.title, fileType: 'pdf' }
    },
    destroy() {
      destroyed = true
    },
    getDocEditor() {
      return null
    }
  }
}
