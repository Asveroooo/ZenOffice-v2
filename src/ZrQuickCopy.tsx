import { useMemo, useState } from 'react'
import { useTx } from './tx'
import { useLocale } from './i18n'
import { ZrSelect } from './ZrSelect'
import { BIB_STYLES, BIB_DEFAULT, BIB_LOCALES } from './zbStyles'

// ZQC-1: panel Export (Quick Copy) di Settings ZenRef, meniru Zotero. Baru menyimpan pengaturan.
const K = 'oo-web-local-zr-qc-'
type NoteFmt = 'mdrt' | 'md' | 'rt'

function rd(k: string, d: string): string {
  try {
    return window.localStorage.getItem(K + k) || d
  } catch {
    return d
  }
}

function wr(k: string, v: string): void {
  try {
    window.localStorage.setItem(K + k, v)
  } catch {
    /* abaikan */
  }
}

function okNum(v: string): boolean {
  return /^[0-9]+$/.test(v) && Number(v) >= 1
}

function Chk(props: { on: boolean; label: string; onChange: (v: boolean) => void }) {
  return (
    <label className="zl-ck">
      <input type="checkbox" checked={props.on} onChange={(e) => props.onChange(e.target.checked)} />
      <span>{props.label}</span>
    </label>
  )
}

export function ZrQuickCopy() {
  const tr = useTx()
  const { locale } = useLocale()
  const [style, setStyle] = useState<string>(() => {
    const v = rd('style', BIB_DEFAULT)
    return BIB_STYLES.some((s) => s.id === v) ? v : BIB_DEFAULT
  })
  const [lang, setLang] = useState<string>(() => {
    const v = rd('lang', 'en-US')
    return BIB_LOCALES.indexOf(v) >= 0 ? v : 'en-US'
  })
  const [html, setHtml] = useState<boolean>(() => rd('html', '0') === '1')
  const [nf, setNf] = useState<NoteFmt>(() => {
    const v = rd('nf', 'mdrt')
    return v === 'md' || v === 'rt' ? v : 'mdrt'
  })
  const [mdLinks, setMdLinks] = useState<boolean>(() => rd('mdl', '1') === '1')
  const [rtLinks, setRtLinks] = useState<boolean>(() => rd('rtl', '0') === '1')
  const [lim, setLim] = useState<string>(() => rd('lim', '50'))

  const styleOpts = useMemo(() => BIB_STYLES.map((s) => ({ v: s.id, label: s.title })), [])
  const langOpts = useMemo(
    () =>
      BIB_LOCALES.map((c) => {
        let label = c
        try {
          const n = new (Intl as any).DisplayNames([locale], { type: 'language' }).of(c)
          if (n) label = n + ' (' + c + ')'
        } catch {
          /* pakai kode bahasa */
        }
        return { v: c, label }
      }).sort((x, y) => x.label.localeCompare(y.label, locale)),
    [locale]
  )
  const nfOpts = [
    { v: 'mdrt', label: tr('zeNfMdRt') },
    { v: 'md', label: tr('zeNfMd') },
    { v: 'rt', label: tr('zeNfRt') }
  ]

  return (
    <>
      <h4 className="zl-ph">{tr('zlExport')}</h4>
      <p className="zl-qc-t">{tr('zeQuick')}</p>
      <p className="zl-qc-p">{tr('zeQcDesc')}</p>
      <p className="zl-qc-p">{tr('zeQcDesc2')}</p>

      <p className="zl-qc-f">{tr('zeItemFmt')}</p>
      <div className="zl-qc-r">
        <div className="zl-qc-s">
          <ZrSelect
            value={style}
            options={styleOpts}
            onChange={(v) => {
              setStyle(v)
              wr('style', v)
            }}
            label={tr('zeItemFmt')}
          />
        </div>
      </div>
      <div className="zl-qc-r">
        <span className="zl-qc-l">{tr('zeLang')}</span>
        <div className="zl-qc-s">
          <ZrSelect
            value={lang}
            options={langOpts}
            onChange={(v) => {
              setLang(v)
              wr('lang', v)
            }}
            label={tr('zeLang')}
          />
        </div>
        <Chk
          on={html}
          label={tr('zeAsHtml')}
          onChange={(v) => {
            setHtml(v)
            wr('html', v ? '1' : '0')
          }}
        />
      </div>

      <p className="zl-qc-f">{tr('zeNoteFmt')}</p>
      <div className="zl-qc-r">
        <div className="zl-qc-s">
          <ZrSelect
            value={nf}
            options={nfOpts}
            onChange={(v) => {
              const n: NoteFmt = v === 'md' || v === 'rt' ? v : 'mdrt'
              setNf(n)
              wr('nf', n)
            }}
            label={tr('zeNoteFmt')}
          />
        </div>
      </div>
      <div className="zl-qc-r">
        <span className="zl-qc-l">{tr('zeMd')}</span>
        <Chk
          on={mdLinks}
          label={tr('zeLinks')}
          onChange={(v) => {
            setMdLinks(v)
            wr('mdl', v ? '1' : '0')
          }}
        />
      </div>
      <div className="zl-qc-r">
        <span className="zl-qc-l">{tr('zeRt')}</span>
        <Chk
          on={rtLinks}
          label={tr('zeLinks')}
          onChange={(v) => {
            setRtLinks(v)
            wr('rtl', v ? '1' : '0')
          }}
        />
      </div>

      <div className="zl-qc-r zl-qc-lim">
        <span className="zl-qc-l">{tr('zeDis1')}</span>
        <input
          className="zl-qc-n"
          type="number"
          min={1}
          inputMode="numeric"
          value={lim}
          aria-label={tr('zeDis1')}
          onChange={(e) => {
            const v = e.target.value
            setLim(v)
            if (okNum(v)) wr('lim', v)
          }}
          onBlur={() => {
            if (!okNum(lim)) setLim(rd('lim', '50'))
          }}
        />
        <span className="zl-qc-l">{tr('zeDis2')}</span>
      </div>
    </>
  )
}
