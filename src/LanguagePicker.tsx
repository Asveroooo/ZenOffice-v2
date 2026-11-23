import { LOCALE_OPTIONS, useLocale } from './i18n'

export function LanguagePicker() {
  const { locale, setLocale } = useLocale()
  return (
    <>
      <div className="zs-chips">
        {LOCALE_OPTIONS.map((o) => (
          <button key={o.value} type="button" className={locale === o.value ? 'on' : ''} onClick={() => setLocale(o.value)}>
            {o.label}
          </button>
        ))}
      </div>
      <p className="zs-hint" style={{ marginTop: 10 }}>
        The editor uses the new language the next time you open a document.
      </p>
    </>
  )
}
