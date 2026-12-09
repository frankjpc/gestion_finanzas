import { unzipSync } from 'fflate';

const MAX_COMPRESSED_BYTES = 5 * 1024 * 1024; // 5 MB máximo de archivo subido
const MAX_UNCOMPRESSED_BYTES = 25 * 1024 * 1024; // Límite anti Zip-Bomb (25 MB)

export interface ParsedSheetComment {
  ref: string;
  text: string;
}

export interface ParsedSheet {
  name: string;
  rows: unknown[][];
  comments?: ParsedSheetComment[];
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/_x000D_/g, '')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) =>
      String.fromCodePoint(parseInt(hex, 16))
    )
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function colLettersToIndex(letters: string): number {
  let idx = 0;
  for (let i = 0; i < letters.length; i++) {
    idx = idx * 26 + (letters.charCodeAt(i) - 64);
  }
  return idx - 1;
}

function parseSharedStrings(xml: string): string[] {
  const strings: string[] = [];
  const siRegex = /<si\b[^>]*>([\s\S]*?)<\/si>/g;
  let siMatch: RegExpExecArray | null;

  while ((siMatch = siRegex.exec(xml)) !== null) {
    // Ignorar anotaciones fonéticas <rPh>...</rPh>
    const inner = siMatch[1].replace(/<rPh\b[^>]*>[\s\S]*?<\/rPh>/g, '');
    const tRegex = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g;
    let tMatch: RegExpExecArray | null;
    let combined = '';
    while ((tMatch = tRegex.exec(inner)) !== null) {
      combined += decodeXmlEntities(tMatch[1]);
    }
    strings.push(combined);
  }

  return strings;
}

function parseSheetComments(xml: string): ParsedSheetComment[] {
  const comments: ParsedSheetComment[] = [];
  const commentRegex = /<comment\b[^>]*\bref="([^"]+)"[^>]*>([\s\S]*?)<\/comment>/g;
  let match: RegExpExecArray | null;

  while ((match = commentRegex.exec(xml)) !== null) {
    const ref = match[1];
    const body = match[2];
    const tRegex = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g;
    let tMatch: RegExpExecArray | null;
    let text = '';
    while ((tMatch = tRegex.exec(body)) !== null) {
      text += decodeXmlEntities(tMatch[1]);
    }
    // Quitar prefijo típico de autor de Excel ("Autor:\n") si existe
    const cleaned = text
      .replace(/^[^:\n]{1,30}:\s*\r?\n/, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (cleaned) {
      comments.push({ ref, text: cleaned });
    }
  }
  return comments;
}

function parseWorkbookRelations(relsXml: string): Map<string, string> {
  const map = new Map<string, string>();
  const relRegex = /<Relationship\b([^>]*?)\/?>/g;
  let match: RegExpExecArray | null;

  while ((match = relRegex.exec(relsXml)) !== null) {
    const attrs = match[1];
    const idMatch = attrs.match(/\bId="([^"]+)"/);
    const targetMatch = attrs.match(/\bTarget="([^"]+)"/);
    if (idMatch && targetMatch) {
      let target = targetMatch[1].replace(/^\/+/, '');
      if (!target.startsWith('xl/')) {
        target = `xl/${target.replace(/^\.\//, '')}`;
      }
      map.set(idMatch[1], target);
    }
  }
  return map;
}

function parseWorkbookSheetList(
  workbookXml: string,
  relsMap: Map<string, string>
): { name: string; path: string }[] {
  const list: { name: string; path: string }[] = [];
  const sheetRegex = /<sheet\b([^>]*?)\/?>/g;
  let match: RegExpExecArray | null;
  let fallbackIdx = 1;

  while ((match = sheetRegex.exec(workbookXml)) !== null) {
    const attrs = match[1];
    const nameMatch = attrs.match(/\bname="([^"]+)"/);
    const rIdMatch = attrs.match(/\br:id="([^"]+)"/);
    if (!nameMatch) continue;
    const name = decodeXmlEntities(nameMatch[1]);
    const path =
      (rIdMatch && relsMap.get(rIdMatch[1])) ||
      `xl/worksheets/sheet${fallbackIdx}.xml`;
    list.push({ name, path });
    fallbackIdx++;
  }

  return list;
}

