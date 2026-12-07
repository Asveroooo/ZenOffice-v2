import { useEffect, useRef, useState } from 'react'
import { tr, useTx } from './tx'
import { useMountTransition } from './useMountTransition'
import { zcImgAdded, zcImgPin, zcImgDone } from './zcTutorImgs'

// ZCT-2: dialog tutor Zotero Connector (5 slide, geser, animasi buka-tutup)
const STORE = 'https://chromewebstore.google.com/detail/zotero-connector/ekhagklcjbdpajgpjgmbionohlpdbjgc'
const ELIXIR = 'https://github.com/SF-FLAM/ElixirBrowser'
const LAST = 4

function openUrl(u: string) {
  try {
    window.open(u, '_blank')
  } catch {
    /* tanpa cadangan */
  }
}

function Card(props: { name: string; desc: string; btn?: string; onBtn?: () => void }) {
  return (
    <div className="zct-card">
      <div>
        <div className="zct-bn">{props.name}</div>
        <div className="zct-bd">{props.desc}</div>
      </div>
      {props.btn && props.onBtn ? (
        <button type="button" className="zct-mini" onClick={props.onBtn}>
          {props.btn}
        </button>
      ) : null}
    </div>
  )
}

export function ZcTutorial(props: { open: boolean; onClose: () => void }) {
  useTx()
  const { mounted, visible } = useMountTransition(props.open, 220)
  const [i, setI] = useState(0)
  const [dir, setDir] = useState(1)
  const x0 = useRef<number | null>(null)
  useEffect(() => {
    if (props.open) {
      setI(0)
      setDir(1)
    }
  }, [props.open])
  if (!mounted) return null

  const head = [tr('zctS1T'), tr('zctS2T'), tr('zctS3T'), tr('zctS4T'), tr('zctS5T')]
  const body = [tr('zctS1B'), tr('zctS2B'), tr('zctS3B'), tr('zctS4B'), tr('zctS5B')]
  const imgs = [zcImgAdded, zcImgAdded, zcImgPin, zcImgDone]

  const go = (d: number) => {
    const n = Math.min(LAST, Math.max(0, i + d))
    if (n !== i) {
      setDir(d)
      setI(n)
    }
  }
  const jump = (n: number) => {
    if (n !== i) {
      setDir(n > i ? 1 : -1)
      setI(n)
    }
  }
  const up = (x: number) => {
    if (x0.current === null) return
    const dx = x - x0.current
    x0.current = null
    if (Math.abs(dx) < 48) return
    const rtl = document.documentElement.dir === 'rtl'
    const fwd = rtl ? dx > 0 : dx < 0
    go(fwd ? 1 : -1)
  }

  return (
    <div className={`zct-back${visible ? ' in' : ''}`} onClick={props.onClose}>
      <div className="zct" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="zct-top">
          <span className="zct-step">{tr('zctSlide', { n: String(i + 1) })} / {LAST + 1}</span>
          <button type="button" className="zct-x" aria-label={tr('zctClose')} onClick={props.onClose}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        <div
          className="zct-stage"
          onPointerDown={(e) => {
            x0.current = e.clientX
          }}
          onPointerUp={(e) => up(e.clientX)}
          onPointerCancel={() => {
            x0.current = null
          }}
        >
          <div key={i} className={`zct-slide${dir < 0 ? ' bk' : ''}`}>
            {i === 4 ? (
              <div className="zct-hero">
                <div className="zct-z">Z</div>
              </div>
            ) : null}
            <h3 className="zct-h">{head[i]}</h3>
            <p className="zct-p">{body[i]}</p>
            {i === 0 ? (
              <>
                <Card name="Elixir Browser" desc={tr('zctElx')} btn={tr('zctGet')} onBtn={() => openUrl(ELIXIR)} />
                <Card name="Quetta" desc={tr('zctQut')} />
                <Card name="Microsoft Edge" desc={tr('zctOk')} />
                <Card name="Vivaldi" desc={tr('zctOk')} />
                <div className="zct-warn">{tr('zctNo')}</div>
              </>
            ) : null}
            {i >= 1 && i <= 3 ? <img className="zct-img" src={imgs[i]} alt={head[i]} draggable={false} /> : null}
          </div>
        </div>
        <div className="zct-dots">
          {[0, 1, 2, 3, 4].map((k) => (
            <button
              key={k}
              type="button"
              className={`zct-dot${k === i ? ' on' : ''}`}
              aria-label={tr('zctSlide', { n: String(k + 1) })}
              onClick={() => jump(k)}
            />
          ))}
        </div>
        <div className="zct-foot">
          <button type="button" className="zct-btn" disabled={i === 0} onClick={() => go(-1)}>
            {tr('zctBack')}
          </button>
          {i < LAST ? (
            <button type="button" className="zct-btn pri" onClick={() => go(1)}>
              {tr('zctNext')}
            </button>
          ) : (
            <button type="button" className="zct-btn pri" onClick={() => openUrl(STORE)}>
              {tr('zctInstall')}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
