import { useEffect, useState } from 'react'
import { LanguageSwitcher } from './i18n'
import { lastSaveDir, rememberSaveDir } from './nativeFiles'
import { PROFILE_COLORS, getProfile, initials, setProfile } from './profile'
import { SCALES, getScale, setScale } from './uiScale'

type Sec = 'profile' | 'appearance' | 'language' | 'files'
const SECS: { k: Sec; label: string }[] = [
  { k: 'profile', label: 'Profile' },
  { k: 'appearance', label: 'Appearance' },
  { k: 'language', label: 'Language' },
  { k: 'files', label: 'Files' }
]

export function ZenSettings(props: { open: boolean; onClose: () => void }) {
  const { open, onClose } = props
  const [sec, setSec] = useState<Sec>('profile')
  const [name, setName] = useState('')
  const [color, setColor] = useState(PROFILE_COLORS[0])
  const [scale, setSc] = useState(1)
  const [dir, setDir] = useState('')
  const [msg, setMsg] = useState('')

  useEffect(() => {
    if (!open) return
    const p = getProfile()
    setName(p.name)
    setColor(p.color)
    setSc(getScale())
    setDir(lastSaveDir())
    setMsg('')
  }, [open])

  useEffect(() => {
    if (!open) return
    const f = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [open, onClose])

  if (!open) return null

  function saveProfile() {
    const n = name.trim().slice(0, 40)
    if (!n) {
      setMsg('Name cannot be empty')
      return
    }
    setProfile({ name: n, color })
    setName(n)
    setMsg('Saved. Applies to editors you open next.')
  }

  function saveDir() {
    const d = dir.trim().replace(/^\/+|\/+$/g, '')
    if (!d) {
      setMsg('Folder cannot be empty')
      return
    }
    rememberSaveDir(d)
    setDir(d)
    setMsg('Saved')
  }

  return (
    <div className="zs-modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="zs-modal" role="dialog" aria-label="Settings">
        <nav className="zs-modal-nav">
          <h2>Settings</h2>
          {SECS.map((x) => (
            <button
              key={x.k}
              type="button"
              className={sec === x.k ? 'on' : ''}
              onClick={() => {
                setSec(x.k)
                setMsg('')
              }}
            >
              {x.label}
            </button>
          ))}
        </nav>
        <div className="zs-modal-body">
          <div className="zs-modal-head">
            <h3>{SECS.find((x) => x.k === sec)?.label}</h3>
            <button type="button" className="zs-x" aria-label="Close" onClick={onClose}>
              ×
            </button>
          </div>
          <div className="zs-modal-scroll">
            {sec === 'profile' && (
              <>
                <div className="zs-prof-prev">
                  <span className="zs-avatar big" style={{ background: color }}>
                    {initials(name)}
                  </span>
                  <p className="zs-hint">This name shows in comments, track changes and the editor header.</p>
                </div>
                <div className="zs-field">
                  <label htmlFor="zs-name">Display name</label>
                  <input id="zs-name" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
                </div>
                <div className="zs-field">
                  <label>Avatar color</label>
                  <div className="zs-swatches">
                    {PROFILE_COLORS.map((c) => (
                      <button key={c} type="button" className={color === c ? 'on' : ''} style={{ background: c }} aria-label={c} onClick={() => setColor(c)} />
                    ))}
                  </div>
                </div>
                <button type="button" className="zs-primary" onClick={saveProfile}>
                  Save profile
                </button>
              </>
            )}
            {sec === 'appearance' && (
              <div className="zs-field">
                <label>UI scale</label>
                <div className="zs-chips">
                  {SCALES.map((v) => (
                    <button
                      key={v}
                      type="button"
                      className={scale === v ? 'on' : ''}
                      onClick={() => {
                        setScale(v)
                        setSc(v)
                      }}
                    >
                      {Math.round(v * 100)}%
                    </button>
                  ))}
                </div>
              </div>
            )}
            {sec === 'language' && (
              <div className="zs-field">
                <label>Interface language</label>
                <LanguageSwitcher />
              </div>
            )}
            {sec === 'files' && (
              <>
                <div className="zs-field">
                  <label htmlFor="zs-dir">Default save folder</label>
                  <input id="zs-dir" value={dir} onChange={(e) => setDir(e.target.value)} />
                </div>
                <button type="button" className="zs-primary" onClick={saveDir}>
                  Save folder
                </button>
              </>
            )}
            {msg && <p className="zs-msg">{msg}</p>}
          </div>
        </div>
      </div>
    </div>
  )
}
