import {
  FinancialDataset,
  FondoReserva,
  MovimientoPresupuesto,
  OperacionDivisaEfectivo,
  OperacionUsdt,
  PagoTesoreria,
  ResumenMensual,
  SaldosRealesCierre,
} from '@/lib/types';
import { clasificarCategoriaGasto, getMonthNameEs } from './formatters';
import { INITIAL_FINANCIAL_DATASET } from './initial-data';
import { readSpreadsheetSheets } from './xlsx-reader';

function normalizeText(val: unknown): string {
  if (val === null || val === undefined) return '';
  return String(val).trim();
}

function stripAccents(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function parseNumber(val: unknown): number {
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : 0;
  }
  if (val === null || val === undefined) return 0;
  const raw = String(val).trim();
  if (!raw || raw.includes('#VALUE!') || raw.includes('#REF!') || raw.includes('#DIV/0!')) {
    return 0;
  }
  // Quitar símbolos de moneda (Bs.S, Bs., $, USDT, espacios)
  const cleaned = raw
    .replace(/Bs\.?S?/gi, '')
    .replace(/USDT/gi, '')
    .replace(/\$/g, '')
    .replace(/\s+/g, '');

  if (!cleaned || cleaned === '-') return 0;

  // Manejar separadores de miles y decimales (1,018.90 vs 1.018,90 vs 6,000,00)
  const lastComma = cleaned.lastIndexOf(',');
  const lastDot = cleaned.lastIndexOf('.');
  let normalized = cleaned;
  if (lastComma > lastDot && cleaned.slice(lastComma + 1).length <= 2) {
    const intPart = cleaned.slice(0, lastComma).replace(/[.,]/g, '');
    const decPart = cleaned.slice(lastComma + 1);
    normalized = `${intPart}.${decPart}`;
  } else {
    normalized = cleaned.replace(/,/g, '');
  }

  const num = parseFloat(normalized);
  return Number.isFinite(num) ? num : 0;
}

