export function zsToast(msg: string, ms = 3000): void {
  const d = document.createElement('div')
  d.textContent = msg
  d.setAttribute('role', 'status')
  d.style.cssText =
    'position:fixed;left:50%;bottom:56px;transform:translateX(-50%) translateY(8px);z-index:100000;background:#2b2b2b;color:#fff;padding:9px 16px;border-radius:8px;font:13px system-ui,sans-serif;max-width:80vw;box-shadow:0 6px 20px rgba(0,0,0,.3);opacity:0;transition:opacity .2s ease,transform .2s ease;pointer-events:none'
  document.body.appendChild(d)
  window.requestAnimationFrame(() => {
    d.style.opacity = '1'
    d.style.transform = 'translateX(-50%) translateY(0)'
  })
  window.setTimeout(() => {
    d.style.opacity = '0'
    window.setTimeout(() => d.remove(), 250)
  }, ms)
}
