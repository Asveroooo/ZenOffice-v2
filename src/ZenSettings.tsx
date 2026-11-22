import { useEffect, useState, type CSSProperties } from 'react'
import { lastSaveDir, rememberSaveDir } from './nativeFiles'
import { PROFILE_COLORS, getProfile, initials, photoFromFile, setProfile } from './profile'
import { clearRecents } from './recents'
import { clearRecentLog } from './recentLog'
import { clearRecentPaths } from './recentPath'
import { THEMES, type Theme } from './theme'
import { SCALES, getScale, setScale } from './uiScale'
import { useMountTransition } from './useMountTransition'

export type SettingsSection = 'profile' | 'appearance' | 'files' | 'data'
const SECS: { k: SettingsSection; label: string }[] = [
  { k: 'profile', label: 'Profile' },
  { k: 'appearance', label: 'Appearance' },
  { k: 'data', label: 'Data' }
]

export function ZenSettings(props: {
  open: boolean
  section: SettingsSection
  onClose: () => void
  theme: Theme
  setTheme: (t: Theme) => void
}) {
  const { open, section, onClose, theme, setTheme } = props
  const { mounted, visible } = useMountTransition(open, 260)
  const [sec, setSec] = useState<SettingsSection>(section === 'files' ? 'profile' : section)
  const [dirn, setDirn] = useState<'fwd' | 'back'>('fwd')
  const [name, setName] = useState('')
  const [color, setColor] = useState(PROFILE_COLORS[0])
  const [photo, setPhoto] = useState<string | undefined>(undefined)
  const [scale, setSc] = useState(1)
  const [dir, setDir] = useState('')
  const [msg, setMsg] = useState('')
  const [confirmClear, setConfirmClear] = useState(false)

  useEffect(() => {
    if (!open) return
    const p = getProfile()
    setSec(section === 'files' ? 'profile' : section)
    setDirn('fwd')
    setName(p.name)
    setColor(p.color)
    setPhoto(p.photo)
    setSc(getScale())
    setDir(lastSaveDir())
    setMsg('')
    setConfirmClear(false)
  }, [open, section])

  useEffect(() => {
    if (!open) return
    const f = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [open, onClose])

  if (!mounted) return null

  const idx = Math.max(0, SECS.findIndex((x) => x.k === sec))

  function go(k: SettingsSection) {
    const ni = SECS.findIndex((x) => x.k === k)
    setDirn(ni >= idx ? 'fwd' : 'back')
    setSec(k)
    setMsg('')
    setConfirmClear(false)
  }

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

  function refresh() {
    window.dispatchEvent(new Event('oo-recents-changed'))
    setMsg('Index refreshed')
  }

  async function clearAll() {
    if (!confirmClear) {
      setConfirmClear(true)
      return
    }
    try {
      await clearRecents()
      clearRecentLog()
      clearRecentPaths()
    } catch {}
    setConfirmClear(false)
    setMsg('Recent list cleared')
  }

  return (
    <div className={`zs-modal-bg${visible ? ' in' : ''}`} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="zs-modal" role="dialog" aria-label="Settings">
        <nav className="zs-modal-nav">
          <h2>Settings</h2>
          <div className="zs-modal-tabs">
            <i className="zs-nav-pill" style={{ transform: `translateY(${idx * 40}px)` }} />
            {SECS.map((x, i) => (
              <button key={x.k} type="button" className={sec === x.k ? 'on' : ''} style={{ '--i': i } as CSSProperties} onClick={() => go(x.k)}>
                {x.label}
              </button>
            ))}
          </div>
        </nav>
        <div className="zs-modal-body">
          <div className="zs-modal-head">
            <h3 key={sec} className="zs-h3">
              {SECS[idx].label}
            </h3>
            <button type="button" className="zs-x" aria-label="Close" onClick={onClose}>
              ×
            </button>
          </div>
          <div className="zs-modal-scroll">
            <div key={sec} className={`zs-pane ${dirn}`}>
              {sec === 'profile' && (
                <>
                  <div className="zs-prof-prev">
                    <span className="zs-avatar big" style={photo ? { backgroundImage: `url(${photo})`, backgroundSize: 'cover', backgroundPosition: 'center' } : { background: color }}>
                      {photo ? null : initials(name)}
                    </span>
                    <p className="zs-hint">This name shows in comments, track changes and the editor header.</p>
                  </div>
                  <div className="zs-field">
                    <label htmlFor="zs-name">Display name</label>
                    <input id="zs-name" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
                  </div>
                  <div className="zs-field">
                    <label>Photo</label>
                    <div className="zs-chips">
                      <button type="button" onClick={() => document.getElementById('zs-photo-in')?.click()}>
                        Choose photo
                      </button>
                      {photo && (
                        <button type="button" onClick={() => { setPhoto(undefined); setProfile({ photo: undefined }) }}>
                          Remove
                        </button>
                      )}
                      <input
                        id="zs-photo-in"
                        type="file"
                        accept="image/*"
                        hidden
                        onChange={(e) => {
                          const f = e.target.files?.[0]
                          e.target.value = ''
                          if (f) void photoFromFile(f).then((d) => { setPhoto(d); setProfile({ photo: d }) }).catch(() => {})
                        }}
                      />
                    </div>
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
                <>
                  <div className="zs-field">
                    <label>Interface theme</label>
                    <div className="zs-chips">
                      {THEMES.map((x) => (
                        <button key={x.value} type="button" className={theme === x.value ? 'on' : ''} onClick={() => setTheme(x.value)}>
                          {x.label}
                        </button>
                      ))}
                    </div>
                  </div>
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
                </>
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
              {sec === 'data' && (
                <div className="zs-chips">
                  <button type="button" onClick={refresh}>
                    Refresh index
                  </button>
                  <button type="button" className={`danger${confirmClear ? ' on' : ''}`} onClick={() => void clearAll()}>
                    {confirmClear ? 'Tap again to clear all recent' : 'Clear recent'}
                  </button>
                </div>
              )}
              {msg && <p className="zs-msg">{msg}</p>}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
