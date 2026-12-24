// Malý zapisovač a čtečka .xlsx (zip s XML), aby appka nemusela tahat velkou knihovnu.
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'

const esc = (s) =>
  String(s)
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
const unesc = (s) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')

const col = (i) => (i < 26 ? '' : String.fromCharCode(64 + Math.floor(i / 26))) + String.fromCharCode(65 + (i % 26))
const colIndex = (ref) => [...ref.replace(/\d/g, '')].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1

export const dateToSerial = (key) => {
  const [y, m, d] = key.split('-').map(Number)
  return Date.UTC(y, m - 1, d) / 864e5 + 25569
}
export const serialToDate = (n) => new Date(Math.round((Math.floor(n) - 25569) * 864e5)).toISOString().slice(0, 10)

export const D = (key) => ({ date: key })

function cell(v, r, c, header) {
  const ref = col(c) + r
  if (v === null || v === undefined || v === '') return ''
  if (typeof v === 'object' && v.date) return `<c r="${ref}" s="2"><v>${dateToSerial(v.date)}</v></c>`
  if (typeof v === 'number' && Number.isFinite(v)) return `<c r="${ref}" s="${Number.isInteger(v) ? 3 : 4}"><v>${v}</v></c>`
  return `<c r="${ref}" s="${header ? 1 : 0}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`
}

// sheets: [{ name, widths, rows: [hlavička, ...řádky], lists: [{ range, source }] }]
export function writeXlsx(sheets) {
  const files = {
    '[Content_Types].xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`,
    '_rels/.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="d\\.\\ m\\.\\ yyyy"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFD5F5E8"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>`,
  }
  sheets.forEach((s, i) => {
    const rows = s.rows.map((r, ri) => `<row r="${ri + 1}">${r.map((v, ci) => cell(v, ri + 1, ci, ri === 0)).join('')}</row>`).join('')
    const lists = (s.lists || []).map((l) => `<dataValidation type="list" allowBlank="1" showErrorMessage="0" sqref="${l.range}"><formula1>${esc(l.source)}</formula1></dataValidation>`)
    files[`xl/worksheets/sheet${i + 1}.xml`] = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"${i === 0 ? ' tabSelected="1"' : ''}><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${(s.widths || s.rows[0].map(() => 14)).map((w, c) => `<col min="${c + 1}" max="${c + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rows}</sheetData>${lists.length ? `<dataValidations count="${lists.length}">${lists.join('')}</dataValidations>` : ''}</worksheet>`
  })
  return zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(v)])), { level: 6 })
}

const P = '(?:\\w+:)?' // některé programy píšou jmenný prostor před značku
const texts = (xml) => [...xml.matchAll(new RegExp(`<${P}t(?:\\s[^>]*)?>([\\s\\S]*?)</${P}t>`, 'g'))].map((m) => unesc(m[1])).join('')

// Vrátí [{ name, rows: [[hodnota, …], …] }]
export function readXlsx(bytes) {
  let total = 0
  const zip = unzipSync(bytes, {
    filter: (f) => {
      if (!/^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/.test(f.name)) return false
      total += f.originalSize
      if (total > 60e6) throw new Error('Soubor je moc velký.')
      return true
    },
  })
  const file = (name) => (zip[name] ? strFromU8(zip[name]) : '')
  const book = file('xl/workbook.xml')
  if (!book) throw new Error('Tohle není soubor Excelu (.xlsx).')
  const shared = [...file('xl/sharedStrings.xml').matchAll(new RegExp(`<${P}si(?:\\s[^>]*)?>([\\s\\S]*?)</${P}si>`, 'g'))].map((m) => texts(m[1]))
  const rels = Object.fromEntries(
    [...file('xl/_rels/workbook.xml.rels').matchAll(/<(?:\w+:)?Relationship\s([^>]*)>/g)].map(([, a]) => [a.match(/\bId="([^"]*)"/)?.[1], a.match(/\bTarget="([^"]*)"/)?.[1] || ''])
  )
  return [...book.matchAll(new RegExp(`<${P}sheet\\s([^>]*)>`, 'g'))].map(([, a]) => {
    const target = rels[a.match(/\br:id="([^"]*)"/)?.[1]] || ''
    const xml = file(target.startsWith('/') ? target.slice(1) : 'xl/' + target)
    const rows = []
    for (const [, attrs, body] of xml.matchAll(new RegExp(`<${P}row(\\s[^>]*?)?(?:/>|>([\\s\\S]*?)</${P}row>)`, 'g'))) {
      const at = Number(attrs?.match(/\br="(\d+)"/)?.[1] || rows.length + 1) - 1
      const row = []
      let next = 0
      for (const [, ca, cb = ''] of (body || '').matchAll(new RegExp(`<${P}c(\\s[^>]*?)?(?:/>|>([\\s\\S]*?)</${P}c>)`, 'g'))) {
        const ref = ca?.match(/\br="([A-Z]+)\d+"/)?.[1]
        const i = ref ? colIndex(ref) : next
        next = i + 1
        const type = ca?.match(/\bt="(\w+)"/)?.[1]
        const v = cb.match(new RegExp(`<${P}v(?:\\s[^>]*)?>([\\s\\S]*?)</${P}v>`))?.[1]
        if (type === 's') row[i] = shared[Number(v)] ?? ''
        else if (type === 'inlineStr') row[i] = texts(cb)
        else if (type === 'str' || type === 'e') row[i] = unesc(v || '')
        else if (type === 'b') row[i] = v === '1'
        else if (v !== undefined) row[i] = Number(v)
      }
      if (at < 20000) rows[at] = row
    }
    return { name: unesc(a.match(/\bname="([^"]*)"/)?.[1] || ''), rows: Array.from(rows, (r) => r || []) }
  })
}
