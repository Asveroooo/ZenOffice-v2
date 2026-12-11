import { createRoot } from 'react-dom/client'
import { Dialog } from './Dialog'
import { tr } from './tx'

// ZCLOUD-6: dialog konflik simpan ke awan (Timpa atau Batal), memakai komponen Dialog yang sudah ada
export function askCloudConflict(name: string): Promise<'overwrite' | 'cancel'> {
  return new Promise((resolve) => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const root = createRoot(host)
    let done = false
    const finish = (v: 'overwrite' | 'cancel') => {
      if (done) return
      done = true
      root.render(<Dialog spec={null} onDismiss={() => {}} />)
      setTimeout(() => {
        root.unmount()
        host.remove()
      }, 400)
      resolve(v)
    }
    root.render(
      <Dialog
        spec={{
          title: tr('cloudConflictT'),
          text: tr('cloudConflictX', { n: name }),
          actions: [
            { label: tr('cloudCancel'), tone: 'plain', onClick: () => finish('cancel') },
            { label: tr('cloudOverwrite'), tone: 'danger', onClick: () => finish('overwrite') },
          ],
        }}
        onDismiss={() => finish('cancel')}
      />,
    )
  })
}
