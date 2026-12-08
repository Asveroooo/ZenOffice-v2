// ZSTYGEN1: membuat teks CSL 1.0.2 dari pilihan sederhana. Hasilnya diteruskan ke addCustomStyle (zsStyles.ts).
export type GenKind = 'author-date' | 'numeric' | 'note'
export type GenOrder = 'fg' | 'gf'
export interface GenOpts { title: string; kind: GenKind; order: GenOrder }

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function slug(s: string): string {
  const x = s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  return x || 'style'
}

export function buildCsl(o: GenOpts): string {
  const title = o.title.trim()
  const id = 'http://zenoffice.local/styles/zs-' + slug(title) + '-' + Date.now().toString(36)
  const nm = o.order === 'fg'
    ? '<name name-as-sort-order="all" sort-separator=", " delimiter="; "/>'
    : '<name delimiter=", " and="text"/>'
  const macros = [
    '<macro name="author"><names variable="author">' + nm + '<substitute><names variable="editor"/><text variable="title"/></substitute></names></macro>',
    '<macro name="author-short"><names variable="author"><name form="short" and="text" delimiter=", "/><substitute><names variable="editor"/><text variable="title" form="short"/></substitute></names></macro>',
    '<macro name="year"><choose><if variable="issued"><date variable="issued"><date-part name="year"/></date></if><else><text term="no date" form="short"/></else></choose></macro>',
    '<macro name="title"><choose><if type="book thesis report webpage" match="any"><text variable="title" font-style="italic"/></if><else><text variable="title"/></else></choose></macro>',
    '<macro name="container"><group delimiter=", "><text variable="container-title" font-style="italic"/><group delimiter=" "><text variable="volume"/><text variable="issue" prefix="(" suffix=")"/></group><text variable="page"/></group></macro>',
    '<macro name="publisher"><group delimiter=": "><text variable="publisher-place"/><text variable="publisher"/></group></macro>',
    '<macro name="locator"><group delimiter=" "><label variable="locator" form="short"/><text variable="locator"/></group></macro>',
    '<macro name="full"><group delimiter=", "><text macro="author"/><text macro="title"/><text macro="container"/><text macro="publisher"/><text macro="year"/></group></macro>',
  ].join('')
  let cit = ''
  let bib = ''
  if (o.kind === 'author-date') {
    cit = '<citation et-al-min="4" et-al-use-first="1" disambiguate-add-year-suffix="true" disambiguate-add-names="true"><layout prefix="(" suffix=")" delimiter="; "><group delimiter=", "><group delimiter=" "><text macro="author-short"/><text macro="year"/></group><text macro="locator"/></group></layout></citation>'
    bib = '<bibliography hanging-indent="true" et-al-min="11" et-al-use-first="7"><sort><key macro="author"/><key macro="year"/></sort><layout><group delimiter=". " suffix="."><text macro="author"/><text macro="year"/><text macro="title"/><text macro="container"/><text macro="publisher"/></group><text variable="URL" prefix=" "/></layout></bibliography>'
  } else if (o.kind === 'numeric') {
    cit = '<citation><sort><key variable="citation-number"/></sort><layout prefix="[" suffix="]" delimiter=", "><group delimiter=", "><text variable="citation-number"/><text macro="locator"/></group></layout></citation>'
    bib = '<bibliography et-al-min="11" et-al-use-first="7"><layout><text variable="citation-number" prefix="[" suffix="] "/><group delimiter=". " suffix="."><text macro="author"/><text macro="title"/><text macro="container"/><text macro="publisher"/><text macro="year"/></group><text variable="URL" prefix=" "/></layout></bibliography>'
  } else {
    cit = '<citation><layout suffix="." delimiter="; "><group delimiter=", "><text macro="full"/><text macro="locator"/></group></layout></citation>'
    bib = '<bibliography hanging-indent="true" et-al-min="11" et-al-use-first="7"><sort><key macro="author"/><key macro="year"/></sort><layout suffix="."><text macro="full"/></layout></bibliography>'
  }
  const cls = o.kind === 'note' ? 'note' : 'in-text'
  return '<?xml version="1.0" encoding="utf-8"?>\n'
    + '<style xmlns="http://purl.org/net/xbiblio/csl" class="' + cls + '" version="1.0" default-locale="en-US">'
    + '<info><title>' + esc(title) + '</title><id>' + esc(id) + '</id><category citation-format="' + o.kind + '"/><updated>' + new Date().toISOString() + '</updated></info>'
    + macros + cit + bib + '</style>\n'
}
