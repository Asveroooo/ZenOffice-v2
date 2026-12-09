// ZSTYGEN1 + ZSTYGEN4: membuat teks CSL 1.0.2 dari pilihan sederhana. Hasilnya diteruskan ke addCustomStyle (zsStyles.ts).
export type GenKind = 'author-date' | 'numeric' | 'note'
export type GenOrder = 'fg' | 'gf'
export type GenBracket = 'round' | 'square' | 'none'
export type GenJoin = 'and' | 'amp' | 'comma'
export type GenNames = 'full' | 'initials'
export type GenBookTitle = 'italic' | 'plain'
export type GenArtTitle = 'plain' | 'quote'
export type GenYear = 'after' | 'end'
export type GenSort = 'alpha' | 'order'
export interface GenOpts {
  title: string
  kind: GenKind
  order: GenOrder
  bracket?: GenBracket
  join?: GenJoin
  names?: GenNames
  etMin?: number
  etFirst?: number
  bookTitle?: GenBookTitle
  artTitle?: GenArtTitle
  year?: GenYear
  yearParen?: boolean
  hanging?: boolean
  sort?: GenSort
  url?: boolean
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function slug(s: string): string {
  const x = s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  return x || 'style'
}

function num(v: number | undefined, lo: number, hi: number, d: number): number {
  const n = Math.floor(Number(v))
  return isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d
}

export function buildCsl(o: GenOpts): string {
  const title = o.title.trim()
  const id = 'http://zenoffice.local/styles/zs-' + slug(title) + '-' + Date.now().toString(36)
  const join: GenJoin = o.join || (o.order === 'fg' ? 'comma' : 'and')
  const andA = join === 'and' ? ' and="text"' : join === 'amp' ? ' and="symbol"' : ''
  const andS = o.join ? andA : ' and="text"'
  const ini = o.names === 'initials' ? ' initialize-with=". "' : ''
  const nm = o.order === 'fg'
    ? '<name name-as-sort-order="all" sort-separator=", " delimiter="; "' + (andA ? ' delimiter-precedes-last="never"' : '') + andA + ini + '/>'
    : '<name delimiter=", "' + andA + ini + '/>'
  const bt = o.bookTitle === 'plain' ? '<text variable="title"/>' : '<text variable="title" font-style="italic"/>'
  const at = o.artTitle === 'quote' ? '<text variable="title" quotes="true"/>' : '<text variable="title"/>'
  const yr = o.yearParen ? '<text macro="year" prefix="(" suffix=")"/>' : '<text macro="year"/>'
  const br: GenBracket = o.bracket || (o.kind === 'numeric' ? 'square' : 'round')
  const bAttr = br === 'round' ? ' prefix="(" suffix=")"' : br === 'square' ? ' prefix="[" suffix="]"' : ''
  const lbl = br === 'round' ? 'prefix="(" suffix=") "' : br === 'square' ? 'prefix="[" suffix="] "' : 'suffix=". "'
  const etMin = num(o.etMin, 2, 20, 4)
  const etFirst = Math.min(num(o.etFirst, 1, 19, 1), etMin - 1)
  const etAttr = ' et-al-min="' + etMin + '" et-al-use-first="' + etFirst + '"'
  const et = o.kind === 'author-date' || o.etMin !== undefined ? etAttr : ''
  const hangA = (o.hanging !== undefined ? o.hanging : o.kind !== 'numeric') ? ' hanging-indent="true"' : ''
  const alpha = (o.sort || (o.kind === 'numeric' ? 'order' : 'alpha')) === 'alpha'
  const sortX = alpha ? '<sort><key macro="author"/><key macro="year"/></sort>' : ''
  const urlX = o.url === false ? '' : '<text variable="URL" prefix=" "/>'
  const macros = [
    '<macro name="author"><names variable="author">' + nm + '<substitute><names variable="editor"/><text variable="title"/></substitute></names></macro>',
    '<macro name="author-short"><names variable="author"><name form="short"' + andS + ' delimiter=", "/><substitute><names variable="editor"/><text variable="title" form="short"/></substitute></names></macro>',
    '<macro name="year"><choose><if variable="issued"><date variable="issued"><date-part name="year"/></date></if><else><text term="no date" form="short"/></else></choose></macro>',
    '<macro name="title"><choose><if type="book thesis report webpage" match="any">' + bt + '</if><else>' + at + '</else></choose></macro>',
    '<macro name="container"><group delimiter=", "><text variable="container-title" font-style="italic"/><group delimiter=" "><text variable="volume"/><text variable="issue" prefix="(" suffix=")"/></group><text variable="page"/></group></macro>',
    '<macro name="publisher"><group delimiter=": "><text variable="publisher-place"/><text variable="publisher"/></group></macro>',
    '<macro name="locator"><group delimiter=" "><label variable="locator" form="short"/><text variable="locator"/></group></macro>',
    '<macro name="full"><group delimiter=", "><text macro="author"/><text macro="title"/><text macro="container"/><text macro="publisher"/><text macro="year"/></group></macro>',
  ].join('')
  let cit = ''
  let bib = ''
  if (o.kind === 'author-date') {
    const parts = o.year === 'end'
      ? '<text macro="author"/><text macro="title"/><text macro="container"/><text macro="publisher"/>' + yr
      : '<text macro="author"/>' + yr + '<text macro="title"/><text macro="container"/><text macro="publisher"/>'
    cit = '<citation' + et + ' disambiguate-add-year-suffix="true" disambiguate-add-names="true"><layout' + bAttr + ' delimiter="; "><group delimiter=", "><group delimiter=" "><text macro="author-short"/><text macro="year"/></group><text macro="locator"/></group></layout></citation>'
    bib = '<bibliography' + hangA + ' et-al-min="11" et-al-use-first="7">' + sortX + '<layout><group delimiter=". " suffix=".">' + parts + '</group>' + urlX + '</layout></bibliography>'
  } else if (o.kind === 'numeric') {
    cit = '<citation' + et + '><sort><key variable="citation-number"/></sort><layout' + bAttr + ' delimiter=", "><group delimiter=", "><text variable="citation-number"/><text macro="locator"/></group></layout></citation>'
    bib = '<bibliography' + hangA + ' et-al-min="11" et-al-use-first="7">' + sortX + '<layout><text variable="citation-number" ' + lbl + '/><group delimiter=". " suffix="."><text macro="author"/><text macro="title"/><text macro="container"/><text macro="publisher"/>' + yr + '</group>' + urlX + '</layout></bibliography>'
  } else {
    cit = '<citation' + et + '><layout suffix="." delimiter="; "><group delimiter=", "><text macro="full"/><text macro="locator"/></group></layout></citation>'
    bib = '<bibliography' + hangA + ' et-al-min="11" et-al-use-first="7">' + sortX + '<layout suffix="."><text macro="full"/></layout></bibliography>'
  }
  const cls = o.kind === 'note' ? 'note' : 'in-text'
  return '<?xml version="1.0" encoding="utf-8"?>\n'
    + '<style xmlns="http://purl.org/net/xbiblio/csl" class="' + cls + '" version="1.0" default-locale="en-US">'
    + '<info><title>' + esc(title) + '</title><id>' + esc(id) + '</id><category citation-format="' + o.kind + '"/><updated>' + new Date().toISOString() + '</updated></info>'
    + macros + cit + bib + '</style>\n'
}