function parseWorksheetMatrix(
  sheetXml: string,
  sharedStrings: string[]
): unknown[][] {
  const matrix: unknown[][] = [];
  const rowRegex = /<row\b([^>]*)>([\s\S]*?)<\/row>/g;
  let rowMatch: RegExpExecArray | null;
  let autoRowIdx = 0;

  while ((rowMatch = rowRegex.exec(sheetXml)) !== null) {
    const rowAttrs = rowMatch[1];
    const rowBody = rowMatch[2];
    const rAttr = rowAttrs.match(/\br="(\d+)"/);
    const rowIndex = rAttr ? Math.max(0, parseInt(rAttr[1], 10) - 1) : autoRowIdx;
    autoRowIdx = rowIndex + 1;

    // Limitar filas máximas razonables para evitar consumo excesivo de memoria
    if (rowIndex > 10000) break;

    const rowArr: unknown[] = matrix[rowIndex] || [];
    const cellRegex = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
    let cellMatch: RegExpExecArray | null;
    let autoColIdx = 0;

    while ((cellMatch = cellRegex.exec(rowBody)) !== null) {
      const cAttrs = cellMatch[1];
      const cBody = cellMatch[2] || '';

      const refMatch = cAttrs.match(/\br="([A-Z]+)\d+"/);
      const colIndex = refMatch ? colLettersToIndex(refMatch[1]) : autoColIdx;
      autoColIdx = colIndex + 1;

      if (colIndex > 200 || !cBody) continue;

      const typeMatch = cAttrs.match(/\bt="([^"]+)"/);
      const cellType = typeMatch ? typeMatch[1] : 'n';

      let cellValue: unknown = null;

      if (cellType === 'inlineStr') {
        const tRegex = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g;
        let tMatch: RegExpExecArray | null;
        let text = '';
        while ((tMatch = tRegex.exec(cBody)) !== null) {
          text += decodeXmlEntities(tMatch[1]);
        }
        cellValue = text;
      } else {
        const vMatch = cBody.match(/<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/);
        if (vMatch) {
          const rawV = decodeXmlEntities(vMatch[1]);
          if (cellType === 's') {
            const sIdx = parseInt(rawV, 10);
            cellValue =
              Number.isFinite(sIdx) && sIdx >= 0 && sIdx < sharedStrings.length
                ? sharedStrings[sIdx]
                : '';
          } else if (cellType === 'str' || cellType === 'e') {
            cellValue = rawV;
          } else if (cellType === 'b') {
            cellValue = rawV === '1';
          } else {
            const num = Number(rawV);
            cellValue = Number.isFinite(num) ? num : rawV;
          }
        }
      }

      rowArr[colIndex] = cellValue;
    }

    matrix[rowIndex] = rowArr;
  }

  for (let i = 0; i < matrix.length; i++) {
    if (!matrix[i]) {
      matrix[i] = [];
    } else {
      const r = matrix[i];
      for (let c = 0; c < r.length; c++) {
        if (!(c in r)) r[c] = null;
      }
    }
  }

  return matrix;
}

export function parseCsvBuffer(bytes: Uint8Array): ParsedSheet[] {
  const text = new TextDecoder('utf-8').decode(bytes).replace(/^\uFEFF/, '');
  const lines = text.split(/\r?\n/).slice(0, 10000);
  const rows: unknown[][] = [];

  for (const line of lines) {
    if (!line.trim()) {
      rows.push([]);
      continue;
    }
    const row: unknown[] = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if ((ch === ',' || ch === ';') && !inQuotes) {
        row.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    row.push(current.trim());
    rows.push(row);
  }

  return [{ name: 'Tesorería', rows }];
}

export function readSpreadsheetSheets(
  buffer: ArrayBuffer | Uint8Array,
  fileName: string
): ParsedSheet[] {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);

  if (bytes.byteLength === 0) {
    throw new Error('El archivo seleccionado está vacío.');
  }
  if (bytes.byteLength > MAX_COMPRESSED_BYTES) {
    throw new Error('El archivo supera el tamaño máximo permitido de 5 MB.');
  }

  const lowerName = fileName.toLowerCase();
  if (lowerName.endsWith('.csv')) {
    return parseCsvBuffer(bytes);
  }

  // Verificar firma mágica ZIP (PK\x03\x04) propia de archivos .xlsx modernos
  if (
    bytes.length < 4 ||
    bytes[0] !== 0x50 ||
    bytes[1] !== 0x4b ||
    bytes[2] !== 0x03 ||
    bytes[3] !== 0x04
  ) {
    throw new Error(
      'Formato inválido. Sube un archivo Excel moderno (.xlsx) o .csv válido.'
    );
  }

  let totalUncompressed = 0;
  const entries = unzipSync(bytes, {
    filter(file) {
      totalUncompressed += file.originalSize;
      if (totalUncompressed > MAX_UNCOMPRESSED_BYTES) {
        throw new Error(
          'El contenido descomprimido del Excel excede el límite de seguridad.'
        );
      }
      return (
        file.name === 'xl/workbook.xml' ||
        file.name === 'xl/_rels/workbook.xml.rels' ||
        file.name === 'xl/sharedStrings.xml' ||
        /^xl\/worksheets\/[^/]+\.xml$/i.test(file.name) ||
        /^xl\/comments\d*\.xml$/i.test(file.name)
      );
    },
  });

  const dec = new TextDecoder('utf-8');
  const workbookBytes = entries['xl/workbook.xml'];
  if (!workbookBytes) {
    throw new Error('El archivo .xlsx no contiene un libro válido (xl/workbook.xml).');
  }

  const sharedStrings = entries['xl/sharedStrings.xml']
    ? parseSharedStrings(dec.decode(entries['xl/sharedStrings.xml']))
    : [];

  const relsMap = entries['xl/_rels/workbook.xml.rels']
    ? parseWorkbookRelations(dec.decode(entries['xl/_rels/workbook.xml.rels']))
    : new Map<string, string>();

  const sheetMeta = parseWorkbookSheetList(dec.decode(workbookBytes), relsMap);

  const sheets: ParsedSheet[] = [];
  for (let i = 0; i < sheetMeta.length; i++) {
    const meta = sheetMeta[i];
    const xmlBytes = entries[meta.path];
    if (!xmlBytes) continue;
    const rows = parseWorksheetMatrix(dec.decode(xmlBytes), sharedStrings);
    // Extraer comentarios asociados a la hoja (xl/comments1.xml para sheet1, etc.)
    const sheetNumMatch = meta.path.match(/(\d+)\.xml$/i);
    const commentPath = sheetNumMatch
      ? `xl/comments${sheetNumMatch[1]}.xml`
      : `xl/comments${i + 1}.xml`;
    const commentBytes = entries[commentPath];
    const comments = commentBytes
      ? parseSheetComments(dec.decode(commentBytes))
      : undefined;
    sheets.push({ name: meta.name, rows, comments });
  }

  return sheets;
}