function excelSerialToIso(serial: number): string {
  // Excel base date: 1899-12-30
  const utcDays = Math.floor(serial - 25569);
  const date = new Date(utcDays * 86400 * 1000);
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function parseExcelDate(val: unknown, fixes: Set<string>): string {
  if (val === null || val === undefined || val === '') return '';

  if (typeof val === 'number') {
    if (val >= 35000 && val <= 65000) {
      return excelSerialToIso(val);
    }
    return '';
  }

  if (val instanceof Date && !isNaN(val.getTime())) {
    return val.toISOString().slice(0, 10);
  }

  const str = String(val).trim();
  if (!str) return '';

  // Detectar serial de fecha formateado por error como moneda (ej. "$46,354.00")
  if (str.startsWith('$') || /^[\d,.]+$/.test(str)) {
    const maybeSerial = parseNumber(str);
    if (maybeSerial >= 40000 && maybeSerial <= 60000) {
      fixes.add(`Fecha con formato numérico/moneda (${str}) convertida a fecha calendario`);
      return excelSerialToIso(maybeSerial);
    }
  }

  // ISO directo YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    return str.slice(0, 10);
  }

  // Formato M/D/YYYY o D/M/YYYY
  const slashMatch = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (slashMatch) {
    const p1 = parseInt(slashMatch[1], 10);
    const p2 = parseInt(slashMatch[2], 10);
    let year = parseInt(slashMatch[3], 10);
    if (year < 100) year += 2000;

    // En la plantilla Excel adjunta las fechas usan M/D/YYYY (ej. 10/7/2026, 10/31/2026)
    let month = p1;
    let day = p2;
    if (p1 > 12 && p2 <= 12) {
      day = p1;
      month = p2;
    }
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  return '';
}

interface MonthBlockCols {
  mesHint: string;
  fechaCol: number;
  bsCol: number;
  tasaCol: number;
  usdCol: number;
}

function findMonthBlocksInHeader(
  matrix: unknown[][],
  headerRowIdx: number
): MonthBlockCols[] {
  const row = matrix[headerRowIdx] || [];
  const prevRow = matrix[headerRowIdx - 1] || [];
  const blocks: MonthBlockCols[] = [];

  for (let c = 0; c < row.length; c++) {
    const label = stripAccents(normalizeText(row[c]));
    // Formato de 4 columnas: Fecha | Bs. | Tasa BCV | $ Equivalente
    if (label === 'fecha') {
      const next1 = stripAccents(normalizeText(row[c + 1]));
      const next2 = stripAccents(normalizeText(row[c + 2]));
      if (next1.startsWith('bs') && next2.includes('tasa')) {
        const mesRaw = normalizeText(prevRow[c]) || normalizeText(prevRow[c + 1]) || '';
        blocks.push({
          mesHint: mesRaw,
          fechaCol: c,
          bsCol: c + 1,
          tasaCol: c + 2,
          usdCol: c + 3,
        });
        c += 3;
        continue;
      }
    }

    // Formato de 3 columnas (sin Fecha): Bs. | Tasa BCV | $ Equivalente
    if (label.startsWith('bs')) {
      const next1 = stripAccents(normalizeText(row[c + 1]));
      const next2 = stripAccents(normalizeText(row[c + 2]));
      if (next1.includes('tasa') && (next2.includes('$') || next2.includes('equivalente') || next2.includes('usd'))) {
        const mesRaw = normalizeText(prevRow[c]) || normalizeText(prevRow[c + 1]) || '';
        blocks.push({
          mesHint: mesRaw,
          fechaCol: -1,
          bsCol: c,
          tasaCol: c + 1,
          usdCol: c + 2,
        });
        c += 2;
      }
    }
  }
  return blocks;
}

function parsePresupuestoSheet(
  matrix: unknown[][],
  fixes: Set<string>
): {
  ingresos: MovimientoPresupuesto[];
  gastos: MovimientoPresupuesto[];
  fondoReserva: FondoReserva;
  saldosReales?: SaldosRealesCierre;
  historicoMensual: ResumenMensual[];
} {
  const ingresos: MovimientoPresupuesto[] = [];
  const gastos: MovimientoPresupuesto[] = [];
  const fondoReserva: FondoReserva = {
    divisasUsd: 0,
    usdt: 0,
    bolivares: 0,
  };
  let foundFondoReserva = false;
  const saldosReales: SaldosRealesCierre = {};
  let foundSaldosReales = false;
  const historicoMensual: ResumenMensual[] = [];

  let ingresosHeaderIdx = -1;
  let gastosStartSearchIdx = -1;
  let gastosHeaderIdx = -1;

  for (let r = 0; r < matrix.length; r++) {
    const row = matrix[r] || [];
    const firstNonEmptyIdx = row.findIndex((cell) => normalizeText(cell) !== '');
    if (firstNonEmptyIdx === -1) continue;
    const firstText = stripAccents(normalizeText(row[firstNonEmptyIdx]));

    if (firstText === 'gastos') {
      gastosStartSearchIdx = r;
    }

    if (firstText === 'elemento') {
      if (ingresosHeaderIdx === -1 && gastosStartSearchIdx === -1) {
        ingresosHeaderIdx = r;
      } else if (gastosStartSearchIdx !== -1 && gastosHeaderIdx === -1) {
        gastosHeaderIdx = r;
      }
    }

    // Saldos reales de cierre declarados en la hoja ("Total de monto en USDT/divisa/bolivares actual")
    if (firstText.includes('total de monto en') && firstText.includes('actual')) {
      const valCell = row
        .slice(firstNonEmptyIdx + 1)
        .find((c) => normalizeText(c) !== '');
      const numVal = parseNumber(valCell);
      if (firstText.includes('usdt') && numVal > 0) {
        saldosReales.usdtActual = numVal;
        foundSaldosReales = true;
      } else if (firstText.includes('divisa') && numVal > 0) {
        saldosReales.divisasPeriodoUsd = numVal;
        foundSaldosReales = true;
      } else if (firstText.includes('bolivar') && numVal > 0) {
        saldosReales.bolivaresActual = numVal;
        foundSaldosReales = true;
      }
    }

    // Fondo de reserva trimestre pasado (soporta tanto 1 sola fila ej. "15$" como bloque multi-fila Divisas/USDT/Bolívares)
    if (firstText.includes('fondo de reserva')) {
      foundFondoReserva = true;
      const inlineValCell = row
        .slice(firstNonEmptyIdx + 1)
        .find((c) => normalizeText(c) !== '');
      const inlineNum = parseNumber(inlineValCell);
      if (inlineNum > 0) {
        const inlineStr = stripAccents(normalizeText(inlineValCell));
        if (inlineStr.includes('usdt')) fondoReserva.usdt = inlineNum;
        else if (inlineStr.includes('bs')) fondoReserva.bolivares = inlineNum;
        else fondoReserva.divisasUsd = inlineNum;
      }

      for (let sub = r + 1; sub <= Math.min(matrix.length - 1, r + 6); sub++) {
        const subRow = matrix[sub] || [];
        const labelIdx = subRow.findIndex((c) => normalizeText(c) !== '');
        if (labelIdx === -1) continue;
        const lbl = stripAccents(normalizeText(subRow[labelIdx]));
        if (lbl === 'gastos' || lbl === 'elemento') break;
        const valCell = subRow.slice(labelIdx + 1).find((c) => normalizeText(c) !== '');
        if (lbl.startsWith('divisa')) fondoReserva.divisasUsd = parseNumber(valCell);
        else if (lbl === 'usdt') fondoReserva.usdt = parseNumber(valCell);
        else if (lbl.startsWith('bolivar')) fondoReserva.bolivares = parseNumber(valCell);
      }
    }

    // Tabla histórica inferior (Mes | Ingresos | Egresos)
    const mesColIdx = row.findIndex((c) => stripAccents(normalizeText(c)) === 'mes');
    if (
      mesColIdx !== -1 &&
      stripAccents(normalizeText(row[mesColIdx + 1])).includes('ingreso') &&
      stripAccents(normalizeText(row[mesColIdx + 2])).includes('egreso')
    ) {
      for (let sub = r + 1; sub < Math.min(matrix.length, r + 15); sub++) {
        const mRow = matrix[sub] || [];
        const mesName = normalizeText(mRow[mesColIdx]);
        if (!mesName) break;
        historicoMensual.push({
          mes: mesName,
          ingresosUsd: parseNumber(mRow[mesColIdx + 1]),
          gastosUsd: parseNumber(mRow[mesColIdx + 2]),
        });
      }
    }
  }

  // Extraer filas de Ingresos
  if (ingresosHeaderIdx !== -1) {
    const blocks = findMonthBlocksInHeader(matrix, ingresosHeaderIdx);
    const elemCol = (matrix[ingresosHeaderIdx] || []).findIndex(
      (c) => stripAccents(normalizeText(c)) === 'elemento'
    );
    let idCounter = 1;

    for (let r = ingresosHeaderIdx + 1; r < matrix.length; r++) {
      const row = matrix[r] || [];
      const concepto = normalizeText(row[elemCol]);
      const lowerConcepto = stripAccents(concepto);
      if (
        lowerConcepto === 'total' ||
        lowerConcepto.startsWith('total teorico') ||
        lowerConcepto === 'gastos'
      ) {
        break;
      }
      const hasNumericData = blocks.some(
        (blk) => parseNumber(row[blk.bsCol]) > 0 || parseNumber(row[blk.usdCol]) > 0
      );
      if (!concepto && !hasNumericData) continue;

      for (const blk of blocks) {
        const montoBs = parseNumber(row[blk.bsCol]);
        const tasaBcv = parseNumber(row[blk.tasaCol]);
        const usdRaw = parseNumber(row[blk.usdCol]);
        if (montoBs <= 0 && usdRaw <= 0) continue;

        let fecha = blk.fechaCol !== -1 ? parseExcelDate(row[blk.fechaCol], fixes) : '';
        if (!fecha && blk.fechaCol !== -1 && typeof row[blk.fechaCol] === 'number') {
          fixes.add('Fecha serial numérica convertida automáticamente en Presupuesto');
        }
        const montoUsd = montoBs > 0 && tasaBcv > 0 ? montoBs / tasaBcv : usdRaw;
        const mes = fecha ? getMonthNameEs(fecha) : blk.mesHint || 'Trimestre';
        if (!fecha && blk.mesHint) {
          fecha = '';
        }

        ingresos.push({
          id: `ing-${idCounter++}`,
          concepto: concepto || 'Ingreso sin nombre',
          tipo: 'ingreso',
          mes,
          fecha,
          montoBs,
          tasaBcv,
          montoUsd,
        });
      }
    }
  }

  // Extraer filas de Gastos
  if (gastosHeaderIdx !== -1) {
    const blocks = findMonthBlocksInHeader(matrix, gastosHeaderIdx);
    const elemCol = (matrix[gastosHeaderIdx] || []).findIndex(
      (c) => stripAccents(normalizeText(c)) === 'elemento'
    );
    let idCounter = 1;

    for (let r = gastosHeaderIdx + 1; r < matrix.length; r++) {
      const row = matrix[r] || [];
      const concepto = normalizeText(row[elemCol]);
      const lowerConcepto = stripAccents(concepto);
      if (lowerConcepto === 'total') break;
      if (!concepto) continue;

      for (const blk of blocks) {
        const montoBs = parseNumber(row[blk.bsCol]);
        const tasaBcv = parseNumber(row[blk.tasaCol]);
        const usdRaw = parseNumber(row[blk.usdCol]);
        if (montoBs <= 0 && usdRaw <= 0) continue;

        const fecha = blk.fechaCol !== -1 ? parseExcelDate(row[blk.fechaCol], fixes) : '';
        const montoUsd = montoBs > 0 && tasaBcv > 0 ? montoBs / tasaBcv : usdRaw;
        const mes = fecha ? getMonthNameEs(fecha) : blk.mesHint || 'Trimestre';

        gastos.push({
          id: `gas-${idCounter++}`,
          concepto,
          tipo: 'gasto',
          categoria: clasificarCategoriaGasto(concepto),
          mes,
          fecha,
          montoBs,
          tasaBcv,
          montoUsd,
        });
      }
    }
  }

  return {
    ingresos,
    gastos,
    fondoReserva: foundFondoReserva
      ? fondoReserva
      : { divisasUsd: 0, usdt: 0, bolivares: 0 },
    saldosReales: foundSaldosReales ? saldosReales : undefined,
    historicoMensual:
      historicoMensual.length > 0
        ? historicoMensual
        : INITIAL_FINANCIAL_DATASET.historicoMensual,
  };
}

function parseTesoreriaSheet(
  matrix: unknown[][],
  fixes: Set<string>
): PagoTesoreria[] {
  const result: PagoTesoreria[] = [];
  let headerIdx = -1;
  let colMap = {
    nro: -1,
    integrante: -1,
    cedula: -1,
    fecha: -1,
    referencia: -1,
    montoBs: -1,
    tasaBcv: -1,
    montoUsd: -1,
  };

  for (let r = 0; r < Math.min(matrix.length, 15); r++) {
    const row = matrix[r] || [];
    const normalized = Array.from(row, (c) => stripAccents(normalizeText(c)));
    const intIdx = normalized.findIndex(
      (t) => t.includes('integrante') || t.includes('persona') || t.includes('nombre')
    );
    const cedIdx = normalized.findIndex((t) => t.includes('cedula'));
    if (intIdx !== -1 && (cedIdx !== -1 || normalized.some((t) => t.includes('referencia')))) {
      headerIdx = r;
      colMap = {
        nro: normalized.findIndex((t) => t.startsWith('nro') || t === '#'),
        integrante: intIdx,
        cedula: cedIdx,
        fecha: normalized.findIndex((t) => t.includes('fecha')),
        referencia: normalized.findIndex((t) => t.includes('referencia')),
        montoBs: normalized.findIndex(
          (t) => t.includes('monto') || t.includes('bolivar') || t === 'bs.' || t === 'bs'
        ),
        tasaBcv: normalized.findIndex((t) => t.includes('tasa')),
        montoUsd: normalized.findIndex((t) => t.includes('equivalencia') || t.includes('$')),
      };
      break;
    }
  }

  if (headerIdx === -1) return result;

  let runningNro = 1;
  for (let r = headerIdx + 1; r < matrix.length; r++) {
    const row = matrix[r] || [];
    // Detectar fila de totales con #VALUE! para reportar corrección automática
    if (row.some((c) => String(c || '').includes('#VALUE!'))) {
      fixes.add('Ignorado error #VALUE! en total de Tesorería y recalculado automáticamente');
    }

    const integrante = normalizeText(row[colMap.integrante]);
    const lowerInt = stripAccents(integrante);
    if (!integrante || lowerInt.startsWith('total')) continue;

    const nroVal = colMap.nro !== -1 ? parseInt(String(row[colMap.nro] || ''), 10) : NaN;
    const cedula = colMap.cedula !== -1 ? normalizeText(row[colMap.cedula]) : '';
    const fecha = colMap.fecha !== -1 ? parseExcelDate(row[colMap.fecha], fixes) : '';
    const referencia =
      colMap.referencia !== -1 ? normalizeText(row[colMap.referencia]) : '';
    const montoBs = colMap.montoBs !== -1 ? parseNumber(row[colMap.montoBs]) : 0;
    const tasaBcv = colMap.tasaBcv !== -1 ? parseNumber(row[colMap.tasaBcv]) : 0;
    const usdCell = colMap.montoUsd !== -1 ? parseNumber(row[colMap.montoUsd]) : 0;

    if (montoBs <= 0 && usdCell <= 0) continue;

    const montoUsd = tasaBcv > 0 ? montoBs / tasaBcv : usdCell;

    result.push({
      nro: Number.isFinite(nroVal) && nroVal > 0 ? nroVal : runningNro,
      integrante,
      cedula,
      fecha,
      mes: getMonthNameEs(fecha),
      referencia,
      montoBs,
      tasaBcv,
      montoUsd,
    });
    runningNro++;
  }

  return result;
}

function normalizePlatformName(raw: string, fallback = 'Binance'): string {
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  const low = stripAccents(trimmed);
  if (low === 'aitm' || low === 'airtm' || low.includes('airtm')) return 'Airtm';
  if (low.includes('binance')) return 'Binance';
  if (low.includes('divisa')) return 'Divisas';
  if (low.includes('efectivo') || low.includes('cash')) return 'Divisas';
  return trimmed;
}

function isCashCurrencyRow(plataforma: string, comentario: string): boolean {
  const text = stripAccents(`${plataforma} ${comentario}`);
  if (text.includes('binance') || text.includes('airtm')) {
    return text.includes('efectivo') || text.includes('fisico');
  }
  return (
    text.includes('efectivo') ||
    text.includes('divisa') ||
    text.includes('cash') ||
    text.includes('fisico')
  );
}

function parseConversionSheet(
  matrix: unknown[][],
  fixes: Set<string>
): {
  comprasUsdt: OperacionUsdt[];
  ventasUsdt: OperacionUsdt[];
  comprasDivisasEfectivo: OperacionDivisaEfectivo[];
} {
  const comprasUsdt: OperacionUsdt[] = [];
  const ventasUsdt: OperacionUsdt[] = [];
  const comprasDivisasEfectivo: OperacionDivisaEfectivo[] = [];

  let mode: 'none' | 'bs_to_usdt' | 'usdt_to_bs' | 'bs_to_cash' = 'none';
  let headerRow: string[] = [];

  for (let r = 0; r < matrix.length; r++) {
    const row = matrix[r] || [];
    const joined = stripAccents(Array.from(row, normalizeText).join(' '));
    const looksLikeDataRow =
      row.some((c) => typeof c === 'number' && c > 0) ||
      /\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b/.test(joined);

    if (
      !looksLikeDataRow &&
      (joined.includes('divisa') || joined.includes('efectivo')) &&
      (joined.includes('compra') || joined.includes('conversion') || joined.includes('adquisicion')) &&
      !joined.includes('usdt')
    ) {
      mode = 'bs_to_cash';
      headerRow = [];
      continue;
    }
    if (!looksLikeDataRow && joined.includes('conversion de bolivares') && joined.includes('a usdt')) {
      mode = 'bs_to_usdt';
      headerRow = [];
      continue;
    }
    if (!looksLikeDataRow && joined.includes('conversion de usdt') && joined.includes('a bolivares')) {
      mode = 'usdt_to_bs';
      headerRow = [];
      continue;
    }

    if (mode === 'none') continue;

    const normalizedCells = Array.from(row, (c) => stripAccents(normalizeText(c)));
    if (
      normalizedCells.some((c) => c === 'fecha') &&
      normalizedCells.some((c) => c.includes('tasa') || c.includes('monto') || c.includes('bolivar'))
    ) {
      headerRow = normalizedCells;
      continue;
    }

    if (headerRow.length === 0) continue;

    // Saltar filas de totales (ej. "TOTAL =", "Total") para no duplicar operaciones
    if (normalizedCells.some((c) => /^total\b/.test(c))) continue;

    const fechaIdx = headerRow.findIndex((h) => h === 'fecha');
    const tasaIdx = headerRow.findIndex((h) => h.startsWith('tasa'));
    const platIdx = headerRow.findIndex(
      (h) =>
        h.includes('binance') ||
        h.includes('airtm') ||
        h.includes('plataforma') ||
        h.includes('metodo') ||
        h.includes('concepto')
    );
    const comIdx = headerRow.findIndex((h) => h.includes('comentario'));

    if (mode === 'bs_to_cash') {
      const bsIdx = headerRow.findIndex((h) => h.startsWith('bolivar') || h.includes('bs'));
      const usdIdx = headerRow.findIndex(
        (h) => h.includes('divisa') || h.includes('$') || h.includes('usd') || h.includes('efectivo')
      );
      const montoBs = bsIdx !== -1 ? parseNumber(row[bsIdx]) : 0;
      const montoDivisaUsd = usdIdx !== -1 ? parseNumber(row[usdIdx]) : 0;
      if (montoBs <= 0 && montoDivisaUsd <= 0) continue;

      const tasa = tasaIdx !== -1 ? parseNumber(row[tasaIdx]) : 0;
      const computedUsd = montoDivisaUsd > 0 ? montoDivisaUsd : tasa > 0 ? montoBs / tasa : 0;

      comprasDivisasEfectivo.push({
        id: `cash-${comprasDivisasEfectivo.length + 1}`,
        fecha: fechaIdx !== -1 ? parseExcelDate(row[fechaIdx], fixes) : '',
        concepto:
          (platIdx !== -1 ? normalizeText(row[platIdx]) : '') || 'Divisas en efectivo',
        montoBs,
        tasa,
        montoDivisaUsd: computedUsd,
        comentario: comIdx !== -1 ? normalizeText(row[comIdx]) : '',
      });
    } else if (mode === 'bs_to_usdt') {
      const bsIdx = headerRow.findIndex((h) => h.startsWith('bolivar'));
      const usdtIdx = headerRow.findIndex((h) => h.includes('usdt'));
      const montoBs = bsIdx !== -1 ? parseNumber(row[bsIdx]) : 0;
      const montoUsdt = usdtIdx !== -1 ? parseNumber(row[usdtIdx]) : 0;
      if (montoBs <= 0 && montoUsdt <= 0) continue;

      const rawPlat = platIdx !== -1 ? normalizeText(row[platIdx]) : '';
      const plataforma = normalizePlatformName(rawPlat, 'Binance');
      const comentario = comIdx !== -1 ? normalizeText(row[comIdx]) : '';
      const fecha = fechaIdx !== -1 ? parseExcelDate(row[fechaIdx], fixes) : '';
      const tasa = tasaIdx !== -1 ? parseNumber(row[tasaIdx]) : 0;

      if (isCashCurrencyRow(plataforma, comentario)) {
        comprasDivisasEfectivo.push({
          id: `cash-${comprasDivisasEfectivo.length + 1}`,
          fecha,
          concepto: plataforma,
          montoBs,
          tasa,
          montoDivisaUsd: montoUsdt > 0 ? montoUsdt : tasa > 0 ? montoBs / tasa : 0,
          comentario,
        });
      } else {
        comprasUsdt.push({
          id: `buy-${comprasUsdt.length + 1}`,
          tipo: 'compra_usdt',
          fecha,
          montoBs,
          tasa,
          montoUsdt,
          plataforma,
          comentario,
        });
      }
    } else if (mode === 'usdt_to_bs') {
      const usdtIdx = headerRow.findIndex((h) => h.includes('usdt'));
      const bsIdx = headerRow.findIndex((h) => h.startsWith('bolivar'));
      const montoUsdt = usdtIdx !== -1 ? parseNumber(row[usdtIdx]) : 0;
      const montoBs = bsIdx !== -1 ? parseNumber(row[bsIdx]) : 0;
      if (montoBs <= 0 && montoUsdt <= 0) continue;

      ventasUsdt.push({
        id: `sell-${ventasUsdt.length + 1}`,
        tipo: 'venta_usdt',
        fecha: fechaIdx !== -1 ? parseExcelDate(row[fechaIdx], fixes) : '',
        montoUsdt,
        tasa: tasaIdx !== -1 ? parseNumber(row[tasaIdx]) : 0,
        montoBs,
        plataforma: normalizePlatformName(
          platIdx !== -1 ? normalizeText(row[platIdx]) : '',
          'Binance'
        ),
        comentario: comIdx !== -1 ? normalizeText(row[comIdx]) : '',
      });
    }
  }

  return { comprasUsdt, ventasUsdt, comprasDivisasEfectivo };
}

export function parseFinancialWorkbook(
  buffer: ArrayBuffer | Uint8Array,
  fileName: string
): FinancialDataset {
  const sheets = readSpreadsheetSheets(buffer, fileName);
  const fixes = new Set<string>();

  let presupuestoData: ReturnType<typeof parsePresupuestoSheet> | null = null;
  let tesoreriaRows: PagoTesoreria[] = [];
  let conversionData: ReturnType<typeof parseConversionSheet> = {
    comprasUsdt: [],
    ventasUsdt: [],
    comprasDivisasEfectivo: [],
  };
  let extractedNote: string | undefined;

  for (const sheet of sheets) {
    const cleanName = stripAccents(sheet.name);
    const matrix = sheet.rows;

    // Extraer comentarios incrustados en Presupuesto por mes (ej. C11, G70, C71) para Notas del período
    if (!extractedNote && sheet.comments && sheet.comments.length > 0) {
      const priorityRefs = ['C11', 'G70', 'C71'];
      const ordered = [
        ...priorityRefs
          .map((ref) => sheet.comments!.find((c) => c.ref.toUpperCase() === ref))
          .filter((c): c is NonNullable<typeof c> => Boolean(c)),
        ...sheet.comments.filter(
          (c) => !priorityRefs.includes(c.ref.toUpperCase()) && c.text.length >= 20
        ),
      ];
      const uniqueTexts = Array.from(new Set(ordered.map((c) => c.text.trim()).filter(Boolean)));
      if (uniqueTexts.length === 1) {
        extractedNote = uniqueTexts[0];
      } else if (uniqueTexts.length > 1) {
        extractedNote = uniqueTexts.map((t) => `• ${t}`).join('\n');
      }
    }

    if (cleanName.includes('presupuesto') || cleanName.includes('ingreso')) {
      presupuestoData = parsePresupuestoSheet(matrix, fixes);
    } else if (cleanName.includes('tesoreria') || cleanName.includes('pago')) {
      tesoreriaRows = parseTesoreriaSheet(matrix, fixes);
    } else if (
      cleanName.includes('conversion') ||
      cleanName.includes('usdt') ||
      cleanName.includes('divisa')
    ) {
      conversionData = parseConversionSheet(matrix, fixes);
    } else {
      // Detección por contenido si la hoja tiene otro nombre
      const maybeTes = parseTesoreriaSheet(matrix, fixes);
      if (maybeTes.length > 0 && tesoreriaRows.length === 0) {
        tesoreriaRows = maybeTes;
      }
    }
  }

  // Si solo subieron una hoja de Tesorería sin hoja de Presupuesto, construir ingresos desde Tesorería
  const ingresos =
    presupuestoData && presupuestoData.ingresos.length > 0
      ? presupuestoData.ingresos.map((ing) => {
          if (ing.fecha && ing.concepto !== 'Ingreso sin nombre') return ing;
          const normName = stripAccents(ing.concepto);
          const match = tesoreriaRows.find((t) => {
            if (ing.concepto !== 'Ingreso sin nombre') {
              const tName = stripAccents(t.integrante);
              if (tName === normName || tName.includes(normName) || normName.includes(tName)) {
                return true;
              }
            }
            return (
              ing.montoBs > 0 &&
              Math.abs(t.montoBs - ing.montoBs) < 0.05 &&
              Math.abs(t.tasaBcv - ing.tasaBcv) < 0.05
            );
          });
          if (!match) return ing;
          return {
            ...ing,
            concepto: ing.concepto === 'Ingreso sin nombre' ? match.integrante : ing.concepto,
            fecha: ing.fecha || match.fecha,
            mes: ing.fecha ? ing.mes : match.mes || ing.mes,
          };
        })
      : tesoreriaRows.map((t, idx) => ({
          id: `ing-${idx + 1}`,
          concepto: t.integrante,
          tipo: 'ingreso' as const,
          mes: t.mes,
          fecha: t.fecha,
          montoBs: t.montoBs,
          tasaBcv: t.tasaBcv,
          montoUsd: t.montoUsd,
        }));

  // Si solo subieron Presupuesto sin Tesorería, construir padrón básico desde Ingresos
  const tesoreria =
    tesoreriaRows.length > 0
      ? tesoreriaRows
      : ingresos.map((ing, idx) => ({
          nro: idx + 1,
          integrante: ing.concepto,
          cedula: '—',
          fecha: ing.fecha,
          mes: ing.mes,
          referencia: '—',
          montoBs: ing.montoBs,
          tasaBcv: ing.tasaBcv,
          montoUsd: ing.montoUsd,
        }));

  const gastos = presupuestoData ? presupuestoData.gastos : [];

  if (ingresos.length === 0 && tesoreria.length === 0 && gastos.length === 0) {
    throw new Error(
      'No se encontraron registros válidos de Presupuesto o Tesorería en el archivo Excel seleccionado.'
    );
  }

  return {
    metadata: {
      sourceFileName: fileName,
      updatedAt: new Date().toISOString(),
      isDefaultSeed: false,
      fixesApplied: Array.from(fixes),
    },
    notas: extractedNote,
    saldosReales: presupuestoData?.saldosReales,
    fondoReserva: presupuestoData
      ? presupuestoData.fondoReserva
      : INITIAL_FINANCIAL_DATASET.fondoReserva,
    historicoMensual: presupuestoData
      ? presupuestoData.historicoMensual
      : INITIAL_FINANCIAL_DATASET.historicoMensual,
    ingresos,
    gastos,
    tesoreria,
    conversiones: conversionData,
  };
}
